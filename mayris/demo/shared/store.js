/* Mayris 데모 공통 데이터 — 현장 관리 · QTO · 재고 관리가 같이 씀.
   이 브라우저에만 저장돼요(localStorage). 처음 열면 샘플 현장으로 채워요. */
(function(){
const KEY="mayris-demo-v2";
const SPECS=[200,250,300];
const LEAD=3;
const today=new Date();today.setHours(0,0,0,0);
const addWork=(d,n)=>{const x=new Date(d);const s=n<0?-1:1;let k=Math.abs(n);while(k>0){x.setDate(x.getDate()+s);if(x.getDay()%6)k--}return x};
const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
const parse=s=>{const [y,m,d]=s.split("-").map(Number);return new Date(y,m-1,d)};
const md=d=>{d=typeof d==="string"?parse(d):d;return `${d.getMonth()+1}/${d.getDate()}`};
const W="일월화수목금토";
const wd=d=>{d=typeof d==="string"?parse(d):d;return W[d.getDay()]};
const fmtN=n=>Math.round(n).toLocaleString("ko-KR");
const uid=()=>Math.random().toString(36).slice(2,9);

function seed(){
 const sites=[
  {id:"a",name:"한빛지구 공동주택 신축",info:"지하 3층 · 지상 48층 · 공동주택",plan:"apt",bld:[
   {id:"101",lines:4,top:47,from:1,refuge:{fl:25,lines:[0,3]},cycle:6,per:{200:310,250:450,300:40},prog:31,slot:0},
   {id:"102",lines:4,top:48,from:1,refuge:{fl:25,lines:[0,3]},cycle:6,per:{200:310,250:450,300:40},prog:28,slot:1},
   {id:"103",lines:3,top:44,from:1,refuge:{fl:25,lines:[0]},cycle:6,per:{200:240,250:330,300:40},prog:35,slot:3},
   {id:"201",label:"오피스텔",lines:2,top:26,from:1,cycle:5,per:{200:150,250:180,300:0},prog:27,slot:2}],
   target:{200:760,250:2350,300:90}},
  {id:"b",name:"서하동 업무시설 신축",info:"지하 4층 · 지상 25층 · 오피스텔",plan:"one",bld:[
   {id:"101",label:"오피스텔",lines:2,top:25,from:1,cycle:5,per:null,prog:3,slot:0}],
   target:{200:0,250:0,300:0}}];
 const ledger=[];
 const IN_FROM=["대성금속 입고","우진산업 입고","대성금속 입고"];
 sites.forEach(site=>{
  const outs=[];
  site.bld.forEach(b=>{
   if(!b.per)return;
   const done=b.prog-b.from; /* 출고 끝난 층 수 */
   for(let i=0;i<done;i++){const fl=b.from+i;const back=(done-1-i)*b.cycle+2;outs.push({id:uid(),site:site.id,type:"out",date:iso(addWork(today,-back)),bld:b.id,fl,q:{...b.per}})}
  });
  outs.sort((a,b)=>a.date.localeCompare(b.date));
  if(outs.length){
   /* 입고: 10근무일마다 다음 10일치 + 마지막에 목표 재고로 맞춤 */
   const first=parse(outs[0].date);const ins=[];let d=addWork(first,-3),k=0;
   while(d<today){ins.push({id:uid(),site:site.id,type:"in",date:iso(d),memo:IN_FROM[k%3],q:{200:0,250:0,300:0}});d=addWork(d,10);k++}
   outs.forEach(o=>{const od=parse(o.date);let tgt=ins[0];for(const x of ins){if(parse(x.date)<=od)tgt=x}SPECS.forEach(t=>tgt.q[t]+=o.q[t])});
   const last=ins[ins.length-1];SPECS.forEach(t=>last.q[t]+=site.target[t]);
   ins.forEach(x=>SPECS.forEach(t=>x.q[t]=Math.ceil(x.q[t]/10)*10));/* 입고는 10개 단위 */
   /* 반올림으로 생긴 차이는 마지막 입고에서 정리 */
   const sum=t=>ins.reduce((a,x)=>a+x.q[t],0)-outs.reduce((a,x)=>a+x.q[t],0);
   SPECS.forEach(t=>{let over=sum(t)-site.target[t];for(let i=ins.length-1;i>=0&&over>0;i--){const cut=Math.min(over,ins[i].q[t]);ins[i].q[t]-=cut;over-=cut}});
   ledger.push(...ins.filter(x=>SPECS.some(t=>x.q[t]>0)),...outs);
  }
  site.bld.forEach(b=>delete b.prog);delete site.target;
 });
 ledger.sort((a,b)=>a.date.localeCompare(b.date));
 return {v:1,sites,ledger};
}
let mem=null;
function load(){if(mem)return mem;try{const s=localStorage.getItem(KEY);if(s){mem=JSON.parse(s);return mem}}catch(e){}mem=seed();save();return mem}
function save(){try{localStorage.setItem(KEY,JSON.stringify(mem));return true}catch(e){return false}}
function reset(){try{localStorage.removeItem(KEY)}catch(e){}mem=null;return load()}

/* 계산 */
const perSum=b=>b.per?SPECS.reduce((a,t)=>a+b.per[t],0):0;
const floorsOf=b=>b.top-b.from+1;
function outsOf(db,site,b){return db.ledger.filter(x=>x.site===site.id&&x.type==="out"&&x.bld===b.id)}
function shippedSet(db,site,b){return new Set(outsOf(db,site,b).map(x=>x.fl))}
const outOf=(db,site,b,fl)=>outsOf(db,site,b).find(x=>x.fl===fl);
/* 다음 출고 층 = 아직 안 나간 가장 낮은 층 */
function cur(db,site,b){const s=shippedSet(db,site,b);for(let f=b.from;f<=b.top;f++)if(!s.has(f))return f;return b.top+1}
function doneFloors(db,site,b){const s=shippedSet(db,site,b);let n=0;for(let f=b.from;f<=b.top;f++)if(s.has(f))n++;return n}
const active=(db,site,b)=>!!b.per&&cur(db,site,b)<=b.top;
/* 안 나간 층의 출고 예정일: 마지막 출고일 + 주기, 이후 층마다 주기씩 */
function planDates(db,site,b){
 const s=shippedSet(db,site,b),o=outsOf(db,site,b),map={};
 let d=o.length?addWork(parse(o.map(x=>x.date).sort().pop()),b.cycle):new Date(today);
 if(d<today)d=new Date(today);while(d.getDay()%6===0)d.setDate(d.getDate()+1);
 for(let f=b.from;f<=b.top;f++){if(s.has(f))continue;map[f]=d;d=addWork(d,b.cycle)}
 return map}
function ship(db,site,b,fl,date){const e={id:uid(),site:site.id,type:"out",date:date||iso(today),bld:b.id,fl,q:{...b.per},user:1,t:Date.now()};db.ledger.push(e);save();return e}
function stock(db,site){const s={200:0,250:0,300:0};db.ledger.filter(x=>x.site===site.id).forEach(x=>SPECS.forEach(t=>s[t]+=(x.type==="in"?1:-1)*(x.q[t]||0)));return s}
const lacking=(db,site,b)=>{const st=stock(db,site);return SPECS.filter(t=>(b.per[t]||0)>st[t])};
/* 규격별 주 사용량과 여유(주) — 출고 중인 동 기준, 주 5일 */
function stockPlan(db,site){
 const st=stock(db,site),act=site.bld.filter(b=>active(db,site,b));
 return SPECS.map(t=>{
  const weekly=act.reduce((a,b)=>a+b.per[t]/b.cycle*5,0);
  if(!weekly)return{t,stock:st[t],weekly:0,coverW:Infinity,st:"none"};
  const coverW=st[t]/weekly;
  return{t,stock:st[t],weekly,coverW,st:coverW<1?"low":"ok"};
 })}
function siteIdx(){const db=load();const q=new URLSearchParams(location.search).get("site");if(q){const i=db.sites.findIndex(x=>x.id===q);if(i>=0){db.ui=db.ui||{};db.ui.site=i;save()}}return Math.min((db.ui&&db.ui.site)||0,db.sites.length-1)}
function setSite(i){const db=load();db.ui=db.ui||{};db.ui.site=i;save()}
function header(on){const f=[["site","현장·동"],["qto","물량 산출"],["stock","입출고·재고"]];
 return `<header class="top"><div class="hd"><a class="lock" href="../../" aria-label="Mayris 홈"><svg viewBox="-12 -12 624 372.7" aria-hidden="true"><use href="#mark"/></svg><span class="wm">MAYRIS</span></a>
 <nav class="flow" aria-label="업무 순서">${f.map(([k,l])=>`<a href="../${k}/" class="${k===on?"on":""}"${k===on?' aria-current="page"':""}>${l}</a>`).join("")}</nav></div></header>`}

/* 날짜 고르기 — 입력칸처럼 생긴 버튼 + 작은 달력 */
const CAL=`<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4"/></svg>`;
const ARW=d=>`<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
function dp(id,v,label){return `<div class="dp" data-dp="${id}" data-v="${v}"><button type="button" class="dpb" aria-haspopup="dialog" aria-expanded="false" aria-label="${label||"날짜"} ${md(v)}"><span>${md(v)} (${wd(v)})</span>${CAL}</button></div>`}
let dpClose=null;
function dpBind(onPick){
 document.querySelectorAll(".dp").forEach(box=>{const btn=box.querySelector(".dpb");
  btn.onclick=e=>{e.stopPropagation();const was=box.querySelector(".dpp");if(dpClose)dpClose();if(was)return;
   const v=parse(box.dataset.v);let y=v.getFullYear(),m=v.getMonth();
   const pop=document.createElement("div");pop.className="dpp";pop.setAttribute("role","dialog");pop.onclick=ev=>ev.stopPropagation();
   const draw=()=>{const st=new Date(y,m,1).getDay(),n=new Date(y,m+1,0).getDate();let c="";for(let i=0;i<st;i++)c+="<span></span>";
    for(let d=1;d<=n;d++){const dt=new Date(y,m,d),s=iso(dt);c+=`<button type="button" data-d="${s}" class="${s===box.dataset.v?"on":""}${s===iso(today)?" td":""}${dt.getDay()%6===0?" we":""}">${d}</button>`}
    pop.innerHTML=`<div class="dph"><button type="button" data-n="-1" aria-label="이전 달">${ARW("M15 6l-6 6 6 6")}</button><b>${y}년 ${m+1}월</b><button type="button" data-n="1" aria-label="다음 달">${ARW("M9 6l6 6-6 6")}</button></div><div class="dpw">${[..."일월화수목금토"].map(x=>`<span>${x}</span>`).join("")}</div><div class="dpg">${c}</div>`;
    pop.querySelectorAll("[data-n]").forEach(b=>b.onclick=()=>{m+=+b.dataset.n;if(m<0){m=11;y--}if(m>11){m=0;y++}draw()});
    pop.querySelectorAll("[data-d]").forEach(b=>b.onclick=()=>{dpClose();onPick(box.dataset.dp,b.dataset.d)})};
   draw();box.appendChild(pop);btn.setAttribute("aria-expanded","true");
   const out=()=>dpClose(),key=ev=>{if(ev.key==="Escape"){dpClose();btn.focus()}};
   document.addEventListener("click",out);document.addEventListener("keydown",key);
   dpClose=()=>{pop.remove();btn.setAttribute("aria-expanded","false");document.removeEventListener("click",out);document.removeEventListener("keydown",key);dpClose=null}};
 })}
window.MAYRIS={dp,dpBind,siteIdx,setSite,header,KEY,SPECS,LEAD,today,addWork,iso,parse,md,wd,fmtN,uid,load,save,reset,perSum,floorsOf,cur,doneFloors,active,stock,stockPlan,planDates,outOf,ship,lacking};
})();
