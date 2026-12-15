// ---------- environments & sections ----------
function setEnv(e){
 state.env=e;const U=e==='under',X=e==='xray';
 city.visible=!U;deco.visible=e==='city';underG.visible=U||X;
 UND.edges.forEach(l=>l.visible=X);
 city.children.forEach(o=>{if(!o.userData.gb)o.visible=!X;});
 const soft=new Set([MAT.road,MAT.walk,MAT.grass,MAT.plaza,MAT.far,MAT.white,MAT.yellow,MAT.grassE,MAT.water]);
 GHOST.forEach(m=>{m.transparent=X;m.opacity=X?(soft.has(m)?.16:.05):1;m.depthWrite=!X;m.needsUpdate=true;});
 setFade(e==='city'&&state.sec==='home');
 applyTod();
}
const linePt=(u,l,y)=>{const L=UND.gc.L,q=polyAt(L.P,u);return[q.x+(-q.dz)*l,L.y+y,q.z+q.dx*l];};
const hp=(u,l,y)=>{const p=hallPt(u,l,y);return[p.x,p.y,p.z];};
// your station: Grand Central-42 St (complex 610)
const HERE={cid:'610',name:'Grand Central-42 St'};
let DEFEXIT=null;
function defaultExit(){if(DEFEXIT)return DEFEXIT;const ex=exitsFor(HERE.cid,YOU.x,YOU.z);DEFEXIT=ex.find(e=>e.t===0)||ex[0]||{x:68.5,z:STAIR.zc,t:0,f:3,sid:'631',cid:HERE.cid,title:'E 42 St stairs',kind:'Stairs',short:'Stairs',rs:['4','5','6'],near:[],desc:1};return DEFEXIT;}
const VIEW={
 home:()=>{const P=isoPose([20,0,40],1,innerWidth<600?190:265);return{kind:'pan',p:P.p,l:P.l,f:14,o:{rmin:P.r*.35,rmax:P.r*2.2,bounds:[-1100,900,-1300,900]}};},
 xray:()=>{const P=isoPose([40,-18,60],1,innerWidth<600?300:400);return{kind:'pan',p:P.p,l:P.l,f:14,o:{rmin:P.r*.4,rmax:P.r*2,bounds:[-700,700,-900,700]}};},
 platform:()=>({kind:'look',p:hp(42,8.6,2.95),l:hp(-12,8.1,2.4),f:64}),
 street:()=>streetPose(state.exit||defaultExit())
};
function settle(v){setCam(v.kind,v.p,v.l,v.f,v.o||{});}
function curView(){return VIEW[state.sec==='subway'?(state.env==='xray'?'xray':'platform'):state.sec]();}
function caption(t,s){const c=$('#cap');if(!t){c.classList.remove('on');return;}$('#capT').textContent=t;$('#capS').textContent=s||'';c.classList.add('on');}
function setAccent(sec){const r=document.documentElement.style;if(ACC[sec]){r.setProperty('--acc',ACC[sec]);r.setProperty('--on','#fff');}else{r.removeProperty('--acc');r.removeProperty('--on');}}
function setDock(sec){$$('.dock button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.go===sec)));}

// down the E 42 St stairs, through the Lexington Av tunnel, onto the uptown platform
async function dive(){
 setFade(false);
 await fly([{p:[-60,120,STAIR.zc-9],l:[60,0,STAIR.zc-3],f:40,t:.26},{p:[22,14,STAIR.zc-8],l:[64,1,STAIR.zc-1],f:48,t:.5},{p:[54,1.95,STAIR.zc],l:[64,.6,STAIR.zc],f:52,t:.64},{p:[63,1.2,STAIR.zc],l:[70,-3,STAIR.zc],f:58,t:.78},{p:[68,-2.2,STAIR.zc],l:[76,-6.5,STAIR.zc],f:60,t:.89},{p:[72,-4.9,STAIR.zc],l:[80,-8.6,STAIR.zc],f:62,t:1}],4.2);
 await fade(1,260);
 setEnv('under');const u0=UND.gc.u;
 camera.position.set(...linePt(u0+270,8.6,3.4));look.set(...linePt(u0+200,8.6,3.0));camera.lookAt(look);camera.fov=64;
 const f2=fly([{p:linePt(u0+150,8.6,3.3),l:linePt(u0+90,8.6,3),f:64,t:.42},{p:linePt(u0+82,8.6,3.2),l:linePt(u0+20,8.4,2.8),f:62,t:.78},{p:hp(42,8.6,2.95),l:hp(-12,8.1,2.4),f:64,t:1}],3.6);
 fade(0,340);await f2;settle(VIEW.platform());
}
async function surface(){await fade(1,240);setEnv('city');camera.position.set(66,-.6,STAIR.zc);look.set(55,2,STAIR.zc);camera.lookAt(look);camera.fov=55;await fade(0,260);}
// fly to street level at an exit: rise a little, glide over, drop in across the street
async function toStreet(){setFade(false);const e=state.exit||defaultExit(),v=VIEW.street(),c=camera.position,far=Math.hypot(c.x-e.x,c.z-e.z);
 const mid=[(c.x+e.x)/2,Math.max(90,Math.min(260,far*.35)),(c.z+e.z)/2+40];
 const keys=far>120?[{p:mid,l:[e.x,0,e.z],f:40,t:.45},{p:[v.p[0]*.6+e.x*.4,26,v.p[2]*.6+e.z*.4],l:v.l,f:48,t:.8},{p:v.p,l:v.l,f:v.f,t:1}]:[{p:[v.p[0],v.p[1]+10,v.p[2]],l:v.l,f:50,t:.5},{p:v.p,l:v.l,f:v.f,t:1}];
 await fly(keys,far>120?3.2:1.6);settle(v);}
async function toHome(){const v=VIEW.home(),low=camera.position.y<70;
 await fly(low?[{p:[60,70,170],l:[30,0,60],f:30,t:.35},{p:v.p,l:v.l,f:v.f,t:1}]:[{p:v.p,l:v.l,f:v.f,t:1}],low?2.6:2.3,[{at:.6,fn:()=>setFade(true)}]);settle(v);}
async function toNetwork(){const v=VIEW.xray();
 await fly([{p:hp(30,8.6,6),l:hp(-20,8,2),f:55,t:.16},{p:[90,60,200],l:[40,-15,60],f:40,t:.5},{p:v.p,l:v.l,f:v.f,t:1}],3,[{at:.2,fn:()=>setEnv('xray')}]);settle(v);}
async function toPlatform(){
 await fly([{p:[90,40,190],l:[60,-15,70],f:40,t:.45},{p:hp(64,8.6,5),l:hp(10,8.4,2.5),f:52,t:.82},{p:hp(42,8.6,2.95),l:hp(-12,8.1,2.4),f:64,t:1}],3,[{at:.66,fn:()=>setEnv('under')}]);settle(VIEW.platform());}

function capFor(sec){if(sec==='street'){const e=state.exit||defaultExit();return['Up to the street',e.title||'Station exit'];}return{home:['Back to your station','Grand Central-42 St'],subway:['Heading underground','Grand Central-42 St · 4 5 6 7 S']}[sec];}
async function go(sec,force){
 if(sec==='map'){openMap();return;}
 if(state.busy)return;
 if(state.map)await closeMap(true);
 state.busy=true;state.skip=false;
 const same=sec===state.sec&&!force;
 setDock(sec);setAccent(sec);
 if(sec==='street')setStreetTarget(state.exit||defaultExit());
 if(sec!=='home'&&sec!=='street')clearPick();
 if(!same)caption(...capFor(sec));
 const from=state.sec;state.sec=sec;if(sec==='subway'&&from!=='subway')state.sub='platform';
 renderSheet();
 try{
  if(same){const v=curView();await fly([{p:v.p,l:v.l,f:v.f,t:1}],1.2);settle(v);}
  else{
   if(state.env==='under'&&sec!=='subway')await surface();
   if(state.env==='xray'&&sec!=='subway')setEnv('city');
   if(sec==='subway'){if(state.env==='xray')await toPlatform();else if(state.env!=='under')await dive();}
   else if(sec==='street')await toStreet();else await toHome();
  }
 }finally{caption(null);state.busy=false;state.skip=false;renderSheet();}
}
// show the street around one exit (from the station sheet, the map, or the exits list)
async function goExit(e){exitInfo(e);if(!e.in3d&&e.in3d!==undefined){return;}state.exit=e;if(state.sec==='street'&&!state.map&&!state.busy){setStreetTarget(e);caption('Next exit',e.title);state.busy=true;renderSheet();try{await toStreet();}finally{caption(null);state.busy=false;}}else await go('street',true);}
async function setSub(v){
 if(state.busy||state.sec!=='subway'||v===state.sub)return;
 state.busy=true;state.sub=v;renderSheet();caption(v==='network'?'Seeing through the streets':'Back down to the platform',v==='network'?'Scheduled trains under Midtown':'Grand Central-42 St · uptown 4 5 6');
 try{if(v==='network')await toNetwork();else await toPlatform();}finally{caption(null);state.busy=false;state.skip=false;renderSheet();}
}

// ---------- next trains ----------
// GTFS direction of a station's trains whose next stop is nb
function dirTo(id,nb){const i=STIDX[id],j=STIDX[nb];for(const[pi,k]of SUBIDX[i]){const p=NYC.sub.pats[pi];if(p.s[k+1]===j)return p.d;}return 0;}
let SUBROWS=null;
function initSubRows(){SUBROWS=[
 {st:'631',d:UPD,rs:['4','5','6','6X'],t:'Uptown & The Bronx',s:'Lexington Av · uptown platform'},
 {st:'631',d:1-UPD,rs:['4','5','6','6X'],t:'Downtown & Brooklyn',s:'Lexington Av · downtown platform'},
 {st:'723',d:dirTo('723','721'),rs:['7','7X'],t:'Queens · Flushing',s:'7 platform · lower level'},
 {st:'723',d:dirTo('723','724'),rs:['7','7X'],t:'34 St-Hudson Yards',s:'7 platform · lower level'},
 {st:'901',d:dirTo('901','902'),rs:['GS'],t:'Times Sq-42 St',s:'Shuttle platform'}];}
function nextSub(R,t,n=3){return subArrivals(STIDX[R.st],t-20,{d:R.d,r:R.rs,n}).filter(o=>o.t>t-24);}
const thenTxt=(a,t)=>a.length>1?'then '+a.slice(1,3).map(o=>Math.max(1,Math.round((o.t-t)/60))).join(', ')+' min':'';
function trainRows(){return SUBROWS.map((R,i)=>`<div class="row"><span class="bls" data-sab="${i}">${rbul(R.rs[0])}</span><div class="g"><b>${esc(R.t)}</b><small data-sah2="${i}">${esc(R.s)}</small></div><div class="et"><b data-sa="${i}"></b><small data-sa2="${i}"></small></div></div>`).join('');}

// ---------- exits & places rows (shared with the map) ----------
const XI={stairs:'<path d="M3 20h5v-5h5v-5h5V5h3"/>',elev:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 9l3-3 3 3M9 15l3 3 3-3"/>',esc:'<path d="M3 19h4l9-12h5"/><path d="M3 19v-3h3l9-12h6v3"/>',bldg:'<rect x="5" y="3" width="14" height="18" rx="1"/><path d="M9 7h2M13 7h2M9 11h2M13 11h2M10 21v-5h4v5"/>'};
const xIco=e=>`<svg class="i xi" viewBox="0 0 24 24">${XI[e.t===1?'elev':e.t===2||e.t===7?'esc':e.t===3||e.t===4||e.t===5?'bldg':'stairs']}</svg>`;
function exitRow(e,ref,act='exit',n=1){exitInfo(e);const d=ref?Math.hypot(e.x-ref.x,e.z-ref.z):null;
 return`<button class="row xr" data-act="${act}" data-v="${e.cid}|${e.i}">${xIco(e)}<span class="g"><b>${esc(e.title)}</b><small>${n>1?n+' × ':''}${esc(e.kind)}${e.bld?' · '+esc(e.bld):''}${e.only?' · <em>'+e.only+'</em>':''} · for ${e.rs.slice(0,6).map(r=>rbul(r==='S'?'GS':r)).join('')}</small></span>${d!=null?`<span class="et"><b>${walkMin(d)} min</b><small>walk</small></span>`:''}</button>`;}
function placeRow(p,ref){const c=PCAT[p.c]||PCAT[13];const d=ref?Math.hypot(p.x-ref.x,p.z-ref.z):p.d;return`<div class="row pr"><i class="pd" style="background:${c[1]}"></i><span class="g"><b>${esc(p.n)}</b><small>${c[0]}</small></span><span class="et"><b>${d<60?'here':walkMin(d)+' min'}</b><small>${d<60?'':'walk'}</small></span></div>`;}
const exitById=v=>{const[c,i]=v.split('|');return(EXITS[c]||[])[+i];};

// ---------- the building or spot you tapped ----------
function pickCard(){const I=state.pickI;if(!I||(state.sec!=='home'&&state.sec!=='street'))return'';const X=I.exit,same=s=>s.toLowerCase().replace(/[^a-z0-9]/g,''),pl=(I.places||[]).filter(p=>same(p.n)!==same(I.title));
 return`<div class="bcard"><div class="tr1"><b>${esc(I.title)}</b><button data-act="unpick3" aria-label="Close">${ico('x','style="width:16px;height:16px"')}</button></div>${I.sub?`<small>${esc(I.sub)}</small>`:''}
 ${I.facts.length?`<div class="facts">${I.facts.map(f=>`<span>${esc(f)}</span>`).join('')}</div>`:''}
 ${pl.length?`<p class="in">${I.real?'Also here':'Close by'}: ${pl.map(p=>esc(p.n)).join(' · ')}</p>`:''}
 ${X?`<button class="row xr" data-act="exit" data-v="${X.e.cid}|${X.e.i}">${xIco(X.e)}<span class="g"><b>Nearest subway: ${esc(complexName(X.e.cid))}</b><small>${esc(X.e.title)} · about ${walkMin(X.d)} min walk</small></span><span class="et">${X.e.rs.slice(0,4).map(r=>rbul(r==='S'?'GS':r)).join('')}</span></button>`:''}</div>`;}
// ---------- sheets ----------
let showAllEx=false;
function homeSheet(t){
 const ex=groupExits(exitsFor(HERE.cid,YOU.x,YOU.z)),pl=placesNear(-5,40,320,6);
 return`<div class="hd hs"><div><h2>${HERE.name}</h2><div class="bls">${complexRoutes(HERE.cid).map(r=>rbul(r==='S'?'GS':r)).join('')}</div><p class="sub">Your nearest station · E 42 St &amp; Park Av</p></div></div>
 ${trainRows()}
 <p class="note">Scheduled times from the MTA subway timetable · not live</p>
 <h3>Exits <small class="cnt">${(EXITS[HERE.cid]||[]).length}</small></h3>${(showAllEx?ex:ex.slice(0,5)).map(g=>exitRow(g.e,YOU,'exit',g.n)).join('')}
 ${ex.length>5?`<button class="sec" data-act="allex">${showAllEx?'Show fewer':'Show all exits'}</button>`:''}
 <h3>Around the station</h3>${pl.map(p=>placeRow(p,YOU)).join('')}
 <div class="two"><button class="pri" data-act="go" data-v="subway">${ico('subway')}Platform</button><button class="sec" data-act="go" data-v="map">${ico('map','style="width:18px;height:18px"')} Subway map</button></div>`;}
function streetSheet(t){
 const e=exitInfo(state.exit||defaultExit()),others=groupExits(exitsFor(e.cid,e.x,e.z).filter(o=>o!==e)).slice(0,8),pl=placesNear(e.x,e.z,260,10),nm=complexName(e.cid)||HERE.name;
 return`<div class="hd">${xIco(e)}<div><h2>${esc(e.title)}</h2><p class="sub">${esc(e.kind)} · ${esc(nm)} ${e.rs.slice(0,8).map(r=>rbul(r==='S'?'GS':r)).join('')}</p></div></div>
 ${e.only?`<p class="note warn">${e.only} at this entrance</p>`:''}${e.bld?`<p class="note">Through ${esc(e.bld)}</p>`:''}
 <p class="note">${BLD?'Tap any building to see what it is. Buildings and lots: NYC Open Data'+(/OpenStreetMap/.test(BLD.v||'')?'; 3D shapes, colours and materials © OpenStreetMap contributors':'')+'; named places: CommonPlace.':"Named places are from NYC's CommonPlace data. Landmark towers are modelled; other buildings are stand-ins."}</p>
 <h3>What's here</h3>${pl.length?pl.map(p=>placeRow(p,e)).join(''):'<p class="note">No named places in the city data within a few minutes</p>'}
 ${others.length?`<h3>Other exits at ${esc(nm)}</h3>${others.map(o=>exitRow(o.e,e,'exit',o.n)).join('')}`:''}
 <div class="two"><button class="pri" data-act="go" data-v="map">${ico('map')}Subway map</button><button class="sec" data-act="go" data-v="home">Back to station</button></div>`;}
function subSheet(t){
 return`<div class="hd hs"><div><h2>Grand Central-42 St</h2><div class="bls">${['4','5','6','7','GS'].map(rbul).join('')}</div><p class="sub">Lexington Av, Flushing and Shuttle platforms</p></div></div>
 <div class="seg"><button data-act="sub" data-v="platform" aria-pressed="${state.sub==='platform'}">${ico('subway','style="width:18px;height:18px"')}Platform</button><button data-act="sub" data-v="network" aria-pressed="${state.sub==='network'}">${ico('layers','style="width:18px;height:18px"')}Underground</button></div>
 ${trainRows()}
 <p class="note">Scheduled times from the MTA subway timetable · not live</p>
 <button class="pri" data-act="go" data-v="map">${ico('map')}Subway map &amp; routes</button>`;}
function renderSheet(){
 const t=nowS();let h;
 if(state.map)h=mapSheet(t);else h=tripCard()+pickCard()+(state.sec==='home'?homeSheet(t):state.sec==='street'?streetSheet(t):subSheet(t));
 const sc=$('#sc');sc.innerHTML=h;sc.scrollTop=0;tick();requestAnimationFrame(setViewOffset);
}
function tick(){
 const t=nowS();
 $$('[data-sa]').forEach(e=>{const R=SUBROWS[+e.dataset.sa],a=nextSub(R,t)[0];e.textContent=a?fmtEta(a.t-t,24):'—';e.classList.toggle('now',!!a&&a.t-t<40);});
 $$('[data-sa2]').forEach(e=>{e.textContent=thenTxt(nextSub(SUBROWS[+e.dataset.sa2],t),t);});
 $$('[data-sab]').forEach(e=>{const a=nextSub(SUBROWS[+e.dataset.sab],t)[0];const r=a?a.r:SUBROWS[+e.dataset.sab].rs[0];if(e.dataset.r!==r){e.dataset.r=r;e.innerHTML=rbul(r);}});
 $$('[data-sah2]').forEach(e=>{const R=SUBROWS[+e.dataset.sah2],a=nextSub(R,t)[0];e.textContent=a?'Next: '+rn(a.r)+' to '+tidyHead(a.to):R.s;});
 $$('[data-trip]').forEach(e=>e.textContent=tripStatus(t));
 if(state.map)tickMap(t);
}

// ---------- search: stations and places ----------
let SIDX=null;
function searchIndex(){const o=[],seen=new Set();
 for(const[id,n]of Object.entries(NETS.subway.nodes)){const cid=cidOf(id);if(seen.has(cid))continue;seen.add(cid);const nm=complexName(cid)||n.n;o.push({k:'subway',id,n:nm,sub:'Subway station',b:complexRoutes(cid).slice(0,6).map(r=>rbul(r==='S'?'GS':r)).join(''),pri:0});}
 (NYC.near?NYC.near.poi:[]).forEach((p,i)=>o.push({k:'place',id:i,n:p[2],sub:(PCAT[p[3]]||PCAT[13])[0],b:`<i class="pd" style="background:${(PCAT[p[3]]||PCAT[13])[1]}"></i>`,pri:p[3]===13||p[3]===3?1:2}));
 return o;}
function openSearch(){if(state.busy)return;SIDX=SIDX||searchIndex();$('#srch').hidden=false;$('#q').value='';renderSearch();setTimeout(()=>$('#q').focus(),30);}
function closeSearch(){$('#srch').hidden=true;$('#q').blur();}
const SUGG=['Times Sq-42 St','34 St-Penn Station','14 St-Union Sq','Empire State Building','Rockefeller Center','Atlantic Av-Barclays Ctr','Yankee Stadium'];
function renderSearch(){const q=$('#q').value.trim().toLowerCase();
 let r;if(q){r=SIDX.filter(x=>x.n.toLowerCase().includes(q));r.sort((a,b)=>(a.n.toLowerCase().startsWith(q)?0:1)-(b.n.toLowerCase().startsWith(q)?0:1)||a.pri-b.pri||a.n.length-b.n.length);}
 else r=SUGG.map(n=>SIDX.find(x=>x.n.toLowerCase()===n.toLowerCase())||SIDX.find(x=>x.n.toLowerCase().startsWith(n.toLowerCase()))).filter(Boolean);
 r=r.slice(0,30);
 $('#qr').innerHTML=r.length?r.map(x=>`<button class="row" data-i="${SIDX.indexOf(x)}"><span class="bls">${x.b}</span><span class="g"><b>${esc(x.n)}</b><small>${esc(x.sub)}</small></span></button>`).join(''):'<p class="note" style="padding:14px 0">No matching stations or places</p>';}
async function chooseSearch(x){
 closeSearch();
 if(x.k==='subway'){await openMap('subway',{sel:x.id});return;}
 const p=NYC.near.poi[x.id];let best=null,bd=1e9;for(const[id,n]of Object.entries(NETS.subway.nodes)){const d=Math.hypot(n.x/MS-p[0],n.y/MS-p[1]);if(d<bd){bd=d;best=id;}}
 await openMap('subway',{sel:best,place:x.id});
}

// ---------- wiring ----------
$$('.dock button').forEach(b=>b.addEventListener('click',()=>go(b.dataset.go)));
$('#skip').addEventListener('click',()=>{state.skip=true;});
$('#grip').addEventListener('click',()=>{$('#sheet').classList.toggle('min');});
$('#sheet').addEventListener('transitionend',e=>{if(e.target!==$('#sheet')||e.propertyName!=='max-height')return;setViewOffset();if(state.map)refitMap();});
$('#tod').addEventListener('click',()=>{const o=['auto','day','sunset','night'];state.tod=o[(o.indexOf(state.tod)+1)%4];keep.set('tod',state.tod);envKey='';applyTod();});
$('#where').addEventListener('click',openSearch);
$('#qx').addEventListener('click',closeSearch);
$('#q').addEventListener('input',renderSearch);
$('#qr').addEventListener('click',e=>{const b=e.target.closest('[data-i]');if(b)chooseSearch(SIDX[+b.dataset.i]);});
$('#sc').addEventListener('click',e=>{
 const b=e.target.closest('[data-act]');if(!b)return;const a=b.dataset.act,v=b.dataset.v;
 if(a==='go')go(v);else if(a==='sub')setSub(v);
 else if(a==='allex'){showAllEx=!showAllEx;renderSheet();}
 else if(a==='exit'&&!state.map){const ex=exitById(v);if(ex)goExit(ex);}
 else if(a==='endtrip'){state.trip=null;setTripLabel();renderSheet();}
 else if(a==='unpick3'){clearPick();renderSheet();}
 else mapAct(a,v);
});
addEventListener('keydown',e=>{if(e.key==='Escape'){if(!$('#srch').hidden)closeSearch();else if(state.map)closeMap();}});
