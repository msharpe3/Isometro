// ---------- station exits, nearby places and the street view at an exit ----------
// exits: MTA Subway Entrances and Exits 2024 · places: NYC CommonPlace (both bundled in nyc.json)
const EXT={types:['Stairs','Elevator','Escalator','Building entrance','Passage through a building','Station house','Ramp','Stairs and escalator','Stairs and ramp','Underpass','Walkway','Overpass','Stairs, ramp and walkway'],
 short:['Stairs','Elevator','Escalator','Building','Passage','Station house','Ramp','Stairs + escalator','Stairs + ramp','Underpass','Walkway','Overpass','Stairs + ramp']};
const PCAT={2:['School','#6b5bd6'],3:['Culture','#d6338a'],4:['Park','#2f9e44'],7:['Business & hotels','#b5651d'],8:['Government','#5f6b73'],9:['Worship','#8a6d3b'],10:['Health','#e03131'],13:['Landmark','#1f6feb']};
const PW={13:1.25,3:1.15,4:.9,7:.9,10:.95,2:.7,9:.7,8:.6};
let PIDX=null;const PCELL=150;
function buildPlaces(){PIDX=new Map();(NYC.near?NYC.near.poi:[]).forEach((p,i)=>{const k=Math.floor(p[0]/PCELL)+','+Math.floor(p[1]/PCELL);let a=PIDX.get(k);if(!a)PIDX.set(k,a=[]);a.push(i);});}
// places near a point, best first (landmarks and culture float up a little)
function placesNear(x,z,r=250,n=8){const out=[],P=NYC.near?NYC.near.poi:[],c=Math.ceil(r/PCELL),cx=Math.floor(x/PCELL),cz=Math.floor(z/PCELL);
 for(let i=cx-c;i<=cx+c;i++)for(let j=cz-c;j<=cz+c;j++)for(const k of PIDX.get(i+','+j)||[]){const p=P[k],d=Math.hypot(p[0]-x,p[1]-z);if(d<=r)out.push({i:k,x:p[0],z:p[1],n:p[2],c:p[3],d,s:(d+25)/(PW[p[3]]||.6)});}
 out.sort((a,b)=>a.s-b.s);return out.slice(0,n);}
// ---------- naming a spot on the Manhattan grid ----------
const MAV=[[-2011,'11 Av','West End Av',null],[-1731,'10 Av','Amsterdam Av','Amsterdam Av'],[-1451,'9 Av','Columbus Av',null],[-1172,'8 Av','Central Park West','Frederick Douglass Blvd'],[-898,'7 Av',null,'Adam Clayton Powell Jr Blvd'],[-624,'6 Av',null,'Malcolm X Blvd'],[-313.5,'5 Av','5 Av','5 Av'],[-159.5,'Madison Av','Madison Av','Madison Av'],[-5,'Park Av','Park Av','Park Av'],[152.5,'Lexington Av','Lexington Av','Lexington Av'],[306.5,'3 Av','3 Av','3 Av'],[523,'2 Av','2 Av','2 Av'],[751.5,'1 Av','1 Av','1 Av'],[990,null,'York Av',null]];
const stZ=STZ,stN=STN;
let BWY=null;
function broadway(){if(BWY)return BWY;const ids=['112','113','114','115','116','117','118','119','120','121','122','123','124','125','126','127','R17','R18','R19','R20','R21','R22','R23','R24','R25','R26','R27'];
 const pts=ids.map(id=>NYC.sub.st[STIDX[id]]).filter(Boolean).map(s=>[s[2],s[3]]).sort((a,b)=>a[1]-b[1]);return BWY=polyInfo(pts);}
const WIDE=new Set([14,23,34,42,57,72,79,86,96,110,116,125,135,145,155]);
function nextAv(x,dir,zone){let best=null;for(const a of MAV){const nm=a[zone];if(!nm)continue;if((a[0]-x)*dir>20&&(!best||Math.abs(a[0]-x)<Math.abs(best[0]-x)))best=[a[0],nm];}return best?best[1]:null;}
function gridSpot(x,z){
 if(z>stZ(14)+40||z<stZ(155)-40||x<-2300||x>1200)return null;
 const n=stN(z),Z=stZ(n),zone=n<59?1:n<110?2:3;
 let av=null,ad=1e9;for(const a of MAV){const nm=a[zone];if(!nm)continue;const d=Math.abs(x-a[0]);if(d<ad){ad=d;av={x:a[0],n:nm};}}
 const bw=polyProj(broadway(),x,z);if(bw.d<ad&&bw.d<45){const q=polyAt(broadway(),bw.u);av={x:q.x,n:'Broadway'};ad=bw.d;}
 if(!av)return null;
 const ew=x>-315?'E':'W',st=`${ew} ${n} St`,dz=z-Z,dx=x-av.x,sw=WIDE.has(n)?15:9;
 const ns=dz<0?'N':'S',ewc=dx>0?'E':'W';
 if(Math.abs(dz)<sw+16&&ad<24)return{t:`${ns}${ewc} corner of ${st} & ${av.n}`};
 if(Math.abs(dz)<sw+16){const n2=nextAv(av.x,dx>0?1:-1,zone);return{t:`${st}, ${dz<0?'north':'south'} side${n2?`, between ${dx>0?av.n:n2} & ${dx>0?n2:av.n}`:''}`};}
 if(ad<24){const s2=dz<0?n+1:n-1;return{t:`${av.n}, ${dx>0?'east':'west'} side, between ${Math.min(n,s2)} & ${Math.max(n,s2)} Sts`};}
 return{t:`Mid-block off ${st}, near ${av.n}`};}
// compass direction (true north outside Manhattan, the grid's "uptown" inside it)
function compass(dx,dz,grid){let E,N;if(grid){E=dx;N=-dz;}else{const c=Math.cos(29*PI/180),s=Math.sin(29*PI/180);E=dx*c-dz*s;N=-dx*s-dz*c;}
 const a=(Math.atan2(E,N)*180/PI+360)%360;return['North','Northeast','East','Southeast','South','Southwest','West','Northwest'][Math.round(a/45)%8];}
// ---------- exits ----------
let EXITS=null;// complex id -> [{x,z,t,f,sid,cid,i}]
function buildExits(){EXITS={};const ex=NYC.near?NYC.near.ex:{};for(const cid in ex)EXITS[cid]=ex[cid].map((e,i)=>({x:e[0],z:e[1],t:e[2],f:e[3],sid:e[4],cid,i}));}
const cidOf=id=>(NYC.sub.meta[id]||[id])[0];
let CPX=null;
function complexStops(cid){if(!CPX){CPX={};for(const s of NYC.sub.st)(CPX[cidOf(s[0])]=CPX[cidOf(s[0])]||[]).push(s[0]);}return CPX[cid]||[];}
function complexName(cid){const c={};for(const id of complexStops(cid)){const n=NYC.sub.st[STIDX[id]][1];c[n]=(c[n]||0)+1;}return Object.keys(c).sort((a,b)=>c[b]-c[a]||a.length-b.length)[0]||'';}
const grpR=r=>({'6X':'6','7X':'7','FX':'F'})[r]||r;
function stopRoutes(id){const m=NYC.sub.meta[id];const s=NYC.sub.st[STIDX[id]];const g=((s&&s[4])||'').split(' ').filter(Boolean);const sh=g.find(r=>r==='GS'||r==='FS'||r==='H');
 const rs=((m&&m[5])||(s&&s[4])||'').split(' ').filter(Boolean).map(r=>r==='S'?(sh||'GS'):r);return[...new Set(rs.map(grpR))];}
function complexRoutes(cid){const o=[];for(const id of complexStops(cid))for(const r of stopRoutes(id))if(!o.includes(r))o.push(r);return o.sort((a,b)=>SUBORDER.indexOf(a)-SUBORDER.indexOf(b));}
function exitInfo(e){if(e.desc)return e;const s=NYC.sub.st[STIDX[e.sid]]||NYC.sub.st[STIDX[complexStops(e.cid)[0]]];
 const man=(NYC.sub.meta[e.sid]||[])[3]==='M',g=man?gridSpot(e.x,e.z):null;
 const pl=placesNear(e.x,e.z,180,4);e.near=pl;
 const bld=(e.t===3||e.t===4||e.t===5)?placesNear(e.x,e.z,45,4).find(p=>p.c===13||p.c===7||p.c===3):null;
 e.title=g?g.t:`${compass(e.x-s[2],e.z-s[3],man)} side of the station`;
 if(!g&&pl[0]&&pl[0].d<120)e.title+=`, by ${pl[0].n}`;
 e.kind=EXT.types[e.t]||'Entrance';e.short=EXT.short[e.t]||'Entrance';e.bld=bld?bld.n:null;
 e.only=e.f===1?'Entry only':e.f===2?'Exit only':'';e.desc=1;e.rs=stopRoutes(e.sid);e.in3d=IN3D(e.x,e.z);return e;}
function exitsFor(cid,x,z){const a=(EXITS[cid]||[]).map(exitInfo);if(x!=null)a.sort((p,q)=>Math.hypot(p.x-x,p.z-z)-Math.hypot(q.x-x,q.z-z));return a;}
// one row per distinct exit description ("2 entrances" when several share it)
function groupExits(a){const m=new Map();for(const e of a){const k=e.title+'|'+e.t+'|'+e.f+'|'+e.rs.join();const g=m.get(k);if(g)g.n++;else m.set(k,{e,n:1});}return[...m.values()];}
const walkMin=d=>Math.max(1,Math.round(d*1.3/80));
// the detailed 3D Midtown model (about 30th to 61st St)
const IN3D=(x,z)=>x>-1300&&x<shoreX(z)-20&&z>-1440&&z<1030;
// ---------- where an exit sits in the 3D model ----------
// The MTA coordinates are close but not exact, so snap each exit onto the sidewalk beside the nearest street:
// stairs just inside the curb, building entrances against the building line, and clear of the crosswalks.
function sidewalkSpot(e){
 if(e.s3)return e.s3;
 const n=stN(e.z),Z=stZ(n),hl=STW(n)/2,ssw=SSW(n),dz=e.z-Z,sz=Math.sign(dz)||1;
 let av=null,ad=1e9;for(const a of AV){const d=Math.abs(e.x-a[1]);if(d<ad){ad=d;av=a;}}
 const al=av[2]/2,asw=av[4],dx=e.x-av[1],sx=Math.sign(dx)||1;
 const ds=Math.abs(dz)-hl,da=Math.abs(dx)-al;// distance past each building line (negative = in the street)
 const bld=e.t===3||e.t===4||e.t===5;
 let x=e.x,z=e.z,ang;
 if(Math.abs(ds)<=Math.abs(da)){z=Z+sz*(bld?hl-.7:hl-ssw+1.15);ang=PI/2;if(Math.abs(dx)<al+3.2)x=av[1]+sx*(al+3.2);}
 else{x=av[1]+sx*(bld?al-.7:al-asw+1.15);ang=0;if(Math.abs(dz)<hl+3.2)z=Z+sz*(hl+3.2);}
 return e.s3={x,z,ang};}
// ---------- 3D exit markers: green globes on posts, plus a railed stairwell for stair entrances ----------
let EXM=null;
function buildExitMarkers(){
 const list=[];for(const cid in EXITS)for(const e of EXITS[cid])if(IN3D(e.x,e.z))list.push(e);
 const post=new T.CylinderGeometry(.05,.07,2.7,6);post.translate(0,1.35,0);const glb=new T.SphereGeometry(.24,12,8);glb.translate(0,2.85,0);
 const pit=new T.BoxGeometry(1.6,.04,4.4);pit.translate(0,.28,0);const rail=new T.BoxGeometry(.06,.95,4.4);rail.translate(0,.75,0);
 const np=list.length*2,ip=new T.InstancedMesh(post,MAT.dark,np),ig=new T.InstancedMesh(glb,MAT.globe,np),ipit=new T.InstancedMesh(pit,MAT.dark,Math.max(1,list.length)),ir=new T.InstancedMesh(rail,MAT.railG||MAT.dark,Math.max(1,list.length*2));
 const m=new T.Matrix4(),q=new T.Quaternion(),s=new T.Vector3(1,1,1),p=new T.Vector3(),o=new T.Matrix4();let k=0,kr=0,kp=0;
 for(const e of list){const S=sidewalkSpot(e);q.setFromAxisAngle(V(0,1,0),S.ang);
  const bld=e.t===3||e.t===4||e.t===5;
  for(const sd of[-1,1]){p.set(S.x,0,S.z).add(V(sd*(bld?.6:1),0,bld?0:-2.2).applyQuaternion(q));m.compose(p,q,s);ip.setMatrixAt(k,m);ig.setMatrixAt(k,m);k++;}
  if(!bld&&e.t!==1){p.set(S.x,0,S.z);m.compose(p,q,s);ipit.setMatrixAt(kp++,m);for(const sd of[-1,1]){o.makeTranslation(sd*.83,0,0);m.compose(p,q,s).multiply(o);ir.setMatrixAt(kr++,m);}}}
 ip.count=ig.count=k;ipit.count=kp;ir.count=kr;for(const im of[ip,ig,ipit,ir]){im.frustumCulled=false;city.add(im);}
 const ring=new T.Mesh(new T.RingGeometry(2.4,3.2,40),new T.MeshBasicMaterial({color:'#1f6feb',transparent:true,opacity:.9,depthWrite:false}));ring.rotation.x=-PI/2;ring.position.y=.32;ring.visible=false;ring.renderOrder=2;city.add(ring);
 EXM={list,ring};
}
// ---------- street view at an exit ----------
const STLAB=[];let EXLAB=null;
function streetLabels(){EXLAB=addLabel('',null,['street'],'ex');for(let i=0;i<9;i++){const L=addLabel('',null,['street'],'pl');L.avoid=true;STLAB.push(L);}}
function setStreetTarget(e){
 state.exit=e;const pl=placesNear(e.x,e.z,240,9);
 STLAB.forEach((L,i)=>{const p=pl[i];L.p=p?V(p.x,p.c===13?30:12,p.z):null;L.w=0;if(p)L.el.innerHTML=`<i style="background:${(PCAT[p.c]||PCAT[13])[1]}"></i>${esc(p.n)}`;});
 const S=IN3D(e.x,e.z)&&e.t!=null?sidewalkSpot(e):{x:e.x,z:e.z};
 if(EXLAB){EXLAB.p=V(S.x,4.4,S.z);EXLAB.el.innerHTML=(e.rs||[]).slice(0,6).map(r=>rbul(r==='S'?'GS':r)).join('')+esc(e.short||'Station');}
 if(EXM){EXM.ring.position.set(S.x,.32,S.z);EXM.ring.visible=true;}
}
// camera across the street from the exit, looking back at it
function streetPose(e0){
 const e=IN3D(e0.x,e0.z)&&e0.t!=null?sidewalkSpot(e0):e0;
 const n=stN(e.z),Z=stZ(n),dz=e.z-Z,sw=STW(n)/2;let av=null,ad=1e9;for(const a of AV){const d=Math.abs(e.x-a[1]);if(d<ad){ad=d;av=a;}}
 let p;if(Math.abs(dz)<sw+20||!av){const sd=Math.sign(dz)||1;p=[e.x-30,9,Z-sd*(sw-1.5)];}
 else{const sd=Math.sign(e.x-av[1])||1;p=[av[1]-sd*(av[2]/2-1.5),9,e.z+30];}
 return{kind:'orbit',p,l:[e.x,6,e.z],f:54,o:{rmin:14,rmax:260}};}
// ---------- tap a building or a spot in 3D to see what it is ----------
const BCLS={A:'House',B:'Two-family house',C:'Walk-up apartments',D:'Apartment building',E:'Warehouse',F:'Factory',G:'Garage',H:'Hotel',I:'Hospital or health',J:'Theatre',K:'Store',L:'Loft building',M:'Religious building',N:'Institution',O:'Office building',P:'Public assembly or culture',Q:'Park or recreation',R:'Condominium',S:'Homes above stores',T:'Transportation',U:'Utility',V:'Vacant lot',W:'School or college',Y:'Government',Z:'Other'};
const _rc=new T.Raycaster(),_nd=new T.Vector2();
let PICKM=null,PICKLAB=null;
const titleCase=s=>(s||'').toLowerCase().replace(/\b([a-z])/g,c=>c.toUpperCase()).replace(/\b(\d+)(St|Nd|Rd|Th)\b/g,(m,n,x)=>n+x.toLowerCase());
function nearestExit(x,z){let best=null,bd=1e9;for(const cid in EXITS)for(const e of EXITS[cid]){const d=(e.x-x)**2+(e.z-z)**2;if(d<bd){bd=d;best=e;}}return best?{e:exitInfo(best),d:Math.sqrt(bd)}:null;}
function clearPick(){state.pickI=null;if(PICKM)PICKM.visible=false;if(PICKLAB)PICKLAB.p=null;}
function pickAt(px,py){
 const r=cv.getBoundingClientRect();_nd.set((px-r.left)/r.width*2-1,-((py-r.top)/r.height)*2+1);
 _rc.setFromCamera(_nd,camera);
 const hit=_rc.intersectObject(city,true).find(h=>{const o=h.object,m=o.material;if(o.isInstancedMesh||o===PICKM||!o.visible)return false;if(m&&m.transparent&&m.opacity<.5)return false;for(let q=o;q;q=q.parent)if(!q.visible)return false;return true;});
 if(!hit){clearPick();renderSheet();return;}
 const p=hit.point.clone().addScaledVector(_rc.ray.direction,.6),ground=hit.point.y<.45;
 const real=BLD&&!ground?realAt(p.x,p.z):null,lm=ground?-1:inLmkPt(p.x,p.z);
 const I={x:p.x,z:p.z,top:hit.point.y};
 if(real){const b=BLD.b[real.bi],lot=b[2]>=0?BLD.lots[b[2]]:null,nm=b[3]>=0?BLD.names[b[3]]:(real.lm>=0?LMKN[real.lm]:null);
  I.title=nm?(/[a-z]/.test(nm)?nm:titleCase(nm)):(lot&&lot[0]?titleCase(lot[0]):'Building');I.sub=nm&&lot&&lot[0]?titleCase(lot[0]):'';
  const yr=(lot&&lot[2])||b[1];I.facts=[lot&&lot[1]?lot[1]+' floors':null,Math.round(real.h*3.28084).toLocaleString()+' ft tall',yr?'Built '+yr:null,lot&&lot[3]?BCLS[lot[3][0]]:null].filter(Boolean);
  I.real=real;I.top=real.h;I.places=placesNear(real.cx,real.cz,90,12).filter(q=>realAt(q.x,q.z)===real).slice(0,5);}
 else if(lm>=0){I.title=LMKN[lm];I.sub='Landmark';I.facts=[];I.lmBox=LMK[lm];I.places=placesNear(p.x,p.z,40,4);}
 else if(!ground){I.title='Building';I.sub=BLD?'':'Real building details come with the city building data';I.facts=[];I.places=placesNear(p.x,p.z,35,4);}
 else{const gsp=gridSpot(p.x,p.z);I.title=gsp?gsp.t.replace(/^([NS][EW]) corner of/,'$1 corner,'):'Street';I.sub='Street level';I.facts=[];I.places=placesNear(p.x,p.z,60,4);I.ground=1;}
 I.exit=nearestExit(p.x,p.z);
 state.pickI=I;showPick(I);renderSheet();
}
function showPick(I){
 if(!PICKLAB)PICKLAB=addLabel('',null,['home','street'],'pk');
 PICKLAB.p=V(I.real?I.real.cx:I.x,(I.real?I.real.h:I.top)+3,I.real?I.real.cz:I.z);PICKLAB.el.textContent=I.title;
 if(PICKM){PICKM.geometry.dispose();city.remove(PICKM);PICKM=null;}
 let geo=null;
 if(I.real){const s=new T.Shape(I.real.pts.map(q=>new T.Vector2(q[0],-q[1])));geo=new T.ExtrudeGeometry(s,{depth:I.real.h+.6,bevelEnabled:false});geo.rotateX(-PI/2);}
 else if(I.lmBox){const[a,b,c,d]=I.lmBox;geo=new T.BoxGeometry(b-a,2,d-c);geo.translate((a+b)/2,1,(c+d)/2);}
 else{geo=new T.RingGeometry(3,4.2,32);geo.rotateX(-PI/2);geo.translate(I.x,.35,I.z);}
 PICKM=new T.Mesh(geo,new T.MeshBasicMaterial({color:'#1f6feb',transparent:true,opacity:I.real?.28:.6,depthWrite:false,side:T.DoubleSide}));PICKM.renderOrder=3;city.add(PICKM);
}
