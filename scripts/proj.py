import json,math,os
# grid projection shared by the data scripts (x = metres east along the streets, z = metres south along the avenues)
D=os.environ.get('GTFS_JSON','/home/claude/nyc/gtfs/gtfs_json/').rstrip('/')+'/subway/'
stops={s['stop_id']:s for s in json.load(open(D+'stops.json'))}
LAT0,LON0=40.752700,-73.977200
KX=math.cos(math.radians(LAT0))*111320.0; KY=110540.0
def en(lat,lon): return ((lon-LON0)*KX,(lat-LAT0)*KY)
def ll(sid): s=stops[sid]; return float(s['stop_lat']),float(s['stop_lon'])
TH=math.radians(29.0)
def grid(lat,lon):
    E,Nn=en(lat,lon); x=E*math.cos(TH)-Nn*math.sin(TH); zu=E*math.sin(TH)+Nn*math.cos(TH); return (x,-zu)
