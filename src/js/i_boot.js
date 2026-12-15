// ---------- boot & loop ----------
function resize(){const W=innerWidth,H=innerHeight;renderer.setSize(W,H,false);camera.aspect=W/H;camera.updateProjectionMatrix();setViewOffset();}
addEventListener('resize',()=>{resize();if(state.map)fitMap(MV.focus);else if(!state.busy&&cam.kind==='pan'&&(state.sec==='home'||state.env==='xray')){const v=curView();settle(v);}});
let last=performance.now(),acc1=0,acc30=0,frames=0;
// adaptive quality: drop resolution / shadow detail if frames run slow (only ever steps down)
const QA={lvl:0,acc:0,n:0,since:0,base:Math.min(window.devicePixelRatio||1,2)};
function qaStep(dt,now){if(QA.lvl>=3||anim||state.map||document.hidden){QA.acc=QA.n=0;return;}if(!QA.since)QA.since=now;if(now-QA.since<2500)return;
 QA.acc+=dt;QA.n++;if(QA.acc<3)return;const avg=QA.acc/QA.n;QA.acc=QA.n=0;if(avg>1/27)setQuality(QA.lvl+1);}
function setQuality(l){QA.lvl=l;const dpr=[QA.base,Math.min(QA.base,1.6),Math.min(QA.base,1.25),1][l];renderer.setPixelRatio(dpr);
 if(l>=2&&sun.shadow.mapSize.x>1024){sun.shadow.mapSize.set(1024,1024);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null;}}
 if(l>=3)renderer.shadowMap.autoUpdate=true;resize();}
function loop(now){
 requestAnimationFrame(loop);
 const dt=Math.min(.05,(now-last)/1000);last=now;if(document.hidden)return;
 const t=nowS();
 stepAnim(dt);platformLook(t,dt);if(!anim)applyCam();
 stepViewOffset(dt);updateNearFar();
 const mapIdle=state.map&&!anim;
 if(!mapIdle){
  if(underG.visible)updateTrains(t);
  for(const c of CROWDS)if(c.walkers&&c.root.visible)c.update(t,dt);
  TX.wn.offset.x+=dt*.006;TX.wn.offset.y+=dt*.003;TX.wn2.offset.x+=dt*.004;TX.wn2.offset.y+=dt*.002;
  const ph=(t%1.8)/1.8;MAT.youPulse.scale.setScalar(1+ph*2.4);MAT.youPulse.material.opacity=.7*(1-ph);
  updateShadow();updateLabels(t);
  renderer.render(scene,camera);
 }
 qaStep(dt,now);
 acc1+=dt;acc30+=dt;
 if(acc1>=1){acc1=0;tick();if(UND.board&&state.env==='under')drawBoard(t);}
 if(acc30>=30){acc30=0;if(state.tod==='auto')applyTod();}
}
async function loadData(bar,msg){
 msg.textContent='Loading New York timetables…';
 const res=await fetch(new URL('nyc.json',location.href));if(!res.ok)throw new Error('timetable data ('+res.status+')');
 const total=+res.headers.get('content-length')||510000;
 if(!res.body||!res.body.getReader){const j=await res.json();bar.style.setProperty('--p','30%');return j;}
 const rd=res.body.getReader(),parts=[];let got=0;
 for(;;){const{done,value}=await rd.read();if(done)break;parts.push(value);got+=value.length;bar.style.setProperty('--p',Math.min(30,Math.round(got/Math.max(total,got)*30))+'%');}
 const buf=new Uint8Array(got);let o=0;for(const p of parts){buf.set(p,o);o+=p.length;}
 return JSON.parse(new TextDecoder().decode(buf));
}
async function boot(){
 const msg=$('#bootMsg'),bar=$('#bootBar');let n=0;const steps=7;
 const step=async(m,f)=>{msg.textContent=m;bar.style.setProperty('--p',Math.round(30+ ++n/steps*70)+'%');await sleep(30);f();};
 try{await Promise.race([document.fonts.ready,sleep(1500)]);}catch(e){}
 const bp=fetch(new URL('buildings.json',location.href)).then(r=>r.ok?r.json():null).catch(()=>null);// real buildings, when the data job has made them
 NYC=await loadData(bar,msg);BLD=await bp;if(BLD&&!(BLD.b&&BLD.b.length))BLD=null;
 await step('Reading the timetables…',buildIdx);
 await step('Painting facades…',makeMaterials);
 await step('Raising Midtown…',buildCity);
 await step('Digging the subway…',()=>{buildUnder();ENV_UNDER=envFrom('#5a5348','#3a352f','#1a1815').texture;});
 await step('Finding the exits…',()=>{buildPlaces();buildExits();buildExitMarkers();});
 await step('Drawing the subway map…',()=>{buildNets();initSubRows();scene.traverse(o=>{if(o.isInstancedMesh)o.frustumCulled=false;});buildLabels();resize();setEnv('city');});
 await step('Ready',()=>{settle(VIEW.home());applyCam();renderSheet();setAccent('home');setFade(true);});
 if(renderer.compile)renderer.compile(scene,camera);
 requestAnimationFrame(loop);
 setTimeout(bmLoad,2500);// fetch the subway map's base map in the background
 if(/^(file:|http:\/\/(localhost|127\.0\.0\.1))/.test(location.href))window.__iso={renderer,scene,camera,state,go,openMap,MV,cam,setSub,applyTod,tapStop,pickLine,closeMap,UND,underG,startTrip,CROWDS,QA,NYC,NETS,subArrivals,STIDX,SUBROWS,hallPt,VIEW,settle,applyCam,setEnv,planNow,look,EXITS,exitsFor,placesNear,goExit,selStation,EXM};
 await sleep(120);const b=$('#boot');b.style.transition='opacity .5s';b.style.opacity=0;setTimeout(()=>b.remove(),520);
}
if(!T){$('#bootMsg').textContent='The 3D engine could not load. Check your connection and reload.';}
else boot().catch(err=>{console.error(err);$('#bootMsg').textContent='Something went wrong while building New York: '+(err&&err.message||err);});
