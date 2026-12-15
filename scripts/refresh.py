# Rebuilds the app's data. Run from the repo root:  python3 scripts/refresh.py
#  - nyc.json: subway timetable (MTA GTFS via the mta-gtfs-static npm package), station info, exits, nearby places
#  - buildings.json: real building outlines, heights and lot details for 3D Midtown (refetched when over 30 days old)
#  - map/: the subway map's base map from OpenStreetMap (land, water, parks, roads, streets, names; monthly)
# Only writes files whose content actually changed. Exits non-zero if any part failed (the rest is still kept).
import json, os, sys, subprocess, tarfile, zipfile, shutil, tempfile, csv, io, datetime, urllib.request, glob
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); S = os.path.join(ROOT, 'scripts'); RAW = os.path.join(ROOT, 'data', 'raw')
TMP = tempfile.mkdtemp(prefix='isometro-')
failed = []
def sh(cmd, cwd=None, env=None):
    print('$', cmd, flush=True); subprocess.run(cmd, shell=True, check=True, cwd=cwd, env=dict(os.environ, **(env or {})))
def npm_pkg(name):
    sh(f'npm pack {name} --silent', cwd=TMP)
    tgz = sorted(glob.glob(os.path.join(TMP, name+'-*.tgz')))[-1]
    d = os.path.join(TMP, name); tarfile.open(tgz).extractall(d)
    return os.path.join(d, 'package'), tgz.rsplit('-', 1)[1][:-4]
def fetch(url, dest, check):
    """download to a temp file; keep it only if check(text) passes"""
    try:
        req = urllib.request.Request(url, headers={'User-Agent': 'isometro-data (github.com/msharpe3/Isometro)'})
        data = urllib.request.urlopen(req, timeout=300).read()
        txt = data.decode('utf-8-sig')
        if not check(txt): raise ValueError('content check failed')
        old = open(dest, encoding='utf-8-sig').read() if os.path.exists(dest) else None
        if old != txt: open(dest, 'w', encoding='utf-8').write(txt); print('updated', os.path.basename(dest))
        else: print('unchanged', os.path.basename(dest))
    except Exception as e:
        print('kept the saved copy of', os.path.basename(dest), '-', e)
rows = lambda txt: sum(1 for _ in csv.reader(io.StringIO(txt)))
def write_if_changed(path, obj, ignore=('v',)):
    if os.path.exists(path):
        old = json.load(open(path))
        if {k: v for k, v in old.items() if k not in ignore} == {k: v for k, v in obj.items() if k not in ignore}:
            print('no change in', os.path.basename(path)); return False
    json.dump(obj, open(path, 'w'), separators=(',', ':')); print('wrote', os.path.basename(path), os.path.getsize(path), 'bytes'); return True

# ---- 1. exits and places (official downloads; the saved copies are used if a download fails)
os.makedirs(RAW, exist_ok=True)
ENT = os.path.join(RAW, 'MTA_Subway_Entrances_and_Exits_2024.csv'); CP = os.path.join(RAW, 'CommonPlace.csv')
fetch('https://data.ny.gov/api/views/i9wp-a4ja/rows.csv?accessType=DOWNLOAD', ENT, lambda t: 'Entrance Latitude' in t[:2000] and rows(t) > 1500)
fetch('https://data.cityofnewyork.us/api/views/t95h-5fsr/rows.csv?accessType=DOWNLOAD', CP, lambda t: 'FEATURE NAME' in t[:2000] and rows(t) > 10000)

# ---- 2. subway timetable + station info + exits + places -> nyc.json
try:
    gtfs, ver = npm_pkg('mta-gtfs-static')
    zipfile.ZipFile(os.path.join(gtfs, 'gtfs_json.zip')).extractall(TMP)
    sub = os.path.join(TMP, 'subway.json')
    sh(f'python3 "{os.path.join(S, "extract.py")}"', cwd=TMP, env={'GTFS_JSON': os.path.join(TMP, 'gtfs_json'), 'SUBWAY_OUT': sub})
    d = ver.split('.')[-1]; when = f'{d[:4]}-{d[4:6]}-{d[6:8]}'
    json.dump({'v': f'MTA GTFS static {when}', 'sub': json.load(open(sub))}, open(os.path.join(TMP, 'base.json'), 'w'))
    st, _ = npm_pkg('mta-subway-stations')
    sh(f'python3 "{os.path.join(S, "add_station_info.py")}" base.json "{os.path.join(st, "stations.json")}" sub.json', cwd=TMP)
    sh(f'python3 "{os.path.join(S, "build_near.py")}" "{ENT}" "{CP}" sub.json nyc.json', cwd=TMP)
    out = json.load(open(os.path.join(TMP, 'nyc.json')))
    # sanity checks before replacing what the app uses
    s = out['sub']; n = out['near']
    assert len(s['pats']) > 150 and len(s['st']) > 400 and len(s['lines']) > 20, 'timetable looks too small'
    assert sum(len(v) for v in n['ex'].values()) > 1500 and len(n['poi']) > 3000, 'exits or places look too small'
    assert '631' in s['meta'], 'Grand Central missing from station info'
    write_if_changed(os.path.join(ROOT, 'nyc.json'), out)
except Exception as e:
    print('TIMETABLE FAILED:', repr(e)); failed.append('timetable')

# ---- 3. buildings (monthly, when the building script changes, or when FORCE_BUILDINGS is set)
B = os.path.join(ROOT, 'buildings.json')
try:
    import hashlib
    code = hashlib.sha1(b''.join(open(os.path.join(S, n), 'rb').read() for n in ('fetch_buildings.py', 'names.py'))).hexdigest()[:12]
    age, old = 999, None
    if os.path.exists(B):
        d = json.load(open(B)); old = d.get('script')
        if d.get('fetched'): age = (datetime.date.today()-datetime.date.fromisoformat(d['fetched'])).days
    if age > 30 or old != code or os.environ.get('FORCE_BUILDINGS'):
        print('buildings: age', age, 'days, script', 'unchanged' if old == code else 'changed')
        tmpb = os.path.join(TMP, 'buildings.json')
        sh(f'python3 "{os.path.join(S, "fetch_buildings.py")}" "{CP}" "{tmpb}"')
        nb = json.load(open(tmpb)); nb['script'] = code
        write_if_changed(B, nb, ignore=('v', 'fetched'))
    else: print('buildings are', age, 'days old - not refetched')
except Exception as e:
    print('BUILDINGS FAILED:', repr(e)); failed.append('buildings')

# ---- 4. the subway map's base map (monthly, when its script changes, or when FORCE_MAP is set)
MB = os.path.join(ROOT, 'map', 'base.json')
try:
    import hashlib
    code = hashlib.sha1(open(os.path.join(S, 'fetch_map.py'), 'rb').read()).hexdigest()[:12]
    age, old = 999, None
    if os.path.exists(MB):
        d = json.load(open(MB)); old = d.get('script')
        if d.get('fetched'): age = (datetime.date.today()-datetime.date.fromisoformat(d['fetched'])).days
    if age > 30 or old != code or os.environ.get('FORCE_MAP'):
        print('map: age', age, 'days, script', 'unchanged' if old == code else 'changed', flush=True)
        tmpm = os.path.join(TMP, 'map')
        sh(f'python3 "{os.path.join(S, "fetch_map.py")}" "{os.path.join(ROOT, "nyc.json")}" "{tmpm}"')
        nb = json.load(open(os.path.join(tmpm, 'base.json')))
        assert len(nb['land']) > 5 and len(nb['tiles']) > 100 and len(nb['roads'].get('pri', [])) > 500, 'map looks too small'
        nb['script'] = code; nb['fetched'] = datetime.date.today().isoformat()
        json.dump(nb, open(os.path.join(tmpm, 'base.json'), 'w'), separators=(',', ':'))
        shutil.rmtree(os.path.join(ROOT, 'map'), ignore_errors=True); shutil.copytree(tmpm, os.path.join(ROOT, 'map'))
        print('wrote map/ with', len(nb['tiles']), 'street tiles', flush=True)
    else: print('map is', age, 'days old - not refetched')
except Exception as e:
    print('MAP FAILED:', repr(e)); failed.append('map')

shutil.rmtree(TMP, ignore_errors=True)
if failed: print('FAILED:', ', '.join(failed)); sys.exit(1)
print('all done')
