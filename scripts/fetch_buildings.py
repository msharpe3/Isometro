# Downloads real building outlines + heights (NYC Building Footprints) and lot details (PLUTO: address,
# floors, year built, building class) for the 3D Midtown area, and writes buildings.json for the app.
# Runs on GitHub Actions (data.cityofnewyork.us isn't reachable from everywhere).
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
today = datetime.date.today().isoformat()
json.dump({'v': f'NYC Building Footprints ({fp_ds}) + PLUTO ({pl_ds}), {today}', 'fetched': today, 'box': [X0, X1, Z0, Z1],
           'b': out, 'lots': lot_list, 'names': name_list}, open(OUT, 'w'), separators=(',', ':'))
print('wrote', OUT)
