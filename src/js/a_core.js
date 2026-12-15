// ---------- core helpers ----------
const $=(s,r=document)=>r.querySelector(s);
const $$=(s,r=document)=>Array.from(r.querySelectorAll(s));
if(!window.THREE){document.getElementById('bootMsg').textContent='The 3D engine could not load. Check your connection and reload.';throw new Error('three missing');}
const T=window.THREE;
const PI=Math.PI;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const easeIO=t=>t<.5?4*t*t*t:1-((-2*t+2)**3)/2;
const smooth=t=>t*t*(3-2*t);
const smoother=t=>t*t*t*(t*(t*6-15)+10);
let seed=20261214;
const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
const R=(a,b)=>a+(b-a)*rnd();
const pick=a=>a[Math.floor(rnd()*a.length)];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const V=(x,y,z)=>new T.Vector3(x,y,z);
const nowS=()=>Date.now()/1000;

const REDUCE=matchMedia('(prefers-reduced-motion: reduce)').matches;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const HW=k=>k===0?9:7;
const keep={get(k,d){try{const v=localStorage.getItem('isometro.'+k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem('isometro.'+k,JSON.stringify(v))}catch(e){}}};

const state={sec:'home',env:'city',sub:'platform',map:null,exit:null,tod:keep.get('tod','auto'),busy:false,skip:false,P:null};

// ---------- icons ----------
const IC={
 here:'<path d="M12 21s-6.5-5.7-6.5-11a6.5 6.5 0 1 1 13 0c0 5.3-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
 subway:'<rect x="5" y="3" width="14" height="14" rx="4"/><path d="M5 11h14M8.5 21l2-4M15.5 21l-2-4"/><circle cx="9" cy="14" r=".7"/><circle cx="15" cy="14" r=".7"/>',
 bus:'<rect x="4" y="3" width="16" height="15" rx="3"/><path d="M4 11h16M7 21v-3M17 21v-3"/><circle cx="8" cy="14.5" r=".8"/><circle cx="16" cy="14.5" r=".8"/>',
 air:'<path d="M21 15.5v-2l-8-4.5V4a1 1 0 0 0-2 0v5L3 13.5v2l8-2.5V18l-2 1.5V21l3-1 3 1v-1.5L13 18v-5z"/>',
 heli:'<path d="M3 5h14M10 5v3"/><path d="M6 13a4 4 0 0 1 4-4h3a3 3 0 0 1 3 3v2a2 2 0 0 1-2 2H9a3 3 0 0 1-3-3zM16 12h5M21 10v4M8 20h8M10 17v3M14 17v3"/>',
 map:'<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>',
 layers:'<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
 walk:'<circle cx="13" cy="4" r="1.7"/><path d="M9.5 21l2.5-6 3 3v3M8 12l2.5-4.5 4 1.5 2.5 3.5M10.5 7.5L9 14"/>',
 bike:'<circle cx="6" cy="16" r="3.5"/><circle cx="18" cy="16" r="3.5"/><path d="M6 16l4-7h5l3 7M10 9l3.5 7M13 6h3"/>',
 car:'<path d="M4 16h16v-4l-2.2-5H6.2L4 12z"/><path d="M4 12h16"/><circle cx="8" cy="16.5" r="1.7"/><circle cx="16" cy="16.5" r="1.7"/>',
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
 moon:'<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
 dusk:'<path d="M3 18h18M7 18a5 5 0 0 1 10 0M12 7v3M5.6 11.6L7 13M18.4 11.6L17 13"/>',
 auto:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
 play:'<path d="M7 5l12 7-12 7z"/>',
 street:'<path d="M4 21V9l5-3v15M9 21V4l7 3v14M16 21v-9l4 2v7M2 21h20"/>',
 x:'<path d="M6 6l12 12M18 6L6 18"/>'
};
const ico=(k,s='')=>`<svg class="i" viewBox="0 0 24 24" ${s}>${IC[k]}</svg>`;
const bul=(id,c,sq,tc)=>`<span class="bl${sq?' sq':''}${id&&String(id).length>2?' w':''}" style="--c:${c}${tc?';color:'+tc:''}">${esc(id)}</span>`;

// ---------- New York data (MTA GTFS static, loaded from nyc.json) ----------
let NYC=null;
const ACC={home:null,subway:'#009952',street:'#1f6feb'};
// map units: grid metres / 8 (grid = Manhattan street grid, x east along streets, z south along avenues)
const MS=1/8;
// New York local clock
const NYF=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false,weekday:'short'});
function nyNow(ep){const d=new Date((ep??nowS())*1000),o={};for(const p of NYF.formatToParts(d))o[p.type]=p.value;const h=+o.hour%24,sec=h*3600+(+o.minute)*60+(+o.second);
 return{date:o.year+o.month+o.day,dow:['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].indexOf(o.weekday),sec,mid:(ep??nowS())-sec};}
const ymd=(date,k)=>{const d=new Date(Date.UTC(+date.slice(0,4),+date.slice(4,6)-1,+date.slice(6,8)+k));return d.toISOString().slice(0,10).replace(/-/g,'');};
const dowOf=date=>new Date(Date.UTC(+date.slice(0,4),+date.slice(4,6)-1,+date.slice(6,8))).getUTCDay();
const clockNY=t=>new Date(t*1000).toLocaleTimeString('en-US',{timeZone:'America/New_York',hour:'numeric',minute:'2-digit'});
const clock=clockNY;
const RNAME={GS:'S',FS:'S',H:'S','6X':'6','7X':'7',FX:'F',SI:'SIR'};
const rn=r=>RNAME[r]||r;
const rcol=r=>NYC.sub.routes[r]?NYC.sub.routes[r][0]:'#808183';
const rtc=r=>NYC.sub.routes[r]?NYC.sub.routes[r][1]:'#fff';
const rbul=r=>bul(rn(r),rcol(r),0,rtc(r));
// subway service for a given date
function subSvc(date){const x=NYC.sub.svcx[date];if(x)return x;const d=dowOf(date);return d===6?'Saturday':d===0?'Sunday':'Weekday';}
// first index in sorted a with a[i]>=x
function lb(a,x){let l=0,h=a.length;while(l<h){const m=(l+h)>>1;if(a[m]<x)l=m+1;else h=m;}return l;}
let SUBIDX=null;
function buildIdx(){
 SUBIDX=NYC.sub.st.map(()=>[]);NYC.sub.pats.forEach((p,pi)=>p.s.forEach((s,k)=>SUBIDX[s].push([pi,k])));
}
// service days that can have trips running now: [service starts (sorted), day offset seconds]
function subDays(t){const n=nyNow(t),y=ymd(n.date,-1);return[[NYC.sub.trips[subSvc(n.date)],n.mid],[NYC.sub.trips[subSvc(y)],n.mid-86400]];}
function subArrivals(si,t,opt={}){
 const out=[],n=opt.n||3;
 for(const[tr,mid]of subDays(t))for(const[pi,k]of SUBIDX[si]){const p=NYC.sub.pats[pi];if(opt.r&&!opt.r.includes(p.r))continue;if(opt.d!=null&&p.d!==opt.d)continue;if(k===p.s.length-1&&!opt.end)continue;if(opt.to!=null&&p.s.indexOf(opt.to,k+1)<0)continue;
  const st=tr[pi];if(!st)continue;const o=p.o[k];let i=lb(st,t-mid-o-30);for(let c=0;c<n&&i<st.length;c++,i++)out.push({t:mid+st[i]+o,r:p.r,d:p.d,to:NYC.sub.st[p.s[p.s.length-1]][1],pi});}
 out.sort((a,b)=>a.t-b.t);return out;}
function subRunning(t){const out=[];
 for(const[tr,mid]of subDays(t)){const s=t-mid;for(const pi in tr){const p=NYC.sub.pats[pi],st=tr[pi],L=p.o[p.o.length-1];let i=lb(st,s-L);for(;i<st.length&&st[i]<=s;i++){const e=s-st[i];out.push({pi:+pi,e});}}}
 return out;}
// where along a pattern a vehicle is after e seconds: {k, f} with a short dwell at each stop
function patPos(p,e,dw=12){const o=p.o;let k=lb(o,e+1e-6)-1;if(k<0)k=0;if(k>=o.length-1)return{k:o.length-1,f:0};const a=o[k]+dw,b=o[k+1]-dw;return{k,f:e<a?0:e>b?1:smoother((e-a)/Math.max(1,b-a))};}
function fmtEta(dt,D=0){if(dt<=0&&dt>-D)return'Boarding';if(dt<40)return'Due';return Math.round(dt/60)+' min';}
const hm=m=>m<60?Math.round(m)+' min':Math.floor(m/60)+'h '+String(Math.round(m%60)).padStart(2,'0')+'m';
const tidyHead=h=>h.replace(/\s+/g,' ').trim();
// lat/lon to grid metres (same projection as the data build)
const LAT0=40.7527,LON0=-73.9772,KX=Math.cos(LAT0*PI/180)*111320,KY=110540,GA=29*PI/180;
function ll2g(lat,lon){const E=(lon-LON0)*KX,N=(lat-LAT0)*KY;return[Math.round(E*Math.cos(GA)-N*Math.sin(GA)),Math.round(-(E*Math.sin(GA)+N*Math.cos(GA)))];}
