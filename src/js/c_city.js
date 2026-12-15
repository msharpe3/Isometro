// ---------- Midtown Manhattan around Grand Central (grid metres: x east along streets, z south along avenues) ----------
const city=new T.Group();scene.add(city);
const deco=new T.Group();scene.add(deco);
// avenues: [name, centre x, building line to building line, traffic direction, sidewalk width]
const AV=[['8 Av',-1172,30,'N',4.6],['7 Av',-898,30,'S',4.6],['6 Av',-624,30,'N',4.6],['5 Av',-313.5,30,'S',5.2],['Madison Av',-159.5,24,'N',4],['Park Av',-5,43,'B',4.6],['Lexington Av',152.5,23,'S',3.8],['3 Av',306.5,30,'N',4.6],['2 Av',523,30,'S',4.6],['1 Av',751.5,30,'N',4.6]];
// street centrelines measured from the city's building footprints (real blocks aren't all the same length)
const STC={30:1031.6,31:952.2,32:875.2,33:796.2,34:712.8,35:627.8,36:550.3,37:471.4,38:393.9,39:315.4,40:237.4,41:159.0,42:74.5,43:-10.5,44:-89.9,45:-168.4,46:-248.4,47:-326.9,48:-406.3,49:-484.8,50:-565.3,51:-643.7,52:-723.2,53:-802.2,54:-881.6,55:-960.1,56:-1040.1,57:-1124.5,58:-1210.5,59:-1290.0,60:-1369.0,61:-1448.4};
const STZ=n=>STC[n]!=null?STC[n]:76-(n-42)*80.47+(n<30?-10:4.5);
function STN(z){const n0=Math.round(42-(z-76)/80.47);let best=n0,bd=1e9;for(let k=n0-2;k<=n0+2;k++){const d=Math.abs(STZ(k)-z);if(d<bd){bd=d;best=k;}}return best;}
const STW=n=>(n===34||n===42||n===57)?30:18;// building line to building line
const SSW=n=>STW(n)>20?6:4.3;// sidewalk on each side
const SCURB=n=>STW(n)/2-SSW(n);// centreline to curb
const ST0=30,ST1=61,XW=-1320,WAV=[-1451,-1731,-2011];
const SHORE=[[1300,985],[1005,991],[749,968],[354,958],[-40,1018],[-533,1006],[-804,1035],[-1227,1070],[-1402,1090],[-1800,1112]];
const QSHORE=[[1300,2150],[670,2030],[223,1878],[-106,1764],[-728,1930],[-1615,2161],[-1800,2200]];
const RIW=[[-499,1401],[-700,1336],[-1000,1296],[-1427,1253],[-1800,1222]],RIE=[[-499,1401],[-700,1500],[-1000,1522],[-1427,1492],[-1800,1466]];
function interpZ(tab,z){for(let i=0;i<tab.length-1;i++){const[a,xa]=tab[i],[b,xb]=tab[i+1];if(z<=a&&z>=b)return lerp(xa,xb,(a-z)/(a-b));}return z>tab[0][0]?tab[0][1]:tab[tab.length-1][1];}
const shoreX=z=>interpZ(SHORE,z),qShoreX=z=>interpZ(QSHORE,z);
// Broadway's centreline, traced from the gap it leaves between the real buildings
const BWAY=[[-490,1110],[-529,1000],[-550,930],[-580,860],[-678,610],[-709,530],[-738,450],[-762,370],[-804,220],[-816,170],[-838,100],[-862,10],[-935,-300],[-951,-380],[-968,-460],[-972,-540],[-977,-620],[-980,-700],[-982,-740],[-1042,-840],[-1066,-930],[-1102,-1000],[-1113,-1230],[-1230,-1390],[-1260,-1500]];
function bwX(z){return interpZ(BWAY.map(([x,zz])=>[zz,x]),z);}
const YOU=V(40,0.3,86.6),GCP=V(-5,0,-35);
const STAIR={x0:62,x1:75,z0:85.5,z1:87.6,zc:86.55};
const PADS={e34:V(1016,.6,752)};
// buildings between the iso camera (south-east, looking north-west) and you fade out on the home view
const inFade=(x,z)=>{const s=((x-YOU.x)+(z-YOU.z))*.7071,l=((x-YOU.x)-(z-YOU.z))*.7071;return s>-6&&s<380&&Math.abs(l)<90;};
const inPark=(x0,x1,z0,z1)=>x0>-1190&&x1<-300&&z1<-1285;
const DET=(x,z)=>Math.hypot(x-20,z-40)<720;
let G;
const TREES=[],LAMPS=[],ROOFS=[],SIG=[],HYD=[],TRASH=[],BILL=[];
const GHOST=[],FADEM=[];
// landmark footprints (lots touching these are not generated)
// names of the modelled landmarks, in LMK order
const LMKN=['Grand Central Terminal','MetLife Building','One Vanderbilt','Grand Hyatt New York','Chrysler Building','Chanin Building','Empire State Building','New York Public Library','Bryant Park','Bank of America Tower','30 Rockefeller Plaza',"St. Patrick's Cathedral",'Citigroup Center','United Nations Headquarters','One Times Square'];
const LMK=[[-82,78,-130,60],[-48,52,-240,-168],[-150,-86,0,62],[78,146,0,62],[166,230,0,62],[94,146,90,152],[-456,-330,726,795],[-422,-332,96,224],[-612,-420,88,230],[-746,-640,0,62],[-565,-468,-582,-518],[-305,-176,-642,-574],[170,244,-888,-818],[782,1100,-430,64],[-892,-858,14,62]];
const inLmk=(x0,x1,z0,z1)=>LMK.some(([a,b,c,d])=>x1>a&&x0<b&&z1>c&&z0<d);
// with the real building data only these keep a hand-built model (Grand Central, Chrysler, Empire State)
const LMKEEP=new Set([0,4,6]);
function realLandmarks(){LMK[0]=[-52,44,-64,60];LMK[6]=[-462,-329,726,789];}
function tsqZone(x,z){return z>-335&&z<70&&x>Math.min(-913,bwX(z)-14)&&x<Math.max(-883,bwX(z)+14)&&!(z>14&&x>-892&&x<-858);}

function hFor(x,z,ave,fr){
 const core=Math.exp(-((x+250)**2+(z+250)**2)/(2*700*700));
 let h;
 if(ave){h=R(40,120)+core*R(20,140)+(rnd()<.12?R(60,160):0);if(Math.abs(x+5)<60||Math.abs(x+624)<60)h+=R(20,90);}
 else h=R(16,48)+core*R(0,50)+(rnd()<.1?R(30,90):0);
 if(x>560)h*=.75;if(x<-900)h*=.8;
 if(z>-340&&z<90&&x>-980&&x<-760)h=Math.max(h,R(90,200));
 if(fr)h=Math.min(h,R(60,150));
 return h;
}
function styleFor(h,x){if(h>110)return rnd()<.5?2:(rnd()<.6?3:4);if(x>520&&rnd()<.6)return pick([0,5,5,0]);if(h>55)return pick([1,4,5,2,0,1]);return pick([0,0,1,1,5,4]);}
function slab(g,x0,x1,z0,z1,h,s,hole){
 if(!hole)aq(g,'y',h,1,x0,x1,z0,z1,s);
 else{const[a,b,c,d]=hole;aq(g,'y',h,1,x0,x1,z0,c,s);aq(g,'y',h,1,x0,x1,d,z1,s);aq(g,'y',h,1,x0,a,c,d,s);aq(g,'y',h,1,b,x1,c,d,s);}
 aq(g,'z',z1,1,x0,x1,0,h,s);aq(g,'z',z0,-1,x0,x1,0,h,s);aq(g,'x',x1,1,z0,z1,0,h,s);aq(g,'x',x0,-1,z0,z1,0,h,s);
}
function tower(x0,x1,z0,z1,h,si,det,gs){
 gs=gs||G;const y=.25,su=25.6,sv=27.2,uo=Math.floor(rnd()*8)/8,vo=Math.floor(rnd()*8)/8;
 let base=y;
 if(det&&h>10){sides(gs.store,x0,x1,y,y+4.6,z0,z1,25.6,4.6,uo,0);base=y+4.6;}
 const w=Math.min(x1-x0,z1-z0),tiers=h>90&&w>24?3:(h>40&&w>18&&rnd()<.55?2:1);const fr=tiers===1?[1]:tiers===2?[.6,1]:[.35,.7,1];
 let X0=x0,X1=x1,Z0=z0,Z1=z1,b=base;const top=y+h;
 for(let t=0;t<tiers;t++){
  const yt=t===tiers-1?top:base+(top-base)*fr[t];
  sides(gs.fac[si],X0,X1,b,yt,Z0,Z1,su,sv,uo,vo+(b-base)/sv);
  aq(gs.roof,'y',yt,1,X0,X1,Z0,Z1,8);
  if(det)ROOFS.push([X0,X1,Z0,Z1,yt,si,t===tiers-1,h]);
  b=yt;const ix=(X1-X0)*R(.08,.18),iz=(Z1-Z0)*R(.08,.18);X0+=ix;X1-=ix;Z0+=iz;Z1-=iz;
 }
}
function lot(x0,x1,z0,z1,ave,det){
 if(x1-x0<6||z1-z0<6)return;
 if(inLmk(x0,x1,z0,z1))return;
 const cx=(x0+x1)/2,cz=(z0+z1)/2;
 for(const z of[z0,cz,z1])if(x1>bwX(z)-15&&x0<bwX(z)+15)return;
 if(tsqZone(cx,cz))return;
 const fd=inFade(cx,cz),h=hFor(cx,cz,ave,fd),si=styleFor(h,cx);
 tower(x0,x1,z0,z1,h,si,det,fd?G.F:G);
 if(cz>-335&&cz<75&&cx>-980&&cx<-770&&h>40){const face=cx<bwX(cz)?1:-1,fx=face>0?x1+.25:x0-.25;const w=(z1-z0)*.86;if(w>8)BILL.push([fx,R(10,18),cz,w,R(16,34),face]);}
}
// a block from curb to curb; ins = sidewalk widths [west, east, north, south] (buildings start at the building line)
function block(x0,x1,z0,z1,ins=[4.5,4.5,4.5,4.5]){
 const cx=(x0+x1)/2,cz=(z0+z1)/2,det=DET(cx,cz);
 const hole=(STAIR.x0>x0&&STAIR.x1<x1&&STAIR.z0>z0&&STAIR.z1<z1)?[STAIR.x0+.2,STAIR.x1-.2,STAIR.z0+.2,STAIR.z1-.2]:null;
 slab(G.walk,x0,x1,z0,z1,.25,4,hole);
 if(det)furniture(x0,x1,z0,z1);
 if(BLD&&inReal(cx,cz))return;// real buildings go here instead (buildReal)
 const bx0=x0+ins[0],bx1=x1-ins[1],bz0=z0+ins[2],bz1=z1-ins[3];if(bx1-bx0<8||bz1-bz0<8)return;
 const L=bx1-bx0,gp=.4;
 let aw0=Math.min(L/2,R(22,40)),aw1=Math.min(L/2-1,R(22,40));
 if(L<70){aw0=L/2;aw1=L/2;}
 const zm=(bz0+bz1)/2+R(-6,6);
 const ends=(a,b)=>{if(rnd()<.5)lot(a,b,bz0,bz1,1,det);else{lot(a,b,bz0,zm-gp,1,det);lot(a,b,zm+gp,bz1,1,det);}};
 ends(bx0,bx0+aw0-gp);ends(bx1-aw1+gp,bx1);
 const m0=bx0+aw0,m1=bx1-aw1;if(m1-m0<6)return;
 if(rnd()<.14&&m1-m0>30){lot(m0,m1,bz0,bz1,1,det);return;}
 for(const[za,zb]of[[bz0,zm-gp],[zm+gp,bz1]]){let x=m0;while(x<m1-4){const w=det?R(11,30):R(22,55);const xe=Math.min(m1,x+w);lot(x,xe-gp,za,zb,0,det);x=xe;}}
}
function blocked(x,z){return(x>STAIR.x0-3&&x<STAIR.x1+3&&z>STAIR.z0-3&&z<STAIR.z1+3)||Math.hypot(x-YOU.x,z-YOU.z)<4||busStopZone(x,z);}
function busStopZone(x,z){return(x>20&&x<48&&z>82.5&&z<90)||(x>-6&&x<22&&z>59&&z<67);}
function furniture(x0,x1,z0,z1){
 const E=[['x',z0+1.7,x0,x1,0,-1],['x',z1-1.7,x0,x1,0,1],['z',x0+1.7,z0,z1,-1,0],['z',x1-1.7,z0,z1,1,0]];
 for(const[ax,f,a0,a1,nx,nz]of E){
  if(ax==='x')for(let a=a0+8;a<a1-7;a+=9.5){const x=a,z=f;if(!blocked(x,z)&&rnd()<.85)TREES.push([x,z,R(.85,1.15)]);}
  for(const a of[a0+4.5,a1-4.5]){const x=(ax==='x'?a:f)+nx*.9,z=(ax==='x'?f:a)+nz*.9;if(!blocked(x,z))LAMPS.push([x,z,Math.atan2(-nz,nx)]);}
 }
 if(Math.hypot((x0+x1)/2-20,(z0+z1)/2-40)<520){const h=[x0+3.4,z0+.75],tr=[x1-3.6,z1-.9],tr2=[x0+.9,z1-3.8];if(!blocked(...h))HYD.push(h);if(!blocked(...tr))TRASH.push(tr);if(!blocked(...tr2))TRASH.push(tr2);}
}
// ---------- streets ----------
function avAt(i){return AV[i];}
function buildGrid(){
 // blocks between avenues, curb to curb (the sidewalks are part of each block)
 const cols=[];let prevE=XW,prevS=4;
 for(let i=0;i<AV.length;i++){const[,x,w,,sw]=AV[i];cols.push([prevE,x-w/2+sw,prevS,sw]);prevE=x+w/2-sw;prevS=sw;}
 cols.push([prevE,null,prevS,4]);
 for(let n=ST0;n<ST1;n++){const za=STZ(n+1)+SCURB(n+1),zb=STZ(n)-SCURB(n),ins=[0,0,SSW(n+1),SSW(n)];
  for(const[a,b0,sw0,sw1]of cols){const b=b0==null?shoreX((za+zb)/2)-34:b0;if(b-a<14)continue;ins[0]=sw0;ins[1]=sw1;
   if(b0==null&&za<64&&zb>-430){slab(G.grass,a,b,za,zb,.25,8);continue;}
   if(inPark(a,b,za,zb)){slab(G.grass,a,b,za,zb,.25,8);continue;}
   if(a<-600&&b>-420&&za>80&&zb<240){slab(G.walk,a,b,za,zb,.25,4);continue;}// Bryant Park (below)
   block(a,b,za,zb,ins.slice());}}
 // Bryant Park lawn and the library terrace (inside the building lines of 6 Av, 40 and 42 Sts)
 const bpE=BLD?-441:-420;slab(G.grass,-609,bpE,STZ(42)+15,STZ(40)-9,.28,8);
 for(let i=0;i<24;i++)TREES.push([R(-606,bpE-4),R(93,103),R(1,1.3)],[R(-606,bpE-4),R(214,225),R(1,1.3)]);for(let i=0;i<14;i++)TREES.push([R(-606,-596),R(105,214),R(1,1.3)]);
 for(let i=0;i<30;i++){const x=R(800,shoreX(-200)-40),z=R(-420,50);if(!(x>830&&x<875&&z>-100&&z<6)&&!(x>840&&x<935&&z>-215&&z<-125))TREES.push([x,z,R(1,1.4)]);}
 slab(G.plaza,BLD?-50:-82,BLD?42:78,-130,STZ(42)-15,.26,6);
 // roads
 const R0=G.road;
 for(const[,x,w]of AV){const segs=Math.abs(x+5)<1?[[60,1900],[-2950,-130]]:(x>-1000&&x<-500)?[[-1301,1900]]:[[-2950,1900]];for(const[a,b]of segs)aq(R0,'y',0,1,x-w/2,x+w/2,a,b,10);}
 for(const x of WAV)aq(R0,'y',0,1,x-15,x+15,-2950,1900,10);
 aq(R0,'y',0,1,-88,-76,-130,62,10);
 for(let n=20;n<=79;n++){const z=STZ(n),w=STW(n);if(n>=60){aq(R0,'y',0,1,-2190,-1186,z-w/2,z+w/2,10);aq(R0,'y',0,1,-300,shoreX(z)-30,z-w/2,z+w/2,10);}else aq(R0,'y',0,1,-2190,shoreX(z)-30,z-w/2,z+w/2,10);}
 // FDR drive along the shore
 for(let z=1300;z>-1800;z-=50){const xa=shoreX(z)-30,xb=shoreX(z-50)-30;aq(R0,'y',.01,1,Math.min(xa,xb),Math.max(xa,xb)+24,z-50,z,10);}
 // Broadway (diagonal)
 for(let i=0;i<BWAY.length-1;i++){const[xa,za]=BWAY[i],[xb,zb]=BWAY[i+1];const dx=xb-xa,dz=zb-za,l=Math.hypot(dx,dz),nx=-dz/l*10.5,nz=dx/l*10.5,y=.27;
  G.bway.quad([[xa-nx,y,za-nz],[xa+nx,y,za+nz],[xb+nx,y,zb+nz],[xb-nx,y,zb-nz]],[[0,0],[2.5,0],[2.5,l/10],[0,l/10]],[0,1,0]);}
 // Times Square pedestrian plaza between 43rd and 47th
 for(let z=70;z>-335;z-=10){const a=Math.min(-883,bwX(z)-12),b=Math.max(-913,bwX(z)+12);if(z<14||z>62)aq(G.plaza,'y',.29,1,Math.min(a,-913),Math.max(b,-883),z-10,z,6);}
 box(G.tkts,-905,-890,.25,3.2,-318,-300,1);
 // markings near Grand Central (lanes, crosswalks in line with the sidewalks, signals at the corners)
 const W=G.white,Y=G.yellow,y=.03;
 for(let i=0;i<AV.length;i++){const[,X,w,dir,sw]=AV[i];if(Math.abs(X-20)>760)continue;const hc=w/2-sw;
  for(let n=ST0+2;n<ST1-2;n++){const za=STZ(n+1)+STW(n+1)/2+1,zb=STZ(n)-STW(n)/2-1;if(Math.abs(za-40)>760)continue;if(Math.abs(X+5)<1&&za<60&&zb>-130)continue;
   if(dir==='B'){aq(G.grass,'y',.4,1,X-3,X+3,za,zb,8);box(G.walk,X-3.4,X+3.4,0,.4,za,zb,4,false);}
   else for(let o=-hc+3.4;o<hc-1;o+=3.4)for(let z=za+1;z<zb-2;z+=9)aq(W,'y',y,1,X+o-.08,X+o+.08,z,Math.min(z+3,zb),1);}}
 for(let n=ST0+2;n<ST1-2;n++){const Z=STZ(n),w=STW(n)-2*SSW(n);if(Math.abs(Z-40)>760)continue;
  for(let i=0;i<AV.length-1;i++){const xa=AV[i][1]+AV[i][2]/2+1,xb=AV[i+1][1]-AV[i+1][2]/2-1;if(Math.abs(xa-20)>780)continue;
   if(w>14){aq(Y,'y',y,1,xa,xb,Z-.34,Z-.2,1);aq(Y,'y',y,1,xa,xb,Z+.2,Z+.34,1);for(const o of[-w/4,w/4])for(let x=xa+1;x<xb-2;x+=9)aq(W,'y',y,1,x,Math.min(x+3,xb),Z+o-.08,Z+o+.08,1);}
   else for(let x=xa+1;x<xb-2;x+=9)aq(W,'y',y,1,x,Math.min(x+3,xb),Z-.08,Z+.08,1);}}
 for(const[,X,w,,sw]of AV)for(let n=ST0+2;n<ST1-2;n++){const Z=STZ(n),ssw=SSW(n),hj=STW(n)/2,hk=w/2,cj=hj-ssw,ck=hk-sw;if(Math.hypot(X-20,Z-40)>760)continue;
  for(const s of[-1,1]){const zc=Z+s*(hj-ssw/2);for(let x=X-ck+.6;x<X+ck-.6;x+=1.25)aq(W,'y',y,1,x,x+.6,zc-1.4,zc+1.4,1);}
  for(const s of[-1,1]){const xc=X+s*(hk-sw/2);for(let z=Z-cj+.6;z<Z+cj-.6;z+=1.25)aq(W,'y',y,1,xc-1.4,xc+1.4,z,z+.6,1);}
  if(Math.hypot(X-20,Z-40)<520)SIG.push([X+ck+.9,Z-cj-.9]);}
 // far ground
 aq(G.far,'y',-.02,1,-4200,-3300,-3600,3600,24);aq(G.grassE,'y',.25,1,2700,3600,-3600,3600,16);
 for(let z=3600;z>-3600;z-=50){const a=shoreX(z),b=shoreX(z-50);G.far.quad([[-2200,-.06,z],[Math.max(a,b)-30,-.06,z],[Math.max(a,b)-30,-.06,z-50],[-2200,-.06,z-50]],[[-2200/24,z/24],[a/24,z/24],[a/24,(z-50)/24],[-2200/24,(z-50)/24]],[0,1,0]);}
}
function strips(g,fx,z0,z1,step,fx2){for(let z=z0;z>z1;z-=step){const a=fx(z),b=fx(z-step),c=fx2(z),d=fx2(z-step);g.quad([[a,.25,z],[c,.25,z],[d,.25,z-step],[b,.25,z-step]],[[a/8,z/8],[c/8,z/8],[d/8,(z-step)/8],[b/8,(z-step)/8]],[0,1,0]);}}
function buildWater(){
 const wn2=TX.wn.clone();wn2.needsUpdate=true;wn2.repeat.set(30,88);TX.wn2=wn2;MAT.water.normalMap=wn2;MAT.water.normalScale.set(.28,.28);
 const w=new T.Mesh(new T.PlaneGeometry(1900,5600),MAT.water);w.rotation.x=-PI/2;w.position.set(1880,-1.1,-250);w.receiveShadow=true;city.add(w);
 // Manhattan esplanade + river wall
 strips(G.walk,z=>shoreX(z)-6,1300,-1800,50,z=>shoreX(z));
 for(let z=1300;z>-1800;z-=50){const a=shoreX(z),b=shoreX(z-50);G.conc.quad([[a,-1.4,z],[b,-1.4,z-50],[b,.25,z-50],[a,.25,z]],[[0,0],[1,0],[1,.4],[0,.4]],[1,0,0]);}
 // Queens shore
 strips(G.grassE,z=>qShoreX(z),1300,-1800,50,()=>2700);
 // Roosevelt Island
 const riw=z=>interpZ(RIW,z),rie=z=>interpZ(RIE,z);
 strips(G.grass,riw,-499,-1800,40,rie);
 // E 34 St heliport pier
 box(G.conc,968,1046,-1.3,.5,722,782,4);
 const pad=new T.Mesh(new T.CircleGeometry(11,40),MAT.helipad);pad.rotation.x=-PI/2;pad.position.set(1016,.52,752);pad.receiveShadow=true;city.add(pad);
 // Queens & Roosevelt Island buildings
 seed=8181;
 for(let z=1200;z>-1750;z-=R(45,70))for(let x=qShoreX(z)+R(20,60);x<2650;x+=R(40,90)){const w=R(22,46),d=R(22,40),near=Math.abs(z+50)<450&&x<qShoreX(z)+380;const h=near?R(60,200):R(10,40);tower(x,x+w,z-d,z,h,near?pick([2,3,4,5]):pick([4,0,1]),false);}
 for(let z=-560;z>-1750;z-=R(70,110)){const a=riw(z)+20,b=rie(z)-20;if(b-a>30)tower(a+8,a+38,z-40,z,R(30,70),pick([0,5,4]),false);}
}
// ---------- landmarks ----------
function wmat(si,rep=1){const m=STY[si].mat.clone();m.map=STY[si].mat.map.clone();m.map.repeat.set(1/25.6*rep,1/27.2*rep);m.map.needsUpdate=true;m.emissiveMap=STY[si].mat.emissiveMap.clone();m.emissiveMap.repeat.copy(m.map.repeat);m.emissiveMap.needsUpdate=true;STY[si].clones=(STY[si].clones||[]).concat(m);GHOST.push(m);return m;}
function poly(pts,h0,h1,mat,parent=city){const s=new T.Shape(pts.map(([x,z])=>new T.Vector2(x,-z)));const g=new T.ExtrudeGeometry(s,{depth:h1-h0,bevelEnabled:false});g.rotateX(-PI/2);g.translate(0,h0,0);const m=new T.Mesh(g,mat);m.castShadow=m.receiveShadow=true;parent.add(m);return m;}
const oct=(x0,x1,z0,z1,c)=>[[x0+c,z0],[x1-c,z0],[x1,z0+c],[x1,z1-c],[x1-c,z1],[x0+c,z1],[x0,z1-c],[x0,z0+c]];
function tiers(x0,x1,z0,z1,list,mat,ch=0){let b=.25;for(const[h,ins]of list){poly(oct(x0+ins,x1-ins,z0+ins,z1-ins,ch),b,h,mat);b=h;}return b;}
function frustum(cx,cz,r0,r1,y0,y1,mat){const g=new T.CylinderGeometry(r1,r0,y1-y0,4,1);g.rotateY(PI/4);const m=new T.Mesh(g,mat);m.position.set(cx,(y0+y1)/2,cz);m.castShadow=true;city.add(m);return m;}
function buildLandmarks(){
 const lime=wmat(1),glass=wmat(2),dark=wmat(3),conc=wmat(4),white=wmat(5);
 // Grand Central Terminal
 const gcf=canv(512,256,g=>{g.fillStyle='#d8cdb4';g.fillRect(0,0,512,256);g.fillStyle='#c7bba0';for(let x=0;x<512;x+=64)g.fillRect(x+26,30,12,226);
  g.fillStyle='#2a3440';for(let x=0;x<512;x+=64){g.beginPath();g.moveTo(x+6,240);g.lineTo(x+6,120);g.arc(x+20,120,14,PI,0);g.lineTo(x+34,240);g.fill();g.beginPath();g.moveTo(x+42,240);g.lineTo(x+42,120);g.arc(x+50,120,8,PI,0);g.lineTo(x+58,240);g.fill();}
  g.fillStyle='#b9ad92';g.fillRect(0,0,512,22);g.fillRect(0,90,512,8);});
 const gcfE=canv(512,256,g=>{g.fillStyle='#000';g.fillRect(0,0,512,256);g.fillStyle='rgba(255,214,150,.9)';for(let x=0;x<512;x+=64){g.fillRect(x+7,108,26,130);g.fillRect(x+43,114,14,124);}});
 const front=canv(512,256,g=>{g.fillStyle='#d8cdb4';g.fillRect(0,0,512,256);g.fillStyle='#c4b89c';for(const x of[60,150,330,420])g.fillRect(x,40,22,216);for(const x of[104,284,452])g.fillRect(x,40,14,216);
  g.fillStyle='#24303c';for(const cx of[160,256,352]){g.beginPath();g.moveTo(cx-40,250);g.lineTo(cx-40,110);g.arc(cx,110,40,PI,0);g.lineTo(cx+40,250);g.fill();g.strokeStyle='#5d6873';g.lineWidth=3;for(let i=1;i<4;i++){g.beginPath();g.moveTo(cx-40+i*20,250);g.lineTo(cx-40+i*20,90);g.stroke();}}
  g.fillStyle='#cdbf9f';g.fillRect(0,0,512,36);g.fillStyle='#8c7a52';g.beginPath();g.arc(256,26,22,0,7);g.fill();g.fillStyle='#efe6cc';g.beginPath();g.arc(256,26,15,0,7);g.fill();g.fillStyle='#4d4630';g.fillRect(255,14,2,13);g.fillRect(256,25,9,2);
  g.fillStyle='#b5a684';g.fillRect(180,0,152,14);});
 const frontE=canv(512,256,g=>{g.fillStyle='#000';g.fillRect(0,0,512,256);g.fillStyle='rgba(255,215,150,.95)';for(const cx of[160,256,352]){g.beginPath();g.moveTo(cx-38,248);g.lineTo(cx-38,110);g.arc(cx,110,38,PI,0);g.lineTo(cx+38,248);g.fill();}g.fillStyle='#fff6d8';g.beginPath();g.arc(256,26,15,0,7);g.fill();});
 const gm=std({map:tex(gcf),emissiveMap:tex(gcfE),emissive:'#ffffff',emissiveIntensity:0,roughness:.85});gm.map.repeat.set(4,1);gm.emissiveMap.repeat.set(4,1);
 const fm=std({map:tex(front),emissiveMap:tex(frontE),emissive:'#ffffff',emissiveIntensity:0,roughness:.85});
 const roofC=std({color:'#5f9e8a',roughness:.55,metalness:.35});MAT.copper=roofC;GHOST.push(gm,fm,roofC);
 // with the real building data, the terminal is fitted to its real outline (Vanderbilt Av to Depew Pl, 42 St northwards)
 const RL=!!BLD,[g0,g1,g2,g3]=RL?[-50,42,-62,59.4]:[-76,72,-78,59],gcx=(g0+g1)/2;
 const gc=new T.Mesh(new T.BoxGeometry(g1-g0,30,g3-g2),[gm,gm,MAT.roof,MAT.roof,fm,gm]);gc.position.set(gcx,15.25,(g2+g3)/2);gc.castShadow=gc.receiveShadow=true;city.add(gc);
 const hx0=RL?g0+8:g0+25,hx1=RL?g1-8:g1-23,hz0=g2+(RL?8:18),hz1=g3-(RL?37:35),hw=(hx1-hx0)/2,hd=(hz1-hz0)/2,hc=V((hx0+hx1)/2,0,(hz0+hz1)/2);
 const hall=new T.Mesh(new T.BoxGeometry(hx1-hx0,10,hz1-hz0),[gm,gm,MAT.roof,MAT.roof,gm,gm]);hall.position.set(hc.x,35.25,hc.z);hall.castShadow=true;city.add(hall);
 const hrm=new T.Mesh(new T.CylinderGeometry(hd*Math.SQRT2*.47,hd*Math.SQRT2,10,4,1).rotateY(PI/4),roofC);hrm.scale.set(hw/hd,1,1);hrm.position.set(hc.x,45.25,hc.z);hrm.castShadow=true;city.add(hrm);
 const statue=new T.Mesh(new T.BoxGeometry(30,9,3),MAT.copper);statue.position.set(gcx,34.5,g3-1);city.add(statue);
 MAT.gcm=[gm,fm];
 let b;
 if(!RL){// (with the real data these are drawn from it instead)
 // MetLife & Helmsley over Park Ave
 poly([[-48,-128],[52,-128],[52,-82],[-48,-82]],.25,32,conc);
 const ml=poly(oct(-46,50,-124,-86,12),32,246,conc);
 poly([[-45,-237],[-12,-237],[-12,-175],[-45,-175]],.25,14,lime);poly([[12,-237],[45,-237],[45,-175],[12,-175]],.25,14,lime);
 poly([[-45,-237],[45,-237],[45,-175],[-45,-175]],14,118,lime);poly([[-22,-226],[22,-226],[22,-186],[-22,-186]],118,148,lime);
 frustum(0,-206,26,6,148,166,MAT.copper);frustum(0,-206,4,.5,166,174,MAT.copper);
 // One Vanderbilt (tapered), Grand Hyatt, Chrysler
 b=tiers(-148,-88,2,60,[[60,0],[210,3],[320,8],[390,14]],glass,7);
 const sp=new T.Mesh(new T.CylinderGeometry(.6,2.4,37,8),MAT.steel);sp.position.set(-118,b+18.5,31);city.add(sp);
 poly([[80,2],[146,2],[146,60],[80,60]],.25,108,dark);}
 const ch=std({color:'#d9dde0',metalness:.85,roughness:.22,emissive:'#fff2cc',emissiveIntensity:0});MAT.chrysler=ch;GHOST.push(ch);
 const crownT=canv(256,256,g=>{g.fillStyle='#c9ced2';g.fillRect(0,0,256,256);g.fillStyle='#2a3036';for(let i=0;i<4;i++){const x=i*64+32;g.beginPath();g.moveTo(x-22,256);g.lineTo(x,150);g.lineTo(x+22,256);g.fill();}g.strokeStyle='#e9edf0';g.lineWidth=6;for(let i=0;i<4;i++){g.beginPath();g.arc(i*64+32,256,30,PI,0);g.stroke();}});
 const crownE=canv(256,256,g=>{g.fillStyle='#000';g.fillRect(0,0,256,256);g.fillStyle='#fff6dc';for(let i=0;i<4;i++){const x=i*64+32;g.beginPath();g.moveTo(x-16,248);g.lineTo(x,168);g.lineTo(x+16,248);g.fill();}});
 const cm=std({map:tex(crownT),emissiveMap:tex(crownE),emissive:'#ffffff',emissiveIntensity:0,metalness:.8,roughness:.25});MAT.crown=cm;GHOST.push(cm);
 tiers(168,228,2,60,[[62,0],[180,8],[232,14]],white,3);
 let r=17,yy=232;for(let i=0;i<6;i++){const r2=r*.82,y2=yy+7.5;frustum(198,31,r,r2,yy,y2,cm);r=r2;yy=y2;}
 const csp=new T.Mesh(new T.ConeGeometry(1.3,44,8),ch);csp.position.set(198,yy+22,31);city.add(csp);
 // Chanin (fades in the iso view), Empire State Building, NYPL, Bank of America Tower, 30 Rock, St Patrick's, Citigroup, UN
 if(!RL)tower(96,143,92,150,190,1,false,G.F);
 // Empire State Building (on its real lot between 33 and 34 Sts when the real data is loaded)
 const[e0,e1,e2,e3]=RL?[-460,-331,728,787]:[-452,-334,728,793],ex=RL?(e0+e1)/2:-393,ez=RL?(e2+e3)/2:760;
 if(RL){b=.25;for(const[h,ix,iz]of[[26,0,0],[84,9,6],[322,36,10],[374,46,17]]){poly(oct(e0+ix,e1-ix,e2+iz,e3-iz,0),b,h,lime);b=h;}}
 else b=tiers(e0,e1,e2,e3,[[26,0],[84,9],[322,22],[374,36]],lime,0);
 const esb1=new T.Mesh(new T.CylinderGeometry(5.5,7,18,12),lime);esb1.position.set(ex,b+9,ez);const esb2=new T.Mesh(new T.CylinderGeometry(2.2,3,24,10),MAT.steel);esb2.position.set(ex,b+30,ez);
 const esbL=new T.MeshStandardMaterial({color:'#e8f0ff',emissive:'#7fb2ff',emissiveIntensity:0});MAT.esbTop=esbL;const esb3=new T.Mesh(new T.CylinderGeometry(.5,1.2,30,8),esbL);esb3.position.set(ex,b+57,ez);city.add(esb1,esb2,esb3);
 const esbCrown=new T.Mesh(new T.CylinderGeometry(9,11,12,4,1,true).rotateY(PI/4),esbL);esbCrown.position.set(ex,b-6,ez);city.add(esbCrown);
 const un=std({color:'#4f8a7a',roughness:.15,metalness:.55,emissive:'#ffe2b0',emissiveIntensity:0,map:STY[2].mat.map.clone()});un.map.repeat.set(3.5,5.7);un.map.needsUpdate=true;MAT.un=un;GHOST.push(un);
 if(!RL){
 poly([[-418,100],[-336,100],[-336,220],[-418,220]],.25,26,lime);poly([[-400,130],[-350,130],[-350,190],[-400,190]],26,34,lime);
 b=tiers(-744,-642,2,60,[[44,0],[290,6],[312,16]],glass,9);const bsp=new T.Mesh(new T.CylinderGeometry(.5,2,55,8),MAT.steel);bsp.position.set(-693,b+27,31);city.add(bsp);
 tiers(-565,-468,-582,-518,[[24,0],[92,6],[200,12],[259,20]],lime,0);
 poly([[-290,-628],[-182,-628],[-182,-588],[-290,-588]],.25,36,lime);poly([[-248,-640],[-222,-640],[-222,-576],[-248,-576]],.25,34,lime);
 const gab=new T.Mesh(new T.CylinderGeometry(12,12,108,3,1).rotateZ(PI/2).rotateX(-PI/2),MAT.roof);gab.scale.set(1,.9,1.9);gab.position.set(-236,41.4,-608);gab.castShadow=true;city.add(gab);
 for(const z of[-621,-595]){poly([[-302,z-7],[-286,z-7],[-286,z+7],[-302,z+7]],.25,72,lime);const c=new T.Mesh(new T.ConeGeometry(8.5,30,4).rotateY(PI/4),lime);c.position.set(-294,87,z);c.castShadow=true;city.add(c);}
 poly([[172,-885],[244,-885],[244,-822],[172,-822]],.25,240,conc);
 const wedge=new T.Shape([new T.Vector2(0,0),new T.Vector2(63,0),new T.Vector2(63,39)]);const wg=new T.ExtrudeGeometry(wedge,{depth:72,bevelEnabled:false});wg.rotateY(-PI/2);const wm=new T.Mesh(wg,MAT.planeW);wm.rotation.y=PI;wm.position.set(172,240,-822);wm.castShadow=true;city.add(wm);
 const unm=new T.Mesh(new T.BoxGeometry(26,154,90),[un,un,MAT.roof,MAT.roof,MAT.planeW,MAT.planeW]);unm.position.set(852,77.25,-47);unm.castShadow=true;city.add(unm);
 poly([[845,-212],[935,-212],[935,-128],[845,-128]],.25,22,MAT.planeW);const dome=new T.Mesh(new T.SphereGeometry(16,20,10,0,PI*2,0,PI/2),MAT.planeW);dome.scale.set(1,.35,1);dome.position.set(890,22,-170);city.add(dome);
 // One Times Square
 poly([[-890,18],[-860,18],[-860,58],[-890,58]],.25,112,conc);}
 // billboards on One Times Square
 BILL.push(RL?[-874.5,20,17.7,19,70,0]:[-875,20,17.7,26,70,0],RL?[-874.5,70,61.3,19,40,2]:[-875,70,58.3,26,40,2]);
 const tex6=[0,1,2,3,4,5].map(i=>tex(canv(256,256,g=>{const C=[['#ff2d55','#ffcc00'],['#00c2ff','#7a2cff'],['#00e08a','#00435e'],['#ff7a00','#ff004c'],['#ffffff','#1a1aff'],['#ffd400','#ff2a00']][i];const gr=g.createLinearGradient(0,0,256,256);gr.addColorStop(0,C[0]);gr.addColorStop(1,C[1]);g.fillStyle=gr;g.fillRect(0,0,256,256);
  g.fillStyle='rgba(255,255,255,.92)';g.font=`800 ${i%2?46:58}px ${FONT}`;g.textAlign='center';g.fillText(['TONIGHT','NEW SHOW','BROADWAY','LIVE','NYC','42 ST'][i],128,140);g.font=`600 22px ${FONT}`;g.fillText(['8 PM','NOW PLAYING','TICKETS','ON AIR','MIDTOWN','TIMES SQ'][i],128,182);g.globalAlpha=.25;for(let k=0;k<6;k++){g.beginPath();g.arc(rnd()*256,rnd()*256,20+rnd()*60,0,7);g.fill();}})));
 MAT.bills=tex6.map(t=>new T.MeshBasicMaterial({map:t,toneMapped:false}));
 BILL.forEach(([x,y,z,w,h,f],i)=>{const m=new T.Mesh(new T.PlaneGeometry(w,h),MAT.bills[i%6]);m.position.set(x,y+h/2,z);m.rotation.y=f===1?PI/2:f===-1?-PI/2:f===2?0:PI;m.userData.k=i;city.add(m);(MAT.billMeshes=MAT.billMeshes||[]).push(m);});
}
// ---------- street-level details: subway stairs, bus shelters, you ----------
function buildStreetBits(){
 const S=STAIR,steps=new GB(),walls=new GB();
 for(let n=0;n<26;n++){const xa=S.x0+n*.5,yt=.25-(n+1)*.34;aq(steps,'y',yt,1,xa,xa+.5,S.z0+.2,S.z1-.2,1);aq(steps,'x',xa,-1,S.z0+.2,S.z1-.2,yt,yt+.34,1);}
 aq(steps,'y',-8.6,1,S.x0+13,S.x0+20,S.z0,S.z1,1);
 const tw=new T.MeshStandardMaterial({map:tex(tileWall('','#1d4d4f')),roughness:.5});
 aq(walls,'z',S.z0+.2,1,S.x0,S.x0+20,-9,.25,[0,0,20/16,9.25/8]);aq(walls,'z',S.z1-.2,-1,S.x0,S.x0+20,-9,.25,[0,0,20/16,9.25/8]);aq(walls,'x',S.x0+20,-1,S.z0,S.z1,-9,.25,[0,0,2/16,9.25/8]);
 walls.mesh(tw,false,false,city);steps.mesh(std({map:tex(canv(128,128,(g,w,h)=>noise(g,w,h,'#77746f',.22,3000,2))),roughness:.85}),false,true,city);
 const cg=new GB();cg.quad([[S.x0+9,.1,S.z1-.2],[S.x0+9,.1,S.z0+.2],[S.x0+20,-6.5,S.z0+.2],[S.x0+20,-6.5,S.z1-.2]],[[0,0],[1,0],[1,4],[0,4]],[-.51,-.86,0]);cg.mesh(MAT.ceil,true,false,city);
 const rail=new GB();box(rail,S.x0-.1,S.x1+.2,.25,1.25,S.z0-.08,S.z0+.02,2);box(rail,S.x0-.1,S.x1+.2,.25,1.25,S.z1-.02,S.z1+.08,2);box(rail,S.x1+.1,S.x1+.2,.25,1.25,S.z0,S.z1,2);
 for(const x of[S.x0,S.x0+4,S.x0+8,S.x1])for(const z of[S.z0-.03,S.z1+.03])box(rail,x-.04,x+.04,.25,1.3,z-.04,z+.04,2);
 rail.mesh(std({color:'#1f5a3e',roughness:.45,metalness:.5}),true,true,city);
 const globeM=new T.MeshStandardMaterial({color:'#8fe0a6',emissive:'#4dff86',emissiveIntensity:.4,roughness:.2});MAT.globe=globeM;
 for(const z of[S.z0-.03,S.z1+.03]){const p=new T.Mesh(new T.CylinderGeometry(.05,.07,1.4,6),MAT.dark);p.position.set(S.x0-.05,1.65,z);const gl=new T.Mesh(new T.SphereGeometry(.22,14,10),globeM);gl.position.set(S.x0-.05,2.5,z);city.add(p,gl);}
 const sc=canv(512,128,g=>{g.fillStyle='#15181b';g.fillRect(0,0,512,128);g.fillStyle='#fff';g.font=`600 34px ${FONT}`;g.fillText('Grand Central-42 St',20,48);[['4','#009952'],['5','#009952'],['6','#009952'],['7','#9a38a1'],['S','#7c858c']].forEach(([l,c],i)=>{g.fillStyle=c;g.beginPath();g.arc(36+i*50,92,19,0,7);g.fill();g.fillStyle='#fff';g.font=`700 24px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.fillText(l,36+i*50,93);g.textAlign='left';g.textBaseline='alphabetic';});});
 const sm=std({map:tex(sc),emissiveMap:tex(sc),emissive:'#ffffff',emissiveIntensity:.15});MAT.ksign=sm;
 const sign=new T.Mesh(new T.PlaneGeometry(3.4,.85),sm);sign.position.set(S.x0+5,1.85,S.z0-.12);sign.rotation.y=PI;city.add(sign);
 const sign2=sign.clone();sign2.position.z=S.z1+.12;sign2.rotation.y=0;city.add(sign2);
 // M42 bus shelters on 42 St at Park Av
 for(const[x0,x1,z0,z1]of[[24,35,84.1,86.1],[-2,9,63.2,65.2]]){const bg=new GB();aq(bg,'z',z1,1,x0,x1,.25,2.8,1);aq(bg,'z',z1,-1,x0,x1,.25,2.8,1);aq(bg,'x',x0,1,z0,z1,.25,2.8,1);aq(bg,'x',x0,-1,z0,z1,.25,2.8,1);bg.mesh(MAT.glass,false,false,city);
  const bd=new GB();box(bd,x0-.2,x1+.2,2.8,3.0,z0-.3,z1+.2,2,true,true);box(bd,x0+1,x1-3,.25,.75,z1-.8,z1-.2,2);bd.mesh(MAT.dark,true,true,city);}
 const ad=canv(256,512,g=>{const gr=g.createLinearGradient(0,0,256,512);gr.addColorStop(0,'#1f6f8a');gr.addColorStop(1,'#f0a35a');g.fillStyle=gr;g.fillRect(0,0,256,512);g.fillStyle='rgba(255,255,255,.92)';g.font=`700 44px ${FONT}`;g.fillText('Winter',24,110);g.fillText('Village',24,160);g.font=`500 24px ${FONT}`;g.fillText('Bryant Park',24,206);});
 const am=std({map:tex(ad),emissiveMap:tex(ad),emissive:'#ffffff',emissiveIntensity:.2});MAT.ad=am;
 const adm=new T.Mesh(new T.PlaneGeometry(1.6,2.3),am);adm.position.set(35.12,1.6,85.1);adm.rotation.y=PI/2;city.add(adm);
 // you
 const you=new T.Group();you.position.copy(YOU);
 const disc=new T.Mesh(new T.CircleGeometry(1.2,32),new T.MeshBasicMaterial({color:'#1f6feb'}));disc.rotation.x=-PI/2;disc.position.y=.04;
 const ring=new T.Mesh(new T.CircleGeometry(1.55,32),new T.MeshBasicMaterial({color:'#ffffff'}));ring.rotation.x=-PI/2;ring.position.y=.03;
 const pulse=new T.Mesh(new T.RingGeometry(1.4,1.9,40),new T.MeshBasicMaterial({color:'#1f6feb',transparent:true,depthWrite:false}));pulse.rotation.x=-PI/2;pulse.position.y=.05;
 you.add(ring,disc,pulse);city.add(you);MAT.youPulse=pulse;
}
function buildInstances(){
 const m=new T.Matrix4(),q=new T.Quaternion(),s=new T.Vector3(),p=new T.Vector3(),e=new T.Euler(),col=new T.Color();
 const trunkG=new T.CylinderGeometry(.22,.32,3,5,1,true);trunkG.translate(0,1.5,0);
 const crown=d=>{const g=new T.IcosahedronGeometry(2.4,d);const pa=g.attributes.position;for(let i=0;i<pa.count;i++){const x=pa.getX(i),y=pa.getY(i),z=pa.getZ(i);const f=1+.16*Math.sin(x*2.7+y*1.3)*Math.cos(z*2.1-y*.7);pa.setXYZ(i,x*f,y*f*.92,z*f);}g.computeVertexNormals();g.translate(0,4.7,0);return g;};
 const nearT=TREES.filter(([x,z])=>Math.hypot(x-20,z-40)<330),farT=TREES.filter(([x,z])=>Math.hypot(x-20,z-40)>=330);
 const greens=['#4f6b33','#56733a','#4a6430','#5e7a3c','#3f5a2c','#647f42','#52703a'];
 for(const[list,d,sh]of[[nearT,1,true],[farT,0,false]]){if(!list.length)continue;const tr=new T.InstancedMesh(trunkG,MAT.trunk,list.length),cr=new T.InstancedMesh(crown(d),MAT.leaf,list.length);
  list.forEach(([x,z,k],i)=>{q.setFromEuler(e.set(0,rnd()*6.28,0));s.set(k,k*R(.9,1.15),k);p.set(x,.25,z);m.compose(p,q,s);tr.setMatrixAt(i,m);cr.setMatrixAt(i,m);col.set(pick(greens));cr.setColorAt(i,col);});
  tr.castShadow=sh;cr.castShadow=sh;cr.receiveShadow=true;deco.add(tr,cr);}
 const poleG=new T.CylinderGeometry(.11,.15,7.4,6);poleG.translate(0,3.7,0);
 const armG=new T.BoxGeometry(2.4,.12,.12);armG.translate(1.2,7.3,0);
 const headG=new T.BoxGeometry(1.1,.2,.5);headG.translate(2.3,7.2,0);
 const poolG=new T.PlaneGeometry(15,15);poolG.rotateX(-PI/2);poolG.translate(2.3,-.19,0);
 const near=LAMPS.filter(([x,z])=>Math.hypot(x-20,z-40)<380);
 const lp=new T.InstancedMesh(poleG,MAT.dark,LAMPS.length),la=new T.InstancedMesh(armG,MAT.dark,LAMPS.length),lh=new T.InstancedMesh(headG,MAT.lampHead,LAMPS.length),pl=new T.InstancedMesh(poolG,MAT.pool,near.length);
 LAMPS.forEach(([x,z,a],i)=>{m.makeRotationY(a);m.setPosition(x,.25,z);lp.setMatrixAt(i,m);la.setMatrixAt(i,m);lh.setMatrixAt(i,m);});
 near.forEach(([x,z,a],i)=>{m.makeRotationY(a);m.setPosition(x,.25,z);pl.setMatrixAt(i,m);});
 lp.castShadow=true;pl.renderOrder=2;deco.add(lp,la,lh,pl);MAT.poolMesh=pl;
 MAT.sigNS=new T.MeshStandardMaterial({color:'#222',emissive:'#ff3030',emissiveIntensity:2});MAT.sigEW=new T.MeshStandardMaterial({color:'#222',emissive:'#3dff7a',emissiveIntensity:2});
 const sp=new T.CylinderGeometry(.12,.12,5.6,6);sp.translate(0,2.8,0);
 const hNS=new T.BoxGeometry(.45,1.3,.45);hNS.translate(-.4,5.1,0);const hEW=new T.BoxGeometry(.45,1.3,.45);hEW.translate(0,5.1,.4);
 const ip=new T.InstancedMesh(sp,MAT.dark,SIG.length),ins=new T.InstancedMesh(hNS,MAT.sigNS,SIG.length),iew=new T.InstancedMesh(hEW,MAT.sigEW,SIG.length);
 SIG.forEach(([x,z],i)=>{m.makeTranslation(x,.25,z);ip.setMatrixAt(i,m);ins.setMatrixAt(i,m);iew.setMatrixAt(i,m);});deco.add(ip,ins,iew);
 const hyG=(()=>{const a=new T.CylinderGeometry(.16,.2,.6,10);a.translate(0,.3,0);const b=new T.SphereGeometry(.15,10,6,0,PI*2,0,PI/2);b.translate(0,.6,0);const c=new T.CylinderGeometry(.07,.07,.42,6);c.rotateZ(PI/2);c.translate(0,.42,0);const d=new T.CylinderGeometry(.24,.24,.06,10);d.translate(0,.03,0);return mergeGeos([a,b,c,d]);})();
 const hy=new T.InstancedMesh(hyG,std({color:'#ffffff',roughness:.5,metalness:.2}),HYD.length);HYD.forEach(([x,z],i)=>{m.makeRotationY(rnd()*3);m.setPosition(x,.25,z);hy.setMatrixAt(i,m);col.set(rnd()<.8?'#b8322a':'#d9a21b');hy.setColorAt(i,col);});hy.castShadow=true;deco.add(hy);
 const tcG=(()=>{const a=new T.CylinderGeometry(.3,.26,.95,12);a.translate(0,.475,0);const b=new T.CylinderGeometry(.33,.33,.08,12);b.translate(0,.98,0);return mergeGeos([a,b]);})();
 const tc=new T.InstancedMesh(tcG,std({color:'#2e4636',roughness:.6,metalness:.3}),TRASH.length);TRASH.forEach(([x,z],i)=>{m.makeTranslation(x,.25,z);tc.setMatrixAt(i,m);});tc.castShadow=true;deco.add(tc);
 const AC=[],WT=[],AN=[];
 for(const[x0,x1,z0,z1,y,si,top,h]of ROOFS){const w=x1-x0,d=z1-z0;if(w<7||d<7)continue;
  if(top&&h>110&&rnd()<.5)AN.push([(x0+x1)/2,y,(z0+z1)/2,R(8,22)]);
  if(top&&(si===0||si===1||si===5)&&h>14&&h<90&&rnd()<.42)WT.push([R(x0+3,x1-3),y,R(z0+3,z1-3)]);
  const n=Math.floor(R(1,4));for(let k=0;k<n;k++){const sx=R(1.6,4),sz=R(1.6,3.4);AC.push([R(x0+sx/2+1,x1-sx/2-1),y,R(z0+sz/2+1,z1-sz/2-1),sx,R(1,2.2),sz]);}}
 const acG=new T.BoxGeometry(1,1,1);acG.translate(0,.5,0);
 const ac=new T.InstancedMesh(acG,std({color:'#a3a8ac',roughness:.6,metalness:.3}),AC.length);
 AC.forEach(([x,y,z,a,b,c],i)=>{m.makeScale(a,b,c);m.setPosition(x,y,z);ac.setMatrixAt(i,m);});ac.castShadow=true;ac.receiveShadow=true;city.add(ac);
 const tG=new T.CylinderGeometry(2,2,4.4,14);tG.translate(0,4.9,0);const cG=new T.ConeGeometry(2.3,1.6,14);cG.translate(0,7.9,0);
 const legG=new T.BoxGeometry(.2,2.8,.2);legG.translate(0,1.4,0);
 const wt=new T.InstancedMesh(tG,std({color:'#6e5038',roughness:.9}),WT.length),wc=new T.InstancedMesh(cG,MAT.dark,WT.length),wl=new T.InstancedMesh(legG,MAT.dark,WT.length*4);
 WT.forEach(([x,y,z],i)=>{m.makeTranslation(x,y,z);wt.setMatrixAt(i,m);wc.setMatrixAt(i,m);[[-1.3,-1.3],[1.3,-1.3],[-1.3,1.3],[1.3,1.3]].forEach(([a,b],k)=>{m.makeTranslation(x+a,y,z+b);wl.setMatrixAt(i*4+k,m);});});
 wt.castShadow=wc.castShadow=true;city.add(wt,wc,wl);
 const anG=new T.CylinderGeometry(.12,.35,1,6);anG.translate(0,.5,0);const an=new T.InstancedMesh(anG,MAT.dark,AN.length);
 AN.forEach(([x,y,z,hh],i)=>{m.makeScale(1,hh,1);m.setPosition(x,y,z);an.setMatrixAt(i,m);});an.castShadow=true;city.add(an);
}
function cityPeople(){
 const L=[];const st=(x,z,yaw)=>L.push({x,y:.25,z,yaw});
 for(let i=0;i<4;i++)st(R(25,34),R(84.4,85.4),PI);for(let i=0;i<3;i++)st(R(-1,8),R(63.8,64.8),0);
 for(let i=0;i<10;i++)st(R(-45,38),R(60.5,64.5));for(let i=0;i<8;i++)st(R(-600,-430),R(110,210));for(let i=0;i<10;i++)st(R(-930,-870),R(-300,60));
 const walk=(ax,o,dir,min,max)=>L.push({y:.25,c:R(min,max),w:{ax,o,dir,min,max,v:R(1.05,1.6)}});
 for(let n=38;n<=47;n++){const Z=STZ(n),h=STW(n)/2-SSW(n)/2;for(const sd of[-1,1])for(let k=0;k<(n===42?6:2);k++)walk('x',Z+sd*(h+R(-.5,.5)),rnd()<.5?1:-1,-420,420);}
 for(const i of[3,4,5,6,7]){const[,X,w,,sw]=AV[i];for(const sd of[-1,1])for(let k=0;k<3;k++)walk('z',X+sd*(w/2-sw/2+R(-.4,.4)),rnd()<.5?1:-1,-380,420);}
 for(let k=0;k<12;k++)walk('z',R(-910,-880),rnd()<.5?1:-1,-320,60);
 people(L,deco);
}
// tall towers that shape the skyline (grid-aligned footprints from their real positions)
const SUPER=[[40.7616,-73.9719,28,28,426,5,1],[40.7663,-73.9810,32,55,472,2,2],[40.7646,-73.9775,18,52,435,0,3],[40.7651,-73.9790,30,56,306,3,2],[40.7615,-73.9776,26,40,320,3,3],[40.7538,-74.0010,46,60,387,2,2],[40.7559,-74.0024,36,44,308,4,2],[40.7518,-74.0013,40,52,268,2,1],[40.7535,-73.9997,60,66,300,3,1],[40.7562,-73.9997,44,50,314,2,3],[40.7519,-73.9981,38,48,260,3,1],[40.7522,-73.9967,44,52,303,2,1],[40.7600,-73.9725,34,40,273,2,3],[40.7587,-73.9787,0,0,0,0,0]].filter(s=>s[4]).map(([la,lo,w,d,h,si,tiers])=>{const[x,z]=ll2g(la,lo);return{x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2,h,si,tiers};});
function supertalls(){if(BLD){for(let i=SUPER.length-1;i>=0;i--){const s=SUPER[i];if(inReal((s.x0+s.x1)/2,(s.z0+s.z1)/2))SUPER.splice(i,1);}}for(const s of SUPER){LMK.push([s.x0-4,s.x1+4,s.z0-4,s.z1+4]);}}
function buildSuper(){const su=25.6,sv=27.2;for(const s of SUPER){let{x0,x1,z0,z1}=s;const top=.25+s.h;let b=.25;const fr=s.tiers===1?[1]:s.tiers===2?[.7,1]:[.5,.78,1];
 for(let t=0;t<fr.length;t++){const yt=.25+s.h*fr[t];sides(G.fac[s.si],x0,x1,b,yt,z0,z1,su,sv,0,(b-.25)/sv);aq(G.roof,'y',yt,1,x0,x1,z0,z1,8);b=yt;const ix=(x1-x0)*.12,iz=(z1-z0)*.12;x0+=ix;x1-=ix;z0+=iz;z1-=iz;}
 box(G.dark,(s.x0+s.x1)/2-1.5,(s.x0+s.x1)/2+1.5,top,top+8,(s.z0+s.z1)/2-1.5,(s.z0+s.z1)/2+1.5,4);}}
// simpler blocks beyond the detailed Midtown grid so the skyline keeps going
function buildFiller(){
 seed=7373;const AVX=[[-2011,30,4.6],[-1731,30,4.6],[-1451,30,4.6],...AV.map(a=>[a[1],a[2],a[4]])];
 const cols=[];let prevE=-2190;for(const[x,w,sw]of AVX){cols.push([prevE,x-w/2+sw]);prevE=x+w/2-sw;}cols.push([prevE,null]);
 const fb=(a,b,za,zb,kind)=>{slab(G.walk,a,b,za,zb,.25,4);const ins=4.4,x0=a+ins,x1=b-ins,z0=za+ins,z1=zb-ins;if(x1-x0<10||z1-z0<10)return;
  const nx=Math.max(1,Math.round((x1-x0)/R(40,70))),zm=(z0+z1)/2;
  for(let i=0;i<nx;i++){const xa=x0+(x1-x0)*i/nx+.3,xb=x0+(x1-x0)*(i+1)/nx-.3;for(const[p,q]of rnd()<.35?[[z0,z1]]:[[z0,zm-.3],[zm+.3,z1]]){if(inLmk(xa,xb,p,q))continue;
   let h=kind==='w'?R(14,48)+(rnd()<.08?R(30,90):0):kind==='s'?R(18,62)+(rnd()<.12?R(40,120):0):R(24,80)+(rnd()<.12?R(40,140):0);
   tower(xa,xb,p,q,h,styleFor(h,(xa+xb)/2),false);}}};
 for(let n=20;n<79;n++){const za=STZ(n+1)+SCURB(n+1),zb=STZ(n)-SCURB(n);const kind=n<ST0?'s':n>=ST1?'n':'w';
  for(const[a,b0]of cols){let b=b0==null?shoreX((za+zb)/2)-34:b0;
   if(kind==='w'){if(a>=XW-1)continue;b=Math.min(b,XW-3);}if(b-a<14)continue;
   if(inPark(a,b,za,zb)){slab(G.grass,a,b,za,zb,.25,8);for(let i=0;i<10;i++)TREES.push([R(a+6,b-6),R(za+6,zb-6),R(1.1,1.5)]);continue;}
   fb(Math.max(a,-2190),b,za,zb,kind==='w'||a<XW?'w':kind);}}
 // Hudson River and the New Jersey shore
 const hw=new T.Mesh(new T.PlaneGeometry(1110,7200),MAT.water);hw.rotation.x=-PI/2;hw.position.set(-2745,-1.1,0);hw.receiveShadow=true;city.add(hw);
 for(let z=3600;z>-3600;z-=60)if(rnd()<.8){const h=R(14,60)*(z>-600&&z<1400?2:1);tower(-3290,-3290+R(30,60),z-R(25,45),z,h,pick([2,3,4,5]),false);}
}
// ---------- real buildings (NYC Building Footprints + PLUTO, fetched by the GitHub data job) ----------
let BLD=null;const REALB=[],RGRID=new Map(),RCELL=60;
const inReal=(x,z)=>!!BLD&&x>BLD.box[0]+40&&x<BLD.box[1]-40&&z>BLD.box[2]+30&&z<BLD.box[3]-30&&x>XW-10;
function inLmkPt(x,z){for(let i=0;i<15;i++){if(BLD&&!LMKEEP.has(i))continue;const[a,b,c,d]=LMK[i];if(x>a&&x<b&&z>c&&z<d)return i;}return -1;}
// ---- how a real building looks: facade type, colour and floor height from its material, colour, age and use ----
// OpenStreetMap tags when mappers recorded them (b[5] = [colour, material, roof colour, roof shape, roof height dm, levels]),
// otherwise what buildings of that age and kind in Midtown are usually like.
const PAL={brick:['#8b4a37','#9a5a42','#7c4232','#a8735a','#b98e6b','#6e3b2e','#c4a27e','#93604a'],
 stone:['#d8ceb6','#cfc4a8','#e3ddcf','#c2b8a2','#cabfa6','#b9ae98','#d9d2c2'],
 deco:['#cdbf9c','#c2ae89','#d7cdb5','#b9a786','#a99577','#c9b99a','#ddd2bb'],
 glass60:['#4d6f86','#5e8a8f','#3a4f5e','#6d8796','#2f3a44','#5b4a3a','#7a8d93'],
 glass80:['#3b4c5a','#2a3540','#56707f','#7d8f99','#4e6a7a','#6b5a52'],
 glass00:['#7c9cb4','#8fb0c4','#6e8ea6','#9fb6c4','#5f7f99','#a9bfca','#86a3a8'],
 white:['#e3dfd6','#d3d0c8','#c9c6bf','#eae7e0','#dcd8cf'],
 granite:['#a08a84','#8f7f7a','#b0a69e','#7a6e6b','#c2b5a8','#9c948c'],
 roof:['#7d8186','#8a8d90','#6f7377','#94989b','#5f6367']};
function hash(n){n=(n^61)^(n>>>16);n=n+(n<<3);n=n^(n>>>4);n=Math.imul(n,0x27d4eb2d);n=n^(n>>>15);return(n>>>0)/4294967296;}
const pickH=(a,k)=>a[Math.floor(hash(k)*a.length)%a.length];
const WINM=[];
function realLook(h,yr,cls,o,mat,col,key){
 const c=(cls||'')[0],res=c==='C'||c==='D'||c==='R'||c==='S'||c==='A'||c==='B',r=k=>hash(key*7+k);
 let k,pal;
 if(mat===1){k=3;pal=yr&&yr<1976?'glass60':yr&&yr<2000?'glass80':'glass00';}
 else if(mat===2){k=h>60&&yr&&yr<1950?2:0;pal=h>60?'deco':'brick';}
 else if(mat===3){k=h>60&&yr&&yr<1950&&yr>1915?2:1;pal=k===2?'deco':'stone';}
 else if(mat===4){k=res?6:5;pal='white';}
 else if(mat===5){k=3;pal='glass80';}
 else if(!yr||yr<1946){if(h<28&&(res||r(1)<.55)){k=0;pal='brick';}else if(h>60&&yr>1915){k=2;pal='deco';}else{k=r(2)<.5?1:0;pal=k?'stone':'brick';}
  if(c==='M'||c==='P'||c==='Y'||c==='W'){k=1;pal='stone';}}
 else if(yr<1976){if(res){k=r(3)<.6?0:6;pal=k?'white':(r(4)<.5?'white':'brick');}else if(h>45){const q=r(5);k=q<.45?3:q<.75?4:5;pal=k===3?'glass60':'white';}else{k=r(6)<.5?4:0;pal=k?'white':'brick';}}
 else if(yr<2000){if(res){k=r(7)<.5?6:0;pal=k?'white':'brick';}else{const q=r(8);k=q<.55?3:5;pal=k===3?'glass80':'granite';}}
 else{if(res&&h<60){k=r(9)<.5?6:3;pal=k===3?'glass00':'white';}else{k=r(10)<.75?3:5;pal=k===3?'glass00':'granite';}}
 let hex=col>=0?col:pickH(PAL[pal],key);
 return{k,c:linRGB(hex)};}
function decodeFlat(f){const pts=[];let x=f[0]/10,z=f[1]/10;pts.push([x,z]);for(let i=2;i<f.length;i+=2){x+=f[i]/10;z+=f[i+1]/10;pts.push([x,z]);}return pts;}
// walls of one prism (an outline from y0 to y1), floors lined up on the whole building's floor height
function walls(gs,pts,y0,y1,look,fh,uo,det){
 const su=25.6,sv=8*fh,g=gs.nv[look.k];g.cc=look.c;
 const store=det&&y0<.3&&y1>10,base=store?4.85:y0;
 let u=0;for(let i=0;i<pts.length;i++){const a=pts[i],c=pts[(i+1)%pts.length],dx=c[0]-a[0],dz=c[1]-a[1],L=Math.hypot(dx,dz);if(L<.05)continue;const n=[dz/L,0,-dx/L];
  if(store)gs.store.quad([[c[0],.25,c[1]],[a[0],.25,a[1]],[a[0],base,a[1]],[c[0],base,c[1]]],[[(u+L)/su+uo,0],[u/su+uo,0],[u/su+uo,1],[(u+L)/su+uo,1]],n);
  const v0=(base-.25)/sv,v1=(y1-.25)/sv;
  g.quad([[c[0],base,c[1]],[a[0],base,a[1]],[a[0],y1,a[1]],[c[0],y1,c[1]]],[[(u+L)/su+uo,v0],[u/su+uo,v0],[u/su+uo,v1],[(u+L)/su+uo,v1]],n);u+=L;}}
function capTris(pts){const t=T.ShapeUtils.triangulateShape(pts.map(p=>new T.Vector2(p[0],p[1])),[]);return t.map(([i0,i1,i2])=>{let A=pts[i0],B=pts[i1],C=pts[i2];if((B[1]-A[1])*(C[0]-A[0])-(B[0]-A[0])*(C[1]-A[1])<0){const q=B;B=C;C=q;}return[A,B,C];});}
// a roof on an outline at height y: 0 flat, 1 pyramid/cone, 2 dome, 3 onion, 4 ridge (gabled/hipped)
function roofOn(gs,pts,y,shape,rh,rc){
 const g=gs.roofV;g.cc=rc;
 if(!shape||rh<.3){for(const[A,B,C]of capTris(pts))g.tri([[A[0],y,A[1]],[B[0],y,B[1]],[C[0],y,C[1]]],[[A[0]/8,A[1]/8],[B[0]/8,B[1]/8],[C[0]/8,C[1]/8]],[0,1,0]);return;}
 let cx=0,cz=0;for(const p of pts){cx+=p[0];cz+=p[1];}cx/=pts.length;cz/=pts.length;
 // ridge direction: the outline's longest edge
 let ux=1,uz=0,best=0;for(let i=0;i<pts.length;i++){const a=pts[i],c=pts[(i+1)%pts.length],L=Math.hypot(c[0]-a[0],c[1]-a[1]);if(L>best){best=L;ux=(c[0]-a[0])/L;uz=(c[1]-a[1])/L;}}
 const prof=shape===2?[0,.2,.4,.6,.8,1].map(t=>[Math.cos(t*PI/2),Math.sin(t*PI/2)]):shape===3?[[1,0],[1.12,.25],[1.05,.45],[.7,.7],[.3,.88],[0,1]]:[[1,0],[0,1]];
 const ring=(s,t)=>pts.map(([x,z])=>{if(shape===4){const d=(x-cx)*ux+(z-cz)*uz,ax=cx+ux*d,az=cz+uz*d;return[ax+(x-ax)*s,y+rh*t,az+(z-az)*s];}return[cx+(x-cx)*s,y+rh*t,cz+(z-cz)*s];});
 let prev=ring(prof[0][0],prof[0][1]);
 for(let k=1;k<prof.length;k++){const cur=ring(prof[k][0],prof[k][1]);
  for(let i=0;i<pts.length;i++){const j=(i+1)%pts.length,A=prev[i],B=prev[j],C=cur[j],D=cur[i];
   const e1=[B[0]-A[0],B[1]-A[1],B[2]-A[2]],e2=[D[0]-A[0],D[1]-A[1],D[2]-A[2]];let n=[e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]];
   if(Math.hypot(...n)<1e-6){const e3=[C[0]-B[0],C[1]-B[1],C[2]-B[2]];n=[e1[1]*e3[2]-e1[2]*e3[1],e1[2]*e3[0]-e1[0]*e3[2],e1[0]*e3[1]-e1[1]*e3[0]];}
   const L=Math.hypot(...n)||1;n=n.map(v=>v/L);if(n[1]<0)n=n.map(v=>-v);
   g.quad([B,A,D,C],[[B[0]/8,B[2]/8],[A[0]/8,A[2]/8],[D[0]/8,D[2]/8],[C[0]/8,C[2]/8]],n);}
  prev=cur;}
}
function buildReal(){
 const parts=new Map();for(const p of BLD.parts||[]){let a=parts.get(p[0]);if(!a)parts.set(p[0],a=[]);a.push(p);}
 BLD.b.forEach((b,bi)=>{
  const h=b[0]/10,yr=b[1],lot=b[2]>=0?BLD.lots[b[2]]:null,pts=decodeFlat(b[4]),o=b[5]||null;
  let cx=0,cz=0,x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const p of pts){cx+=p[0];cz+=p[1];x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);z0=Math.min(z0,p[1]);z1=Math.max(z1,p[1]);}cx/=pts.length;cz/=pts.length;
  const ps=parts.get(bi)||null;
  const top=ps?Math.max(h,...ps.map(p=>p[2]/10)):h;
  const rb={pts,h:top,bi,cx,cz,box:[x0,x1,z0,z1],lm:inLmkPt(cx,cz)};REALB.push(rb);
  for(let i=Math.floor(x0/RCELL);i<=Math.floor(x1/RCELL);i++)for(let j=Math.floor(z0/RCELL);j<=Math.floor(z1/RCELL);j++){const k=i+','+j;let a=RGRID.get(k);if(!a)RGRID.set(k,a=[]);a.push(rb);}
  if(rb.lm>=0||!inReal(cx,cz))return;// the modelled landmark stands here
  const fd=inFade(cx,cz),gs=fd?G.F:G,det=DET(cx,cz),cls=lot&&lot[3];
  const floors=(lot&&lot[1])||(o&&o[5])||0,fh=floors>0?Math.min(6,Math.max(2.7,h/floors)):(cls&&'CDRSAB'.includes(cls[0])?3.1:3.8);
  const look=realLook(h,yr,cls,o,o?o[1]:0,o?o[0]:-1,bi),uo=Math.floor(hash(bi*3+1)*8)/8;
  const roofC=k=>linRGB(k>=0?k:pickH(PAL.roof,bi));
  const si=look.k===0?0:look.k===1||look.k===2?1:2;
  if(ps){for(const p of ps){const pp=decodeFlat(p[9]),mh=p[1]/10+.25,tp=p[2]/10+.25,rs=p[3],rh=rs?Math.min(p[4]/10,tp-mh):0,wt=tp-rh;
    const lk=(p[5]>=0||p[6])?realLook(h,yr,cls,o,p[6]||(o?o[1]:0),p[5]>=0?p[5]:(o?o[0]:-1),bi):look;
    if(wt-mh>.2)walls(gs,pp,mh,wt,lk,fh,uo,det);
    if(mh>3.5)for(const[A,B,C]of capTris(pp)){gs.roofV.cc=roofC(-1);gs.roofV.tri([[A[0],mh,A[1]],[C[0],mh,C[1]],[B[0],mh,B[1]]],[[0,0],[0,0],[0,0]],[0,-1,0]);}
    roofOn(gs,pp,wt,rs,rh,roofC(p[7]>=0?p[7]:(o?o[2]:-1)));
    if(det&&!rs&&tp>20){let a0=1e9,a1=-1e9,c0=1e9,c1=-1e9;for(const q of pp){a0=Math.min(a0,q[0]);a1=Math.max(a1,q[0]);c0=Math.min(c0,q[1]);c1=Math.max(c1,q[1]);}if(a1-a0>16&&c1-c0>16){const ix=(a1-a0)*.3,iz=(c1-c0)*.3;ROOFS.push([a0+ix,a1-ix,c0+iz,c1-iz,wt,si,true,tp]);}}}
   return;}
  const rs=o?o[3]:0,tp=.25+h,rh=rs?Math.min((o[4]||0)/10||Math.min(Math.min(x1-x0,z1-z0)*.35,8),h*.5):0;
  walls(gs,pts,.25,tp-rh,look,fh,uo,det);
  roofOn(gs,pts,tp-rh,rs,rh,roofC(o?o[2]:-1));
  if(det&&!rs&&x1-x0>14&&z1-z0>14){const ix=(x1-x0)*.3,iz=(z1-z0)*.3;ROOFS.push([x0+ix,x1-ix,z0+iz,z1-iz,tp,si,true,h]);}
 });
}
// the real building at a point (any building, including ones a landmark model stands in for)
function realAt(x,z){const a=RGRID.get(Math.floor(x/RCELL)+','+Math.floor(z/RCELL));if(!a)return null;for(const b of a){const[x0,x1,z0,z1]=b.box;if(x<x0||x>x1||z<z0||z>z1)continue;let inside=false;const P=b.pts;for(let i=0,j=P.length-1;i<P.length;j=i++){const[xi,zi]=P[i],[xj,zj]=P[j];if((zi>z)!==(zj>z)&&x<(xj-xi)*(z-zi)/(zj-zi)+xi)inside=!inside;}if(inside)return b;}return null;}
function buildCity(){
 seed=4242;if(BLD)realLandmarks();supertalls();
 const mk=()=>({fac:STY.map(()=>new GB()),store:new GB(),roof:new GB(),nv:NVS.map(()=>new CGB()),roofV:new CGB()});
 G=Object.assign(mk(),{walk:new GB(),grass:new GB(),plaza:new GB(),road:new GB(),bway:new GB(),white:new GB(),yellow:new GB(),conc:new GB(),far:new GB(),grassE:new GB(),dark:new GB(),tkts:new GB(),F:mk()});
 buildGrid();if(BLD)buildReal();buildFiller();buildSuper();buildWater();buildLandmarks();buildStreetBits();
 STY.forEach((s,i)=>G.fac[i].mesh(s.mat,true,true,city));
 NVS.forEach((s,i)=>G.nv[i].mesh(s.mat,true,true,city));G.roofV.mesh(MAT.roofV,true,true,city);WINM.push(...NVS.map(s=>s.mat));
 G.store.mesh(MAT.store,true,true,city);G.roof.mesh(MAT.roof,false,true,city);G.walk.mesh(MAT.walk,true,true,city);G.grass.mesh(MAT.grass,false,true,city);G.plaza.mesh(MAT.plaza,false,true,city);
 G.road.mesh(MAT.road,false,true,city);G.bway.mesh(MAT.road,false,true,city);G.white.mesh(MAT.white,false,true,city);G.yellow.mesh(MAT.yellow,false,true,city);G.conc.mesh(MAT.conc,true,true,city);G.far.mesh(MAT.far,false,true,city);
 G.grassE.mesh(MAT.grassE,false,true,city);G.dark.mesh(MAT.dark,true,true,city);G.tkts.mesh(std({color:'#c8202f',roughness:.4,emissive:'#ff2030',emissiveIntensity:.4}),true,true,city);
 // fade group (buildings between the iso camera and you)
 STY.forEach((s,i)=>{const fm=s.mat.clone();FADEM.push(fm);G.F.fac[i].mesh(fm,true,true,city);});
 const fs=MAT.store.clone(),fr=MAT.roof.clone();FADEM.push(fs,fr);G.F.store.mesh(fs,true,true,city);G.F.roof.mesh(fr,false,true,city);
 NVS.forEach((s,i)=>{const fm=s.mat.clone();FADEM.push(fm);WINM.push(fm);G.F.nv[i].mesh(fm,true,true,city);});{const fv=MAT.roofV.clone();FADEM.push(fv);G.F.roofV.mesh(fv,false,true,city);}
 buildInstances();cityPeople();
 GHOST.push(...STY.map(s=>s.mat),...NVS.map(s=>s.mat),MAT.roofV,...FADEM,MAT.store,MAT.roof,MAT.walk,MAT.grass,MAT.plaza,MAT.road,MAT.white,MAT.yellow,MAT.conc,MAT.far,MAT.dark,MAT.grassE,MAT.water,MAT.planeW);
 G=null;
}
function setFade(on){if(state.env==='xray')return;FADEM.forEach(m=>{const t=on&&state.env!=='xray';if(m.transparent!==t||(t&&m.opacity!==.16)){m.transparent=t;m.opacity=t?.16:1;m.depthWrite=!t;m.needsUpdate=true;}});}
