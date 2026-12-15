// ---------- renderer & geometry helpers ----------
T.ColorManagement.legacyMode=false;
const cv=$('#cv');
const renderer=new T.WebGLRenderer({canvas:cv,antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
renderer.outputEncoding=T.sRGBEncoding;
renderer.toneMapping=T.ACESFilmicToneMapping;
renderer.toneMappingExposure=1;
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFSoftShadowMap;
const scene=new T.Scene();
scene.fog=new T.Fog(0xcfe0f0,800,3000);
const camera=new T.PerspectiveCamera(14,1,1,8000);
const ANI=Math.min(8,renderer.capabilities.getMaxAnisotropy());

class GB{
 constructor(){this.p=[];this.n=[];this.u=[];}
 quad(P,U,n){for(const i of [0,1,2,0,2,3]){this.p.push(P[i][0],P[i][1],P[i][2]);this.n.push(n[0],n[1],n[2]);this.u.push(U[i][0],U[i][1]);}}
 tri(P,U,n){for(let i=0;i<3;i++){this.p.push(P[i][0],P[i][1],P[i][2]);this.n.push(n[0],n[1],n[2]);this.u.push(U[i][0],U[i][1]);}}
 mesh(mat,cast=true,recv=true,parent){if(!this.p.length)return null;const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(this.n,3));g.setAttribute('uv',new T.Float32BufferAttribute(this.u,2));g.computeBoundingSphere();const m=new T.Mesh(g,mat);m.userData.gb=1;m.castShadow=cast;m.receiveShadow=recv;m.matrixAutoUpdate=false;m.updateMatrix();if(parent)parent.add(m);return m;}
}
// geometry with a colour per vertex: set cc (linear rgb) before adding faces
class CGB extends GB{
 constructor(){super();this.c=[];this.cc=[1,1,1];}
 quad(P,U,n){super.quad(P,U,n);const c=this.cc;for(let i=0;i<6;i++)this.c.push(c[0],c[1],c[2]);}
 tri(P,U,n){super.tri(P,U,n);const c=this.cc;for(let i=0;i<3;i++)this.c.push(c[0],c[1],c[2]);}
 mesh(mat,cast=true,recv=true,parent){const m=super.mesh(mat,cast,recv,parent);if(m)m.geometry.setAttribute('color',new T.Float32BufferAttribute(this.c,3));return m;}
}
// sRGB hex (number or '#rrggbb') to linear rgb for vertex colours
function linRGB(h){const v=typeof h==='number'?h:parseInt(h.slice(1),16);return[(v>>16)&255,(v>>8)&255,v&255].map(c=>Math.pow(c/255,2.2));}
// axis-aligned quad. ax: fixed axis; c: coordinate; dir: normal sign. x-face spans (z,y); z-face spans (x,y); y-face spans (x,z)
function aq(g,ax,c,dir,a0,a1,b0,b1,uv){
 let C;
 if(ax==='x')C=dir>0?[[a1,b0],[a0,b0],[a0,b1],[a1,b1]]:[[a0,b0],[a1,b0],[a1,b1],[a0,b1]];
 else if(ax==='z')C=dir>0?[[a0,b0],[a1,b0],[a1,b1],[a0,b1]]:[[a1,b0],[a0,b0],[a0,b1],[a1,b1]];
 else C=dir>0?[[a0,b1],[a1,b1],[a1,b0],[a0,b0]]:[[a0,b0],[a1,b0],[a1,b1],[a0,b1]];
 const P=C.map(([a,b])=>ax==='x'?[c,b,a]:ax==='z'?[a,b,c]:[a,c,b]);
 let U;
 if(typeof uv==='number')U=C.map(([a,b])=>ax==='y'?[a/uv,-b/uv]:[a/uv,b/uv]);
 else{const[u0,v0,u1,v1]=uv;U=[[u0,v0],[u1,v0],[u1,v1],[u0,v1]];}
 g.quad(P,U,ax==='x'?[dir,0,0]:ax==='y'?[0,dir,0]:[0,0,dir]);
}
function box(g,x0,x1,y0,y1,z0,z1,s,top=true,bot=false){if(top)aq(g,'y',y1,1,x0,x1,z0,z1,s);if(bot)aq(g,'y',y0,-1,x0,x1,z0,z1,s);aq(g,'z',z1,1,x0,x1,y0,y1,s);aq(g,'z',z0,-1,x0,x1,y0,y1,s);aq(g,'x',x1,1,z0,z1,y0,y1,s);aq(g,'x',x0,-1,z0,z1,y0,y1,s);}
function sides(g,x0,x1,y0,y1,z0,z1,su,sv,uo,vo){const v1=vo+(y1-y0)/sv;
 aq(g,'z',z1,1,x0,x1,y0,y1,[uo,vo,uo+(x1-x0)/su,v1]);aq(g,'z',z0,-1,x0,x1,y0,y1,[uo+.5,vo,uo+.5+(x1-x0)/su,v1]);
 aq(g,'x',x1,1,z0,z1,y0,y1,[uo+.25,vo,uo+.25+(z1-z0)/su,v1]);aq(g,'x',x0,-1,z0,z1,y0,y1,[uo+.75,vo,uo+.75+(z1-z0)/su,v1]);}

function mergeGeos(gs){const P=[],Nn=[];for(let g of gs){g=g.index?g.toNonIndexed():g;P.push(...g.attributes.position.array);Nn.push(...g.attributes.normal.array);}const o=new T.BufferGeometry();o.setAttribute('position',new T.Float32BufferAttribute(P,3));o.setAttribute('normal',new T.Float32BufferAttribute(Nn,3));o.computeBoundingSphere();return o;}
// people: legs (3 poses), body with arms, head. Instance colours give pants / coat / skin.
let PG=null;
function personGeos(){if(PG)return PG;
 const leg=(x,r)=>{const g=new T.CylinderGeometry(.085,.068,.86,6,1,true);g.translate(0,-.43,0);g.rotateX(r);g.translate(x,.9,0);return g;};
 const shoe=(x,r)=>{const g=new T.BoxGeometry(.12,.08,.26);g.translate(0,-.86,-.05);g.rotateX(r);g.translate(x,.9,0);return g;};
 const legs=r=>mergeGeos([leg(-.1,r),leg(.1,-r),shoe(-.1,r),shoe(.1,-r)]);
 const torso=new T.CylinderGeometry(.21,.17,.66,8);torso.scale(1.12,1,.7);torso.translate(0,1.22,0);
 const hip=new T.CylinderGeometry(.17,.18,.18,8,1,true);hip.scale(1.1,1,.72);hip.translate(0,.92,0);
 const arm=x=>{const g=new T.CylinderGeometry(.062,.05,.62,5,1,true);g.translate(x,1.24,0);return g;};
 const head=new T.SphereGeometry(.115,8,6);head.scale(.92,1.05,1);head.translate(0,1.71,0);const neck=new T.CylinderGeometry(.05,.055,.1,6);neck.translate(0,1.58,0);
 PG={N:legs(0),A:legs(.36),B:legs(-.36),body:mergeGeos([torso,hip,arm(-.265),arm(.265)]),head:mergeGeos([head,neck])};return PG;}
const PANTS=['#1f2530','#2b2f36','#3b4a63','#4a4a46','#6b604f','#18191b','#2f3e55'],COATS=['#2b2f36','#3d3a36','#7a2b2b','#1f3347','#7b6a52','#24282d','#8c8174','#3d5040','#a3a8ae','#5b4670','#b85c38','#d8d2c4','#2c5d7c'],SKIN=['#f1c7a5','#e0ac83','#c68b62','#8d5a3b','#5c3a24','#f5d3b8','#b07850'];
const ZERO=new T.Matrix4().makeScale(0,0,0);
class Crowd{
 constructor(list,parent){const G=personGeos(),n=list.length;this.p=list;MAT.person=MAT.person||std({color:'#ffffff',roughness:.82});
  const mk=geo=>{const im=new T.InstancedMesh(geo,MAT.person,n);im.castShadow=true;im.frustumCulled=false;parent.add(im);return im;};
  this.N=mk(G.N);this.A=mk(G.A);this.B=mk(G.B);this.body=mk(G.body);this.head=mk(G.head);const c=new T.Color();
  list.forEach((q,i)=>{q.k=R(.93,1.07);q.ph=rnd();if(q.yaw==null)q.yaw=rnd()*6.28;c.set(pick(PANTS));this.N.setColorAt(i,c);this.A.setColorAt(i,c);this.B.setColorAt(i,c);c.set(pick(COATS));this.body.setColorAt(i,c);c.set(pick(SKIN));this.head.setColorAt(i,c);});
  this.walkers=list.some(q=>q.w);this.m=new T.Matrix4();this.update(0,0,true);}
 update(t,dt,force){if(!this.walkers&&!force)return;const m=this.m;
  this.p.forEach((q,i)=>{let y=q.y,pose='N';
   if(q.w){const w=q.w;q.c+=w.dir*w.v*dt;if(q.c>w.max){q.c=w.max;w.dir=-1;}else if(q.c<w.min){q.c=w.min;w.dir=1;}if(w.ax==='x'){q.x=q.c;q.z=w.o;}else{q.z=q.c;q.x=w.o;}q.yaw=w.ax==='x'?(w.dir>0?-PI/2:PI/2):(w.dir>0?PI:0);const f=(t*w.v*1.35+q.ph)%1;pose=f<.5?'A':'B';y+=Math.abs(Math.sin(f*PI*2))*.035;}
   m.makeRotationY(q.yaw);m.scale(_ks.set(q.k,q.k,q.k));m.setPosition(q.x,y,q.z);
   this.body.setMatrixAt(i,m);this.head.setMatrixAt(i,m);this.N.setMatrixAt(i,pose==='N'?m:ZERO);this.A.setMatrixAt(i,pose==='A'?m:ZERO);this.B.setMatrixAt(i,pose==='B'?m:ZERO);});
  for(const im of[this.N,this.A,this.B,this.body,this.head])im.instanceMatrix.needsUpdate=true;}
}
const _ks=new T.Vector3();
const CROWDS=[];
function people(list,parent,root){const c=new Crowd(list.map(a=>Array.isArray(a)?{x:a[0],y:a[1],z:a[2]}:a),parent);c.root=root||parent;CROWDS.push(c);return c;}
// ---------- canvas textures ----------
function canv(w,h,f){const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);return c;}
function tex(c,srgb=true){const t=new T.CanvasTexture(c);if(srgb)t.encoding=T.sRGBEncoding;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=ANI;return t;}
function noise(g,w,h,base,amt,n,sz){g.fillStyle=base;g.fillRect(0,0,w,h);for(let i=0;i<n;i++){const v=(rnd()-.5)*amt;g.fillStyle=v>0?`rgba(255,255,255,${v})`:`rgba(0,0,0,${-v})`;g.fillRect(rnd()*w,rnd()*h,sz*rnd()+.6,sz*rnd()+.6);}}
function rr(g,x,y,w,h,r){g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath();g.fill();}
const FONT='Barlow, "Helvetica Neue", Arial, sans-serif';

// neutral (white-walled) facades for the real buildings; each building's real colour is applied as a vertex colour
// 0 brick, 1 stone, 2 art deco piers, 3 glass curtain wall, 4 ribbon windows, 5 modern grid, 6 balconies
const NVS=[
 {wall:'#ffffff',frame:'#f3f0ea',gT:'#a4b0ba',gB:'#2b3138',type:'punch',lit:.5,rough:.92,metal:0,brick:1},
 {wall:'#ffffff',frame:'#e6e2da',gT:'#a7b3bd',gB:'#2e353d',type:'punch',lit:.45,rough:.88,metal:0,joint:1},
 {wall:'#ffffff',gT:'#9aa6b1',gB:'#262c33',type:'deco',lit:.45,rough:.86,metal:0,joint:1},
 {wall:'#c9c9c9',gT:'#ffffff',gB:'#8a8a8a',type:'curtain',lit:.42,rough:.1,metal:.6,mull:'#e4e4e4'},
 {wall:'#ffffff',gT:'#9eb0be',gB:'#2f3c48',type:'ribbon',lit:.5,rough:.8,metal:0},
 {wall:'#ffffff',gT:'#9fb0bd',gB:'#28313a',type:'grid',lit:.5,rough:.7,metal:.05},
 {wall:'#ffffff',gT:'#a9bccb',gB:'#34424f',type:'balc',lit:.55,rough:.8,metal:0}];
const STY=[
 {wall:'#8b4a37',frame:'#ddd3c2',gT:'#8fa3b5',gB:'#2b3540',type:'punch',lit:.5,rough:.92,metal:0,brick:1},
 {wall:'#cbbd9c',frame:'#9b8e72',gT:'#a2b4c4',gB:'#2e3946',type:'punch',lit:.45,rough:.9,metal:0,joint:1},
 {wall:'#46708e',gT:'#a9c8dc',gB:'#3b6582',type:'curtain',lit:.42,rough:.14,metal:.5,mull:'#c9d3da'},
 {wall:'#27313b',gT:'#6a8094',gB:'#1d2730',type:'curtain',lit:.5,rough:.16,metal:.55,mull:'#6d7780'},
 {wall:'#b6b4ad',gT:'#8ea1b0',gB:'#2f3c48',type:'ribbon',lit:.5,rough:.85,metal:0},
 {wall:'#e3dfd6',gT:'#9fb3c3',gB:'#34424f',type:'balc',lit:.55,rough:.8,metal:0}];

function drawFacade(s){
 const lit=[];
 const col=canv(512,512,g=>{
  g.fillStyle=s.wall;g.fillRect(0,0,512,512);
  if(s.brick){for(let y=0;y<512;y+=4){g.fillStyle=`rgba(0,0,0,${.05+rnd()*.06})`;g.fillRect(0,y,512,1);}for(let i=0;i<2600;i++){g.fillStyle=rnd()<.5?`rgba(0,0,0,${rnd()*.1})`:`rgba(255,225,205,${rnd()*.08})`;g.fillRect(rnd()*512,Math.floor(rnd()*128)*4,7,3);}}
  if(s.joint){for(let y=0;y<512;y+=16){g.fillStyle='rgba(0,0,0,.08)';g.fillRect(0,y,512,1);}}
  for(let r=0;r<8;r++){lit[r]=[];const rowLit=rnd();for(let c=0;c<8;c++){const X=c*64,Y=r*64;
   lit[r][c]=s.type==='curtain'?(rowLit<s.lit?rnd()<.85:rnd()<.12):rnd()<s.lit;
   if(s.type==='punch'){g.fillStyle=s.frame;g.fillRect(X+17,Y+10,30,44);const gr=g.createLinearGradient(0,Y+12,0,Y+52);gr.addColorStop(0,s.gT);gr.addColorStop(1,s.gB);g.fillStyle=gr;g.fillRect(X+19,Y+12,26,40);g.fillStyle=s.frame;g.fillRect(X+19,Y+30,26,2);g.fillStyle='rgba(0,0,0,.28)';g.fillRect(X+15,Y+55,34,3);g.fillStyle='rgba(255,255,255,.2)';g.fillRect(X+15,Y+54,34,1);if(rnd()<.3){g.fillStyle='rgba(232,226,210,.6)';g.fillRect(X+19,Y+12,26,6+rnd()*16);}}
   else if(s.type==='curtain'){const gr=g.createLinearGradient(0,Y,0,Y+54);gr.addColorStop(0,s.gT);gr.addColorStop(1,s.gB);g.fillStyle=gr;g.fillRect(X,Y,64,54);g.fillStyle=s.wall;g.fillRect(X,Y+54,64,10);g.fillStyle=s.mull;g.fillRect(X,Y,2,64);g.fillRect(X+32,Y,1,54);g.fillStyle='rgba(255,255,255,.1)';g.fillRect(X,Y+52,64,2);}
   else if(s.type==='ribbon'){const gr=g.createLinearGradient(0,Y+16,0,Y+46);gr.addColorStop(0,s.gT);gr.addColorStop(1,s.gB);g.fillStyle=gr;g.fillRect(X,Y+16,64,30);g.fillStyle='#7d7c78';for(let m=0;m<64;m+=16)g.fillRect(X+m,Y+16,2,30);g.fillStyle='rgba(0,0,0,.22)';g.fillRect(X,Y+46,64,2);}
   else if(s.type==='deco'){g.fillStyle='rgba(0,0,0,.16)';g.fillRect(X+13,Y,38,64);const gr=g.createLinearGradient(0,Y+6,0,Y+52);gr.addColorStop(0,s.gT);gr.addColorStop(1,s.gB);g.fillStyle=gr;g.fillRect(X+16,Y+6,32,46);g.fillStyle='rgba(0,0,0,.22)';g.fillRect(X+16,Y+52,32,12);g.fillStyle='rgba(255,255,255,.35)';g.fillRect(X+31,Y+6,2,46);g.fillStyle='rgba(0,0,0,.3)';g.fillRect(X+12,Y,1.5,64);g.fillStyle='rgba(255,255,255,.25)';g.fillRect(X+51,Y,1.5,64);}
   else if(s.type==='grid'){g.fillStyle='rgba(0,0,0,.25)';g.fillRect(X+8,Y+8,48,46);const gr=g.createLinearGradient(0,Y+10,0,Y+52);gr.addColorStop(0,s.gT);gr.addColorStop(1,s.gB);g.fillStyle=gr;g.fillRect(X+10,Y+10,44,42);g.fillStyle='rgba(255,255,255,.3)';g.fillRect(X+31,Y+10,2,42);g.fillStyle='rgba(0,0,0,.12)';g.fillRect(X,Y+60,64,4);}
   else{const gr=g.createLinearGradient(0,Y+8,0,Y+50);gr.addColorStop(0,s.gT);gr.addColorStop(1,s.gB);g.fillStyle=gr;g.fillRect(X+6,Y+8,52,42);g.fillStyle='#cfcac0';g.fillRect(X+30,Y+8,3,42);g.fillStyle='rgba(40,50,60,.45)';g.fillRect(X+2,Y+36,60,14);g.fillStyle='#f4f1ea';g.fillRect(X,Y+50,64,5);g.fillStyle='rgba(0,0,0,.25)';g.fillRect(X,Y+55,64,2);}
  }}
 });
 const em=canv(512,512,g=>{g.fillStyle='#000';g.fillRect(0,0,512,512);
  for(let r=0;r<8;r++)for(let c=0;c<8;c++){if(!lit[r][c])continue;const X=c*64,Y=r*64;const a=.55+rnd()*.45;
   g.fillStyle=rnd()<.75?`rgba(255,${(195+rnd()*40)|0},${(125+rnd()*50)|0},${a})`:`rgba(${(195+rnd()*30)|0},${(215+rnd()*20)|0},255,${a})`;
   if(s.type==='punch')g.fillRect(X+19,Y+12,26,40);else if(s.type==='curtain')g.fillRect(X+2,Y,62,54);else if(s.type==='ribbon')g.fillRect(X,Y+16,64,30);else if(s.type==='deco')g.fillRect(X+16,Y+6,32,46);else if(s.type==='grid')g.fillRect(X+10,Y+10,44,42);else g.fillRect(X+6,Y+8,52,42);}});
 return{col:tex(col),em:tex(em)};
}

function tileWall(name,band){return canv(1024,256,g=>{g.fillStyle='#ebe8de';g.fillRect(0,0,1024,256);g.fillStyle='#cdc8ba';for(let y=0;y<256;y+=16){g.fillRect(0,y,1024,1.5);for(let x=(y/16%2)*16;x<1024;x+=32)g.fillRect(x,y,1.5,16);}
 g.fillStyle=band;g.fillRect(0,96,1024,64);g.fillStyle='rgba(255,255,255,.85)';g.fillRect(0,91,1024,3);g.fillRect(0,162,1024,3);
 if(name){g.fillStyle='#fff';g.font=`700 40px ${FONT}`;g.textBaseline='middle';g.fillText(name,64,129);g.fillText(name,576,129);}
 g.fillStyle='#8a877d';g.fillRect(0,226,1024,30);});}

function signTex(text,color,letter,arrow){const c=canv(1024,160,g=>{g.fillStyle='#121416';g.fillRect(0,0,1024,160);g.fillStyle=color;g.beginPath();g.arc(80,80,46,0,7);g.fill();g.fillStyle='#fff';g.font=`700 58px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.fillText(letter,80,83);g.textAlign='left';g.font=`600 60px ${FONT}`;g.fillText(text,150,82);g.font=`700 70px ${FONT}`;g.textAlign='right';g.fillText(arrow,990,80);});return tex(c);}

function trainTex(color,letter){
 const wins=[[24,110],[234,450],[576,792],[918,1000]],doors=[170,512,854];
 const side=canv(1024,256,g=>{const gr=g.createLinearGradient(0,0,0,256);gr.addColorStop(0,'#c2c8ce');gr.addColorStop(.55,'#9aa2aa');gr.addColorStop(1,'#6c747c');g.fillStyle=gr;g.fillRect(0,0,1024,256);
  g.fillStyle='rgba(0,0,0,.1)';for(let x=0;x<1024;x+=7)g.fillRect(x,172,2,70);
  g.fillStyle='#1b232b';for(const[a,b]of wins)rr(g,a,62,b-a,70,6);
  for(const d of doors){g.fillStyle='#aab1b7';g.fillRect(d-56,34,112,208);g.fillStyle='#7d858c';g.fillRect(d-1,34,2,208);g.fillStyle='#1b232b';rr(g,d-44,56,32,84,4);rr(g,d+12,56,32,84,4);g.fillStyle='rgba(0,0,0,.35)';g.fillRect(d-56,34,2,208);g.fillRect(d+54,34,2,208);}
  g.fillStyle=color;g.fillRect(0,150,1024,14);
  g.fillStyle='#30363b';g.font=`600 20px ${FONT}`;g.fillText(String(1000+Math.floor(rnd()*8999)),36,34);});
 const sideE=canv(1024,256,g=>{g.fillStyle='#000';g.fillRect(0,0,1024,256);g.fillStyle='#fff1cf';for(const[a,b]of wins)g.fillRect(a+3,65,b-a-6,64);for(const d of doors){g.fillRect(d-42,58,28,80);g.fillRect(d+14,58,28,80);}
  g.fillStyle='rgba(0,0,0,.5)';for(let i=0;i<20;i++){const x=rnd()*1024;g.beginPath();g.ellipse(x,122,10,22,0,0,7);g.fill();g.beginPath();g.arc(x,92,8,0,7);g.fill();}});
 const sideO=canv(1024,256,g=>{g.drawImage(side,0,0);for(const d of doors){const gr=g.createLinearGradient(0,34,0,242);gr.addColorStop(0,'#cfc6b3');gr.addColorStop(.8,'#8f8778');gr.addColorStop(1,'#4a4640');g.fillStyle=gr;g.fillRect(d-56,34,112,208);g.fillStyle='#d9dde0';g.fillRect(d-2,40,4,200);g.fillStyle='rgba(0,0,0,.55)';g.fillRect(d-56,34,112,4);g.fillRect(d-56,34,3,208);g.fillRect(d+53,34,3,208);}});
 const sideOE=canv(1024,256,g=>{g.drawImage(sideE,0,0);for(const d of doors){const gr=g.createLinearGradient(0,34,0,242);gr.addColorStop(0,'rgba(255,240,210,.95)');gr.addColorStop(1,'rgba(120,110,95,.6)');g.fillStyle=gr;g.fillRect(d-53,38,106,204);}});
 const end=(kind)=>{const c=canv(256,256,g=>{const gr=g.createLinearGradient(0,0,0,256);gr.addColorStop(0,'#d5d9dd');gr.addColorStop(1,'#8f969d');g.fillStyle=gr;g.fillRect(0,0,256,256);
   if(kind==='gang'){g.fillStyle='#30363b';rr(g,88,40,80,200,6);g.fillStyle='#1b232b';rr(g,100,56,56,70,5);return;}
   g.fillStyle='#161c22';rr(g,26,40,204,88,12);g.fillStyle='#0b0d0f';g.fillRect(64,10,128,26);g.fillStyle=color;g.beginPath();g.arc(84,23,10,0,7);g.fill();g.fillStyle='#fff';g.font=`700 15px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.fillText(letter,84,24);
   g.fillStyle=color;g.fillRect(0,150,256,14);g.fillStyle=kind==='front'?'#eef2f5':'#7a1313';g.beginPath();g.arc(50,198,14,0,7);g.arc(206,198,14,0,7);g.fill();});
  const e=canv(256,256,g=>{g.fillStyle='#000';g.fillRect(0,0,256,256);if(kind==='gang'){g.fillStyle='#fff1cf';g.fillRect(100,56,56,70);return;}g.fillStyle='#262b30';g.fillRect(26,40,204,88);g.fillStyle='#fff';g.font=`700 15px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.fillStyle=color;g.beginPath();g.arc(84,23,10,0,7);g.fill();g.fillStyle='#ffd27a';g.fillText(letter,84,24);g.fillStyle='#ffcf6b';g.fillRect(100,18,80,10);g.fillStyle=kind==='front'?'#ffffff':'#ff2a1a';g.beginPath();g.arc(50,198,14,0,7);g.arc(206,198,14,0,7);g.fill();});
  return[tex(c),tex(e)];};
 return{side:[tex(side),tex(sideE)],sideO:[tex(sideO),tex(sideOE)],front:end('front'),rear:end('rear'),gang:end('gang')};
}
let LEAFM=null;function leafMat(){if(LEAFM)return LEAFM;const c=canv(64,192,g=>{const gr=g.createLinearGradient(0,0,64,0);gr.addColorStop(0,'#a7aeb5');gr.addColorStop(1,'#c3c9ce');g.fillStyle=gr;g.fillRect(0,0,64,192);g.fillStyle='#1b232b';rr(g,10,20,44,78,5);g.fillStyle='rgba(0,0,0,.3)';g.fillRect(0,0,64,3);g.fillRect(0,0,3,192);});const e=canv(64,192,g=>{g.fillStyle='#000';g.fillRect(0,0,64,192);g.fillStyle='#fff1cf';g.fillRect(12,22,40,74);});
 LEAFM=std({map:tex(c),emissiveMap:tex(e),emissive:'#ffffff',emissiveIntensity:1,metalness:.55,roughness:.33});return LEAFM;}
function busTex(color,num,dest){
 const side=canv(1024,256,g=>{g.fillStyle='#eef0f1';g.fillRect(0,0,1024,256);g.fillStyle=color;g.fillRect(0,172,1024,58);g.fillStyle='#c9ccd0';g.fillRect(0,230,1024,26);g.fillStyle='#1c242b';for(let x=30;x<1000;x+=118)rr(g,x,52,104,96,7);g.fillStyle='#2a3036';rr(g,900,44,84,190,6);rr(g,460,44,84,190,6);g.fillStyle='#fff';g.font=`700 34px ${FONT}`;g.fillText(num,40,214);});
 const front=canv(256,256,g=>{g.fillStyle='#eef0f1';g.fillRect(0,0,256,256);g.fillStyle='#1c242b';rr(g,16,54,224,120,10);g.fillStyle='#0b0d0f';g.fillRect(20,10,216,36);g.fillStyle=color;g.fillRect(0,186,256,42);g.fillStyle='#f4f6f8';g.beginPath();g.arc(40,208,11,0,7);g.arc(216,208,11,0,7);g.fill();});
 const frontE=canv(256,256,g=>{g.fillStyle='#000';g.fillRect(0,0,256,256);g.fillStyle='#ffcf6b';g.font=`700 24px ${FONT}`;g.textBaseline='middle';g.fillText(num+'  '+dest,28,29);g.fillStyle='#fff';g.beginPath();g.arc(40,208,11,0,7);g.arc(216,208,11,0,7);g.fill();g.fillStyle='rgba(255,240,210,.25)';g.fillRect(16,54,224,120);});
 const rear=canv(256,256,g=>{g.fillStyle='#eef0f1';g.fillRect(0,0,256,256);g.fillStyle='#1c242b';rr(g,40,40,176,70,8);g.fillStyle=color;g.fillRect(0,186,256,42);g.fillStyle='#8a1010';g.fillRect(14,150,30,26);g.fillRect(212,150,30,26);});
 const rearE=canv(256,256,g=>{g.fillStyle='#000';g.fillRect(0,0,256,256);g.fillStyle='#ff2a1a';g.fillRect(14,150,30,26);g.fillRect(212,150,30,26);});
 const sideE=canv(1024,256,g=>{g.fillStyle='#000';g.fillRect(0,0,1024,256);g.fillStyle='#fff1cf';for(let x=30;x<1000;x+=118)g.fillRect(x+3,55,98,90);});
 return{side:[tex(side),tex(sideE)],front:[tex(front),tex(frontE)],rear:[tex(rear),tex(rearE)]};
}

// ---------- materials ----------
const std=o=>new T.MeshStandardMaterial(o);
const MAT={};
const TX={};
function makeMaterials(){
 seed=777;
 STY.forEach(s=>{const f=drawFacade(s);s.mat=std({map:f.col,emissiveMap:f.em,emissive:0xffffff,emissiveIntensity:0,roughness:s.rough,metalness:s.metal});});
 NVS.forEach(s=>{const f=drawFacade(s);s.mat=std({map:f.col,emissiveMap:f.em,emissive:0xffffff,emissiveIntensity:0,roughness:s.rough,metalness:s.metal,vertexColors:true});});
 const st=canv(512,128,g=>{g.fillStyle='#3a3530';g.fillRect(0,0,512,128);const cols=['#b8322a','#1f5e8c','#2d6b4f','#c58b2a','#5a3d7a','#26292c','#8a5a3a','#1b6f74'];for(let c=0;c<8;c++){const X=c*64,sc=pick(cols);g.fillStyle=sc;g.fillRect(X,6,64,20);g.fillStyle='rgba(255,255,255,.8)';g.fillRect(X+10,13,16+rnd()*28,6);const gr=g.createLinearGradient(0,30,0,128);gr.addColorStop(0,'#a6b8c6');gr.addColorStop(1,'#26313a');g.fillStyle=gr;g.fillRect(X+3,30,58,98);g.fillStyle='#2a2522';g.fillRect(X,30,3,98);g.fillRect(X+61,30,3,98);if(c%3===1){g.fillStyle='#1d1a18';g.fillRect(X+22,62,20,66);}if(rnd()<.5){g.fillStyle=sc;g.globalAlpha=.88;g.beginPath();g.moveTo(X+2,26);g.lineTo(X+62,26);g.lineTo(X+58,42);g.lineTo(X+6,42);g.fill();g.globalAlpha=1;}}});
 const stE=canv(512,128,g=>{g.fillStyle='#000';g.fillRect(0,0,512,128);for(let c=0;c<8;c++){const X=c*64;g.fillStyle=`rgba(255,${(200+rnd()*40)|0},150,.95)`;g.fillRect(X+3,44,58,84);g.fillStyle='rgba(255,255,255,.95)';g.fillRect(X+10,13,30,6);}});
 MAT.store=std({map:tex(st),emissiveMap:tex(stE),emissive:0xffffff,emissiveIntensity:0,roughness:.6});
 TX.road=tex(canv(256,256,(g,w,h)=>noise(g,w,h,'#3a3d41',.13,9000,2)));
 MAT.road=std({map:TX.road,roughness:.92});
 MAT.walk=std({map:tex(canv(256,256,(g,w,h)=>{noise(g,w,h,'#b5b2aa',.1,6000,2);g.fillStyle='rgba(0,0,0,.14)';for(let i=0;i<=256;i+=64){g.fillRect(i,0,2,256);g.fillRect(0,i,256,2);}})),roughness:.9});
 MAT.grass=std({map:tex(canv(256,256,(g,w,h)=>{noise(g,w,h,'#5f7e40',.2,12000,2);for(let i=0;i<8;i++){g.fillStyle=i%2?'rgba(255,255,255,.04)':'rgba(0,0,0,.05)';g.fillRect(0,i*32,256,32);}})),roughness:1});
 MAT.grassE=std({map:tex(canv(256,256,(g,w,h)=>noise(g,w,h,'#6b8150',.22,12000,3))),roughness:1});
 MAT.far=std({map:tex(canv(256,256,(g,w,h)=>{noise(g,w,h,'#6b7064',.18,9000,3);})),roughness:1});
 MAT.plaza=std({map:tex(canv(256,256,(g,w,h)=>{noise(g,w,h,'#c9c2b4',.1,5000,2);g.fillStyle='rgba(90,70,50,.16)';for(let i=0;i<=256;i+=32){g.fillRect(i,0,1.5,256);g.fillRect(0,i,256,1.5);}})),roughness:.85});
 MAT.roof=std({map:tex(canv(128,128,(g,w,h)=>noise(g,w,h,'#77797b',.25,4000,1.5))),roughness:.95});
 MAT.roofV=std({map:tex(canv(128,128,(g,w,h)=>noise(g,w,h,'#ffffff',.25,4000,1.5))),roughness:.9,vertexColors:true});
 MAT.conc=std({map:tex(canv(128,128,(g,w,h)=>noise(g,w,h,'#a9a7a1',.14,3000,2))),roughness:.9});
 MAT.white=std({color:'#ecebe5',roughness:.8,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
 MAT.yellow=std({color:'#e7b72c',roughness:.8,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
 MAT.tarmac=std({map:tex(canv(256,256,(g,w,h)=>noise(g,w,h,'#2f3134',.12,8000,2))),roughness:.9,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
 MAT.apron=std({map:tex(canv(256,256,(g,w,h)=>{noise(g,w,h,'#9c9b96',.1,6000,2);g.fillStyle='rgba(0,0,0,.12)';for(let i=0;i<=256;i+=128){g.fillRect(i,0,2,256);g.fillRect(0,i,256,2);}})),roughness:.9,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
 MAT.dark=std({color:'#2b3137',roughness:.5,metalness:.4});
 MAT.glass=std({color:'#9fc3d2',roughness:.05,metalness:.2,transparent:true,opacity:.32,depthWrite:false});
 MAT.trunk=std({color:'#5a4331',roughness:1});
 MAT.leaf=std({color:'#ffffff',roughness:.95});
 MAT.lampHead=new T.MeshStandardMaterial({color:'#e8e2d0',emissive:'#ffd59a',emissiveIntensity:0,roughness:.4});
 TX.pool=tex(canv(128,128,g=>{const gr=g.createRadialGradient(64,64,0,64,64,64);gr.addColorStop(0,'rgba(255,205,140,.9)');gr.addColorStop(.45,'rgba(255,190,120,.35)');gr.addColorStop(1,'rgba(255,180,110,0)');g.fillStyle=gr;g.fillRect(0,0,128,128);}));
 MAT.pool=new T.MeshBasicMaterial({map:TX.pool,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending,fog:false});
 // water
 const wn=(()=>{const S=256,H=new Float32Array(S*S);for(let k=0;k<24;k++){const fx=1+Math.floor(rnd()*6),fy=1+Math.floor(rnd()*6),ph=rnd()*6.28,a=1/(fx+fy);for(let y=0;y<S;y++)for(let x=0;x<S;x++)H[y*S+x]+=a*Math.sin(2*PI*(fx*x+fy*y)/S+ph);}
  const c=canv(S,S,g=>{const im=g.createImageData(S,S);for(let y=0;y<S;y++)for(let x=0;x<S;x++){const i=y*S+x;const dx=H[y*S+(x+1)%S]-H[y*S+(x+S-1)%S],dy=H[((y+1)%S)*S+x]-H[((y+S-1)%S)*S+x];const nx=-dx*2.2,ny=-dy*2.2,l=Math.hypot(nx,ny,1);im.data[i*4]=(nx/l*.5+.5)*255;im.data[i*4+1]=(ny/l*.5+.5)*255;im.data[i*4+2]=(1/l*.5+.5)*255;im.data[i*4+3]=255;}g.putImageData(im,0,0);});return tex(c,false);})();
 wn.repeat.set(30,30);TX.wn=wn;
 MAT.water=std({color:'#1d4b5e',roughness:.1,metalness:.25,normalMap:wn,normalScale:new T.Vector2(.45,.45)});
 MAT.fount=std({color:'#3a6f86',roughness:.05,metalness:.3,normalMap:wn,normalScale:new T.Vector2(.3,.3)});
 // underground
 TX.tunnel=tex(canv(256,256,(g,w,h)=>{noise(g,w,h,'#6f6c67',.18,7000,3);g.fillStyle='rgba(0,0,0,.18)';g.fillRect(0,0,256,3);g.fillRect(0,0,3,256);for(let i=0;i<12;i++){g.fillStyle=`rgba(40,30,20,${rnd()*.12})`;g.fillRect(rnd()*256,0,8+rnd()*20,256);}}));
 MAT.tunnel=std({map:TX.tunnel,roughness:.95});
 MAT.ceil=std({map:tex(canv(128,128,(g,w,h)=>{noise(g,w,h,'#55534f',.14,3000,2);g.fillStyle='rgba(0,0,0,.22)';g.fillRect(0,0,128,4);})),roughness:.95});
 MAT.ballast=std({map:tex(canv(128,128,(g,w,h)=>noise(g,w,h,'#4a4744',.45,6000,2))),roughness:1});
 MAT.platform=std({map:tex(canv(256,256,(g,w,h)=>{noise(g,w,h,'#8e8b85',.12,5000,2);g.fillStyle='rgba(0,0,0,.12)';for(let i=0;i<=256;i+=64)g.fillRect(i,0,1.5,256);})),roughness:.8});
 MAT.edge=std({color:'#d9b52a',roughness:.7});
 MAT.steel=std({color:'#8d949a',roughness:.35,metalness:.85});
 MAT.col=std({color:'#3c4f5c',roughness:.55,metalness:.3});
 MAT.fixture=new T.MeshStandardMaterial({color:'#fff4dc',emissive:'#fff1d8',emissiveIntensity:2.2});
 MAT.tlight=new T.MeshStandardMaterial({color:'#ffe2b0',emissive:'#ffd08a',emissiveIntensity:2});
 MAT.wood=std({color:'#7a5a3c',roughness:.8});
 MAT.helipad=std({map:tex(canv(256,256,g=>{g.fillStyle='#2b2e32';g.fillRect(0,0,256,256);g.strokeStyle='#f1f1ee';g.lineWidth=8;g.beginPath();g.arc(128,128,108,0,7);g.stroke();g.fillStyle='#f1f1ee';g.font=`700 130px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.fillText('H',128,136);g.fillStyle='#e7b72c';for(let a=0;a<16;a++){const r=a/16*PI*2;g.beginPath();g.arc(128+Math.cos(r)*122,128+Math.sin(r)*122,4,0,7);g.fill();}})),roughness:.8});
 MAT.planeW=std({color:'#f3f4f5',roughness:.35,metalness:.3});
 MAT.planeG=std({color:'#aeb4ba',roughness:.4,metalness:.5,side:T.DoubleSide});
 MAT.rubber=std({color:'#1d1f22',roughness:.9});
 MAT.cloud=new T.SpriteMaterial({map:tex(canv(256,256,g=>{for(let i=0;i<26;i++){const x=40+rnd()*176,y=80+rnd()*96,r=26+rnd()*52;const gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,'rgba(255,255,255,.55)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,256,256);}})),transparent:true,depthWrite:false,opacity:.9,fog:false});
}
