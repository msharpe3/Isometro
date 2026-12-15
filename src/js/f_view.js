// ---------- light, sky, time of day ----------
const hemi=new T.HemisphereLight(0xffffff,0x444444,.6);scene.add(hemi);
const sun=new T.DirectionalLight(0xffffff,2);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0004;sun.shadow.normalBias=.6;sun.shadow.camera.near=1;sun.shadow.camera.far=3000;scene.add(sun,sun.target);
const SUNDIR=new T.Vector3(.4,.7,.4).normalize();
const skyC=document.createElement('canvas');skyC.width=2;skyC.height=256;const skyT=new T.CanvasTexture(skyC);skyT.encoding=T.sRGBEncoding;
const UNDER_BG=new T.Color('#06080a'),XRAY_BG=new T.Color('#0d1216');
const pmrem=new T.PMREMGenerator(renderer);
const envScene=new T.Scene(),envGeo=new T.SphereGeometry(100,32,16),envSun=new T.Mesh(new T.SphereGeometry(9,12,8),new T.MeshBasicMaterial({color:'#ffffff'}));
envScene.add(new T.Mesh(envGeo,new T.MeshBasicMaterial({side:T.BackSide,vertexColors:true})),envSun);
let envRT=null,envKey='',ENV_UNDER=null;
function envFrom(top,hor,ground,sunCol,sunDir){const pos=envGeo.attributes.position,c1=new T.Color(top),c2=new T.Color(hor),c3=new T.Color(ground),c=new T.Color(),cols=[];
 for(let i=0;i<pos.count;i++){const y=pos.getY(i)/100;if(y>=0)c.copy(c2).lerp(c1,Math.pow(y,.55));else c.copy(c2).lerp(c3,Math.min(1,-y*4));cols.push(c.r,c.g,c.b);}
 envGeo.setAttribute('color',new T.Float32BufferAttribute(cols,3));
 if(sunDir){envSun.visible=true;envSun.material.color.set(sunCol).multiplyScalar(6);envSun.position.copy(sunDir).multiplyScalar(85);}else envSun.visible=false;
 return pmrem.fromScene(envScene,.03);}
const PRE={
 day:{top:'#3f7fd6',mid:'#8fb8e8',hor:'#d8e7f4',fog:'#cddff0',sunC:'#fff1dc',sunI:2.7,hs:'#cfe0ff',hg:'#7a6f62',hi:.62,win:0,lamps:0,exp:1,cloud:'#ffffff',gnd:'#5d5a52'},
 gold:{top:'#4a6fb4',mid:'#d9a98a',hor:'#f6c58f',fog:'#e6c7a8',sunC:'#ffc07f',sunI:2.3,hs:'#b9c3e6',hg:'#6b5446',hi:.55,win:.25,lamps:0,exp:1,cloud:'#ffe2c6',gnd:'#4f4339'},
 dusk:{top:'#1d2a5c',mid:'#6d4f86',hor:'#f08a5d',fog:'#7d6a8a',sunC:'#ff8f5a',sunI:.9,hs:'#7272aa',hg:'#3a2c30',hi:.5,win:.85,lamps:.8,exp:1.05,cloud:'#d9a3a8',gnd:'#2c2328'},
 night:{top:'#03060e',mid:'#0b1428',hor:'#1f2b49',fog:'#141c30',sunC:'#a9bdff',sunI:.6,hs:'#4a5f99',hg:'#15171f',hi:.8,win:1,lamps:1,exp:1.3,cloud:'#3a4560',gnd:'#0b0c10'}};
const hx=h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];
const mixHex=(a,b,t)=>{const A=hx(a),B=hx(b);return'#'+A.map((v,i)=>Math.round(lerp(v,B[i],t)).toString(16).padStart(2,'0')).join('');};
function mixP(a,b,t){const o={};for(const k in a)o[k]=typeof a[k]==='string'?mixHex(a[k],b[k],t):lerp(a[k],b[k],t);return o;}
function blendAt(alt){if(alt>=20)return PRE.day;if(alt>=6)return mixP(PRE.gold,PRE.day,(alt-6)/14);if(alt>=-2)return mixP(PRE.dusk,PRE.gold,(alt+2)/8);if(alt>=-10)return mixP(PRE.night,PRE.dusk,(alt+10)/8);return PRE.night;}
// sun position over Manhattan (lat 40.75, lon -73.98); azimuth turned into the street grid (29 deg)
function solar(ep){const d=new Date(ep*1000),lat=40.75*PI/180,y0=Date.UTC(d.getUTCFullYear(),0,0),Nd=Math.floor((d.getTime()-y0)/864e5);
 const decl=23.44*PI/180*Math.sin(2*PI*(284+Nd)/365);const B=2*PI*(Nd-81)/364,eot=9.87*Math.sin(2*B)-7.53*Math.cos(B)-1.5*Math.sin(B);
 const solarH=d.getUTCHours()+d.getUTCMinutes()/60+d.getUTCSeconds()/3600-73.98/15+eot/60;const ha=(solarH-12)*15*PI/180;
 const sa=Math.sin(lat)*Math.sin(decl)+Math.cos(lat)*Math.cos(decl)*Math.cos(ha);const alt=Math.asin(sa);
 let az=Math.acos(clamp((Math.sin(decl)-sa*Math.sin(lat))/(Math.cos(alt)*Math.cos(lat)),-1,1));if(ha>0)az=2*PI-az;
 return{alt:alt*180/PI,az:az*180/PI};}
const TODS={auto:null,day:{alt:48,az:200},sunset:{alt:3,az:245},night:{alt:-30,az:300}};
function sunPos(){return state.tod==='auto'?solar(nowS()):TODS[state.tod];}
let fogNF=[800,3000];
function applyTod(){
 const{alt,az}=sunPos(),P=blendAt(alt);state.P=P;state.alt=alt;
 const moon=alt<-4,el=Math.max(moon?40:alt,6)*PI/180,azr=((moon?az+150:az)-29)*PI/180;
 SUNDIR.set(Math.cos(el)*Math.sin(azr),Math.sin(el),-Math.cos(el)*Math.cos(azr));
 if(state.env==='xray'){XRAY_BG.set(P.top).lerp(new T.Color('#0b1014'),.75);}
 if(state.env==='under'){scene.background=UNDER_BG;scene.fog.color.copy(UNDER_BG);sun.intensity=0;hemi.intensity=.28;hemi.color.set('#fff1d6');hemi.groundColor.set('#2a2622');scene.environment=ENV_UNDER;renderer.toneMappingExposure=1.15;UND.hallLights.forEach(l=>l.intensity=1.5);}
 else{
  const g=skyC.getContext('2d'),gr=g.createLinearGradient(0,0,0,256);gr.addColorStop(0,P.top);gr.addColorStop(.55,P.mid);gr.addColorStop(1,P.hor);g.fillStyle=gr;g.fillRect(0,0,2,256);skyT.needsUpdate=true;
  scene.background=state.env==='xray'?XRAY_BG:skyT;scene.fog.color.copy(state.env==='xray'?XRAY_BG:new T.Color(P.fog));sun.color.set(P.sunC);sun.intensity=P.sunI;hemi.color.set(P.hs);hemi.groundColor.set(P.hg);hemi.intensity=P.hi;renderer.toneMappingExposure=P.exp;
  UND.hallLights.forEach(l=>l.intensity=state.env==='xray'?0:0);
  const key=Math.round(alt/3)+'|'+state.tod;
  if(key!==envKey){envKey=key;const old=envRT;envRT=envFrom(P.top,P.hor,P.gnd,P.sunC,moon?null:SUNDIR);if(old)old.dispose();}
  scene.environment=envRT.texture;
 }
 STY.forEach(s=>s.mat.emissiveIntensity=P.win*1.15);WINM.forEach(m=>m.emissiveIntensity=P.win*1.15);MAT.store.emissiveIntensity=P.win*1.5;FADEM.forEach((m,i)=>{if(i<STY.length)m.emissiveIntensity=P.win*1.15;else if(m.emissive&&i===STY.length)m.emissiveIntensity=P.win*1.5;});
 MAT.lampHead.emissiveIntensity=P.lamps*3;MAT.pool.opacity=P.lamps*.5;MAT.poolMesh.visible=P.lamps>.05;
 MAT.ksign.emissiveIntensity=.15+P.win*.9;MAT.ad.emissiveIntensity=.2+P.win*1.1;MAT.globe.emissiveIntensity=.4+P.win*2.4;
 MAT.gcm.forEach(m=>m.emissiveIntensity=P.win*1.1);MAT.chrysler.emissiveIntensity=P.win*.5;MAT.crown.emissiveIntensity=P.win*1.6;MAT.esbTop.emissiveIntensity=P.win*2.2;MAT.un.emissiveIntensity=P.win*.6;
 (MAT.billMeshes||[]).forEach(m=>m.visible=true);
 MAT.cloud.color.set(P.cloud);
 const ic=$('#tod');const k=state.tod==='auto'?(alt>6?'sun':alt>-6?'dusk':'moon'):{day:'sun',sunset:'dusk',night:'moon'}[state.tod];
 ic.innerHTML=ico(k)+`<b>${state.tod==='auto'?'Live':state.tod==='day'?'Day':state.tod==='sunset'?'Sunset':'Night'}</b>`;
 ic.setAttribute('aria-label','Lighting: '+(state.tod==='auto'?'matches your clock':state.tod)+'. Tap to change');
}

// ---------- camera rig ----------
const cam={kind:'pan',L:V(20,0,40),r:1800,yaw:PI/4,pitch:.6155,fov:14,rmin:500,rmax:3200,bounds:[-1100,900,-1300,900]};
const look=new T.Vector3();
let viewOff={y:0,x:0,ty:0,tx:0};
function fitR(need=250){const a=Math.max(.3,camera.aspect);return Math.max(need*5.4,need/(2*Math.tan(7*PI/180)*a));}
function applyCam(){
 const cp=Math.cos(cam.pitch);
 if(cam.kind==='look'){camera.position.copy(cam.L);look.set(cam.L.x+cp*Math.sin(cam.yaw),cam.L.y+Math.sin(cam.pitch),cam.L.z+cp*Math.cos(cam.yaw));}
 else{camera.position.set(cam.L.x+cam.r*cp*Math.sin(cam.yaw),cam.L.y+cam.r*Math.sin(cam.pitch),cam.L.z+cam.r*cp*Math.cos(cam.yaw));look.copy(cam.L);}
 camera.lookAt(look);camera.fov=cam.fov;
}
function setCam(kind,pos,lk,fov,o={}){
 cam.kind=kind;cam.fov=fov;
 const d=V(...lk).sub(V(...pos));
 if(kind==='look'){cam.L=V(...pos);d.normalize();cam.yaw=Math.atan2(d.x,d.z);cam.pitch=Math.asin(d.y);cam.r=1;}
 else{cam.L=V(...lk);d.negate();cam.r=d.length();cam.yaw=Math.atan2(d.x,d.z);cam.pitch=Math.asin(d.y/cam.r);}
 cam.rmin=o.rmin??cam.r*.35;cam.rmax=o.rmax??cam.r*1.8;cam.bounds=o.bounds||null;cam.shadow=o.shadow||null;
}
function isoPose(L,mult=1,need){const r=fitR(need)*mult,cp=Math.cos(.6155);return{p:[L[0]+r*cp*Math.sin(PI/4),L[1]+r*Math.sin(.6155),L[2]+r*cp*Math.cos(PI/4)],l:L,f:14,r};}
function updateNearFar(){
 const d=camera.position.distanceTo(look);
 camera.near=clamp(d*.12,.12,500);camera.far=Math.max(2600,d*4);
 if(state.env==='under'){scene.fog.near=40;scene.fog.far=320;}else{scene.fog.near=d*1.02+60;scene.fog.far=d*1.4+900;}
 camera.updateProjectionMatrix();
}
function updateShadow(){
 const f=anim?look:(cam.kind==='look'?look:cam.L);
 const ext=state.env==='under'?0:(state.sec==='air'&&!state.map?900:clamp(camera.position.distanceTo(look)*.17,90,420));
 const sc=sun.shadow.camera;if(sc.right!==ext&&ext){sc.left=-ext;sc.right=ext;sc.top=ext;sc.bottom=-ext;sc.updateProjectionMatrix();}
 const gx=Math.round(f.x/4)*4,gz=Math.round(f.z/4)*4;
 sun.target.position.set(gx,0,gz);sun.position.set(gx+SUNDIR.x*1400,SUNDIR.y*1400,gz+SUNDIR.z*1400);sun.target.updateMatrixWorld();
}
function setViewOffset(){
 const W=innerWidth,H=innerHeight,sh=$('#sheet').getBoundingClientRect(),wide=W>=900;
 if(wide){viewOff.tx=-(sh.right)/2;viewOff.ty=-20;}else{const top=70;viewOff.tx=0;viewOff.ty=Math.max(0,(H-sh.top)-top)/2;}
}
function stepViewOffset(dt){
 const k=Math.min(1,dt*5);viewOff.x+=(viewOff.tx-viewOff.x)*k;viewOff.y+=(viewOff.ty-viewOff.y)*k;
 const W=innerWidth,H=innerHeight;camera.setViewOffset(W,H,viewOff.x,viewOff.y,W,H);
}

// controls
const PTR=new Map();let pinch0=0;
function worldPerPx(){return 2*camera.position.distanceTo(look)*Math.tan(camera.fov*PI/360)/innerHeight;}
function dragBy(dx,dy){
 if(anim||state.busy)return;
 if(cam.kind==='pan'){const s=worldPerPx(),cy=Math.cos(cam.yaw),sy=Math.sin(cam.yaw);
  const rx=cy,rz=-sy,fx=-sy,fz=-cy;const k=1/Math.max(.35,Math.sin(cam.pitch));
  cam.L.x+=-rx*dx*s+fx*dy*s*k;cam.L.z+=-rz*dx*s+fz*dy*s*k;
  if(cam.bounds){cam.L.x=clamp(cam.L.x,cam.bounds[0],cam.bounds[1]);cam.L.z=clamp(cam.L.z,cam.bounds[2],cam.bounds[3]);}}
 else if(cam.kind==='orbit'){cam.yaw-=dx*.006;cam.pitch=clamp(cam.pitch+dy*.004,.08,1.35);}
 else if(cam.kind==='look'){lastDrag=performance.now();cam.yaw+=dx*.004;cam.pitch=clamp(cam.pitch+dy*.003,-.6,.5);}
}
function zoomBy(f){if(anim||state.busy)return;if(cam.kind==='look'){cam.fov=clamp(cam.fov*f,30,75);return;}cam.r=clamp(cam.r*f,cam.rmin,cam.rmax);}
cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);PTR.set(e.pointerId,{x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,t:performance.now(),n:PTR.size});if(PTR.size===2){const[a,b]=[...PTR.values()];pinch0=Math.hypot(a.x-b.x,a.y-b.y);}});
cv.addEventListener('pointermove',e=>{const p=PTR.get(e.pointerId);if(!p)return;const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;
 if(PTR.size===1)dragBy(dx,dy);else if(PTR.size===2){const[a,b]=[...PTR.values()];const d=Math.hypot(a.x-b.x,a.y-b.y);if(pinch0>0)zoomBy(pinch0/d);pinch0=d;}});
const up=e=>{const p=PTR.get(e.pointerId);PTR.delete(e.pointerId);pinch0=0;
 // a quick tap (no drag) on the city: what's that building?
 if(p&&e.type==='pointerup'&&p.n===0&&PTR.size===0&&Math.hypot(e.clientX-p.sx,e.clientY-p.sy)<8&&performance.now()-p.t<450&&!anim&&!state.busy&&!state.map&&(state.sec==='home'||state.sec==='street'))pickAt(e.clientX,e.clientY);if(PTR.size===2){const[a,b]=[...PTR.values()];pinch0=Math.hypot(a.x-b.x,a.y-b.y);}};
cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
cv.addEventListener('wheel',e=>{e.preventDefault();zoomBy(Math.exp(e.deltaY*.0012));},{passive:false});

// platform: turn to watch an arriving uptown train unless the viewer has looked around recently
let lastDrag=0;
const angD=(a,b)=>((a-b+PI)%(2*PI)+2*PI)%(2*PI)-PI;
function platYaw(u,l){const p=hallPt(u,l,2.4);return Math.atan2(p.x-cam.L.x,p.z-cam.L.z);}
function platformLook(t,dt){
 if(cam.kind!=='look'||state.env!=='under'||anim||state.busy||performance.now()-lastDrag<7000||!UND.gc)return;
 let tgt=platYaw(-12,8.1);
 const a=subArrivals(STIDX['631'],t-30,{d:UPD,n:2}).find(o=>o.t-t>-26);
 if(a&&a.t-t<14){const ex=['4','5'].includes(a.r),l=ex?4.2:13;const v=UND.vis.find(v=>v.line==='lex'&&v.pi===a.pi&&v.dir>0);
  if(v&&a.t-t>0){tgt=Math.atan2(v.p.x-cam.L.x,v.p.z-cam.L.z);}else tgt=platYaw(-4,l*.9);}
 cam.yaw+=angD(tgt,cam.yaw)*Math.min(1,dt*1.1);
}
// fly animation
let anim=null;
function fly(keys,dur,events=[]){
 if(state.skip||REDUCE)dur=Math.min(dur,.05);
 if(anim){const old=anim;anim=null;old.res();}
 return new Promise(res=>{
  const P=[camera.position.clone(),...keys.map(k=>V(...k.p))],Lk=[look.clone(),...keys.map(k=>V(...k.l))],F=[camera.fov,...keys.map(k=>k.f)];
  const TT=[0,...keys.map((k,i)=>k.t??(i+1)/keys.length)];
  anim={t:0,dur,cp:new T.CatmullRomCurve3(P,false,'centripetal'),cl:new T.CatmullRomCurve3(Lk,false,'centripetal'),F,TT,ev:events.map(e=>Object.assign({done:false},e)),res};
 });
}
function stepAnim(dt){
 if(!anim)return;const A=anim;A.t=Math.min(1,A.t+dt/A.dur);if(state.skip)A.t=1;
 const e=easeIO(A.t),n=A.TT.length;let i=0;while(i<n-2&&e>A.TT[i+1])i++;const loc=clamp((e-A.TT[i])/((A.TT[i+1]-A.TT[i])||1),0,1);const u=(i+loc)/(n-1);
 camera.position.copy(A.cp.getPoint(u));look.copy(A.cl.getPoint(u));camera.lookAt(look);camera.fov=lerp(A.F[i],A.F[i+1],loc);
 for(const ev of A.ev)if(!ev.done&&A.t>=ev.at){ev.done=true;ev.fn();}
 if(A.t>=1){anim=null;A.res();}
}
const fadeEl=$('#fade');
function fade(on,ms=280){fadeEl.style.transition=`opacity ${state.skip||REDUCE?0:ms}ms`;fadeEl.style.opacity=on?1:0;return sleep(state.skip||REDUCE?20:ms+20);}

// ---------- 3D labels ----------
const LABS=[];const labEl=$('#lab');
function addLabel(html,pos,secs,cls=''){const el=document.createElement('div');el.className='lb '+cls;el.innerHTML=html;labEl.appendChild(el);const L={el,p:pos,secs,on:false};LABS.push(L);return L;}
const trainLabs=[];
function buildLabels(){
 const L16='style="width:16px;height:16px"';
 addLabel('You',YOU.clone().setY(2.6),['home'],'you');
 addLabel(['4','5','6','7','GS'].map(rbul).join('')+'Grand Central-42 St',V(70,36,STAIR.zc),['home']);
 addLabel('Grand Central Terminal',V(-5,52,-30),['home']);addLabel('Chrysler Building',V(183,330,35),['home']);
 streetLabels();
 for(const Ln of UND.lines)for(const st of Ln.stations){if(!st.g)continue;const p=st.g.position;if(Math.hypot(p.x-40,p.z-60)>900)continue;const rs=NYC.sub.st[st.i][4].split(' ').filter(r=>!/X$/.test(r));addLabel(rs.map(rbul).join('')+esc(st.name),V(p.x,Ln.y+10,p.z),['xray']);}
 for(let i=0;i<10;i++){const L=addLabel('',V(),['xray'],'tr');L.dyn=true;trainLabs.push(L);}
 TRIPLAB=addLabel('',null,[],'you tlab');
}
let TRIPLAB=null;const _up=new T.Vector3(0,3.4,0);
function setTripLabel(){if(!TRIPLAB)return;const T0=state.trip;TRIPLAB.el.innerHTML=T0?'Your train':'';}
function tripPos(){const T0=state.trip;if(!T0||state.map||!T0.live)return null;const t=nowS(),e=t-T0.t0;
 if(T0.kind==='train'&&state.sec==='subway'){const v=UND.vis.find(v=>v.pi===T0.pi&&Math.abs(v.e-e)<3);return v?v.p.clone().add(_up):null;}
 return null;}
const _pv=new T.Vector3();
function updateLabels(t){
 const key=state.map?'map':(state.env==='xray'?'xray':state.env==='under'?'under':state.sec);
 const W=innerWidth,H=innerHeight,hide=!!anim||state.busy;
 const vv=key==='xray'?UND.vis.filter(v=>Math.hypot(v.p.x-40,v.p.z-60)<700).slice(0,trainLabs.length):[];trainLabs.forEach((L,i)=>{const v=vv[i];L.p=v?v.p:null;if(v&&L.key!==v.pi+'|'+v.r){L.key=v.pi+'|'+v.r;L.el.innerHTML=rbul(v.r)+'to '+esc(tidyHead(v.to));}});
 if(TRIPLAB){TRIPLAB.p=tripPos();TRIPLAB.secs=TRIPLAB.p?[key]:[];}
 const boxes=[];
 for(const L of LABS){let on=!!(!hide&&L.p&&L.secs.includes(key));
  if(on){_pv.copy(L.p).project(camera);on=_pv.z<1&&Math.abs(_pv.x)<1.1&&Math.abs(_pv.y)<1.1;if(on){const x=(_pv.x*.5+.5)*W,y=(-_pv.y*.5+.5)*H;
   if(L.avoid){if(!L.w){L.w=L.el.offsetWidth||120;L.h=L.el.offsetHeight||26;}const r=[x-L.w/2-3,y-L.h-9,x+L.w/2+3,y-3];if(boxes.some(b=>r[0]<b[2]&&r[2]>b[0]&&r[1]<b[3]&&r[3]>b[1]))on=false;else boxes.push(r);}
   else if(L.on||L.el.classList.contains('ex')){const w=L.el.offsetWidth||80;boxes.push([x-w/2,y-34,x+w/2,y]);}
   if(on)L.el.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,calc(-100% - 6px))`;}}
  if(on!==L.on){L.on=on;L.el.classList.toggle('v',on);}}
}
