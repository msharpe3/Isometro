# Adds MTA station info (complex, direction labels, borough, structure, daytime routes) to the subway data
# and drops the bus and Metro-North parts.  usage: python3 add_station_info.py nyc.json stations.json out.json
# stations.json comes from the npm package mta-subway-stations (a JSON copy of the MTA's Stations.csv)
import json,sys
src,stations,out=sys.argv[1:4]
d=json.load(open(src));by={s['GTFS Stop ID']:s for s in json.load(open(stations))}
meta={}
for s in d['sub']['st']:
    m=by.get(s[0])
    if m: meta[s[0]]=[m['Complex ID'],m['North Direction Label'],m['South Direction Label'],m['Borough'],m['Structure'],' '.join(m['Daytime Routes']) if isinstance(m['Daytime Routes'],list) else m['Daytime Routes']]
d['sub']['meta']=meta
json.dump({'v':d['v'],'sub':d['sub']},open(out,'w'),separators=(',',':'))
