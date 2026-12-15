// ---------- the subway map: stations, exits, where each train stops, trip planning ----------
const MV={key:'subway',net:null,vb:{x:0,y:0,w:800,h:800},pick:null,pdir:0,from:null,to:null,routes:null,ri:0,slot:null,focus:null,raf:0,sel:null,selExit:null,place:null};
const svg=$('#msvg'),mapv=$('#mapv');
let NETS=null;
const gp=(lat,lon)=>{const[x,z]=ll2g(lat,lon);return[x*MS,z*MS];};
// rough Manhattan shoreline and Central Park, for orientation only
const MANH=[[40.7003,-74.0159],[40.7090,-74.0175],[40.7163,-74.0128],[40.7335,-74.0108],[40.7520,-74.0090],[40.7720,-73.9947],[40.7930,-73.9760],[40.8120,-73.9600],[40.8350,-73.9480],[40.8560,-73.9370],[40.8730,-73.9260],[40.8780,-73.9220],[40.8740,-73.9110],[40.8600,-73.9220],[40.8350,-73.9340],[40.8200,-73.9330],[40.8050,-73.9280],[40.7960,-73.9290],[40.7820,-73.9430],[40.7700,-73.9500],[40.7580,-73.9600],[40.7450,-73.9700],[40.7340,-73.9740],[40.7250,-73.9720],[40.7110,-73.9760],[40.7080,-73.9990],[40.7030,-74.0090]];
const CPARK=[[40.7681,-73.9819],[40.7644,-73.9730],[40.7969,-73.9493],[40.8006,-73.9580]];
const SUBORDER=['1','2','3','4','5','6','7','A','C','E','B','D','F','M','G','J','Z','L','N','Q','R','W','GS','FS','H','SI'];
const subGrp=r=>({'6X':'6','7X':'7','FX':'F'})[r]||r;
const sb=r=>rbul(r==='S'?'GS':r);
function headwayOf(rs){let n=0;NYC.sub.pats.forEach((p,pi)=>{if(rs.includes(p.r))n+=(NYC.sub.trips.Weekday[pi]||[]).length;});return clamp(60/(n/2/19),2,20);}
function buildNets(){
 NETS={};const S=NYC.sub;
 const nodes={};S.st.forEach((s,i)=>{nodes[s[0]]={x:s[2]*MS,y:s[3]*MS,n:s[1],i,rs:[...new Set(s[4].split(' ').map(subGrp))]};});
 const lines=S.lines.map((L,i)=>({i,id:subGrp(L.r),r:L.r,c:rcol(L.r),tc:rtc(L.r),stops:L.s.map(si=>S.st[si][0]),pts:L.p.map(q=>Array.isArray(q)?[q[0]*MS,q[1]*MS]:S.st[q][0]),hop:L.hop.map(x=>x/60),to:L.to}));
 const ids=[...new Set(lines.map(L=>L.id))].sort((a,b)=>SUBORDER.indexOf(a)-SUBORDER.indexOf(b));
 const groups=ids.map(id=>{const ls=lines.filter(L=>L.id===id);const h=headwayOf(ls.map(L=>L.r));ls.forEach(L=>L.h=h);const nm=(S.routes[ls[0].r]||['','',''])[2].replace(/\bAvenue\b/g,'Av');return{id,name:nm,c:ls[0].c,tc:ls[0].tc,lines:ls.map(L=>L.i),main:ls.reduce((a,b)=>b.stops.length>a.stops.length?b:a).i,h};});
 const xfer=S.xfer.map(([a,b])=>[S.st[a][0],S.st[b][0],3]);const xs=new Set(xfer.flat());
 const BIG=new Set(['Times Sq-42 St','Grand Central-42 St','34 St-Herald Sq','14 St-Union Sq','W 4 St-Wash Sq','Fulton St','Atlantic Av-Barclays Ctr','59 St-Columbus Circle','Lexington Av/59 St','74 St-Broadway','Jackson Hts-Roosevelt Av','Court Sq-23 St','Jamaica Center-Parsons/Archer','42 St-Port Authority Bus Terminal','34 St-Penn Station','Canal St','Jay St-MetroTech','Broadway Junction','Coney Island-Stillwell Av','Flushing-Main St','161 St-Yankee Stadium','Queensboro Plaza','34 St-Hudson Yards','World Trade Center','South Ferry','125 St','Lexington Av/53 St','Chambers St','Brooklyn Bridge-City Hall','Myrtle-Wyckoff Avs','Bedford Av','Astoria-Ditmars Blvd','Forest Hills-71 Av','Pelham Bay Park','Inwood-207 St','Van Cortlandt Park-242 St']);
 const seenN={};for(const id in nodes){const n=nodes[id];n.x2=n.rs.length>1||xs.has(id);n.big=BIG.has(n.n);const prev=seenN[n.n];if(prev&&Math.hypot(prev.x-n.x,prev.y-n.y)<600*MS)n.nl=1;else if(!prev||n.n!=='125 St')seenN[n.n]=n;}
 NETS.subway={key:'subway',title:'Subway map',lw:3.5,nodes,lines,groups,you:'631',xfer,home:boxAround(nodes['631'],9000*MS,15000*MS)};
 MV.net=NETS.subway;
}
function boxAround(n,w,h){return[n.x-w/2,n.y-h/2,n.x+w/2,n.y+h/2];}
function boxPts(ns,m){let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(const n of ns){x0=Math.min(x0,n.x);x1=Math.max(x1,n.x);y0=Math.min(y0,n.y);y1=Math.max(y1,n.y);}const cx=(x0+x1)/2,cy=(y0+y1)/2,w=(x1-x0)*m/2,h=(y1-y0)*m/2;return[cx-w,cy-h,cx+w,cy+h];}
const nodeXY=(N,p)=>typeof p==='string'?N.nodes[p]:{x:p[0],y:p[1]};
function ptsD(P){return P.map((q,i)=>(i?'L':'M')+q.x.toFixed(1)+' '+q.y.toFixed(1)).join('');}
function lineD(N,L){return ptsD(L.pts.map(p=>nodeXY(N,p)));}
function legPts(N,L,a,b){const P=L.pts;let i=P.indexOf(a),j=P.indexOf(b);if(i<0||j<0)return[N.nodes[a],N.nodes[b]];const seg=i<=j?P.slice(i,j+1):P.slice(j,i+1).reverse();return seg.map(p=>nodeXY(N,p));}
function legD(N,l){const L=N.lines[l.li];return ptsD(legPts(N,L,l.stops[0],l.stops[l.stops.length-1]));}
const linesAt=(N,id)=>N.lines.filter(L=>L.stops.includes(id)).map(L=>L.i);
const grpOf=(N,li)=>N.groups.findIndex(g=>g.lines.includes(li));
const gIdx=id=>MV.net.groups.findIndex(g=>g.id===id);
function drawMap(){
 const N=MV.net;let s='';
 // the OpenStreetMap base map when it has loaded, otherwise a rough Manhattan for orientation
 svg.classList.toggle('bm',!!BM);
 s+=`<g id="bm0">${BM?bmSVG():`<path class="land" d="${ptsD(MANH.map(([a,b])=>{const[x,y]=gp(a,b);return{x,y};}))}Z"/><path class="park" d="${ptsD(CPARK.map(([a,b])=>{const[x,y]=gp(a,b);return{x,y};}))}Z"/>`}</g>`;
 const order=N.lines.slice().sort((a,b)=>(b.stops.length-a.stops.length));
 order.forEach(L=>{const d=lineD(N,L);s+=`<g class="ln" data-l="${L.i}" data-g="${grpOf(N,L.i)}"><path class="sh" d="${d}" stroke-width="${N.lw+5}"/><path class="st" d="${d}" stroke="${L.c}" stroke-width="${N.lw}"/><path class="hit" d="${d}"/></g>`;});
 s+='<g id="rt" class="rt"></g><g id="vh"></g><g id="nx"></g>';
 const you=N.nodes[N.you];
 for(const[id,n]of Object.entries(N.nodes)){const gs=[...new Set(linesAt(N,id).map(i=>grpOf(N,i)))];const dot=`M${n.x.toFixed(1)} ${n.y.toFixed(1)}h0`;
  const cls='sn'+(n.x2?' x':'')+(n.big?' big':'')+(id===N.you?' me':'')+(n.nl&&id!==N.you?' nl':'');
  s+=`<g class="${cls}" data-s="${esc(id)}" data-gs="${gs.join(' ')}"><path class="h" d="${dot}"/><path class="o" d="${dot}"/><path class="i" d="${dot}"/><text x="${n.x.toFixed(1)}" y="${n.y.toFixed(1)}" dx=".85em" dy=".35em">${esc(n.n)}</text></g>`;}
 s+=`<path class="youp" d="M${you.x.toFixed(1)} ${you.y.toFixed(1)}h0"/><path class="you" d="M${you.x.toFixed(1)} ${you.y.toFixed(1)}h0"/>`;
 svg.innerHTML=s;
}
function drawIn(){svg.classList.remove('intro');void svg.getBoundingClientRect();svg.classList.add('intro');}
function fitBox(b,minS,maxS){
 let[x0,y0,x1,y1]=b;
 const W=innerWidth,H=innerHeight,hd=$('.mhd').getBoundingClientRect(),sh=$('#sheet').getBoundingClientRect(),wide=W>=900;
 const se=$('#sheet');let st=sh.top;if(!wide&&se.classList.contains('min'))st=H-118-(parseFloat(getComputedStyle(se).paddingBottom)||0);
 const ax=wide?sh.right+10:0,ay=hd.bottom+6,aw=W-ax-24,ah=Math.max(120,(wide?H:st)-ay-14);
 let s=Math.min(aw/Math.max(1,x1-x0),ah/Math.max(1,y1-y0));s=clamp(s,minS||.05,maxS||3.2);
 const cx=(x0+x1)/2,cy=(y0+y1)/2;
 MV.vb.w=W/s;MV.vb.h=H/s;MV.vb.x=cx-(ax+aw/2)/s;MV.vb.y=cy-(ay+ah/2)/s;setVB(true);}
function fitMap(ids,minW){MV.focus=ids||null;const N=MV.net;
 if(!ids){fitBox(N.home);return;}
 const pts=[];for(const id of ids){if(typeof id==='string'){const n=N.nodes[id];if(n)pts.push(n);}else pts.push(id);}
 let b=boxPts(pts,1.08);minW=minW||1800*MS;const w=b[2]-b[0],h=b[3]-b[1];if(w<minW){const c=(b[0]+b[2])/2;b[0]=c-minW/2;b[2]=c+minW/2;}if(h<minW){const c=(b[1]+b[3])/2;b[1]=c-minW/2;b[3]=c+minW/2;}
 fitBox(b,.05,8);}
function refitMap(){refresh(true);}
let vbAnim=0;
function applyVB(v){svg.setAttribute('viewBox',v.join(' '));const k=v[2]/innerWidth;svg.style.setProperty('--k',k.toFixed(4));const z=k<.32?0:k<.8?1:k<2.2?2:3;if(svg.dataset.z!==String(z))svg.dataset.z=z;
 const d=bmDetail(k);if(svg.dataset.d!==String(d))svg.dataset.d=d;bmView();}
function setVB(animate){
 cancelAnimationFrame(vbAnim);const tgt=Object.assign({},MV.vb);
 if(!animate||REDUCE||!svg.getAttribute('viewBox')){applyVB([tgt.x,tgt.y,tgt.w,tgt.h]);return;}
 const cur=svg.getAttribute('viewBox').split(' ').map(Number),t0=performance.now();
 const st=now=>{const f=Math.min(1,(now-t0)/480),e=easeIO(f);applyVB([lerp(cur[0],tgt.x,e),lerp(cur[1],tgt.y,e),lerp(cur[2],tgt.w,e),lerp(cur[3],tgt.h,e)]);if(f<1)vbAnim=requestAnimationFrame(st);};vbAnim=requestAnimationFrame(st);
}
async function openMap(key,pre){
 if(state.busy)return;bmLoad();
 if(state.map){if(pre){Object.assign(MV,{pick:null,routes:null,selExit:null},pre);openSheet();renderSheet();refresh();}return;}
 state.busy=true;
 mapv.style.setProperty('--cx','50%');mapv.style.setProperty('--cy','92%');
 setMapNet(pre);setDock('map');
 try{
  if(state.env!=='under'){const L=cam.kind==='look'?look:cam.L;await fly([{p:[L.x+2,Math.max(1400,camera.position.y+500),L.z+3],l:[L.x,0,L.z],f:30,t:1}],1.05,[{at:.4,fn:showOverlay}]);}
  else showOverlay();
  await sleep(REDUCE?0:600);
 }finally{state.busy=false;}
}
function setMapNet(pre){
 MV.net=NETS.subway;MV.pick=null;MV.routes=null;MV.slot=null;MV.ri=0;MV.sel=null;MV.selExit=null;MV.place=null;MV.from=MV.net.you;MV.to=null;
 if(pre)Object.assign(MV,pre);
 if(MV.from&&MV.to)planNow();
}
function showOverlay(){
 if(state.map)return;state.map='subway';document.body.classList.add('mapping');
 if(innerWidth<900&&!MV.routes&&MV.pick==null&&!MV.to&&!MV.sel)$('#sheet').classList.add('min');else $('#sheet').classList.remove('min');
 mapv.classList.add('show');renderMap();clearInterval(MV.vt);MV.vt=setInterval(drawVehicles,500);
 requestAnimationFrame(()=>requestAnimationFrame(()=>{mapv.classList.add('in');drawIn();}));
}
function renderMap(){
 const N=MV.net;$('#mTitle').textContent=N.title;$('#mSeg').hidden=true;
 $('#mChips').innerHTML=N.groups.map((g,i)=>`<button class="lc" data-g="${i}" aria-pressed="false">${grpBul(g)}${esc(g.name)}</button>`).join('');
 svg.removeAttribute('viewBox');drawMap();renderSheet();refresh(true);drawVehicles();
}
function refresh(fit){
 const N=MV.net,pat=MV.pick!=null&&!MV.routes?patternFor(N.groups[MV.pick].id,MV.pdir):null;
 svg.classList.toggle('pk',MV.pick!=null&&!MV.routes);svg.classList.toggle('sel',!!MV.sel&&!MV.routes&&MV.pick==null);
 $$('.ln',svg).forEach(g=>g.classList.toggle('up',+g.dataset.g===MV.pick&&!MV.routes));
 const on=pat?new Set(pat.stops):null,skip=pat?new Set(pat.skip):null,cid=MV.sel?cidOf(MV.sel):null;
 $$('.sn',svg).forEach(g=>{const s=g.dataset.s;g.classList.toggle('on',!!on&&on.has(s));g.classList.toggle('skip',!!skip&&skip.has(s));g.classList.toggle('cs',!!cid&&cidOf(s)===cid);});
 $$('#mChips .lc').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.g===MV.pick)));
 const nm=id=>id?MV.net.nodes[id].n:null;
 $('#mFrom span').textContent=nm(MV.from)||'Choose a station';$('#mTo span').textContent=nm(MV.to)||'Choose a station';
 $('#mFrom').classList.toggle('wait',MV.slot==='from');$('#mTo').classList.toggle('wait',MV.slot==='to');
 drawRoute();drawNear();drawVehicles();
 if(fit!==false){if(MV.routes){const ids=[];MV.routes[MV.ri].legs.forEach(l=>ids.push(...legPts(N,N.lines[l.li],l.stops[0],l.stops[l.stops.length-1])));fitMap(ids);}
  else if(MV.selExit)fitExit();else if(MV.sel)fitStation();
  else if(pat)fitMap(pat.stops);else fitMap();}
}
function fitStation(){const cid=cidOf(MV.sel),ex=EXITS[cid]||[],pts=complexStops(cid).map(id=>MV.net.nodes[id]).filter(Boolean);for(const e of ex)pts.push({x:e.x*MS,y:e.z*MS});if(MV.place!=null){const p=NYC.near.poi[MV.place];pts.push({x:p[0]*MS,y:p[1]*MS});}fitMap(pts,420*MS);}
function fitExit(){const e=MV.selExit;fitMap([{x:e.x*MS,y:e.z*MS}],300*MS);}
// the sheet grows when something is picked: fit again once it has settled
function openSheet(){const se=$('#sheet'),was=se.classList.contains('min');se.classList.remove('min');if(was){clearTimeout(MV.rf);MV.rf=setTimeout(()=>refresh(true),420);}}
function pickLine(gi){MV.pick=MV.pick===gi?null:gi;MV.pdir=0;MV.routes=null;MV.sel=null;MV.selExit=null;openSheet();renderSheet();refresh();}
function selStation(id){MV.sel=id;MV.selExit=null;MV.pick=null;MV.routes=null;MV.place=null;openSheet();renderSheet();refresh();}
function tapStop(id){
 if(MV.slot){MV[MV.slot]=id;MV.slot=null;if(MV.from&&MV.to)planNow();renderSheet();refresh();return;}
 selStation(id);
}
// ---------- exits and nearby places drawn around the selected station ----------
function drawNear(){
 const g=$('#nx',svg);if(!g)return;let s='';
 if(MV.sel&&!MV.routes&&MV.pick==null){const cid=cidOf(MV.sel),ex=exitsFor(cid);
  const c=MV.net.nodes[MV.sel],pl=placesNear(c.x/MS,c.y/MS,420,10);
  if(MV.place!=null&&!pl.some(p=>p.i===MV.place)){const p=NYC.near.poi[MV.place];pl.unshift({i:MV.place,x:p[0],z:p[1],n:p[2],c:p[3]});}
  pl.forEach((p,j)=>{const col=(PCAT[p.c]||PCAT[13])[1],x=(p.x*MS).toFixed(1),y=(p.z*MS).toFixed(1);s+=`<g class="pm${p.i===MV.place?' hl':''}${j>4?' nt':''}"><path d="M${x} ${y}h0" stroke="${col}"/><text x="${x}" y="${y}" dx=".8em" dy=".35em">${esc(p.n)}</text></g>`;});
  for(const e of ex){const x=(e.x*MS).toFixed(1),y=(e.z*MS).toFixed(1);s+=`<g class="xm${e.t===1?' el':''}${MV.selExit===e?' hl':''}" data-x="${e.cid}|${e.i}"><path class="h" d="M${x} ${y}h0"/><path class="o" d="M${x} ${y}h0"/><path class="i" d="M${x} ${y}h0"/></g>`;}}
 else if(MV.routes&&MV.to){const cid=cidOf(MV.to);for(const e of exitsFor(cid)){const x=(e.x*MS).toFixed(1),y=(e.z*MS).toFixed(1);s+=`<g class="xm${e.t===1?' el':''}" data-x="${e.cid}|${e.i}"><path class="h" d="M${x} ${y}h0"/><path class="o" d="M${x} ${y}h0"/><path class="i" d="M${x} ${y}h0"/></g>`;}}
 g.innerHTML=s;
}
// ---------- where a line's trains stop (the pattern most trains run right now) ----------
const PATC={};
function patternFor(gid,d){const t=nowS(),key=gid+'|'+d+'|'+Math.floor(t/300);if(PATC[key])return PATC[key];
 const N0=nyNow(t),days=subDays(t);let best=null;
 NYC.sub.pats.forEach((p,pi)=>{if(subGrp(p.r)!==gid||p.d!==d)return;let nNow=0,nDay=0;
  for(const[tr,mid]of days){const st=tr[pi];if(!st)continue;nDay+=st.length;const s=t-mid,L=p.o[p.o.length-1];for(const x of st)if(x>=s-L&&x<=s+3600)nNow++;}
  const sc=nNow*1000+nDay;if(!best||sc>best.sc)best={pi,sc,nNow};});
 if(!best)return null;const p=NYC.sub.pats[best.pi],ids=p.s.map(si=>NYC.sub.st[si][0]);
 // stations the train runs through without stopping (from any line that has both neighbours)
 const skip=[];for(let k=0;k<p.s.length-1;k++){const a=p.s[k],b=p.s[k+1];for(const L of NYC.sub.lines){const pa=L.s.indexOf(a),pb=L.s.indexOf(b);if(pa<0||pb<0||Math.abs(pa-pb)<2||Math.abs(pa-pb)>14)continue;const mid=pa<pb?L.s.slice(pa+1,pb):L.s.slice(pb+1,pa).reverse();mid.forEach(si=>skip.push({after:k,id:NYC.sub.st[si][0]}));break;}}
 return PATC[key]={pi:best.pi,p,stops:ids,skip:skip.map(x=>x.id),skipAt:skip,nNow:best.nNow,to:NYC.sub.st[p.s[p.s.length-1]][1],from:NYC.sub.st[p.s[0]][1]};}
function dirNames(gid){const o=[];for(const d of[0,1]){const P=patternFor(gid,d);o.push(P?P.to:(d?'Southbound':'Northbound'));}return o;}
// ---------- trip planner (Dijkstra over station|line states; the first leg uses the timetable) ----------
class Heap{constructor(){this.a=[];}push(x){const a=this.a;a.push(x);let i=a.length-1;while(i>0){const p=(i-1)>>1;if(a[p][0]<=a[i][0])break;[a[p],a[i]]=[a[i],a[p]];i=p;}}pop(){const a=this.a,top=a[0],l=a.pop();if(a.length){a[0]=l;let i=0;for(;;){const L=2*i+1,R2=L+1;let m=i;if(L<a.length&&a[L][0]<a[m][0])m=L;if(R2<a.length&&a[R2][0]<a[m][0])m=R2;if(m===i)break;[a[m],a[i]]=[a[i],a[m]];i=m;}}return top;}get size(){return this.a.length;}}
function netIndex(N){if(N._at)return;N._at={};N.lines.forEach(L=>L.stops.forEach((s,j)=>(N._at[s]=N._at[s]||[]).push([L.i,j])));N._xf={};for(const[a,b,w]of N.xfer){(N._xf[a]=N._xf[a]||[]).push([b,w]);(N._xf[b]=N._xf[b]||[]).push([a,w]);}}
function planRoute(N,from,to,pen){
 netIndex(N);const dist=new Map(),prev=new Map(),H=new Heap();
 const push=(k,d,p)=>{if(d<(dist.has(k)?dist.get(k):1e9)){dist.set(k,d);prev.set(k,p);H.push([d,k]);}};
 const board=(s,d,p)=>{for(const[li]of N._at[s]||[])push(s+'|'+li,d+N.lines[li].h/2,p);};
 board(from,0,null);for(const[b,w]of N._xf[from]||[])board(b,w,'walk:'+from);
 let best=null,bestD=1e9;const goal=new Map([[to,0]]);for(const[b,w]of N._xf[to]||[])goal.set(b,w);
 while(H.size){const[d,k]=H.pop();if(d>dist.get(k))continue;if(d>=bestD)break;const bar=k.lastIndexOf('|'),s=k.slice(0,bar),li=+k.slice(bar+1),L=N.lines[li];
  if(goal.has(s)){const c=d+goal.get(s);if(c<bestD){bestD=c;best=k;}if(s===to)continue;}
  for(const[l2,j]of N._at[s]){if(l2!==li)continue;
   if(j+1<L.stops.length)push(L.stops[j+1]+'|'+li,d+L.hop[j],k);
   if(j>0)push(L.stops[j-1]+'|'+li,d+L.hop[j-1],k);}
  for(const[l2]of N._at[s])if(l2!==li)push(s+'|'+l2,d+pen+N.lines[l2].h/2,k);
  for(const[b,w]of N._xf[s]||[])for(const[l2]of N._at[b]||[])push(b+'|'+l2,d+w+pen+N.lines[l2].h/2,k);}
 if(!best)return null;
 const path=[];for(let k=best;k&&!String(k).startsWith('walk:');k=prev.get(k))path.unshift(k);
 const legs=[];for(const k of path){const bar=k.lastIndexOf('|'),s=k.slice(0,bar),li=+k.slice(bar+1);const last=legs[legs.length-1];if(last&&last.li===li)last.stops.push(s);else legs.push({li,stops:[s]});}
 const L2=legs.filter(l=>l.stops.length>1);if(!L2.length)return null;
 const t=nowS();const endWalk=goal.get(L2[L2.length-1].stops[L2[L2.length-1].stops.length-1])||0;let total=0,clock0=t;
 L2.forEach((l,i)=>{const L=N.lines[l.li];l.ride=0;for(let j=1;j<l.stops.length;j++){const a=L.stops.indexOf(l.stops[j-1]),b=L.stops.indexOf(l.stops[j]);l.ride+=L.hop[Math.min(a,b)]||2;}
  const prevEnd=i?L2[i-1].stops[L2[i-1].stops.length-1]:from;
  l.walk=prevEnd!==l.stops[0]?((N._xf[prevEnd]||[]).find(x=>x[0]===l.stops[0])||[0,3])[1]:0;
  const at=clock0+l.walk*60;const lv=liveLeg(N,L,l,at);l.live=lv;
  if(lv){l.wait=Math.max(0,(lv.t-at)/60);if(lv.ride)l.ride=lv.ride;l.toward=lv.to;l.n=lv.n;}else{l.wait=L.h/2;l.toward=towardOf(N,L,l);}
  l.rid=lv&&lv.r?lv.r:N.groups[grpOf(N,l.li)].id;
  total+=l.walk+l.wait+l.ride;clock0=t+total*60;});
 total+=endWalk;
 return{legs:L2,total,xf:L2.length-1,endWalk};
}
function towardOf(N,L,l){const fw=L.stops.indexOf(l.stops[l.stops.length-1])>L.stops.indexOf(l.stops[0]);return L.to[fw?1:0];}
// next timetabled train for a leg: {t, ride (min), to, pi, t0, r, n, k1, k2}
function liveLeg(N,L,l,t){const a=l.stops[0],b=l.stops[l.stops.length-1],ai=STIDX[a],bi=STIDX[b];
 const o=subArrivals(ai,t,{to:bi,n:2}).find(x=>x.t>=t-20);if(!o)return null;const p=NYC.sub.pats[o.pi],k1=p.s.indexOf(ai),k2=p.s.indexOf(bi,k1+1);
 return{t:o.t,ride:(p.o[k2]-p.o[k1])/60,to:tidyHead(o.to),pi:o.pi,t0:o.t-p.o[k1],r:o.r,n:k2-k1,k1,k2};}
function planNow(){
 const N=MV.net;const a=planRoute(N,MV.from,MV.to,3),b=planRoute(N,MV.from,MV.to,25);
 const out=[];if(a)out.push(Object.assign(a,{label:'Fastest'}));if(b&&a&&b.xf<a.xf)out.push(Object.assign(b,{label:'Fewer changes'}));
 MV.routes=out.length?out:null;MV.ri=0;MV.pick=null;MV.sel=null;MV.selExit=null;
}
function drawRoute(){
 const g=$('#rt',svg);if(!g)return;
 if(!MV.routes){g.innerHTML='';svg.classList.remove('rting');$$('.sn',svg).forEach(e=>e.classList.remove('rs'));return;}
 const N=MV.net,r=MV.routes[MV.ri];let s='',all='';const ids=new Set();
 r.legs.forEach(l=>{const d=legD(N,l);all+=d;s+=`<path class="rbk" d="${d}" stroke-width="${N.lw+8}"/><path class="rln" d="${d}" stroke="${rcol(l.rid)}" stroke-width="${N.lw+3}"/>`;legStops(l).forEach(x=>ids.add(x));});
 const A=N.nodes[r.legs[0].stops[0]],B=N.nodes[MV.to],dt=n=>`M${n.x.toFixed(1)} ${n.y.toFixed(1)}h0`;
 r.legs.slice(1).forEach(l=>{s+=`<path class="rxf" d="${dt(N.nodes[l.stops[0]])}"/>`;});
 s+=`<path class="rst" d="${dt(A)}"/><path class="rend" d="${dt(B)}"/><path id="rpath" d="${all}" fill="none" stroke="none"/><path id="rdot" class="rdt" d="M0 0h0" style="display:none"/>`;
 g.innerHTML=s;svg.classList.add('rting');$$('.sn',svg).forEach(e=>e.classList.toggle('rs',ids.has(e.dataset.s)));
}
// every station a leg's train stops at (from the timetabled train when there is one)
function legStops(l){if(l.live){const p=NYC.sub.pats[l.live.pi];return p.s.slice(l.live.k1,l.live.k2+1).map(si=>NYC.sub.st[si][0]);}return l.stops;}
function preview(){const p=$('#rpath',svg),dot=$('#rdot',svg);if(!p)return;const L=p.getTotalLength();dot.style.display='';const t0=performance.now(),D=Math.min(7000,2200+L*3);cancelAnimationFrame(MV.raf);
 const st=now=>{const f=Math.min(1,(now-t0)/D),pt=p.getPointAtLength(easeIO(f)*L);dot.setAttribute('d',`M${pt.x.toFixed(1)} ${pt.y.toFixed(1)}h0`);if(f<1)MV.raf=requestAnimationFrame(st);};MV.raf=requestAnimationFrame(st);}
async function closeMap(quick){
 if(!state.map)return;cancelAnimationFrame(MV.raf);clearInterval(MV.vt);mapv.classList.remove('in');
 const own=!quick&&!state.busy;if(own)state.busy=true;
 try{if(!quick)await sleep(REDUCE?0:420);
  mapv.classList.remove('show');document.body.classList.remove('mapping');state.map=null;$('#sheet').classList.remove('min');setDock(state.sec);renderSheet();
  if(!quick&&state.env!=='under'){const v=curView();await fly([{p:v.p,l:v.l,f:v.f,t:1}],1.3);settle(v);}}finally{if(own)state.busy=false;}
}
// ---------- map sheets ----------
function stopName(id){return esc(MV.net.nodes[id].n);}
function grpBul(g){return bul(g.id==='GS'||g.id==='FS'||g.id==='H'?'S':g.id,g.c,0,g.tc);}
const NOTE='Scheduled times from the MTA subway timetable · not live';
function introSheet(){
 const N=MV.net;
 return`<div class="hd"><div><h2>Subway map</h2><p class="sub">Tap a station for its trains, exits and what's nearby. Tap a line to see where it stops.</p></div></div>`+
  N.groups.map((g,i)=>{const L=N.lines[g.main];return`<button class="row" data-act="pickl" data-v="${i}">${grpBul(g)}<span class="g"><b>${esc(g.name)}</b><small>${esc(N.nodes[L.stops[0]].n)} – ${esc(N.nodes[L.stops[L.stops.length-1]].n)}</small></span></button>`;}).join('')+
  `<p class="note" style="margin-top:8px">${NOTE}${BM?' Map data © OpenStreetMap contributors.':''}</p>`;
}
// a station (complex): which trains stop, next trains each way, exits, what's nearby
function stationSheet(t){
 const N=MV.net,id=MV.sel,cid=cidOf(id),ids=complexStops(cid).length?complexStops(cid):[id],nm=complexName(cid)||N.nodes[id].n,meta=NYC.sub.meta[id]||[];
 const BOR={M:'Manhattan',Bk:'Brooklyn',Q:'Queens',Bx:'The Bronx',SI:'Staten Island'};
 const all=complexRoutes(cid),seen=new Set();let tr='';
 for(const sid of ids){const m=NYC.sub.meta[sid]||[];for(const d of[0,1]){const a=subArrivals(STIDX[sid],t-20,{d,n:3}).filter(o=>o.t>t-24&&o.t<t+5400).slice(0,3);
  a.forEach(o=>seen.add(subGrp(o.r)));if(!a.length&&!m[d?2:1])continue;
  const lab=m[d?2:1]||(a[0]?'To '+tidyHead(a[0].to):'');if(!a.length){tr+=`<div class="row"><span class="bls">${stopRoutes(sid).map(sb).join('')}</span><div class="g"><b>${esc(lab)}</b><small>No trains in the next 90 min</small></div></div>`;continue;}
  tr+=`<div class="row"><span class="bls">${stopRoutes(sid).map(sb).join('')}</span><div class="g"><b>${esc(lab)}</b><small>Next to ${esc(tidyHead(a[0].to))}</small><small class="arr">${a.map(o=>`<span>${sb(subGrp(o.r))} ${fmtEta(o.t-t,24)}</span>`).join('')}</small></div><div class="et"><b class="${a[0].t-t<40?'now':''}">${fmtEta(a[0].t-t,24)}</b><small>${clock(a[0].t)}</small></div></div>`;}}
 const off=all.filter(r=>!seen.has(r));
 const ex=exitsFor(cid,N.nodes[id].x/MS,N.nodes[id].y/MS),pl=placesNear(N.nodes[id].x/MS,N.nodes[id].y/MS,380,8);
 const place=MV.place!=null?NYC.near.poi[MV.place]:null;
 let h=`<div class="hd hs"><div><h2>${esc(nm)}</h2><div class="bls">${all.map(sb).join('')}</div><p class="sub">${BOR[meta[3]]||''}${meta[4]?' · '+(meta[4]==='Subway'?'Underground':meta[4]):''}${cid===HERE.cid?' · your station':''}</p></div></div>`;
 if(place){const d=Math.hypot(place[0]-N.nodes[id].x/MS,place[1]-N.nodes[id].y/MS);const be=ex.slice().sort((a,b)=>Math.hypot(a.x-place[0],a.z-place[1])-Math.hypot(b.x-place[0],b.z-place[1]))[0];
  h+=`<div class="tipc"><b>Nearest station to ${esc(place[2])}</b><small>About ${walkMin(d)} min walk${be?' · use the '+esc(be.title)+' exit':''}</small></div>`;}
 h+=`<div class="two"><button class="pri" data-act="dirhere" data-v="${esc(id)}">${ico('here')}Directions here</button><button class="sec" data-act="fromhere" data-v="${esc(id)}">Start from here</button></div>`;
 h+=`<h3>Trains</h3>${tr||'<p class="note">No trains scheduled here in the next 90 min</p>'}`;
 if(off.length)h+=`<p class="note">Not stopping here right now: ${off.map(sb).join('')} · they may run at other times or on other days</p>`;
 h+=`<p class="note">${NOTE}</p>`;
 if(ex.length)h+=`<h3>Exits <small class="cnt">${ex.length}</small></h3>`+groupExits(ex).map(g=>exitRow(g.e,null,'mexit',g.n)).join('');
 if(pl.length)h+=`<h3>Nearby</h3>`+pl.map(p=>placeRow(p,{x:N.nodes[id].x/MS,z:N.nodes[id].y/MS})).join('');
 return h+`<button class="sec" data-act="unsel">Back to the whole map</button>`;
}
function exitSheet(){
 const e=exitInfo(MV.selExit),nm=complexName(e.cid),pl=placesNear(e.x,e.z,250,10);
 return`<div class="hd">${xIco(e)}<div><h2>${esc(e.title)}</h2><p class="sub">${esc(e.kind)} · ${esc(nm)} ${e.rs.map(sb).join('')}</p></div></div>
 ${e.only?`<p class="note warn">${e.only} at this entrance</p>`:''}${e.bld?`<p class="note">Through ${esc(e.bld)}</p>`:''}
 ${e.in3d?`<button class="pri" data-act="exit" data-v="${e.cid}|${e.i}">${ico('street')}See it at street level</button>`:'<p class="note">Street level in 3D covers Midtown, about 30th to 61st St.</p>'}
 <h3>What's here</h3>${pl.length?pl.map(p=>placeRow(p,e)).join(''):'<p class="note">No named places in the city data within a few minutes</p>'}
 <button class="sec" data-act="backst">Back to ${esc(nm)}</button>`;}
function lineSheet(){
 const N=MV.net,g=N.groups[MV.pick],P=patternFor(g.id,MV.pdir),dn=dirNames(g.id);
 if(!P)return`<div class="hd">${grpBul(g)}<div><h2>${esc(g.name)}</h2></div></div><p class="note">No timetabled trains for this line.</p><button class="sec" data-act="unpick">Show all lines</button>`;
 const p=P.p,skipBy={};P.skipAt.forEach(s=>(skipBy[s.after]=skipBy[s.after]||[]).push(s.id));
 let li='';p.s.forEach((si,k)=>{const sid=NYC.sub.st[si][0],others=complexRoutes(cidOf(sid)).filter(r=>r!==g.id).slice(0,7).map(sb).join('');
  li+=`<li class="${others?'x':''}"><button data-act="stop" data-v="${esc(sid)}"><i></i><span>${stopName(sid)}${cidOf(sid)===HERE.cid?' <small style="color:#1f6feb;font-weight:700"> · You</small>':''}<small class="tm">${k?'+'+Math.round(p.o[k]/60)+' min':'start'}</small></span><span class="bls">${others}</span></button></li>`;
  if(skipBy[k])li+=`<li class="skip"><span>Runs through without stopping: ${skipBy[k].map(id=>stopName(id)).join(', ')}</span></li>`;});
 const freq=P.nNow?`about every ${Math.max(2,Math.round(60/P.nNow))} min right now`:'not running in the next hour';
 return`<div class="hd">${grpBul(g)}<div><h2>${esc(g.name)}</h2><p class="sub">${esc(P.from)} → ${esc(P.to)} · ${p.s.length} stops · ${Math.round(p.o[p.o.length-1]/60)} min</p></div></div>
 <div class="seg">${dn.map((n,d)=>`<button data-act="pdir" data-v="${d}" aria-pressed="${MV.pdir===d}">To ${esc(n)}</button>`).join('')}</div>
 <p class="note">${freq} · stops shown are the ones most ${esc(g.id==='GS'?'S':g.id)} trains make right now</p><ol class="stops" style="--c:${g.c}">${li}</ol>
 <button class="sec" data-act="unpick">Show all lines</button>`;
}
function routeSheet(t){
 const N=MV.net,r=MV.routes[MV.ri];
 let h=`<div class="hd"><div><h2>${stopName(MV.from)} to ${stopName(MV.to)}</h2></div></div>`;
 if(MV.routes.length>1)h+=`<div class="seg">${MV.routes.map((o,i)=>`<button data-act="ropt" data-v="${i}" aria-pressed="${i===MV.ri}">${o.label} · ${Math.round(o.total)} min</button>`).join('')}</div>`;
 h+=`<div class="sum"><b>${Math.round(r.total)} min</b><span class="sub">arrive about ${clock(t+r.total*60)} · ${r.xf?r.xf+' change'+(r.xf>1?'s':''):'no changes'}</span></div><ol class="legs">`;
 const W='style="width:28px;text-align:center;flex:none"',wi=ico('walk','style="width:20px;height:20px"');
 r.legs.forEach((l,i)=>{const a=l.stops[0],b=l.stops[l.stops.length-1],prevEnd=i?r.legs[i-1].stops.slice(-1)[0]:MV.from;
  if(l.walk>.5)h+=`<li><span ${W}>${wi}</span><div class="g"><b>${i?'Change':'Walk'} to ${N.nodes[a].n===N.nodes[prevEnd].n?'the '+sb(l.rid)+' platform':stopName(a)}</b><small>About ${Math.max(1,Math.round(l.walk))} min walk</small></div></li>`;
  else if(i)h+=`<li><span ${W}>${wi}</span><div class="g"><b>Change at ${stopName(a)}</b><small>Same platform area</small></div></li>`;
  const st=legStops(l),ns=st.length-1;
  h+=`<li>${sb(l.rid)}<div class="g"><b>Board ${esc(rn(l.rid))} toward ${esc(l.toward)}</b><small>${stopName(a)} → ${stopName(b)} · ${Math.max(1,Math.round(l.ride))} min</small>${l.live?`<small class="live">Train at ${clock(l.live.t)} · ${l.live.t-t<50?'leaving now':'in '+Math.round((l.live.t-t)/60)+' min'}</small>`:''}
   <details class="rs"><summary>${ns} stop${ns>1?'s':''}</summary><ol>${st.slice(1).map((s,k)=>`<li${k===ns-1?' class="end"':''}>${stopName(s)}${k===ns-1?' · get off':''}</li>`).join('')}</ol></details></div></li>`;});
 const lastS=r.legs[r.legs.length-1].stops.slice(-1)[0];
 if(r.endWalk>.5)h+=`<li><span ${W}>${wi}</span><div class="g"><b>Walk to ${N.nodes[lastS].n===N.nodes[MV.to].n?'the '+stopRoutes(MV.to).map(sb).join('')+' platform':stopName(MV.to)}</b><small>About ${Math.max(1,Math.round(r.endWalk))} min walk</small></div></li>`;
 h+=`<li><span ${W}>${ico('here','style="width:20px;height:20px"')}</span><div class="g"><b>Arrive at ${stopName(MV.to)}</b></div></li></ol>`;
 const cid=cidOf(MV.to),ex=exitsFor(cid);
 if(ex.length){const gx=groupExits(ex);h+=`<h3>Exits at ${esc(complexName(cid)||N.nodes[MV.to].n)} <small class="cnt">${ex.length}</small></h3>`+gx.slice(0,6).map(g=>exitRow(g.e,null,'mexit',g.n)).join('')+(gx.length>6?`<button class="sec" data-act="selto">All ${ex.length} exits and what's nearby</button>`:'');}
 h+=`<p class="note">${NOTE}</p><button class="pri" data-act="start">${ico('here')}Start trip</button><div class="two"><button class="sec" data-act="preview">${ico('play','style="width:18px;height:18px"')} Preview</button><button class="sec" data-act="clear">Clear</button></div>`;
 return h;
}
function mapSheet(t){if(MV.routes)return routeSheet(t);if(MV.selExit)return exitSheet();if(MV.sel)return stationSheet(t);if(MV.pick!=null)return lineSheet();return introSheet();}
function tickMap(t){const k=Math.floor(t/30);if(MV.sel&&!MV.routes&&!MV.selExit&&MV._tk!==k){MV._tk=k;const y=$('#sc').scrollTop;renderSheetKeep(y);}}
function renderSheetKeep(y){const sc=$('#sc');sc.innerHTML=mapSheet(nowS());sc.scrollTop=y;}
function mapAct(a,v){
 if(a==='pickl')pickLine(+v);
 else if(a==='unpick'){MV.pick=null;renderSheet();refresh();}
 else if(a==='pdir'){MV.pdir=+v;renderSheet();refresh();}
 else if(a==='stop')selStation(v);
 else if(a==='unsel'){MV.sel=null;MV.selExit=null;MV.place=null;renderSheet();refresh();}
 else if(a==='dirhere'){MV.to=v;MV.from=MV.from&&MV.from!==v?MV.from:MV.net.you;if(MV.from===v){MV.routes=null;MV.slot='from';renderSheet();refresh(false);return;}planNow();renderSheet();refresh();}
 else if(a==='fromhere'){MV.from=v;MV.sel=null;if(MV.to&&MV.to!==v)planNow();else{MV.to=null;MV.slot='to';}renderSheet();refresh();}
 else if(a==='mexit'){const e=exitById(v);if(e){if(!MV.sel||cidOf(MV.sel)!==e.cid)MV.sel=complexStops(e.cid)[0];MV.selExit=e;MV.routes=null;renderSheet();refresh();}}
 else if(a==='backst'){MV.selExit=null;renderSheet();refresh();}
 else if(a==='selto'){selStation(MV.to);}
 else if(a==='exit'){const e=exitById(v);if(e)closeMap(true).then(()=>goExit(e));}
 else if(a==='ropt'){MV.ri=+v;renderSheet();refresh();}
 else if(a==='preview')preview();
 else if(a==='start')startTrip();
 else if(a==='clear'){MV.routes=null;MV.to=null;renderSheet();refresh();}
}
// map interaction
const MP=new Map();let mMoved=false,mPinch=0;
svg.addEventListener('pointerdown',e=>{svg.setPointerCapture(e.pointerId);MP.set(e.pointerId,{x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY});if(MP.size===1)mMoved=false;if(MP.size===2){const[a,b]=[...MP.values()];mPinch=Math.hypot(a.x-b.x,a.y-b.y);mMoved=true;}cancelAnimationFrame(vbAnim);syncVB();});
function syncVB(){const v=(svg.getAttribute('viewBox')||'').split(' ').map(Number);if(v.length===4){MV.vb.x=v[0];MV.vb.y=v[1];MV.vb.w=v[2];MV.vb.h=v[3];}}
svg.addEventListener('pointermove',e=>{const p=MP.get(e.pointerId);if(!p)return;const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;
 if(Math.hypot(p.x-p.sx,p.y-p.sy)>6)mMoved=true;const k=MV.vb.w/innerWidth;
 if(MP.size===1&&mMoved){MV.vb.x-=dx*k;MV.vb.y-=dy*k;setVB();}
 else if(MP.size===2){const[a,b]=[...MP.values()],d=Math.hypot(a.x-b.x,a.y-b.y);if(mPinch)zoomMap((a.x+b.x)/2,(a.y+b.y)/2,mPinch/d);mPinch=d;}});
function hitAt(x,y){const els=document.elementsFromPoint(x,y);
 for(const el of els){if(!svg.contains(el))continue;const xm=el.closest('.xm');if(xm)return{x:xm.dataset.x};}
 for(const el of els){if(!svg.contains(el))continue;const sn=el.closest('.sn');if(sn&&getComputedStyle(sn).display!=='none')return{s:sn.dataset.s};}
 for(const el of els){if(!svg.contains(el))continue;const ln=el.closest('.ln');if(ln)return{g:+ln.dataset.g};}return null;}
const mUp=e=>{const p=MP.get(e.pointerId);MP.delete(e.pointerId);if(p&&!mMoved&&MP.size===0){const h=hitAt(e.clientX,e.clientY);
 if(h&&h.x)mapAct('mexit',h.x);else if(h&&h.s!=null)tapStop(h.s);else if(h&&h.g!=null)pickLine(h.g);else if((MV.pick!=null||MV.sel)&&!MV.routes){MV.pick=null;MV.sel=null;MV.selExit=null;MV.place=null;renderSheet();refresh(false);}}if(MP.size<2)mPinch=0;};
svg.addEventListener('pointerup',mUp);svg.addEventListener('pointercancel',e=>{MP.delete(e.pointerId);mPinch=0;});
function zoomMap(px,py,f){const vb=MV.vb,nw=clamp(vb.w*f,innerWidth/8,innerWidth/.04),k=nw/vb.w;vb.x=vb.x+(px/innerWidth)*vb.w*(1-k);vb.y=vb.y+(py/innerHeight)*vb.h*(1-k);vb.w=nw;vb.h=vb.h*k;setVB();}
svg.addEventListener('wheel',e=>{e.preventDefault();syncVB();zoomMap(e.clientX,e.clientY,Math.exp(e.deltaY*.0015));},{passive:false});
$('#mBack').addEventListener('click',()=>closeMap());
$('#mSwap').addEventListener('click',()=>{[MV.from,MV.to]=[MV.to,MV.from];if(MV.from&&MV.to)planNow();else MV.routes=null;renderSheet();refresh();});
$('#mFrom').addEventListener('click',()=>{MV.slot=MV.slot==='from'?null:'from';refresh(false);});
$('#mTo').addEventListener('click',()=>{MV.slot=MV.slot==='to'?null:'to';refresh(false);});
$('#mChips').addEventListener('click',e=>{const b=e.target.closest('.lc');if(b)pickLine(+b.dataset.g);});

// ---------- trains on the map (from the timetable) ----------
const SEGC={};
function subSegPts(a,b){const k=a+'>'+b;if(SEGC[k])return SEGC[k];const S=NYC.sub;let P=null;
 for(const L of S.lines){const pa=L.p.indexOf(a),pb=L.p.indexOf(b);if(pa<0||pb<0||Math.abs(pa-pb)>40)continue;const seg=pa<pb?L.p.slice(pa,pb+1):L.p.slice(pb,pa+1).reverse();P=seg.map(q=>Array.isArray(q)?{x:q[0]*MS,y:q[1]*MS}:{x:S.st[q][2]*MS,y:S.st[q][3]*MS});break;}
 if(!P)P=[a,b].map(i=>({x:S.st[i][2]*MS,y:S.st[i][3]*MS}));return SEGC[k]=P;}
function alongPts(P,f){let tot=0;const d=[];for(let i=1;i<P.length;i++){const l=Math.hypot(P[i].x-P[i-1].x,P[i].y-P[i-1].y);d.push(l);tot+=l;}let r=f*tot;for(let i=1;i<P.length;i++){if(r<=d[i-1]||i===P.length-1){const k=d[i-1]?clamp(r/d[i-1],0,1):0;return{x:lerp(P[i-1].x,P[i].x,k),y:lerp(P[i-1].y,P[i].y,k),ax:P[i].x-P[i-1].x,ay:P[i].y-P[i-1].y};}r-=d[i-1];}return{x:P[0].x,y:P[0].y,ax:1,ay:0};}
function vehicles(t){
 const N=MV.net,out=[],vb=MV.vb,m=vb.w*.1,gi={};N.groups.forEach((g,i)=>gi[g.id]=i);
 for(const r of subRunning(t)){const p=NYC.sub.pats[r.pi],ps=patPos(p,r.e,15),k=ps.k;let q;
  if(k>=p.s.length-1){const s=NYC.sub.st[p.s[k]];q={x:s[2]*MS,y:s[3]*MS,ax:1,ay:0};}else q=alongPts(subSegPts(p.s[k],p.s[k+1]),ps.f);
  if(!(q.x>vb.x-m&&q.x<vb.x+vb.w+m&&q.y>vb.y-m&&q.y<vb.y+vb.h+m))continue;const len=Math.hypot(q.ax,q.ay)||1,o=vb.w/innerWidth*5;out.push({g:gi[subGrp(p.r)],r:p.r,x:q.x+(-q.ay/len)*o,y:q.y+(q.ax/len)*o,a:Math.atan2(q.ay,q.ax),pi:r.pi});}
 return out;}
function drawVehicles(){
 const g=$('#vh',svg);if(!g||!state.map)return;const N=MV.net,vs=vehicles(nowS()),k=(MV.vb.w/innerWidth).toFixed(3);
 let act=null;if(MV.routes)act=new Set(MV.routes[MV.ri].legs.map(l=>gIdx(subGrp(l.rid))));else if(MV.pick!=null)act=new Set([MV.pick]);
 const pat=MV.pick!=null&&!MV.routes?patternFor(N.groups[MV.pick].id,MV.pdir):null;
 const sm=+k>1.2;
 g.innerHTML=vs.slice(0,700).map(o=>{const G=N.groups[o.g];if(!G)return'';const on=!act||act.has(o.g),c=G.c;const tr=`translate(${o.x.toFixed(1)} ${o.y.toFixed(1)}) rotate(${(o.a*180/PI).toFixed(0)}) scale(${k})`;
  return sm?`<g class="vd${on?'':' off'}" transform="${tr}"><rect x="-4" y="-3" width="8" height="6" rx="3" fill="${c}" stroke="var(--map)" stroke-width="1.4"/></g>`
   :`<g class="vd${on?'':' off'}" transform="${tr}"><rect x="-8.5" y="-5" width="17" height="10" rx="5" fill="${c}" stroke="var(--map)" stroke-width="2"/><path d="M2 -2.8L6.5 0L2 2.8Z" fill="#fff"/></g>`;}).join('');
}

// ---------- trip mode ----------
async function startTrip(){
 const N=MV.net,r=MV.routes[MV.ri],l0=r.legs[0],t=nowS();
 const legs=r.legs.map(l=>({id:rn(l.rid),c:rcol(l.rid),tc:rtc(l.rid),n:legStops(l).length-1,a:N.nodes[l.stops[0]].n,b:N.nodes[l.stops[l.stops.length-1]].n,toward:l.toward}));
 const trip={toName:N.nodes[MV.to].n,legs,total:r.total,kind:'train'};
 const lv=l0.live;
 if(lv){trip.pi=lv.pi;trip.t0=lv.t0;trip.arr=lv.t;trip.dwell=24;trip.live=1;}else{trip.arr=t+(l0.walk+l0.wait)*60;trip.dwell=30;}
 trip.end=t+r.total*60;
 state.trip=trip;setTripLabel();
 await closeMap(true);
 const lex=l0.stops[0]==='631';
 if(state.sec!=='subway')await go('subway');else{const v=curView();state.busy=true;try{await fly([{p:v.p,l:v.l,f:v.f,t:1}],1.3);settle(v);}finally{state.busy=false;}}
 if(lex&&state.sub!=='platform')await setSub('platform');else if(!lex&&state.sub!=='network')await setSub('network');
 renderSheet();
}
function tripStatus(t){const T0=state.trip;if(!T0)return'';
 if(t<T0.arr-40)return`Train arrives in ${Math.max(1,Math.round((T0.arr-t)/60))} min · ${clock(T0.arr)}`;
 if(t<T0.arr)return`Train arriving now`;if(t<T0.arr+T0.dwell)return'Boarding now';if(t<T0.end)return`On your way · arrive about ${clock(T0.end)}`;return`Arrived at ${T0.toName}`;}
function tripCard(){const T0=state.trip;if(!T0)return'';const l=T0.legs[0];
 const path=T0.legs.map(x=>`${esc(x.id)} ${x.n} stop${x.n>1?'s':''}`).join(' → ');
 return`<div class="trip"><div class="tr1"><b>Trip to ${esc(T0.toName)}</b><button data-act="endtrip">End</button></div><div class="tr2">${bul(l.id,l.c,0,l.tc)}<span>Board ${esc(l.id)} toward ${esc(l.toward)} at ${esc(l.a)}</span></div><b class="ts" data-trip></b><small>${path} · about ${Math.round(T0.total)} min</small></div>`;}
