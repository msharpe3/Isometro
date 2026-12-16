# Builds the subway map's base map from OpenStreetMap (Overpass API): land and water (from the coastline),
# parks, airports, highways and main roads, neighbourhood names, and every street (in tiles, near the subway).
# Runs on GitHub Actions. Needs shapely.  usage: python3 fetch_map.py <nyc.json> <out dir>
# Output (coordinates in map units x2, as delta-encoded integers; a map unit is 8 grid metres):
#   <out>/base.json  land, water, green areas, airports, roads, labels, list of street tiles
#   <out>/t/<i>_<j>.json  streets and street names for one tile
import json, math, os, re, sys, time, urllib.request, urllib.parse
import shapely
from shapely.geometry import LineString, Polygon, MultiPolygon, Point, box
from shapely.geometry.polygon import orient
from shapely.ops import linemerge, unary_union, polygonize
from shapely.strtree import STRtree
NYC, OUT = sys.argv[1], sys.argv[2]
LAT0, LON0 = 40.7527, -73.9772
KX = math.cos(math.radians(LAT0))*111320; KY = 110540; GA = math.radians(29); MS = 1/8; Q = 2  # stored as units*Q
def gm(lat, lon):  # grid metres (x east along the streets, z south along the avenues)
    E = (lon-LON0)*KX; N = (lat-LAT0)*KY
    return (E*math.cos(GA)-N*math.sin(GA), -(E*math.sin(GA)+N*math.cos(GA)))
def ll(x, z):
    E = x*math.cos(GA)-z*math.sin(GA); N = -x*math.sin(GA)-z*math.cos(GA)
    return (LAT0+N/KY, LON0+E/KX)
def u(lat, lon):  # map units
    x, z = gm(lat, lon); return (x*MS, z*MS)
# the map area: every subway station plus a margin, in grid metres
ST = json.load(open(NYC))['sub']['st']
SX = [s[2] for s in ST]; SZ = [s[3] for s in ST]
X0, X1, Z0, Z1 = min(SX)-3000, max(SX)+3000, min(SZ)-3000, max(SZ)+3000
CLIP = Polygon([(X0*MS, Z0*MS), (X1*MS, Z0*MS), (X1*MS, Z1*MS), (X0*MS, Z1*MS)])
POLY = ' '.join(f'{la:.5f} {lo:.5f}' for la, lo in (ll(X0, Z0), ll(X1, Z0), ll(X1, Z1), ll(X0, Z1)))
UA = 'isometro-data (github.com/msharpe3/Isometro)'
OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter',
            'https://maps.mail.ru/osm/tools/overpass/api/interpreter']
def overpass(q):
    for url in OVERPASS:
        for i in range(3):
            try:
                req = urllib.request.Request(url, data=urllib.parse.urlencode({'data': q}).encode(), headers={'User-Agent': UA})
                with urllib.request.urlopen(req, timeout=600) as r: return json.load(r).get('elements', [])
            except Exception as e:
                print('  overpass retry', url, e, flush=True); time.sleep(20*(i+1))
    raise RuntimeError('OpenStreetMap (Overpass) unavailable')
def tic(msg): print(f'{time.strftime("%H:%M:%S")} {msg}', flush=True)

# ---------- geometry helpers ----------
def way_line(el): return [u(p['lat'], p['lon']) for p in el.get('geometry') or [] if p]
def stitch(segs):
    rings = []; segs = [s for s in segs if len(s) >= 2]
    while segs:
        r = segs.pop(0); grown = True
        while r[0] != r[-1] and grown:
            grown = False
            for i, sg in enumerate(segs):
                if sg[0] == r[-1]: r = r+sg[1:]
                elif sg[-1] == r[-1]: r = r+sg[::-1][1:]
                elif sg[-1] == r[0]: r = sg+r[1:]
                elif sg[0] == r[0]: r = sg[::-1]+r[1:]
                else: continue
                segs.pop(i); grown = True; break
        if len(r) >= 4 and r[0] == r[-1]: rings.append(r)
    return rings
def area_of(el):
    """polygon (or None) for a closed way or a multipolygon relation, in map units"""
    try:
        if el['type'] == 'way':
            c = way_line(el)
            if len(c) < 4 or c[0] != c[-1]: return None
            p = Polygon(c)
        else:
            outer = stitch([way_line(m) for m in el.get('members', []) if m.get('type') == 'way' and m.get('role') in ('outer', '')])
            inner = stitch([way_line(m) for m in el.get('members', []) if m.get('type') == 'way' and m.get('role') == 'inner'])
            if not outer: return None
            p = unary_union([Polygon(r) for r in outer])
            if inner: p = p.difference(unary_union([Polygon(r) for r in inner]))
        if not p.is_valid: p = p.buffer(0)
        return p if not p.is_empty else None
    except Exception:
        return None
def polys(g):
    if g is None or g.is_empty: return []
    if g.geom_type == 'Polygon': return [g]
    if g.geom_type in ('MultiPolygon', 'GeometryCollection'): return [p for q in g.geoms for p in polys(q)]
    return []
def lines(g):
    if g is None or g.is_empty: return []
    if g.geom_type == 'LineString': return [g]
    if g.geom_type in ('MultiLineString', 'GeometryCollection'): return [l for q in g.geoms for l in lines(q)]
    return []
def enc_line(coords):
    q = [(round(x*Q), round(y*Q)) for x, y in coords]
    out = [q[0][0], q[0][1]]; px, py = q[0]
    for x, y in q[1:]:
        if x == px and y == py: continue
        out += [x-px, y-py]; px, py = x, y
    return out if len(out) >= 4 else None
def enc_poly(p, tol):
    p = orient(p.simplify(tol, preserve_topology=True), 1.0)
    if p.is_empty or p.geom_type != 'Polygon': return None
    rings = [enc_line(list(p.exterior.coords)[:-1])]+[enc_line(list(h.coords)[:-1]) for h in p.interiors if Polygon(h).area > tol*tol*4]
    return [r for r in rings if r and len(r) >= 6] or None
M2 = MS*MS  # square metres -> square units

# ---------- 1. base layers ----------
tic('base query')
F = f'(poly:"{POLY}")'
els = overpass(f'''[out:json][timeout:900];(
way["natural"="coastline"]{F};
way["highway"~"^(motorway|trunk|primary|secondary|motorway_link|trunk_link)$"]{F};
way["leisure"~"^(park|nature_reserve|garden|golf_course|recreation_ground|common|dog_park|stadium)$"]{F};
relation["leisure"~"^(park|nature_reserve|garden|golf_course|recreation_ground|common)$"]{F};
way["landuse"~"^(cemetery|grass|recreation_ground|forest|meadow|village_green|greenfield)$"]{F};
relation["landuse"~"^(cemetery|grass|recreation_ground|forest|meadow)$"]{F};
way["natural"~"^(water|wood|wetland|beach|sand|scrub|grassland|heath)$"]{F};
relation["natural"~"^(water|wood|wetland|beach|sand|scrub|grassland)$"]{F};
way["waterway"="riverbank"]{F};relation["waterway"="riverbank"]{F};
way["aeroway"~"^(aerodrome|runway)$"]{F};relation["aeroway"="aerodrome"]{F};
node["place"~"^(suburb|neighbourhood|quarter|city|town)$"]{F};
);out body geom;''')
tic(f'base elements {len(els)}')
coast, water, green, air, runways, roads, places = [], [], [], [], [], [], []
GREEN = {'park': 'p', 'nature_reserve': 'w', 'garden': 'p', 'golf_course': 'g', 'recreation_ground': 'p', 'common': 'p', 'dog_park': 'p',
         'stadium': 'p', 'cemetery': 'c', 'grass': 'p', 'forest': 'w', 'meadow': 'p', 'village_green': 'p', 'greenfield': 'p',
         'wood': 'w', 'wetland': 'm', 'beach': 's', 'sand': 's', 'scrub': 'w', 'grassland': 'p', 'heath': 'w'}
RCLS = {'motorway': 'hw', 'motorway_link': 'hw', 'trunk': 'hw', 'trunk_link': 'hw', 'primary': 'pri', 'secondary': 'sec'}
for el in els:
    t = el.get('tags') or {}
    if el['type'] == 'node':
        if t.get('name'): places.append((u(el['lat'], el['lon']), t['name'], t.get('place')))
        continue
    if t.get('natural') == 'coastline':
        c = way_line(el)
        if len(c) >= 2: coast.append(c)
        continue
    hw = t.get('highway')
    if hw in RCLS and el['type'] == 'way':
        c = way_line(el)
        if len(c) >= 2: roads.append((RCLS[hw], c, t.get('name') or '', t.get('ref') or ''))
        continue
    if t.get('aeroway') == 'runway' and el['type'] == 'way':
        c = way_line(el)
        if len(c) >= 2: runways.append(c)
        continue
    kind = 'air' if t.get('aeroway') == 'aerodrome' else 'water' if (t.get('natural') == 'water' or t.get('waterway') == 'riverbank') else \
        GREEN.get(t.get('leisure')) or GREEN.get(t.get('landuse')) or GREEN.get(t.get('natural'))
    if not kind: continue
    p = area_of(el)
    if p is None: continue
    if kind == 'air': air.append((p, t.get('name') or ''))
    elif kind == 'water':
        if p.area > 3000*M2: water.append((p, t.get('name') or ''))
    elif p.area > (40000 if kind in ('w', 'm') else 10000)*M2: green.append((kind, p, t.get('name') or ''))  # skip small patches
tic(f'coastline ways {len(coast)}, water {len(water)}, green {len(green)}, airports {len(air)}, roads {len(roads)}, places {len(places)}')

# ---------- 2. land, from the coastline (OpenStreetMap draws it with the land on the left) ----------
def land_from_coast(coast, clip):
    cl = [LineString(c) for c in coast if len(c) >= 2]
    net = unary_union(cl+[clip.exterior])
    faces = [f for f in polygonize(net) if f.area > 1 and clip.contains(f.representative_point())]
    tree = STRtree(cl)
    land = []
    for f in faces:
        pt = f.representative_point()
        line = cl[tree.nearest(pt)]
        d = line.project(pt); L = line.length
        a = line.interpolate(max(0, d-0.5)); b = line.interpolate(min(L, d+0.5))
        n = line.interpolate(d)
        cross = (b.x-a.x)*(pt.y-n.y)-(b.y-a.y)*(pt.x-n.x)
        if cross < 0: land.append(f)   # map y points south, which mirrors "left" to negative
    return unary_union(land)
land = None
try:
    if len(coast) < 20: raise RuntimeError(f'only {len(coast)} coastline ways')
    land = land_from_coast(coast, CLIP)
    tic(f'land from the coastline: {land.area/M2/1e6:.0f} km2 of {CLIP.area/M2/1e6:.0f} km2')
    if not (.25 < land.area/CLIP.area < .9): raise RuntimeError('land share looks wrong')
except Exception as e:
    print('COASTLINE FAILED, using the city borough outlines:', repr(e), flush=True)
    req = urllib.request.Request('https://raw.githubusercontent.com/codeforgermany/click_that_hood/main/public/data/new-york-city-boroughs.geojson', headers={'User-Agent': UA})
    gj = json.load(urllib.request.urlopen(req, timeout=120))
    bs = []
    for f in gj['features']:
        g = f['geometry']; ps = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
        for p in ps: bs.append(Polygon([u(c[1], c[0]) for c in p[0]], [[u(c[1], c[0]) for c in h] for h in p[1:]]).buffer(0))
    land = unary_union(bs)

# ---------- 3. encode the base map ----------
def clip_polys(p): return polys(p.intersection(CLIP)) if not CLIP.contains(p) else polys(p)
base = {'v': f'OpenStreetMap, {time.strftime("%Y-%m-%d")}', 'q': Q, 'box': [X0*MS, Z0*MS, X1*MS, Z1*MS]}
base['land'] = [e for p in polys(land) if p.area > 30 for e in [enc_poly(p, .6)] if e]
base['water'] = [e for p, n in water for q in clip_polys(p) for e in [enc_poly(q, .6)] if e]
base['green'] = [[k, e] for k, p, n in green for q in clip_polys(p) for e in [enc_poly(q, 1.2)] if e]
base['air'] = [e for p, n in air for q in clip_polys(p) for e in [enc_poly(q, .8)] if e]
base['rw'] = [e for c in runways for e in [enc_line(LineString(c).simplify(.5).coords)] if e]
R = {}
for cls, c, name, ref in roads:
    for l in lines(LineString(c).intersection(CLIP)):
        e = enc_line(l.simplify(.4 if cls != 'hw' else .5).coords)
        if e: R.setdefault(cls, []).append(e)
base['roads'] = R
# labels
def label_spots(geom_lines, step, minlen):
    """points along merged lines for a name: middle of each stretch, every `step` units, with the angle of the road there"""
    out = []
    for l in geom_lines:
        L = l.length
        if L < minlen: continue
        n = max(1, int(L//step))
        for k in range(n):
            d = L*(k+.5)/n; a = l.interpolate(max(0, d-4)); b = l.interpolate(min(L, d+4)); p = l.interpolate(d)
            ang = math.degrees(math.atan2(b.y-a.y, b.x-a.x))
            if ang > 90: ang -= 180
            if ang <= -90: ang += 180
            out.append((p.x, p.y, ang))
    return out
def merged(cs):
    m = linemerge([LineString(c) for c in cs if len(c) >= 2])
    return lines(m.intersection(CLIP))
NAMES = []; NI = {}
def ni(n):
    if n not in NI: NI[n] = len(NAMES); NAMES.append(n)
    return NI[n]
by = {}
for cls, c, name, ref in roads:
    nm = name or ref
    if nm and not cls.endswith('link'): by.setdefault((cls, nm), []).append(c)
rl = []
for (cls, nm), cs in by.items():
    for x, y, a in label_spots(merged(cs), 260 if cls == 'hw' else 180, 50 if cls == 'hw' else 35):
        rl.append([round(x*Q), round(y*Q), round(a), ni(nm), {'hw': 0, 'pri': 1, 'sec': 2}[cls]])
base['rl'] = rl
# neighbourhoods and towns; big parks; water bodies; boroughs
RANK = {'city': 0, 'town': 1, 'suburb': 1, 'quarter': 2, 'neighbourhood': 2}
base['pl'] = [[round(x*Q), round(y*Q), ni(n), RANK.get(k, 2)] for (x, y), n, k in places if CLIP.contains(Point(x, y))]
base['gl'] = [[round(p.representative_point().x*Q), round(p.representative_point().y*Q), ni(n), 0 if p.area > 1.5e6*M2 else 1]
              for k, p, n in green if n and p.area > 250000*M2 and CLIP.contains(p.representative_point())]
base['gl'] += [[round(p.representative_point().x*Q), round(p.representative_point().y*Q), ni(n), 1]
               for p, n in air if n and p.area > 500000*M2 and CLIP.contains(p.representative_point())]
WATERS = [('Hudson River', 40.775, -74.003), ('East River', 40.742, -73.966), ('Harlem River', 40.842, -73.928), ('Upper New York Bay', 40.668, -74.045),
          ('Lower New York Bay', 40.535, -74.03), ('Jamaica Bay', 40.612, -73.835), ('Atlantic Ocean', 40.552, -73.84), ('Long Island Sound', 40.826, -73.765),
          ('Flushing Bay', 40.767, -73.856), ('Newark Bay', 40.672, -74.137), ('Kill Van Kull', 40.645, -74.105), ('Arthur Kill', 40.575, -74.22)]
base['wl'] = [[round(u(la, lo)[0]*Q), round(u(la, lo)[1]*Q), ni(n)] for n, la, lo in WATERS if CLIP.contains(Point(*u(la, lo)))]
BOROS = [('Manhattan', 40.8155, -73.9435), ('Brooklyn', 40.645, -73.945), ('Queens', 40.715, -73.82), ('The Bronx', 40.845, -73.875),
         ('Staten Island', 40.585, -74.145), ('New Jersey', 40.735, -74.12)]
base['bl'] = [[round(u(la, lo)[0]*Q), round(u(la, lo)[1]*Q), ni(n)] for n, la, lo in BOROS if CLIP.contains(Point(*u(la, lo)))]
base['names'] = NAMES

# ---------- 4. streets, in tiles near the subway ----------
TS = 250  # tile size in map units (2 km)
near = set()
for s in ST:
    x, y = s[2]*MS, s[3]*MS
    for i in range(int((x-375)//TS), int((x+375)//TS)+1):
        for j in range(int((y-375)//TS), int((y+375)//TS)+1): near.add((i, j))
tic(f'street tiles near the subway: {len(near)}')
# query in batches of lat/lon boxes around those tiles
def tile_ll(i, j):
    cs = [ll(x/MS, y/MS) for x in (i*TS, (i+1)*TS) for y in (j*TS, (j+1)*TS)]
    return min(c[0] for c in cs), min(c[1] for c in cs), max(c[0] for c in cs), max(c[1] for c in cs)
tl = sorted(near); streets = {}
B = 40
for k in range(0, len(tl), B):
    q = '[out:json][timeout:900];('+''.join(f'way["highway"~"^(tertiary|tertiary_link|residential|unclassified|living_street|pedestrian)$"]["area"!="yes"]({s:.5f},{w:.5f},{n:.5f},{e:.5f});' for s, w, n, e in (tile_ll(i, j) for i, j in tl[k:k+B]))+');out tags geom;'
    part = overpass(q)
    for el in part: streets[el['id']] = el
    tic(f'  streets batch {k//B+1}/{(len(tl)+B-1)//B}: {len(part)} ways, {len(streets)} total')
os.makedirs(os.path.join(OUT, 't'), exist_ok=True)
for f in os.listdir(os.path.join(OUT, 't')): os.remove(os.path.join(OUT, 't', f))
T = {}
for el in streets.values():
    c = way_line(el)
    if len(c) < 2: continue
    nm = (el.get('tags') or {}).get('name') or ''
    l = LineString(c)
    x0, y0, x1, y1 = l.bounds
    for i in range(int(x0//TS), int(x1//TS)+1):
        for j in range(int(y0//TS), int(y1//TS)+1):
            if (i, j) not in near: continue
            part = l.intersection(box(i*TS, j*TS, (i+1)*TS, (j+1)*TS))
            for seg in lines(part):
                t = T.setdefault((i, j), {'s': [], 'n': {}})
                e = enc_line(seg.simplify(.3).coords)
                if e: t['s'].append(e)
                if nm: t['n'].setdefault(nm, []).append(list(seg.coords))
tiles = []; total = 0
for (i, j), t in T.items():
    names = []; lab = []
    for nm, cs in t['n'].items():
        spots = label_spots(lines(linemerge([LineString(c) for c in cs])), 110, 22)
        if spots:
            names.append(nm)
            for x, y, a in spots: lab.append([round(x*Q), round(y*Q), round(a), len(names)-1])
    js = json.dumps({'s': t['s'], 'l': lab, 'names': names}, separators=(',', ':'))
    open(os.path.join(OUT, 't', f'{i}_{j}.json'), 'w').write(js); total += len(js); tiles.append(f'{i}_{j}')
base['tiles'] = sorted(tiles); base['ts'] = TS
js = json.dumps(base, separators=(',', ':'))
open(os.path.join(OUT, 'base.json'), 'w').write(js)
tic(f'wrote base.json {len(js)//1024} KB, {len(tiles)} street tiles {total//1024} KB')
