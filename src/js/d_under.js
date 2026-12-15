// ---------- underground: real Midtown subway lines, trains from the timetable ----------
const underG=new T.Group();underG.visible=false;scene.add(underG);
const UND={lines:[],edges:[],hallLights:[],board:null,vis:[],gc:null};
// polylines in grid metres; y = track bed depth (approximate real depths)
const LINES3=[
 {k:'lex',name:'Lexington Av',c:'#009952',y:-15,tr:4,loc:['6','6X'],exp:['4','5'],cl:15.6,w:2.68,n:6,pts:[[-5,1300],[-5,200],[19,131],[125,23],[152,-40],[153,-1800]],st:['632','631','630','629'],doors:1,band:'#1d4d4f'},
 {k:'7',name:'Flushing',c:'#9a38a1',y:-31,tr:2,svc:['7','7X'],cl:15.6,w:2.68,n:6,pts:[[-1320,160],[-640,160],[-560,115],[-480,89],[-291,81],[300,75],[1000,75],[2700,80]],st:['725','724','723'],band:'#5b2a63'},
 {k:'s',name:'42 St Shuttle',c:'#7c858c',y:-9.5,tr:2,svc:['GS'],cl:15.6,w:2.68,n:4,pts:[[-930,27],[-875,40],[-780,76],[-150,75],[-60,75]],st:['902','901'],band:'#4d5358'},
 {k:'6av',name:'6 Av',c:'#eb6800',y:-18,tr:4,loc:['F','M','FX'],exp:['B','D'],cl:18.4,w:3.05,n:5,pts:[[-624,1300],[-624,-1800]],st:['D17','D16','D15','B10'],band:'#8a4b12'},
 {k:'53',name:'53 St',c:'#0062cf',y:-34,tr:2,svc:['E','M'],cl:18.4,w:3.05,n:5,pts:[[-1320,-801],[1600,-802]],st:['D14','F12','F11'],band:'#2c3d55'},
 {k:'8av',name:'8 Av',c:'#0062cf',y:-21,tr:4,loc:['C','E'],exp:['A'],cl:18.4,w:3.05,n:5,pts:[[-1171,1300],[-1171,-1800]],st:['A28','A27','A25','A24'],band:'#2c3d55'},
 {k:'7av',name:'7 Av',c:'#d82233',y:-13,tr:4,loc:['1'],exp:['2','3'],cl:15.6,w:2.68,n:6,pts:[[-898,1300],[-898,-246],[-1171,-1322],[-1260,-1500]],st:['128','127','126'],band:'#7a1c1c'},
 {k:'bmt',name:'Broadway',c:'#f6bc26',y:-26,tr:4,loc:['R','W'],exp:['N','Q'],cl:18.4,w:3.05,n:5,pts:[[-470,1300],[-700,470],[-860,-100],[-897,-700],[-896,-1369],[1600,-1369]],st:['R17','R16','R15','R14','R13','R11'],band:'#7a5a12'}];
function polyInfo(pts){const seg=[];let U=0;for(let i=0;i<pts.length-1;i++){const[ax,az]=pts[i],[bx,bz]=pts[i+1],dx=bx-ax,dz=bz-az,l=Math.hypot(dx,dz);seg.push({ax,az,dx:dx/l,dz:dz/l,l,u0:U});U+=l;}return{seg,L:U};}
function polyAt(P,u){let s=P.seg[0];for(const q of P.seg){if(u>=q.u0)s=q;}const t=u-s.u0;return{x:s.ax+s.dx*t,z:s.az+s.dz*t,dx:s.dx,dz:s.dz};}
function polyProj(P,x,z){let best=[1e9,0];P.seg.forEach((s,i)=>{let t=(x-s.ax)*s.dx+(z-s.az)*s.dz;t=clamp(t,i===0?-400:0,i===P.seg.length-1?s.l+400:s.l);const px=s.ax+s.dx*t,pz=s.az+s.dz*t,d=Math.hypot(px-x,pz-z);if(d<best[0])best=[d,s.u0+t];});return{d:best[0],u:best[1]};}
// tangent direction averaged over +-r metres
function polyDir(P,u,r=40){const a=polyAt(P,clamp(u-r,0,P.L)),b=polyAt(P,clamp(u+r,0,P.L));const dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz)||1;return[dx/l,dz/l];}
// ---------- subway car atlas: side (top half) + front / rear / gangway / roof / under (bottom half) ----------
function carAtlas(open){
 const S=1024;const wins=[[30,120],[300,410],[614,724],[904,994]],doors=[200,512,824];
 const draw=(g,em)=>{
  if(!em){const gr=g.createLinearGradient(0,0,0,256);gr.addColorStop(0,'#c9ced3');gr.addColorStop(.6,'#a4abb2');gr.addColorStop(1,'#757d85');g.fillStyle=gr;g.fillRect(0,0,S,256);g.fillStyle='rgba(0,0,0,.09)';for(let x=0;x<S;x+=6)g.fillRect(x,176,2,66);g.fillStyle='rgba(0,0,0,.35)';g.fillRect(0,0,S,6);g.fillRect(0,250,S,6);}
  else{g.fillStyle='#000';g.fillRect(0,0,S,512);}
  g.fillStyle=em?'#fff1cf':'#1b232b';for(const[a,b]of wins){if(em)g.fillRect(a+3,66,b-a-6,62);else rr(g,a,62,b-a,70,6);}
  for(const d of doors){
   if(open){const gr=g.createLinearGradient(0,34,0,242);gr.addColorStop(0,em?'rgba(255,240,210,.95)':'#cfc6b3');gr.addColorStop(1,em?'rgba(120,110,95,.6)':'#4a4640');g.fillStyle=gr;g.fillRect(d-56,34,112,208);}
   else if(!em){g.fillStyle='#aab1b7';g.fillRect(d-56,34,112,208);g.fillStyle='#7d858c';g.fillRect(d-1,34,2,208);g.fillStyle='#1b232b';rr(g,d-44,56,32,84,4);rr(g,d+12,56,32,84,4);}
   else{g.fillStyle='#fff1cf';g.fillRect(d-42,58,28,80);g.fillRect(d+14,58,28,80);}}
  if(em){g.fillStyle='rgba(0,0,0,.5)';for(let i=0;i<18;i++){const x=rnd()*S;g.beginPath();g.ellipse(x,120,10,22,0,0,7);g.fill();g.beginPath();g.arc(x,90,8,0,7);g.fill();}}
  for(const[ox,kind]of[[0,'f'],[256,'r'],[512,'g']]){
   if(!em){const gr=g.createLinearGradient(0,256,0,512);gr.addColorStop(0,'#cfd4d8');gr.addColorStop(1,'#8f969d');g.fillStyle=gr;g.fillRect(ox,256,256,256);}
   if(kind==='g'){if(!em){g.fillStyle='#30363b';rr(g,ox+88,296,80,200,6);g.fillStyle='#1b232b';rr(g,ox+100,312,56,70,5);}else{g.fillStyle='#fff1cf';g.fillRect(ox+100,312,56,70);}continue;}
   if(!em){g.fillStyle='#161c22';rr(g,ox+26,296,204,88,12);g.fillStyle='#0b0d0f';g.fillRect(ox+64,266,128,26);}
   else{g.fillStyle='#262b30';g.fillRect(ox+26,296,204,88);g.fillStyle='#ffb347';g.fillRect(ox+80,272,96,12);}
   g.fillStyle=kind==='f'?(em?'#ffffff':'#eef2f5'):(em?'#ff2a1a':'#7a1313');g.beginPath();g.arc(ox+50,454,14,0,7);g.arc(ox+206,454,14,0,7);g.fill();}
  if(!em){g.fillStyle='#8c9399';g.fillRect(768,256,128,256);g.fillStyle='#1d1f22';g.fillRect(896,256,128,256);}};
 const c=canv(S,512,g=>draw(g,false)),e=canv(S,512,g=>draw(g,true));
 const t1=new T.CanvasTexture(c),t2=new T.CanvasTexture(e);t1.encoding=t2.encoding=T.sRGBEncoding;t1.anisotropy=t2.anisotropy=ANI;
 return std({map:t1,emissiveMap:t2,emissive:'#ffffff',emissiveIntensity:1.1,metalness:.55,roughness:.33});
}
function carGeo(w,h,l,ends){const g=new T.BoxGeometry(w,h,l);const uv=g.attributes.uv;
 const RG={side:[0,0,1,.5],f:[0,.5,.25,1],r:[.25,.5,.5,1],g:[.5,.5,.75,1],roof:[.75,.5,.875,1],under:[.875,.5,1,1]};
 const faces=['side','side','roof','under',ends[0],ends[1]];
 for(let f=0;f<6;f++){const[u0,v0,u1,v1]=RG[faces[f]];for(let k=0;k<4;k++){const i=f*4+k;const u=uv.getX(i),v=uv.getY(i);uv.setXY(i,u0+u*(u1-u0),1-v1+v*(v1-v0));}}
 return g;}
let CARATLAS=null;
function boxEdges(a,x0,x1,y0,y1,z0,z1,g){g.updateMatrix();const c=[[x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0],[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]].map(p=>V(...p).applyMatrix4(g.matrix));for(const[i,j]of[[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]])a.push(c[i].x,c[i].y,c[i].z,c[j].x,c[j].y,c[j].z);}
const HL=55;
function makeLine3(L){
 const P=polyInfo(L.pts);L.P=P;const yb=L.y,four=L.tr===4,W=four?16.5:11,H=6.8,HH=8;
 L.stations=L.st.map(id=>{const i=STIDX[id];if(i==null)return null;const s=NYC.sub.st[i];const pr=polyProj(P,s[2],s[3]);return{i,id,name:s[1],u:pr.u};}).filter(Boolean);
 const root=new T.Group();underG.add(root);L.g=root;const ed=[];
 const m=new T.Matrix4();const inst=(g,geo,mat,arr,f)=>{if(!arr.length)return;const im=new T.InstancedMesh(geo,mat,arr.length);arr.forEach((a2,i)=>{f(a2);im.setMatrixAt(i,m);});g.add(im);};
 const tracks=four?[-13,-4.2,4.2,13]:[-7.7,7.7];
 const near=L.k==='lex'||L.k==='7'||L.k==='s';
 // tunnels between station halls
 P.seg.forEach(s=>{
  const g=new T.Group();g.position.set(s.ax,0,s.az);g.rotation.y=Math.atan2(s.dx,s.dz);root.add(g);
  const walls=new GB(),ceil=new GB(),floor=new GB(),lights=[],cols=[];
  const cut=L.stations.map(st=>[st.u-HL-s.u0,st.u+HL-s.u0]).filter(([a,b])=>b>0&&a<s.l).sort((p,q)=>p[0]-q[0]);
  let cur=0;const parts=[];for(const[a,b]of cut){if(a>cur)parts.push([cur,a]);cur=Math.max(cur,b);}if(cur<s.l)parts.push([cur,s.l]);
  for(const[a,b]of parts){if(b-a<.5)continue;
   aq(walls,'x',-W,1,a,b,yb,yb+H,6);aq(walls,'x',W,-1,a,b,yb,yb+H,6);aq(ceil,'y',yb+H,-1,-W,W,a,b,6);aq(floor,'y',yb,1,-W,W,a,b,3);
   for(let z=a+6;z<b;z+=12)lights.push([-W+.2,z],[W-.2,z]);if(four)for(let z=a+2.5;z<b;z+=5)cols.push([0,z]);
   boxEdges(ed,-W,W,yb,yb+H,a,b,g);}
  walls.mesh(MAT.tunnel,false,true,g);ceil.mesh(MAT.ceil,false,true,g);floor.mesh(MAT.ballast,false,true,g);
  inst(g,new T.BoxGeometry(.25,.35,1),MAT.tlight,lights,([x,z])=>m.makeTranslation(x,yb+H-1.3,z));
  inst(g,new T.BoxGeometry(.35,H,.35),MAT.col,cols,([x,z])=>m.makeTranslation(x,yb+H/2,z));
  if(near){const sl=[];const gc=L.k==='lex'?polyProj(P,75,75).u:L.k==='7'?polyProj(P,153,75).u:400;
   for(const tx of tracks)for(let z=0;z<s.l;z+=1.25){const u=s.u0+z;if(Math.abs(u-gc)<420)sl.push([tx,z]);}
   inst(g,new T.BoxGeometry(2.4,.16,.26),MAT.conc,sl,([x,z])=>m.makeTranslation(x,yb+.18,z));
   const rail=new T.BoxGeometry(.14,.2,s.l),third=new T.BoxGeometry(.3,.3,s.l);
   for(const tx of tracks){for(const o of[-.72,.72]){const r=new T.Mesh(rail,MAT.steel);r.position.set(tx+o,yb+.36,s.l/2);g.add(r);}const t3=new T.Mesh(third,MAT.dark);t3.position.set(tx+(Math.abs(tx)>6?Math.sign(tx):-Math.sign(tx))*1.75,yb+.4,s.l/2);g.add(t3);}}
 });
 // station halls
 for(const st of L.stations){
  const q=polyAt(P,st.u),[dx,dz]=polyDir(P,st.u);const g=new T.Group();g.position.set(q.x,0,q.z);g.rotation.y=Math.atan2(dx,dz);root.add(g);st.g=g;
  const a=-HL,b=HL,walls=new GB(),ceil=new GB(),floor=new GB(),plat=new GB(),edge=new GB(),strips=[],pcols=[],cols=[];
  const tg=new GB();aq(tg,'x',-W,1,a,b,yb,yb+HH,[0,0,(b-a)/16,1]);aq(tg,'x',W,-1,a,b,yb,yb+HH,[0,0,(b-a)/16,1]);
  const nm=st.name.toUpperCase().replace(/[-–]/g,' ').replace(/\bSTS?\b/g,m2=>m2).replace(/\s+/g,' ').slice(0,20);
  tg.mesh(new T.MeshStandardMaterial({map:tex(tileWall(nm,L.band)),roughness:.45}),false,true,g);
  aq(ceil,'y',yb+HH,-1,-W,W,a,b,6);
  const isl=four?[[-11.3,-5.9],[5.9,11.3]]:[[-6,6]];
  let lastX=-W;for(const[p0,p1]of isl){aq(floor,'y',yb,1,lastX,p0,a,b,3);aq(plat,'y',yb+1.3,1,p0,p1,a,b,4);aq(plat,'x',p1,1,a,b,yb,yb+1.3,4);aq(plat,'x',p0,-1,a,b,yb,yb+1.3,4);aq(plat,'z',a,-1,p0,p1,yb,yb+1.3,4);aq(plat,'z',b,1,p0,p1,yb,yb+1.3,4);
   aq(edge,'y',yb+1.32,1,p1-.65,p1,a,b,1);aq(edge,'y',yb+1.32,1,p0,p0+.65,a,b,1);lastX=p1;
   for(let z=a+3;z<b;z+=6){pcols.push([(p0+p1)/2-(p1-p0)*.22,z],[(p0+p1)/2+(p1-p0)*.22,z]);strips.push([(p0+p1)/2,z]);}}
  aq(floor,'y',yb,1,lastX,W,a,b,3);
  for(const[z,d]of[[a,1],[b,-1]])aq(walls,'z',z,d,-W,W,yb+H,yb+HH,6);
  if(four)for(let z=a+2.5;z<b;z+=5)cols.push([0,z]);
  boxEdges(ed,-W,W,yb,yb+HH,a,b,g);
  walls.mesh(MAT.tunnel,false,true,g);ceil.mesh(MAT.ceil,false,true,g);floor.mesh(MAT.ballast,false,true,g);plat.mesh(MAT.platform,false,true,g);edge.mesh(MAT.edge,false,true,g);
  inst(g,new T.BoxGeometry(.32,.1,3.4),MAT.fixture,strips,([x,z])=>m.makeTranslation(x,yb+HH-.1,z));
  inst(g,new T.BoxGeometry(.42,HH-1.3,.42),MAT.col,pcols,([x,z])=>m.makeTranslation(x,yb+1.3+(HH-1.3)/2,z));
  inst(g,new T.BoxGeometry(.35,HH,.35),MAT.col,cols,([x,z])=>m.makeTranslation(x,yb+HH/2,z));
  if(L.k==='lex'&&st.id==='631')UND.gc={g,yb,L,u:st.u,dx,dz,W};
 }
 const lg=new T.BufferGeometry();lg.setAttribute('position',new T.Float32BufferAttribute(ed,3));
 const ls=new T.LineSegments(lg,new T.LineBasicMaterial({color:L.c,transparent:true,opacity:.95,fog:false}));ls.visible=false;underG.add(ls);UND.edges.push(ls);
 // trains: instanced cars
 const mat=L.doors?carAtlas(true):(CARATLAS=CARATLAS||carAtlas(false));
 const ch=3.6;L.cap=16;
 L.lead=new T.InstancedMesh(carGeo(L.w,ch,L.cl,['f','g']),mat,L.cap);L.tail=new T.InstancedMesh(carGeo(L.w,ch,L.cl,['g','r']),mat,L.cap);L.mid=new T.InstancedMesh(carGeo(L.w,ch,L.cl,['g','g']),mat,L.cap*(L.n-2));
 for(const im of[L.lead,L.tail,L.mid]){im.frustumCulled=false;im.count=0;im.instanceMatrix.setUsage(T.DynamicDrawUsage);root.add(im);}
 if(L.doors){L.leafCap=L.cap*L.n*12;L.leaves=new T.InstancedMesh(new T.BoxGeometry(.05,2.9,.99),leafMat(),L.leafCap);L.leaves.frustumCulled=false;L.leaves.count=0;root.add(L.leaves);}
 // timetable patterns that run on this line
 L.pm={};const svc=new Set([...(L.svc||[]),...(L.loc||[]),...(L.exp||[])]);
 NYC.sub.pats.forEach((p,pi)=>{if(!svc.has(p.r))return;const pr=p.s.map(si=>{const s=NYC.sub.st[si];return polyProj(P,s[2],s[3]);});const on=pr.map(q=>q.d<140);if(!on.some(x=>x))return;
  const mag=L.tr===2?7.7:(L.exp||[]).includes(p.r)?4.2:13;L.pm[pi]={u:pr.map(q=>q.u),on,mag};});
 return L;
}
// Grand Central Lexington hall: point at u (along line, + = uptown) and l (+ = east/uptown side)
function hallPt(u,l,y){const H=UND.gc;const x=H.g.position.x+H.dx*u+(-H.dz)*l,z=H.g.position.z+H.dz*u+H.dx*l;return V(x,H.yb+y,z);}
function detailGC(){
 const H=UND.gc;if(!H)return;const g=H.g,yb=H.yb,LX=l=>-l;
 const sg=(text,letters,arrow,l,u)=>{const t=canv(1024,160,q=>{q.fillStyle='#121416';q.fillRect(0,0,1024,160);letters.forEach((ch,i)=>{q.fillStyle='#00933c';q.beginPath();q.arc(70+i*96,80,40,0,7);q.fill();q.fillStyle='#fff';q.font=`700 50px ${FONT}`;q.textAlign='center';q.textBaseline='middle';q.fillText(ch,70+i*96,83);});q.textAlign='left';q.textBaseline='middle';q.fillStyle='#fff';q.font=`600 50px ${FONT}`;q.fillText(text,50+letters.length*96,82);q.font=`700 64px ${FONT}`;q.textAlign='right';q.fillText(arrow,1000,80);});
  const tx=tex(t);const mm=new T.Mesh(new T.PlaneGeometry(7,1.1),new T.MeshStandardMaterial({map:tx,emissiveMap:tx,emissive:'#ffffff',emissiveIntensity:.6,roughness:.5}));mm.position.set(LX(l),yb+6.3,u);g.add(mm);
  for(const x of[-3,3]){const rod=new T.Mesh(new T.BoxGeometry(.05,1.2,.05),MAT.dark);rod.position.set(LX(l)+x,yb+7.4,u);g.add(rod);}};
 sg('Uptown & The Bronx',['4','5','6'],'↑',8.6,-6);sg('Downtown & Brooklyn',['4','5','6'],'↓',-8.6,-6);
 const bc=document.createElement('canvas');bc.width=512;bc.height=200;const bt=tex(bc);
 const board=new T.Mesh(new T.PlaneGeometry(6,2.35),new T.MeshBasicMaterial({map:bt,toneMapped:false}));board.position.set(LX(8.6),yb+5.6,20);g.add(board);
 const fr=new T.Mesh(new T.BoxGeometry(6.4,2.7,.3),MAT.dark);fr.position.set(LX(8.6),yb+5.6,19.8);g.add(fr);
 for(const x of[-2.6,2.6]){const rod=new T.Mesh(new T.BoxGeometry(.06,1.4,.06),MAT.dark);rod.position.set(LX(8.6)+x,yb+7.3,20);g.add(rod);}
 UND.board={g:bc.getContext('2d'),tex:bt};
 const bx=(w,h,d,x,y,z)=>{const q=new T.BoxGeometry(w,h,d);q.translate(x,y,z);return q;};
 const seat=mergeGeos([bx(.5,.07,3.6,-.32,.46,0),bx(.5,.07,3.6,.32,.46,0),bx(.07,.42,3.6,0,.74,0)]),legs=mergeGeos([bx(1.3,.06,.12,0,.42,-1.5),bx(1.3,.06,.12,0,.42,1.5),bx(.1,.42,.1,-.55,.21,-1.5),bx(.1,.42,.1,.55,.21,-1.5),bx(.1,.42,.1,-.55,.21,1.5),bx(.1,.42,.1,.55,.21,1.5)]);
 for(const l of[8.6,-8.6])for(const dz of[-34,-12,8,32]){const a2=new T.Mesh(seat,MAT.wood),b2=new T.Mesh(legs,MAT.dark);for(const mm of[a2,b2]){mm.position.set(LX(l),yb+1.3,dz);g.add(mm);}}
 // stairs up to the mezzanine at the south end of each island
 const stg=new GB();for(const l of[8.6,-8.6]){const x=LX(l);for(let i=0;i<14;i++){box(stg,x-1.6,x+1.6,yb+1.3+i*.18,yb+1.3+(i+1)*.18,-48+i*.3,-47.7+i*.3+.3,1,true,false);}aq(stg,'x',x-1.6,-1,-48,-43.5,yb+1.3,yb+8,2);aq(stg,"x",x+1.6,1,-48,-43.5,yb+1.3,yb+8,2);}
 stg.mesh(MAT.conc,false,true,g);
 const pl=[];for(const l of[8.6,-8.6])for(let i=0;i<12;i++){const z=R(-40,40),x=LX(l+R(-1.9,1.9));if(Math.abs(z-20)>3&&Math.abs(z+6)>2)pl.push({x,y:yb+1.3,z});}
 for(let n=0;n<6;n++){const l=n<3?8.6:-8.6;pl.push({y:yb+1.3,c:R(-38,38),w:{ax:'z',o:LX(l+R(-1,1)),dir:rnd()<.5?1:-1,min:-42,max:44,v:R(1,1.4)}});}people(pl,g,underG);
 const ads=[['#1f6f8a','#f0a35a','Winter Village','Bryant Park'],['#00933c','#0e2a33','Lexington Av','4 5 6 trains'],['#9a38a1','#2a1a3a','Flushing Line','7 to Queens'],['#2f62d8','#f2c230','Metro-North','Trains to CT']];
 ads.forEach((a,i)=>{const cc=canv(256,160,q=>{const gr=q.createLinearGradient(0,0,256,160);gr.addColorStop(0,a[0]);gr.addColorStop(1,a[1]);q.fillStyle=gr;q.fillRect(0,0,256,160);q.fillStyle='#fff';q.font=`700 30px ${FONT}`;q.fillText(a[2],18,70);q.font=`500 20px ${FONT}`;q.fillText(a[3],18,104);q.strokeStyle='rgba(255,255,255,.9)';q.lineWidth=6;q.strokeRect(3,3,250,154);});
  const mt=std({map:tex(cc),emissiveMap:tex(cc),emissive:'#ffffff',emissiveIntensity:.45,roughness:.4});for(const sx of[-1,1]){const pm=new T.Mesh(new T.PlaneGeometry(4.2,2.6),mt);pm.rotation.y=-sx*PI/2;pm.position.set(sx*(H.W-.06),yb+4.2,-40+i*24+(sx>0?12:0));g.add(pm);}});
 for(const dz of[-36,-12,12,36])for(const l of[8.6,-8.6]){const lt=new T.PointLight('#ffe8c8',0,34,1.4);lt.position.set(LX(l),yb+6.8,dz);g.add(lt);UND.hallLights.push(lt);}
}
let STIDX={};
function drawBoard(t){const B=UND.board;if(!B)return;const g=B.g;g.fillStyle='#050607';g.fillRect(0,0,512,200);
 const a=subArrivals(STIDX['631'],t,{d:UPD,n:3}).slice(0,3);
 g.textBaseline='middle';
 a.forEach((o,i)=>{const y=36+i*64;g.fillStyle=rcol(o.r);g.beginPath();g.arc(30,y,20,0,7);g.fill();g.fillStyle='#fff';g.font=`700 24px ${FONT}`;g.textAlign='center';g.fillText(rn(o.r),30,y+1);g.textAlign='left';g.fillStyle='#ffcf6b';g.font=`600 30px ${FONT}`;g.fillText(tidyHead(o.to).slice(0,17),62,y+1);g.textAlign='right';g.fillText(fmtEta(o.t-t,24),498,y+1);});
 if(!a.length){g.textAlign='left';g.fillStyle='#ffcf6b';g.font=`600 28px ${FONT}`;g.fillText('No uptown trains scheduled',20,60);}
 B.tex.needsUpdate=true;}
let UPD=0;// GTFS direction_id of uptown Lexington trains (worked out at boot)
function buildUnder(){
 seed=9090;NYC.sub.st.forEach((s,i)=>STIDX[s[0]]=i);
 // uptown = trains whose stop after Grand Central is 51 St / 59 St
 for(const p of NYC.sub.pats){const k=p.s.indexOf(STIDX['631']);if(k>=0&&k<p.s.length-1){const nx=NYC.sub.st[p.s[k+1]][0];if(nx==='630'||nx==='629'){UPD=p.d;break;}if(nx==='632'||nx==='635'){UPD=1-p.d;break;}}}
 for(const L of LINES3)UND.lines.push(makeLine3(L));
 detailGC();
}
const _cm=new T.Matrix4(),_cq=new T.Quaternion(),_cs=new T.Vector3(1,1,1),_cp=new T.Vector3(),_ce=new T.Euler(),_lm=new T.Matrix4(),_lm2=new T.Matrix4();
const DW=12;
function doorF(w,D){if(w<0||w>=D)return 0;return smooth(clamp((w-1.4)/1.6,0,1))*(1-smooth(clamp((w-(D-3.4))/1.6,0,1)));}
// position of one scheduled train on a line: {u,dir,door} or null
function trainOn(L,info,p,e){const o=p.o,ps=patPos(p,e,DW),k=ps.k;let u,dir,door=0,stop=-1;
 if(k>=o.length-1){if(!info.on[k])return null;u=info.u[k];dir=Math.sign(info.u[k]-info.u[k-1])||1;stop=k;}
 else{const k2=k+1;dir=Math.sign(info.u[k2]-info.u[k])||1;
  if(info.on[k]&&info.on[k2])u=lerp(info.u[k],info.u[k2],ps.f);
  else if(info.on[k]){u=info.u[k]+dir*Math.max(0,e-(o[k]+DW))*13;}
  else if(info.on[k2]){u=info.u[k2]-dir*Math.max(0,(o[k2]-DW)-e)*13;}
  else return null;
  if(ps.f===0)stop=k;else if(ps.f===1)stop=k2;}
 if(stop>=0&&info.on[stop])door=doorF(e-(o[stop]-DW),DW*2);
 return{u,dir,door,stop};}
function updateTrains(t){
 UND.vis.length=0;const run=subRunning(t);const xr=state.env==='xray';
 for(const L of UND.lines){const vis=xr||L.k==='lex';L.g.visible=vis;if(!vis)continue;
  let nl=0,nt=0,nm=0,nd=0,cnt=0;const n=L.n,gap=.6;
  for(const r of run){const info=L.pm[r.pi];if(!info)continue;const p=NYC.sub.pats[r.pi];const q=trainOn(L,info,p,r.e);if(!q)continue;const{u,dir,door}=q;
   if(u<-120||u>L.P.L+120||cnt>=L.cap)continue;cnt++;
   const l=dir*info.mag;
   for(let i=0;i<n;i++){const uc=u+dir*((n-1)/2-i)*(L.cl+gap);const a=polyAt(L.P,clamp(uc,0,L.P.L));const ex=uc<0?uc:uc>L.P.L?uc-L.P.L:0;
    _cp.set(a.x+a.dx*ex+(-a.dz)*l,L.y+2.35,a.z+a.dz*ex+a.dx*l);_cq.setFromEuler(_ce.set(0,Math.atan2(a.dx*dir,a.dz*dir),0));_cm.compose(_cp,_cq,_cs);
    if(i===0)L.lead.setMatrixAt(nl++,_cm);else if(i===n-1)L.tail.setMatrixAt(nt++,_cm);else L.mid.setMatrixAt(nm++,_cm);
    if(L.leaves&&nd<=L.leafCap-12)for(const dz of[-L.cl*.305,0,L.cl*.305])for(const sx of[-1,1])for(const sd of[-1,1]){_lm.makeTranslation(sx*(L.w/2+.03),-.14,dz+sd*(.495+door*.96));_lm2.multiplyMatrices(_cm,_lm);L.leaves.setMatrixAt(nd++,_lm2);}}
   if(u>0&&u<L.P.L){const a=polyAt(L.P,u);UND.vis.push({line:L.k,r:p.r,d:p.d,p:V(a.x+(-a.dz)*l,L.y+5,a.z+a.dx*l),pi:r.pi,e:r.e,u,dir,door,to:NYC.sub.st[p.s[p.s.length-1]][1]});}
  }
  L.lead.count=nl;L.tail.count=nt;L.mid.count=nm;for(const im of[L.lead,L.tail,L.mid])im.instanceMatrix.needsUpdate=true;
  if(L.leaves){L.leaves.count=nd;L.leaves.instanceMatrix.needsUpdate=true;}}
}
