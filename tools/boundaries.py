# /// script
# requires-python = ">=3.11"
# dependencies = ["shapely>=2.1,<3", "pyproj>=3.6,<4"]
# ///
"""Compile the offline, area-preserving Earth outlines. Run with uv run tools/boundaries.py."""
import hashlib
import json
import math
from pathlib import Path
from urllib.request import urlopen

from pyproj import Transformer
from shapely import get_parts, make_valid, union_all, transform
from shapely.geometry import shape, box

ROOT = Path(__file__).resolve().parents[1]
REV = "ca96624a56bd078437bca8184e78163e5039ad19"
COUNTRIES = "ne_50m_admin_0_countries.geojson"
STATES = "ne_50m_admin_1_states_provinces.geojson"
HASH = {COUNTRIES: "3e458fc036ad0a66411f2c1e6cac49c5d7bfb81cb1123bc513b22511a2b7fdeb",
        STATES: "69a0e06e640b2d505858ae1cb63034e4677f3000b35a98e16312932b98c426b9"}
QUICK = ["USA", "US-CA", "FRA", "GBR"]

def features(name):
    cache = ROOT / ".cache" / "boundaries" / name
    cache.parent.mkdir(parents=True, exist_ok=True)
    if not cache.exists():
        with urlopen(f"https://raw.githubusercontent.com/nvkelso/natural-earth-vector/{REV}/geojson/{name}", timeout=120) as f:
            cache.write_bytes(f.read())
    content = cache.read_bytes()
    if hashlib.sha256(content).hexdigest() != HASH[name]:
        raise ValueError(f"Unexpected Natural Earth file {name}")
    return json.loads(content)["features"]

def polygons(g):
    if g.geom_type == "Polygon":
        if not g.is_empty:
            yield g
    elif g.geom_type in ("MultiPolygon", "GeometryCollection"):
        for part in get_parts(g):
            yield from polygons(part)

def rings_of(g):
    for poly in polygons(g):
        yield poly.exterior
        yield from poly.interiors

def local_geometry(g, lon, lat):
    # Rejoin islands split at the 180° meridian after projection. The exact
    # WGS84 ellipsoid matters here since the user wants a scale comparison.
    projection = Transformer.from_crs("EPSG:4326",
        f"+proj=laea +lat_0={lat} +lon_0={lon} +ellps=WGS84 +units=km +type=crs", always_xy=True)
    projected = transform(g, projection.transform, interleaved=False)
    if not projected.is_valid:
        projected = make_valid(projected)
    return union_all(list(polygons(projected)))

def entry(code, title, kind, g, centre, aliases=""):
    geom = local_geometry(g, *centre)
    left, bottom, right, top = geom.bounds
    width, height = right-left, top-bottom
    x0, y0 = (right+left)/2, (top+bottom)/2
    assert all(math.isfinite(v) and v > 0 for v in (width, height, geom.area)), code
    # Keep small islands, holes and enclaves. Store east and south in 10 m units.
    rings = []
    simplified = geom.simplify(min(.65, min(width, height)/480), preserve_topology=True)
    if abs(simplified.area / geom.area - 1) > .003:
        simplified = geom.simplify(.04, preserve_topology=True)
    for ring in rings_of(simplified):
        pairs = [(round(100*(x-x0)), round(100*(y0-y))) for x, y in ring.coords[:-1]]
        if len(set(pairs)) >= 3:
            rings.append([v for pair in pairs for v in pair])
    assert rings, code
    item = dict(id=code, name=title, region=kind, aliases=aliases, area=round(geom.area, 2),
                width=round(width, 2), height=round(height, 2), rings=rings)
    if code in QUICK:
        size = max(width, height)
        icon = ""
        for poly in polygons(geom.simplify(size * .008)):
            if poly.area < .001 * geom.area:
                continue
            icon += "M" + " ".join(f"{round((x-x0)*100/size+50)},{round(50-(y-y0)*100/size)}"
                                   for x, y in poly.exterior.coords[:-1]) + "Z"
        item["icon"] = icon
    return item

def main():
    result = []
    names = dict(GBR="United Kingdom", CHN="China", USA="United States", RUS="Russia",
                 CZE="Czechia", TUR="Türkiye", AUS="Australia", FRA="France")
    groups = dict(USA="United States", FRA="France", AUS="Australia", NOR="Norway", NZL="New Zealand", NLD="Netherlands")
    # Default to compact, familiar outlines for countries with distant pieces.
    windows = dict(USA=(-126,24,-66,50), FRA=(-6,41,10,52), AUS=(111,-44,155,-9),
                   NOR=(4,57,32,72), NZL=(165,-48,179.5,-33), NLD=(3,50,8,54))
    notes = dict(USA="Contiguous 48 + DC", FRA="Metropolitan, including Corsica", GBR="Including Northern Ireland",
                 AUS="Mainland and Tasmania", NOR="Mainland and coastal islands", NZL="Main islands", NLD="European Netherlands")
    centres = dict(RUS=(98,64), ATA=(0,-90), USA=(-96,39), CAN=(-98,62), FRA=(2.5,46.5))
    for feature in features(COUNTRIES):
        props = feature["properties"]
        code = props["ADM0_A3"]
        name = names.get(code, props.get("NAME_EN") or props["ADMIN"])
        centre = centres.get(code, (props["LABEL_X"], props["LABEL_Y"]))
        geom = shape(feature["geometry"])
        aliases = " ".join(dict.fromkeys(a for a in [props["NAME"], props["ISO_A2"], props["NAME_EN"],
                    {"GBR":"UK Britain England Wales Scotland", "USA":"America US", "TUR":"Turkey"}.get(code)]
                    if a and a not in ("-99",name)))
        if code in windows:
            expanded = "All 50 states + DC" if code == "USA" else "Including distant territories"
            result.append(entry(code+"-ALL", groups[code], expanded, geom,
                                (-118,44) if code=="USA" else centre, aliases))
            window = box(*windows[code])
            geom = union_all([poly for poly in polygons(geom) if window.covers(poly.representative_point())])
        result.append(entry(code, name, notes.get(code, "Country or territory"), geom, centre, aliases))
        names[code] = name
    for feature in features(STATES):
        props = feature["properties"]
        code = props["iso_3166_2"]
        group = props["adm0_a3"]
        # Include full first-level sets for the US, Australia, Canada and Brazil.
        if group not in ("USA", "AUS", "CAN", "BRA"):
            continue
        name = "Washington, DC" if code=="US-DC" else props.get("name_en") or props["name"]
        result.append(entry(code, name, names[group], shape(feature["geometry"]),
                            (props["longitude"], props["latitude"]), props["postal"] or ""))
    result.sort(key=lambda a: (a["name"], a["id"]))
    assert len(result) == len(set(r["id"] for r in result))
    output = ROOT / "public" / "earth.json"
    output.write_text(json.dumps(result, ensure_ascii=False, separators=(",", ":"))+"\n")
    print(f"{len(result)} outlines in {output} ({output.stat().st_size/1024:.0f} KiB)")
    for r in result:
        if r["id"] in [*QUICK, "USA-ALL", "FRA-ALL", "RUS","CAN","NZL","AUS","US-AK","VAT"]:
            print(r["id"], r["name"], r["region"], r["width"], "×", r["height"], "km,", r["area"], "km²")

if __name__ == "__main__":
    main()
