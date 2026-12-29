"""An authored climate model and multi-scale hillshade for the satellite layer."""
import gzip
import json
import cv2
import numpy as np
from PIL import Image


def sat(t):
    return np.clip(t, 0, 1)


def smooth(t):
    t = sat(t)
    return t*t*(3-2*t)


def blend(a, b, f):
    f = f[..., None]
    if a.ndim == 1:
        return a + (b-a)*f
    # Reuse the RGB difference buffer (744 MiB at full resolution).
    result = b-a
    result *= f
    result += a
    return result


def color(*rgb):
    return np.array(rgb, np.float32)


def blur(a, sigma):
    # Downsample large-scale filters to keep rebuilding the atlas inexpensive.
    if sigma < 4:
        return cv2.GaussianBlur(a, (0,0), sigma)
    n = max(2, round(a.shape[0]*2/sigma))
    small = cv2.resize(a, (n,n), interpolation=cv2.INTER_AREA)
    return cv2.resize(cv2.GaussianBlur(small, (0,0), 2), a.shape[::-1], interpolation=cv2.INTER_CUBIC)


def bake(elevation, world, output, data, preview=False):
    rng = np.random.default_rng(world["seed"])
    n = 2016 if preview else 8064
    km = world["coordinates"]["extentKm"]/n
    coord = (np.arange(n, dtype=np.float32)+.5)*km
    x, z = coord[None,:], coord[:,None]
    h = cv2.resize(elevation.astype(np.float32),(n,n),interpolation=cv2.INTER_AREA)
    def noise(size):
        dim = int(4000/size)
        return cv2.resize(rng.standard_normal((dim,dim), dtype=np.float32), (n,n), interpolation=cv2.INTER_CUBIC)
    def spot(x0,z0,width,length):
        return np.exp(-((x-x0)/width)**2 - ((z-z0)/length)**2)
    def ramp(a,b,t):
        return smooth((t-a)/(b-a))
    broad = noise(162)*.7+noise(64)*.3
    mid = noise(26)*.6+noise(9)*.4
    grain = noise(3)*.45+noise(1.35)*.3+noise(.75)*.18+noise(.5)*.14
    fine = rng.standard_normal((n,n), dtype=np.float32)
    # Warp the forest perimeter in world coordinates. Widen the tree line into open woodland.
    gx = (x+noise(18)*5+mid*6+grain*2)/km
    gz = (z+noise(16)*4+broad*3+grain*4)/km
    masks = np.zeros((n,n,3), np.uint8)
    for v in json.loads((data / "vegetation.json").read_text()):
        cover = { "broadleaf":(216,0,0), "ancient":(255,0,0), "pine":(192,0,0),
                  "golden":(235,255,0), "marsh":(0,0,255) }[v["cover"]]
        cv2.fillPoly(masks, [np.rint(np.float32(v["points"])/km).astype(np.int32)], cover)
    mask = cv2.remap(masks, gx, gz, cv2.INTER_LINEAR)
    del gx, gz, masks
    forest, gold, marsh = [blur(m.astype(np.float32)/255, 2/km) for m in cv2.split(mask)]
    del mask
    # Leeward plains, northern tundra, the ash basin and wet Atlantic-facing uplands.
    moisture = .64 + broad*.105 + mid*.1 + grain*.06 + spot(1250,1910,650,385)*.16 + spot(1800,2380,400,290)*.08
    moisture -= ramp(2840,3930,z)*.52+ramp(2270,3500,x)*.28+spot(2180,2400,460,310)*.2
    moisture = sat(moisture+spot(2200,1900,290,330)*.13+forest*.3+marsh*.38)
    temp = (z-1250)*.011+3.6-h*.0065+broad*1.5
    arid = ramp(.52,.14,moisture)+ramp(3150,3920,z)*.24
    ash = np.zeros((n,n),np.uint8)
    cv2.fillPoly(ash,[np.rint(np.float32([[2330,2564],[2634,2597],[3030,2560],[3110,2604],
        [3110,2688],[2900,2860],[2698,2870],[2550,2890],[2370,2800]])/km).astype(np.int32)],255)
    ash = ramp(.04,.93,blur(ash.astype(np.float32)/255,36/km)+grain*.075+mid*.10)
    rugged = h+mid*125+grain*180
    tree = sat((moisture-.5)*.51 + .14*mid + .19*grain + forest*.82+.09*spot(1740,1920,400,360))
    del forest
    tree *= ramp(-6,1,temp) * ramp(2500,1420,rugged) * (1-ash) * (1-marsh*.75)
    if not preview:
        # These channels provide semantic climate fields for all engine consumers.
        fields = np.stack([np.clip(cv2.resize(a,(2016,2016),interpolation=cv2.INTER_AREA)*255,0,255).round().astype(np.uint8)
            for a in (tree, moisture, (temp+40)/90, np.maximum(ash*.46,marsh))], axis=-1)
        fields[cv2.resize(marsh,(2016,2016),interpolation=cv2.INTER_AREA)>.5,3] = 255
        (output/'environment.bin.gz').write_bytes(gzip.compress(fields.tobytes(),compresslevel=4,mtime=0))
        del fields
    print("Shading mountain ranges and biomes…",flush=True)
    dy,dx=np.gradient(blur(h,.62),km*1000)
    slope = np.sqrt(dx*dx+dy*dy)
    # A low northwestern light picks out the ridges at atlas scale.
    sun = (dx*.78+dy*.52)
    del dx, dy
    illumination = (sun*9+.72)/np.sqrt(1+(slope*9)**2)
    del sun
    light = ramp(-.22,1.07,illumination)
    del illumination
    ao = np.minimum(0,(h-blur(h,5/km))*.0014)+np.minimum(0,(h-blur(h,18/km))*.00051)
    shadow = np.zeros_like(h)
    for r in (1,2,4,7,11,16,23,31,40,54):
        sy,sx=max(1,round(r*.55/km)),max(1,round(r*.83/km))
        window=shadow[sy:,sx:]
        np.maximum(window,h[:-sy,:-sx]-h[sy:,sx:]-r*53,out=window)
    shadow=ramp(30,540,blur(shadow,.8))
    del window
    rock = ramp(1020,2420,rugged+2900*slope)
    ice = ramp(-4,-10,temp+grain*2+mid*.7+np.maximum(slope-.25,0)*12)
    ice = np.maximum(ice, ramp(2250,3200,rugged+grain*195-slope*1400+(2200-z)*.66))
    ice *= 1-ash
    del rugged, temp, slope
    north = ramp(1510,760,z+mid*60+grain*40+broad*50)
    # Rich mid-latitude vegetation, drier grassland, true alpine rock, snow and winter ice.
    rgb = blend(color(172,156,91),color(97,132,71),ramp(.27,.82,moisture))
    del moisture
    rgb = blend(rgb,color(163,146,88), spot(1920,2480,307,173)*.66)
    rgb = blend(rgb,color(196,144,85),sat(arid))
    rgb = blend(rgb,color(214,183,133),sat((arid-.60)*1.1))
    del arid
    rgb = blend(rgb,color(121,126,102),north*.83)
    rgb = blend(rgb,color(39,83,59),smooth(tree*1.25))
    rgb = blend(rgb,color(176,152,55),gold*.88)
    rgb = blend(rgb,color(80,101,72),marsh)
    rgb = blend(rgb,color(138,126,111),rock)
    rgb = blend(rgb,color(81,69,62),ash*.95)
    rgb = blend(rgb,color(230,235,230),ice)
    del gold, marsh, rock, ash, ice
    rgb *= (1 + grain*.11 + mid*.057 + broad*.044 + fine*(.027+tree*.046))[...,None]
    del tree
    rgb *= (.64+light*.58+sat(ao+1)*.18-.16 - shadow*.18 + sat(h/3000)*.06)[...,None]
    rgb = blend(rgb,color(25,47,61),sat(shadow*.37+np.clip(-ao,0,.37)))
    rgb += (sat(1-light)*.71+shadow*.43)[...,None] * color(-3,7,18)
    del light, ao, shadow
    # Coastal colour follows the offshore shelf, with foam confined to the shoreline.
    sea = h<=0
    d = cv2.distanceTransform(sea.astype(np.uint8), cv2.DIST_L2, 5)*km
    near = np.exp(-d/19)
    coast = sat(.18+sat((h+850)/960)*.46 + broad*.09 + mid*.045 + grain*.03)
    del h
    water = blend(color(12,35,60),color(21,77,101),coast)
    del coast
    water = blend(water,color(51,136,139),near*.85)
    water = blend(water,color(89,173,165),np.exp(-d/3)*.58)
    del near, d
    water = blend(water,color(118,155,167),north*.52)
    water += (grain*3.3+fine*1.4+mid*2)[...,None]
    rgb[sea] = water[sea]
    del water, sea
    im = Image.fromarray(np.clip(rgb,0,255).astype(np.uint8))
    if not preview:
        im.save(output/"atlas.webp",quality=88,method=4)
    im.resize((2016,2016),Image.Resampling.LANCZOS).save(output/"overview.webp",quality=91,method=4)
    im.resize((720,720),Image.Resampling.LANCZOS).save(output/"index.webp",quality=87)
    print("Generated the atlas.", flush=True)
