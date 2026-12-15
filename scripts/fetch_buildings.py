# Downloads real building outlines + heights (NYC Building Footprints) and lot details (PLUTO: address,
# floors, year built, building class) for the 3D Midtown area, and writes buildings.json for the app.
# Runs on GitHub Actions (data.cityofnewyork.us isn't reachable from everywhere).
# Then adds 3D building shapes, colours and materials from OpenStreetMap (Overpass API) where mappers recorded them.
# usage: python3 fetch_buildings.py <CommonPlace.csv> <out buildings.json>
import json, math, re, sys, csv, time, datetime, urllib.request, urllib.parse
from names import tc
CP_CSV, OUT = sys.argv[1], sys.argv[2]
LAT0, LON0 = 40.7527, -73.9772
KX = math.cos(math.radians(LAT0))*111320; KY = 110540; GA = math.radians(29)
def g(lat, lon):
    E = (lon-LON0)*KX; N = (lat-LAT0)*KY
    return (E*math.cos(GA)-N*math.sin(GA), -(E*math.sin(GA)+N*math.cos(GA)))
def ll(x, z):  # inverse of g
    E = x*math.cos(GA)-z*math.sin(GA); N = -x*math.sin(GA)-z*math.cos(GA)
    return (LAT0+N/KY, LON0+E/KX)
# the detailed 3D area in grid metres (about 30th-61st St, 9 Av to the East River) plus a margin
X0, X1, Z0, Z1 = -1360, 1120, -1490, 1080
corners = [ll(x, z) for x in (X0, X1) for z in (Z0, Z1)]
LATN, LATS = max(c[0] for c in corners), min(c[0] for c in corners)
LONW, LONE = min(c[1] for c in corners), max(c[1] for c in corners)
BASE = 'https://data.cityofnewyork.us'
def get(url, tries=4):
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'isometro-data (github.com/msharpe3/Isometro)'})
            with urllib.request.urlopen(req, timeout=180) as r: return json.load(r)
        except Exception as e:
            print('  retry', i+1, url[:120], e, flush=True); time.sleep(5*(i+1))
    raise RuntimeError('failed: '+url)
def soql(ds, params): return get(f'{BASE}/resource/{ds}.json?'+urllib.parse.urlencode(params))
def find(cands, query, test):
    tried = set()
    for ds in cands:
        tried.add(ds)
        try:
            rows = soql(ds, {'$limit': 3})
            if rows and test(rows[0]): print('dataset', ds, 'fields:', sorted(rows[0].keys())); return ds, rows[0]
        except Exception as e: print('  skip', ds, e)
    cat = get('https://api.us.socrata.com/api/catalog/v1?'+urllib.parse.urlencode({'domains': 'data.cityofnewyork.us', 'q': query, 'limit': 15}))
    for r in cat.get('results', []):
        ds = r['resource']['id']
        if ds in tried: continue
        try:
            rows = soql(ds, {'$limit': 3})
            if rows and test(rows[0]): print('dataset (catalog)', ds, r['resource'].get('name'), 'fields:', sorted(rows[0].keys())); return ds, rows[0]
        except Exception as e: print('  skip', ds, e)
    raise RuntimeError('no dataset found for '+query)
def key(row, *pats):
    for p in pats:
        for k in row:
            if re.fullmatch(p, k): return k
    return None
# ---- building footprints
isgeom = lambda v: isinstance(v, dict) and 'coordinates' in v and 'olygon' in v.get('type', '')
fp_ds, fr = find(['5zhs-2jue', 'nqwf-w8eh', 'qb5r-6dgf'], 'building footprints',
                 lambda r: any(isgeom(v) for v in r.values()) and key(r, r'height_?roof', r'heightroof', r'.*height.*'))
GEOM = next(k for k, v in fr.items() if isgeom(v))
HGT = key(fr, r'height_?roof', r'heightroof', r'.*height.*roof.*', r'.*height.*')
BIN = key(fr, r'bin', r'.*_bin')
BBLS = [k for k in (key(fr, r'm(ap)?_?pluto_?bbl'), key(fr, r'base_?bbl'), key(fr, r'bbl')) if k]   # PLUTO join key first (condos use the billing lot)
BBLS = list(dict.fromkeys(BBLS))
YR = key(fr, r'cnstrct_?yr', r'construction_?year', r'.*yr.*', r'.*year.*')
NM = key(fr, r'name', r'.*_name')
print('using', dict(geom=GEOM, height=HGT, bin=BIN, bbl=BBLS, year=YR, name=NM))
sel = ','.join(k for k in (GEOM, HGT, BIN, *BBLS, YR, NM) if k)
rows, off = [], 0
while True:
    part = soql(fp_ds, {'$select': sel, '$where': f'within_box({GEOM},{LATN},{LONW},{LATS},{LONE})', '$limit': 20000, '$offset': off, '$order': ':id'})
    rows += part; print('footprints', len(rows), flush=True)
    if len(part) < 20000: break
    off += 20000
if len(rows) < 1000: raise RuntimeError(f'only {len(rows)} footprints - something is wrong')
# ---- PLUTO lots (address, floors, year built, building class)
pl_ds, pr = find(['64uk-42ks'], 'pluto', lambda r: 'bbl' in r and 'address' in r)
F = {k: key(pr, *p) for k, p in dict(bbl=[r'bbl'], addr=[r'address'], floors=[r'numfloors'], year=[r'yearbuilt'], cls=[r'bldgclass'], lat=[r'latitude'], lon=[r'longitude'], boro=[r'borough']).items()}
print('pluto fields', F)
where = f"{F['lat']} between {LATS} and {LATN} and {F['lon']} between {LONW} and {LONE}"
lots, off = {}, 0
nb = lambda v: str(int(float(v))) if v not in (None, '') else None
while True:
    part = soql(pl_ds, {'$select': ','.join(v for k, v in F.items() if v and k not in ('lat', 'lon', 'boro')), '$where': where, '$limit': 20000, '$offset': off, '$order': F['bbl']})
    for r in part:
        b = nb(r.get(F['bbl']))
        if b: lots[b] = [r.get(F['addr']) or '', int(float(r.get(F['floors']) or 0)), int(float(r.get(F['year']) or 0)), r.get(F['cls']) or '']
    print('lots', len(lots), flush=True)
    if len(part) < 20000: break
    off += 20000
# ---- names from CommonPlace (matched on building id), best kind of place first
RANK = {'13': 0, '3': 1, '7': 2, '10': 3, '2': 4, '9': 5, '8': 6, '4': 7}
names = {}
for r in csv.DictReader(open(CP_CSV, encoding='utf-8-sig')):
    b = (r.get('BIN') or '').strip(); c = r.get('FACILITY TYPE')
    if not b or c not in RANK or b in ('0', '1000000', '2000000', '3000000', '4000000', '5000000'): continue
    nm = r['FEATURE NAME'].strip()
    if nm and (b not in names or RANK[c] < names[b][0]): names[b] = (RANK[c], tc(nm))
# ---- outlines in grid metres, simplified, as delta-encoded decimetres
def rdp(pts, eps):
    if len(pts) < 3: return pts
    (x1, y1), (x2, y2) = pts[0], pts[-1]; dx, dy = x2-x1, y2-y1; L = math.hypot(dx, dy) or 1e-9
    dmax, idx = 0, 0
    for i in range(1, len(pts)-1):
        d = abs(dy*pts[i][0]-dx*pts[i][1]+x2*y1-y2*x1)/L
        if d > dmax: dmax, idx = d, i
    return rdp(pts[:idx+1], eps)[:-1]+rdp(pts[idx:], eps) if dmax > eps else [pts[0], pts[-1]]
def area(p): return sum(p[i][0]*p[(i+1) % len(p)][1]-p[(i+1) % len(p)][0]*p[i][1] for i in range(len(p)))/2
out, lot_ix, lot_list, name_ix, name_list, skipped = [], {}, [], {}, [], 0
for r in rows:
    geo = r.get(GEOM)
    if not geo: continue
    try: h = float(r.get(HGT) or 0)*0.3048
    except ValueError: h = 0
    if h < 2.5: skipped += 1; continue
    polys = geo['coordinates'] if geo['type'] == 'MultiPolygon' else [geo['coordinates']]
    for poly in polys:
        ring = [g(c[1], c[0]) for c in poly[0]]
        if len(ring) > 2 and ring[0] == ring[-1]: ring = ring[:-1]
        if len(ring) < 3: continue
        # simplify as an open loop: split at the far point so the closing edge survives
        far = max(range(len(ring)), key=lambda i: (ring[i][0]-ring[0][0])**2+(ring[i][1]-ring[0][1])**2)
        ring = rdp(ring[:far+1], .45)[:-1]+rdp(ring[far:]+[ring[0]], .45)[:-1]
        if len(ring) < 3 or abs(area(ring)) < 14: skipped += 1; continue
        if area(ring) < 0: ring = ring[::-1]   # consistent winding
        cx = sum(p[0] for p in ring)/len(ring); cz = sum(p[1] for p in ring)/len(ring)
        if not (X0 < cx < X1 and Z0 < cz < Z1): continue
        q = [(round(p[0]*10), round(p[1]*10)) for p in ring]
        flat = [q[0][0], q[0][1]]
        for i in range(1, len(q)): flat += [q[i][0]-q[i-1][0], q[i][1]-q[i-1][1]]
        b = next((x for x in (nb(r.get(k)) for k in BBLS) if x in lots), None); li = -1
        if b:
            if b not in lot_ix: lot_ix[b] = len(lot_list); lot_list.append(lots[b])
            li = lot_ix[b]
        nm = names.get(str(r.get(BIN) or ''), (0, None))[1] or (r.get(NM) if NM else None)
        ni = -1
        if nm:
            if nm not in name_ix: name_ix[nm] = len(name_list); name_list.append(nm)
            ni = name_ix[nm]
        try: yr = int(float(r.get(YR) or 0)) if YR else 0
        except ValueError: yr = 0
        out.append([round(h*10), yr, li, ni, flat])
print('buildings', len(out), 'skipped', skipped, 'lots used', len(lot_list), 'named', sum(1 for b in out if b[3] >= 0))
if len(out) < 1000: raise RuntimeError('too few buildings')

# ---- OpenStreetMap: what the buildings look like. Mappers have modelled many Midtown towers as "building parts"
# (each with its own base and top height and roof shape: setbacks, crowns, spires) and recorded facade colours and
# materials. Matched onto the city's footprints; if OpenStreetMap can't be reached the city data is kept as it is.
UA = 'isometro-data (github.com/msharpe3/Isometro)'
OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter',
            'https://maps.mail.ru/osm/tools/overpass/api/interpreter']
def overpass(q):
    for url in OVERPASS:
        for i in range(2):
            try:
                req = urllib.request.Request(url, data=urllib.parse.urlencode({'data': q}).encode(), headers={'User-Agent': UA})
                with urllib.request.urlopen(req, timeout=420) as r: return json.load(r)
            except Exception as e:
                print('  overpass retry', url, e, flush=True); time.sleep(15*(i+1))
    raise RuntimeError('OpenStreetMap (Overpass) unavailable')
CSS = {'white': 0xffffff, 'snow': 0xfffafa, 'ivory': 0xfffff0, 'linen': 0xfaf0e6, 'beige': 0xf5f5dc, 'wheat': 0xf5deb3, 'tan': 0xd2b48c,
       'khaki': 0xc3b091, 'burlywood': 0xdeb887, 'sandybrown': 0xf4a460, 'peru': 0xcd853f, 'sienna': 0xa0522d, 'chocolate': 0xd2691e,
       'brown': 0x8b5a3c, 'saddlebrown': 0x8b4513, 'maroon': 0x800000, 'darkred': 0x8b0000, 'firebrick': 0xb22222, 'indianred': 0xcd5c5c,
       'red': 0xb03a2e, 'rosybrown': 0xbc8f8f, 'salmon': 0xfa8072, 'pink': 0xffc0cb, 'orange': 0xe08a3c, 'gold': 0xd4af37, 'yellow': 0xe8d36b,
       'olive': 0x808000, 'darkolivegreen': 0x556b2f, 'green': 0x3c7a4a, 'darkgreen': 0x1f4d2b, 'teal': 0x008080, 'turquoise': 0x40e0d0,
       'cyan': 0x7fd6db, 'lightblue': 0xadd8e6, 'skyblue': 0x87ceeb, 'steelblue': 0x4682b4, 'lightsteelblue': 0xb0c4de, 'cadetblue': 0x5f9ea0,
       'blue': 0x3a5f9e, 'navy': 0x1f2f5a, 'darkblue': 0x1f2f6a, 'black': 0x1e1f22, 'dimgray': 0x696969, 'dimgrey': 0x696969,
       'gray': 0x8a8a8a, 'grey': 0x8a8a8a, 'darkgray': 0xa9a9a9, 'darkgrey': 0xa9a9a9, 'silver': 0xc0c0c0, 'lightgray': 0xd3d3d3,
       'lightgrey': 0xd3d3d3, 'gainsboro': 0xdcdcdc, 'whitesmoke': 0xf5f5f5, 'slategray': 0x708090, 'slategrey': 0x708090,
       'lightslategray': 0x778899, 'darkslategray': 0x2f4f4f, 'darkslategrey': 0x2f4f4f, 'copper': 0x5f9e8a, 'bronze': 0x6b5233,
       'cream': 0xefe6cf, 'sand': 0xd8c8a0, 'limestone': 0xd8ceb6, 'brick': 0x8b4a37}
def colour(v):
    if not v: return -1
    v = v.strip().lower().split(';')[0].replace(' ', '')
    m = re.fullmatch(r'#?([0-9a-f]{6})', v)
    if m: return int(m.group(1), 16)
    m = re.fullmatch(r'#([0-9a-f]{3})', v)
    if m: return int(''.join(c*2 for c in m.group(1)), 16)
    return CSS.get(v, -1)
MATS = {'glass': 1, 'mirror': 1, 'brick': 2, 'stone': 3, 'limestone': 3, 'sandstone': 3, 'granite': 3, 'marble': 3, 'concrete': 4,
        'plaster': 4, 'stucco': 4, 'cement_block': 4, 'panels': 4, 'metal': 5, 'steel': 5, 'aluminium': 5, 'aluminum': 5,
        'copper': 5, 'metal_plates': 5}
def material(t): return MATS.get((t.get('building:material') or t.get('building:facade:material') or '').strip().lower().split(';')[0], 0)
ROOFS = {'flat': 0, 'pyramidal': 1, 'cone': 1, 'conical': 1, 'dome': 2, 'round': 2, 'spherical': 2, 'onion': 3, 'gabled': 4,
         'hipped': 4, 'half-hipped': 4, 'side_hipped': 4, 'gambrel': 4, 'mansard': 4, 'saltbox': 4, 'skillion': 4}
def length(v):
    if v is None: return None
    v = str(v).strip().lower().replace(',', '.')
    m = re.fullmatch(r'(-?\d+(?:\.\d+)?)\s*(?:m|meters?|metres?)?', v)
    if m: return float(m.group(1))
    m = re.fullmatch(r"(\d+(?:\.\d+)?)\s*(?:'|ft|feet)\s*(?:(\d+(?:\.\d+)?)\s*(?:\"|in)?)?", v)
    if m: return float(m.group(1))*.3048+float(m.group(2) or 0)*.0254
    return None
def number(v):
    try: return float(str(v).split(';')[0])
    except (TypeError, ValueError): return None
LEVEL = 3.5
def rings_of(el):
    if el['type'] == 'way':
        gm = el.get('geometry') or []
        return [[(q['lat'], q['lon']) for q in gm]] if len(gm) >= 4 else []
    segs = [[(q['lat'], q['lon']) for q in m['geometry']] for m in el.get('members', [])
            if m.get('type') == 'way' and m.get('role', 'outer') in ('outer', '') and m.get('geometry')]
    rings = []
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
def to_grid(ring):
    pts = [g(la, lo) for la, lo in ring[:-1]]
    if len(pts) < 3: return None
    far = max(range(len(pts)), key=lambda i: (pts[i][0]-pts[0][0])**2+(pts[i][1]-pts[0][1])**2)
    pts = rdp(pts[:far+1], .3)[:-1]+rdp(pts[far:]+[pts[0]], .3)[:-1]
    if len(pts) < 3 or abs(area(pts)) < 4: return None
    return pts if area(pts) > 0 else pts[::-1]
def flat_of(pts):
    q = [(round(p[0]*10), round(p[1]*10)) for p in pts]; f = [q[0][0], q[0][1]]
    for i in range(1, len(q)): f += [q[i][0]-q[i-1][0], q[i][1]-q[i-1][1]]
    return f
def inside(pts, x, z):
    c = False
    for i in range(len(pts)):
        (xi, zi), (xj, zj) = pts[i], pts[i-1]
        if (zi > z) != (zj > z) and x < (xj-xi)*(z-zi)/(zj-zi)+xi: c = not c
    return c
def centroid(pts): return sum(p[0] for p in pts)/len(pts), sum(p[1] for p in pts)/len(pts)
parts_out = []
try:
    q = f'[out:json][timeout:360];(way["building:part"]({LATS},{LONW},{LATN},{LONE});relation["building:part"]({LATS},{LONW},{LATN},{LONE});way["building"]({LATS},{LONW},{LATN},{LONE});relation["building"]({LATS},{LONW},{LATN},{LONE}););out body geom;'
    els = overpass(q).get('elements', [])
    print('osm elements', len(els), flush=True)
    # the city footprints, decoded back to grid metres and indexed
    FP = []
    for bi, b in enumerate(out):
        f = b[4]; x, z = f[0]/10, f[1]/10; pts = [(x, z)]
        for i in range(2, len(f), 2): x += f[i]/10; z += f[i+1]/10; pts.append((x, z))
        FP.append(pts)
    CELL = 50; grid = {}
    for bi, pts in enumerate(FP):
        xs = [p[0] for p in pts]; zs = [p[1] for p in pts]
        for i in range(int(min(xs)//CELL), int(max(xs)//CELL)+1):
            for j in range(int(min(zs)//CELL), int(max(zs)//CELL)+1): grid.setdefault((i, j), []).append(bi)
    def footprint_at(x, z):
        for bi in grid.get((int(x//CELL), int(z//CELL)), []):
            if inside(FP[bi], x, z): return bi
        return None
    osm_b, parts = [], {}
    for el in els:
        t = el.get('tags') or {}
        for ring in rings_of(el):
            pts = to_grid(ring)
            if not pts: continue
            if 'building:part' in t and t.get('building:part') != 'no':
                bi = footprint_at(*centroid(pts))
                if bi is None: continue
                top = length(t.get('height')); lv = number(t.get('building:levels')); rlv = number(t.get('roof:levels'))
                rh = length(t.get('roof:height')) or (rlv*LEVEL if rlv else None)
                if top is None and lv: top = lv*LEVEL+(rh or 0)
                mh = length(t.get('min_height')); ml = number(t.get('building:min_level'))
                if mh is None: mh = ml*LEVEL if ml else 0
                if top is None or not (0 <= mh < top < 600): continue
                rs = ROOFS.get((t.get('roof:shape') or 'flat').strip().lower(), 0)
                if rs and not rh: rh = min(top-mh, 6.0)
                parts.setdefault(bi, []).append([bi, round(mh*10), round(top*10), rs, round((rh or 0)*10), colour(t.get('building:colour')),
                                                 material(t), colour(t.get('roof:colour')), int(lv or 0), flat_of(pts), abs(area(pts))])
            elif t.get('building') and t.get('building') != 'no':
                osm_b.append((pts, t))
    # building-wide colour / material / roof for each city footprint (the OSM building its centre falls in)
    og = {}
    for k, (pts, t) in enumerate(osm_b):
        xs = [p[0] for p in pts]; zs = [p[1] for p in pts]
        for i in range(int(min(xs)//CELL), int(max(xs)//CELL)+1):
            for j in range(int(min(zs)//CELL), int(max(zs)//CELL)+1): og.setdefault((i, j), []).append(k)
    tagged = 0
    for bi, pts in enumerate(FP):
        x, z = centroid(pts)
        for k in og.get((int(x//CELL), int(z//CELL)), []):
            bp, t = osm_b[k]
            if not inside(bp, x, z): continue
            rs = ROOFS.get((t.get('roof:shape') or 'flat').strip().lower(), 0); rh = length(t.get('roof:height'))
            info = [colour(t.get('building:colour')), material(t), colour(t.get('roof:colour')), rs, round((rh or 0)*10), int(number(t.get('building:levels')) or 0)]
            if info != [-1, 0, -1, 0, 0, 0]: out[bi].append(info); tagged += 1
            break
    # use a footprint's parts only when they cover most of it at ground level (partly mapped buildings keep the city shape)
    used = 0
    for bi, ps in parts.items():
        ground = sum(p[10] for p in ps if p[1] < 10)
        if ground >= .6*abs(area(FP[bi])):
            parts_out += [p[:10] for p in ps]; used += 1
    print('osm buildings', len(osm_b), 'footprints with colour/material/roof tags', tagged, 'with 3D parts', used, 'parts', len(parts_out), flush=True)
except Exception as e:
    print('OSM FAILED (keeping the city data only):', repr(e), flush=True)

today = datetime.date.today().isoformat()
json.dump({'v': f'NYC Building Footprints ({fp_ds}) + PLUTO ({pl_ds})'+(' + OpenStreetMap' if parts_out else '')+f', {today}', 'fetched': today,
           'box': [X0, X1, Z0, Z1], 'b': out, 'lots': lot_list, 'names': name_list, 'parts': parts_out}, open(OUT, 'w'), separators=(',', ':'))
print('wrote', OUT)
