/* Mayris 데모 공통 데이터 — 현장 관리 · QTO · 재고 관리가 같이 씀.
   이 브라우저에만 저장돼요(localStorage). 처음 열면 샘플 현장으로 채워요. */
(function(){
const KEY="mayris-demo-v1";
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
   {id:"101",lines:4,top:47,from:4,refuge:{fl:25,lines:[0,3]},cycle:6,per:{200:310,250:450,300:40},prog:31,slot:0},
   {id:"102",lines:4,top:48,from:4,refuge:{fl:25,lines:[0,3]},cycle:6,per:{200:310,250:450,300:40},prog:28,slot:1},
   {id:"103",lines:3,top:44,from:4,refuge:{fl:25,lines:[0]},cycle:6,per:{200:240,250:330,300:40},prog:35,slot:3},
   {id:"201",label:"오피스텔",lines:2,top:26,from:4,cycle:5,per:{200:150,250:180,300:0},prog:27,slot:2}],
   target:{200:760,250:2350,300:90}},
  {id:"b",name:"서하동 업무시설 신축",info:"지하 4층 · 지상 25층 · 오피스텔",plan:"one",bld:[
   {id:"101",label:"오피스텔",lines:2,top:25,from:3,cycle:5,per:null,prog:3,slot:0}],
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
function save(){try{localStorage.setItem(KEY,JSON.stringify(mem))}catch(e){}}
function reset(){try{localStorage.removeItem(KEY)}catch(e){}mem=null;return load()}

/* 계산 */
const perSum=b=>b.per?SPECS.reduce((a,t)=>a+b.per[t],0):0;
const floorsOf=b=>b.top-b.from+1;
function shippedFloors(db,site,b){return db.ledger.filter(x=>x.site===site.id&&x.type==="out"&&x.bld===b.id).map(x=>x.fl)}
function cur(db,site,b){const f=shippedFloors(db,site,b);return f.length?Math.max(...f)+1:b.from}
const doneFloors=(db,site,b)=>Math.max(0,Math.min(cur(db,site,b),b.top+1)-b.from);
const active=(db,site,b)=>!!b.per&&cur(db,site,b)<=b.top;
function stock(db,site){const s={200:0,250:0,300:0};db.ledger.filter(x=>x.site===site.id).forEach(x=>SPECS.forEach(t=>s[t]+=(x.type==="in"?1:-1)*(x.q[t]||0)));return s}
function stockPlan(db,site){
 const st=stock(db,site);
 return SPECS.map(t=>{
  const act=site.bld.filter(b=>active(db,site,b));
  const daily=act.reduce((a,b)=>a+b.per[t]/b.cycle,0);
  if(!daily)return{t,stock:st[t],daily:0,cover:Infinity,orderBy:null,qty:0,st:"none"};
  const cover=st[t]/daily,lead=Math.floor(cover)-LEAD-1;
  const need=act.reduce((a,b)=>a+b.per[t]*Math.min(3,b.top-cur(db,site,b)+1),0);
  const qty=Math.max(0,Math.ceil((need-st[t]+daily*LEAD)/100)*100);
  return{t,stock:st[t],daily,cover,orderBy:addWork(today,Math.max(0,lead)),qty,st:lead<=0?"now":lead<=3?"soon":"ok"};
 })}
function siteIdx(){const db=load();const q=new URLSearchParams(location.search).get("site");if(q){const i=db.sites.findIndex(x=>x.id===q);if(i>=0){db.ui=db.ui||{};db.ui.site=i;save()}}return Math.min((db.ui&&db.ui.site)||0,db.sites.length-1)}
function setSite(i){const db=load();db.ui=db.ui||{};db.ui.site=i;save()}
function header(on){const f=[["site","현장·동",1],["qto","물량 산출",2],["stock","입출고·재고",3]];
 return `<header class="top"><div class="hd"><a class="lock" href="../../" aria-label="Mayris 홈"><svg viewBox="-12 -12 624 372.7" aria-hidden="true"><use href="#mark"/></svg><span class="wm">MAYRIS</span></a>
 <nav class="flow" aria-label="업무 순서">${f.map(([k,l,n])=>`<a href="../${k}/" class="${k===on?"on":""}"${k===on?' aria-current="page"':""}><b>${n}</b>${l}</a>`).join("")}</nav></div></header>`}
window.MAYRIS={siteIdx,setSite,header,KEY,SPECS,LEAD,today,addWork,iso,parse,md,wd,fmtN,uid,load,save,reset,perSum,floorsOf,cur,doneFloors,active,stock,stockPlan};
})();
