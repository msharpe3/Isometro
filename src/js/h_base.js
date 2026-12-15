// ---------- the base map under the subway: land and water, parks, airports, roads, streets and place names ----------
// From OpenStreetMap (made by the data job into map/base.json and map/t/<tile>.json). Streets and their names are
// split into tiles that load as you zoom in. Detail levels (svg data-d): 0 whole city ... 4 street names.
let BM=null,BMP=null,BMTS=null,bmTimer=0;const BMT=new Map();
function bmLoad(){
 if(!BMP)BMP=fetch('map/base.json').then(r=>r.ok?r.json():null).then(j=>{if(!j||!j.land)return null;BM=j;BMTS=new Set(j.tiles||[]);if(state.map)bmRedraw();return j;}).catch(()=>null);
 return BMP;}
// delta-encoded integers -> path data
function bmLine(e,q){let s='M'+e[0]/q+' '+e[1]/q;if(e.length>2){s+='l';for(let i=2;i<e.length;i+=2)s+=(i>2?' ':'')+e[i]/q+' '+e[i+1]/q;}return s;}
const bmPoly=(rings,q)=>rings.map(r=>bmLine(r,q)+'z').join('');
const bmText=(x,y,txt,cls,ang)=>`<text class="${cls}" transform="translate(${x} ${y})${ang?` rotate(${ang})`:''}">${esc(txt)}</text>`;
function bmSVG(){
 const B=BM,q=B.q,P=a=>a.map(r=>bmPoly(r,q)).join(''),L=a=>a.map(e=>bmLine(e,q)).join(''),R=B.roads||{};
 const gk={};for(const[k,r]of B.green||[])(gk[k]=gk[k]||[]).push(r);
 let s=`<g id="bm"><path class="bl-land" d="${P(B.land)}"/><path class="bl-wat" d="${P(B.water||[])}"/>`;
 for(const k of['p','g','c','w','m','s'])if(gk[k])s+=`<path class="bl-g ${k}" d="${P(gk[k])}"/>`;
 s+=`<path class="bl-air" d="${P(B.air||[])}"/><path class="bl-rw" d="${L(B.rw||[])}"/>`;
 s+=`<g id="bst">${[...BMT.values()].filter(Boolean).map(m=>m.s).join('')}</g>`;
 if(R.sec)s+=`<path class="bl-r sec" d="${L(R.sec)}"/>`;
 if(R.pri){const d=L(R.pri);s+=`<path class="bl-r pric" d="${d}"/><path class="bl-r pri" d="${d}"/>`;}
 if(R.hw){const d=L(R.hw);s+=`<path class="bl-r hwc" d="${d}"/><path class="bl-r hw" d="${d}"/>`;}
 s+='</g><g id="bml">';
 const N=B.names,xy=(a)=>[a[0]/q,a[1]/q];
 s+=`<g id="bstl">${[...BMT.values()].filter(Boolean).map(m=>m.l).join('')}</g>`;
 for(const a of B.rl||[]){const[x,y]=xy(a);s+=bmText(x,y,N[a[3]],'lb-r r'+a[4],a[2]);}
 for(const a of B.gl||[]){const[x,y]=xy(a);s+=bmText(x,y,N[a[2]],'lb-g g'+a[3]);}
 for(const a of B.pl||[]){const n=N[a[2]];if(/^New York( City)?$/.test(n))continue;const[x,y]=xy(a);s+=bmText(x,y,n,'lb-p p'+a[3]);}
 for(const a of B.wl||[]){const[x,y]=xy(a);s+=bmText(x,y,N[a[2]],'lb-w');}
 for(const a of B.bl||[]){const[x,y]=xy(a);s+=bmText(x,y,N[a[2]].toUpperCase(),'lb-b');}
 return s+'</g>';}
function bmTileSVG(t){const q=BM.q;
 return{s:`<path class="bl-st" d="${t.s.map(e=>bmLine(e,q)).join('')}"/>`,
  l:t.l.map(a=>bmText(a[0]/q,a[1]/q,t.names[a[3]],'lb-s',a[2])).join('')};}
// the base map goes in first, under the subway lines
function bmRedraw(){if(!state.map)return;svg.classList.add('bm');const old=svg.querySelector('#bm0');if(old)old.outerHTML=`<g id="bm0">${bmSVG()}</g>`;bmView();}
function bmDetail(k){return k>=6?0:k>=2.4?1:k>=.9?2:k>=.45?3:4;}
function bmView(){clearTimeout(bmTimer);bmTimer=setTimeout(bmTiles,140);}
function bmTiles(){
 if(!BM||!state.map)return;const v=svg.getAttribute('viewBox');if(!v)return;
 const[x,y,w,h]=v.split(' ').map(Number);if(w/innerWidth>=2.4)return;
 const ts=BM.ts,m=ts*.3,i0=Math.floor((x-m)/ts),i1=Math.floor((x+w+m)/ts),j0=Math.floor((y-m)/ts),j1=Math.floor((y+h+m)/ts);
 for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){const id=i+'_'+j;if(!BMTS.has(id)||BMT.has(id))continue;BMT.set(id,null);
  fetch('map/t/'+id+'.json').then(r=>r.json()).then(t=>{const mk=bmTileSVG(t);BMT.set(id,mk);const a=svg.querySelector('#bst'),b=svg.querySelector('#bstl');if(a)a.insertAdjacentHTML('beforeend',mk.s);if(b)b.insertAdjacentHTML('beforeend',mk.l);}).catch(()=>BMT.delete(id));}}
