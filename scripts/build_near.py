# Builds exits + nearby places and merges them into the app's data file.
# usage: python3 build_near.py entrances.csv commonplace.csv nyc_sub.json out.json
import csv,json,math,re,sys,collections
ent_csv,poi_csv,sub_json,out_json=sys.argv[1:5]
LAT0,LON0=40.7527,-73.9772;KX=math.cos(math.radians(LAT0))*111320;KY=110540;GA=math.radians(29)
def g(lat,lon):
    E=(lon-LON0)*KX;N=(lat-LAT0)*KY
    return [round(E*math.cos(GA)-N*math.sin(GA),1),round(-(E*math.sin(GA)+N*math.cos(GA)),1)]
D=json.load(open(sub_json));S=D['sub']
st={s[0]:s for s in S['st']}
# ---- exits
TYPES=['Stair','Elevator','Escalator','Easement - Street','Easement - Passage','Station House','Ramp','Stair/Escalator','Stair/Ramp','Underpass','Walkway','Overpass','Stair/Ramp/Walkway']
ex=collections.defaultdict(list);skipped=0
for r in csv.DictReader(open(ent_csv)):
    try: lat,lon=float(r['Entrance Latitude']),float(r['Entrance Longitude'])
    except: skipped+=1;continue
    t=TYPES.index(r['Entrance Type']) if r['Entrance Type'] in TYPES else 0
    flags=(1 if r['Entry Allowed']=='YES' else 0)|(2 if r['Exit Allowed']=='YES' else 0)
    x,z=g(lat,lon)
    sid=r['GTFS Stop ID'];m=S['meta'].get(sid)
    cid=m[0] if m else r['Complex ID']   # trust the station list for the complex (a few rows in the file are mislabelled)
    s0=st.get(sid)
    if s0 and math.hypot(s0[2]-x,s0[3]-z)>650: skipped+=1;continue
    ex[cid].append([x,z,t,flags,sid])
print('exits',sum(len(v) for v in ex.values()),'complexes',len(ex),'skipped',skipped)
# ---- places
KEEP={'2':2,'3':3,'4':4,'7':7,'8':8,'9':9,'10':10,'13':13}
NOISE=re.compile(r'\b(HANDBALL|BASKETBALL|TENNIS|BOCCE|COURTS?|FIELD \d+|BALLFIELD|COMFORT STATION|SPRAY|SHOWER|BENCH|BUOY|SUBSTATION|GARAGE|DEPOT|YARD|PUMP|HEAD START SITE|MALL$)\b')
ACR={'PS','IS','JHS','MS','HS','NYC','NYPD','FDNY','MTA','UN','US','USA','CUNY','SUNY','NYU','YMCA','YWCA','AMC','CVS','AME','NY','II','III','IV','JFK','LIRR','NJ','BMCC','LIU','HSS','NYPL','BAM','PAL','LGBT','AT&T','CBS','NBC','ABC','HBO','IBM','UBS','JP','FIT','SVA','KIPP','DOE','TV','EMS','DMV','IRS','FBI','VA','HQ','NYCHA','SAG','UFT','SUNY','NY1','CCNY','BMW','LIM','PACE'}
def tc(n):
    n=re.sub(r'\s+',' ',n.strip())
    out=[]
    for w in n.split(' '):
        if w in ACR or re.fullmatch(r'\d+(ST|ND|RD|TH)?',w): out.append(w.lower() if re.fullmatch(r'\d+(ST|ND|RD|TH)',w) else w)
        elif w=='MOMA': out.append('MoMA')
        elif w in('AND','OF','THE','AT','FOR','IN','ON','&') and out: out.append(w.lower() if w!='&' else '&')
        else: out.append('-'.join(p[:1]+p[1:].lower() for p in w.split('-')))
    s=' '.join(out)
    s=re.sub(r"\bSt\b(?= [A-Z][a-z]+ (Church|Rectory|School|Academy|Hospital|Parish|Cathedral))","St.",s)
    s=re.sub(r"\b(Mcd|Mc)([a-z])",lambda m:m.group(1)[:2].capitalize()+m.group(2).upper(),s)
    return s
pts=[]
for r in csv.DictReader(open(poi_csv)):
    c=r['FACILITY TYPE']
    if c not in KEEP: continue
    nm=r['FEATURE NAME'].strip()
    if not nm or NOISE.search(nm): continue
    m=re.match(r'POINT \(([-\d.]+) ([-\d.]+)\)',r['the_geom'])
    if not m: continue
    x,z=g(float(m.group(2)),float(m.group(1)))
    pts.append([x,z,tc(nm),KEEP[c]])
# keep places within 400 m of an exit (or station)
cell=200;grid=collections.defaultdict(list)
for v in ex.values():
    for e in v: grid[(int(e[0]//cell),int(e[1]//cell))].append(e)
for s in S['st']: grid[(int(s[2]//cell),int(s[3]//cell))].append([s[2],s[3]])
def near(x,z,r):
    cx,cz=int(x//cell),int(z//cell)
    for i in range(cx-2,cx+3):
        for j in range(cz-2,cz+3):
            for e in grid.get((i,j),()):
                if (e[0]-x)**2+(e[1]-z)**2<r*r: return True
    return False
seen=set();poi=[]
for p in pts:
    k=(p[2],round(p[0]/30),round(p[1]/30))
    if k in seen: continue
    seen.add(k)
    if near(p[0],p[1],400): poi.append([round(p[0]),round(p[1]),p[2],p[3]])
print('places kept',len(poi),'of',len(pts))
for k in list(ex): ex[k]=[[round(e[0],1),round(e[1],1),e[2],e[3],e[4]] for e in ex[k]]
D['near']={'ex':ex,'poi':poi,'types':TYPES,'src':'MTA Subway Entrances and Exits 2024 (data.ny.gov); NYC CommonPlace (NYC Open Data)'}
json.dump(D,open(out_json,'w'),separators=(',',':'))
import os;print('out bytes',os.path.getsize(out_json))
