import json, math, collections, statistics, sys, os
# Turns the MTA subway GTFS (as JSON, from the mta-gtfs-static npm package) into the app's compact timetable.
# env: GTFS_JSON = folder holding subway/*.json ; SUBWAY_OUT = output file
HERE=os.path.dirname(os.path.abspath(__file__))
exec(open(os.path.join(HERE,'proj.py')).read())
G=os.environ.get('GTFS_JSON','/home/claude/nyc/gtfs/gtfs_json/').rstrip('/')+'/'
def tsec(t): h,m,s=map(int,t.split(':')); return h*3600+m*60+s
def rdp(pts,eps):
    if len(pts)<3: return pts
    (x1,y1),(x2,y2)=pts[0],pts[-1]; dx,dy=x2-x1,y2-y1; L=math.hypot(dx,dy) or 1e-9
    dmax,idx=0,0
    for i in range(1,len(pts)-1):
        x,y=pts[i]; d=abs(dy*x-dx*y+x2*y1-y2*x1)/L
        if d>dmax: dmax,idx=d,i
    if dmax>eps: return rdp(pts[:idx+1],eps)[:-1]+rdp(pts[idx:],eps)
    return [pts[0],pts[-1]]
OUT={}
# ---------------- subway ----------------
S=G+'subway/'
stops=json.load(open(S+'stops.json')); sid2={s['stop_id']:s for s in stops}
parents=[s for s in stops if s['location_type']=='1']
par={s['stop_id']:(s['parent_station'] or s['stop_id']) for s in stops}
sidx={s['stop_id']:i for i,s in enumerate(parents)}
st_out=[]
for s in parents:
    x,z=grid(float(s['stop_lat']),float(s['stop_lon'])); st_out.append([s['stop_id'],s['stop_name'],round(x),round(z)])
routes=json.load(open(S+'routes.json'))
OUT['routes']={r['route_id']:['#'+r['route_color'],'#'+(r['route_text_color'] or 'FFFFFF'),r['route_long_name']] for r in routes}
trips=json.load(open(S+'trips.json')); tinfo={t['trip_id']:t for t in trips}
st=json.load(open(S+'stop_times.json'))
seqs=collections.defaultdict(list)
for r in st: seqs[r['trip_id']].append((int(r['stop_sequence']),par[r['stop_id']],tsec(r['arrival_time']),tsec(r['departure_time'])))
pat_key={}; pats=[]; ptrips={'Weekday':collections.defaultdict(list),'Saturday':collections.defaultdict(list),'Sunday':collections.defaultdict(list)}
pat_offs=collections.defaultdict(list); pat_shape=collections.Counter()
for tid,rows in seqs.items():
    rows.sort(); t=tinfo[tid]
    key=(t['route_id'],t['direction_id'],tuple(r[1] for r in rows))
    if key not in pat_key: pat_key[key]=len(pats); pats.append(key)
    pi=pat_key[key]; start=rows[0][2]
    ptrips[t['service_id']][pi].append(start)
    if len(pat_offs[pi])<40: pat_offs[pi].append([r[2]-start for r in rows])
    pat_shape[(pi,t['shape_id'])]+=1
pat_out=[]
for pi,(r,d,ss) in enumerate(pats):
    offs=[int(statistics.median(col)) for col in zip(*pat_offs[pi])]
    pat_out.append({'r':r,'d':int(d),'s':[sidx[x] for x in ss],'o':offs})
OUT['pats']=pat_out
OUT['trips']={sv:{str(pi):sorted(v) for pi,v in m.items()} for sv,m in ptrips.items()}
print('patterns',len(pats),'trips',sum(len(v) for m in ptrips.values() for v in m.values()))
# canonical map lines: per route & branch from weekday daytime trips, direction 0 preferred
cnt=collections.Counter()
for pi,starts in ptrips['Weekday'].items():
    n=sum(1 for s in starts if 6*3600<=s<=21*3600); 
    if n: cnt[pi]=n
byroute=collections.defaultdict(list)
for pi,n in cnt.items(): byroute[(pats[pi][0],pats[pi][1])].append((n,pi))
# shapes
shp=collections.defaultdict(list)
for r in json.load(open(S+'shapes.json')): shp[r['shape_id']].append((int(r['shape_pt_sequence']),float(r['shape_pt_lat']),float(r['shape_pt_lon'])))
def shape_grid(sid):
    pts=sorted(shp[sid]); return [grid(la,lo) for _,la,lo in pts]
lines=[]
for (r,d),lst in sorted(byroute.items()):
    if d!='0' and (r,'0') in byroute: continue
    lst.sort(reverse=True); tot=sum(n for n,_ in lst); chosen=[]
    for n,pi in lst:
        ss=pats[pi][2]
        if any(set(ss)<=set(pats[c][2]) for c in chosen): continue
        if n/tot<.12 and chosen: continue
        # require distinct terminals from chosen
        if any(pats[c][2][-1]==ss[-1] and pats[c][2][0]==ss[0] for c in chosen): continue
        chosen.append(pi)
        if len(chosen)>=3: break
    for pi in chosen:
        ss=pats[pi][2]; offs=[int(statistics.median(col)) for col in zip(*pat_offs[pi])]
        shapes=[s for (p,s),n in pat_shape.most_common() if p==pi]
        pts=shape_grid(shapes[0]) if shapes and shapes[0] in shp else [ (st_out[sidx[x]][2],st_out[sidx[x]][3]) for x in ss]
        pts=rdp(pts,6)
        # interleave stations: nearest shape vertex index (monotonic)
        seq=[]; j=0
        sxz=[(st_out[sidx[x]][2],st_out[sidx[x]][3]) for x in ss]
        idxs=[]
        for (x,z) in sxz:
            best=None
            for k in range(j,len(pts)):
                dd=(pts[k][0]-x)**2+(pts[k][1]-z)**2
                if best is None or dd<best[0]: best=(dd,k)
            idxs.append(best[1]); j=best[1]
        p=[]
        for a in range(len(ss)):
            p.append(sidx[ss[a]])
            if a+1<len(ss):
                for k in range(idxs[a]+1,idxs[a+1]): p.append([round(pts[k][0]),round(pts[k][1])])
        hop=[max(30,offs[i+1]-offs[i]) for i in range(len(offs)-1)]
        lines.append({'r':r,'s':[sidx[x] for x in ss],'p':p,'hop':hop,'to':[sid2[ss[0]]['stop_name'],sid2[ss[-1]]['stop_name']]})
OUT['lines']=lines
print('lines',len(lines),[ (l['r'],l['to'][1]) for l in lines])
# station routes (weekday daytime service)
sr=collections.defaultdict(set)
for pi in cnt:
    for x in pats[pi][2]: sr[sidx[x]].add(pats[pi][0])
order='1 2 3 4 5 6 6X 7 7X A C E B D F FX M G J Z L N Q R W GS FS H SI'.split()
for i,s in enumerate(st_out): s.append(' '.join(sorted(sr.get(i,()),key=lambda r:order.index(r) if r in order else 99)))
OUT['st']=st_out
xf=set()
for t in json.load(open(S+'transfers.json')):
    a,b=t['from_stop_id'],t['to_stop_id']
    if a!=b and a in sidx and b in sidx: xf.add(tuple(sorted((sidx[a],sidx[b]))))
OUT['xfer']=sorted(xf)
OUT['svcx']={c['date']:c['service_id'] for c in json.load(open(S+'calendar_dates.json')) if c['exception_type']=='1'}
json.dump(OUT,open(os.environ.get('SUBWAY_OUT','subway.json'),'w'),separators=(',',':'))
print('subway timetable bytes',os.path.getsize(os.environ.get('SUBWAY_OUT','subway.json')))
