# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy>=2.1", "scipy>=1.15", "opencv-python-headless>=4.10"]
# ///
"""Fit road control lines to the actual terrain. Named stops and junctions
remain exact. An offline cost search steers long reaches around bays and
steep ridges. Rebuild after changing roads with uv run tools/align_roads.py.
"""
from collections import Counter
import gzip
import json
import math
from pathlib import Path

import cv2
import numpy as np
from scipy.ndimage import gaussian_filter1d
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import dijkstra

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'data'
roads = json.loads((DATA / 'road-controls.json').read_text())
places = json.loads((DATA / 'places.json').read_text())
height = np.load(ROOT / '.cache/input/regional.npy', mmap_mode='r')
env = np.frombuffer(gzip.decompress((ROOT/'generated/environment.bin.gz').read_bytes()),np.uint8).reshape(2016,2016,4)
scale = (height.shape[0]-1)/4000
occurrences = Counter(tuple(p) for r in roads for p in r['points'])
fixed = set((p['x'],p['z']) for p in places) | {p for p,c in occurrences.items() if c>1}
fixed.add((2545.92,1745.4))

def plan(name, points, rank):
    a,b=points[0],points[-1]
    length=math.dist(a,b)
    if length<3 or name in ('Paths of the Dead','Hill Lane','Ferry Lane','Bywater Road','Bucklebury Lane'):
        return points
    width={'major':22,'minor':15,'trail':12}[rank]
    pad = min(74 if name=='Harad Road' else width*1.67,12+length*.355)
    coord = np.array(points,dtype=float)
    low = np.maximum(0,np.floor((coord.min(0)-pad)*scale)).astype(int)
    high = np.minimum(len(height),np.ceil((coord.max(0)+pad)*scale)+1).astype(int)
    x,z=low
    h = height[z:high[1],x:high[0]].astype(np.float32)
    ref = np.rint(coord*scale-low).astype(np.int32)
    distance = np.ones_like(h,dtype=np.uint8)
    cv2.polylines(distance,[ref],False,0,1)
    corridor = cv2.distanceTransform(distance,cv2.DIST_L2,5)/scale
    penalty = np.ones_like(h)
    if name=='Harad Road' and a[1]>3000:width=48
    penalty += (corridor/width)**2*1.7
    penalty += np.clip((h-370)/1450,0,1.8)**2
    penalty += (np.minimum(4000,np.maximum(0,h-1950))/1375)**2
    iy=np.minimum(2015,np.arange(z,high[1])//4)[:,None]
    ix=np.minimum(2015,np.arange(x,high[0])//4)[None,:]
    penalty += .11*env[iy,ix,0]/255 + (env[iy,ix,3]>170)*1.44
    # Keep inland bays and low tidal flats out of the road. Allow a short
    # approach to the pier or causeway when an endpoint is over water.
    water = cv2.dilate((h<0).astype(np.uint8),np.ones((3,3),np.uint8))
    penalty += (h<1)*1.31+water*38+(h<0)*1e4
    cells = np.arange(h.size,dtype=np.int32).reshape(h.shape)
    rows,cols,cost=[],[],[]
    for j,i in [(1,0),(0,1),(1,1),(1,-1)]:
        left = (slice(0,-j or None),slice(max(0,-i),-max(i,0) or None))
        right = (slice(j,None),slice(max(0,i),min(i,0) or None))
        r=cells[left].ravel()
        c=cells[right].ravel()
        d=math.hypot(j,i)/scale
        grade=np.abs(h[left]-h[right])/(1000*d)
        weight=d*((penalty[left]+penalty[right])*.5+grade*4.4+np.minimum(90,grade**2*59))
        rows.append(r);cols.append(c);cost.append(weight.ravel())
    graph=csr_matrix((np.concatenate(cost),(np.concatenate(rows),np.concatenate(cols))),shape=(h.size,h.size))
    start,goal=cells[tuple(ref[0,::-1])],cells[tuple(ref[-1,::-1])]
    _,prev=dijkstra(graph,directed=False,indices=start,return_predecessors=True)
    path=[goal]
    while path[-1]!=start:
        v=prev[path[-1]]
        if v<0:raise ValueError('No route to '+str(b))
        path.append(v)
    road=np.column_stack(np.unravel_index(path[::-1],h.shape)[::-1])
    # Soften grid steps but stay close to the hand-drawn controls. Preserve
    # the terrain fit at switchbacks, riverbanks and rocky headlands.
    fog=gaussian_filter1d(road.astype(float),1.9,axis=0,mode='nearest')
    coast=water[road[:,1],road[:,0]]
    damp=gaussian_filter1d(coast.astype(float),1.4)
    smooth=road+(fog-road)*(1-.9*damp[:,None])
    if h.max()<930 and water.mean()<.04:
        # Keep small natural bends through open land instead of lattice diagonals.
        along=np.linspace(0,1,len(road))
        dx,dz=np.subtract(b,a)/length
        sway=np.sin(along*math.pi)*(.33*np.sin(along*length*.22+a[0])+.14*np.sin(along*length*.53+b[1]))
        smooth+=sway[:,None]*np.array([dz,-dx])
    line=(smooth+low)/scale
    line[0],line[-1]=a,b
    reduced=cv2.approxPolyDP(line.astype(np.float32),.072,False).reshape(-1,2)
    # Reinsert along long chords so the viewer needs no further meandering.
    out=[a]
    for p,q in zip(reduced[:-1],reduced[1:]):
        n=max(1,math.ceil(math.dist(p,q)/2.44))
        for i in range(1,n+1):
            pt=np.array(p,dtype=float)+(q-p)*float(i/n)
            out.append([round(float(v),3) for v in pt])
    out[-1]=b
    return out

def build(r):
    pts=r['points']
    stops=[i for i,p in enumerate(pts) if i in (0,len(pts)-1) or tuple(p) in fixed]
    out=[pts[0]]
    for start,end in zip(stops[:-1],stops[1:]):
        section=plan(r['name'],pts[start:end+1],r['rank'])
        out.extend(section[1:])
    assert all(p in out for p in pts if tuple(p) in fixed)
    return dict(r,points=out)

if __name__=='__main__':
    aligned=[]
    for r in roads:
        item=build(r)
        aligned.append(item)
        print(item['name'],len(item['points']),flush=True)
    data=',\n  '.join(json.dumps(r,ensure_ascii=False,separators=(',',':')) for r in aligned)
    (DATA / 'roads.json').write_text('[\n  '+data+'\n]\n')
