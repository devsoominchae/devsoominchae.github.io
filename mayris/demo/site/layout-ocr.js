/* 동호수배치도 읽기 (디자인 무관)
   칸의 호수 숫자(1201, 1202…)를 읽어 동마다 라인·층을 정해요. 호수 자체에 층과 라인이 들어 있어요.
   1) 글씨 크기에 맞춰 키우고, 칸 색과 상관없이 "흰 바탕 검은 글씨"로 바꿔요
   2) 한 번에 읽어 호수를 모으고, 위아래·옆으로 이어지는 호수끼리 묶어 표(동)를 찾아요
   3) 빠진 칸만 하나씩 다시 읽어 라인별 꼭대기층과 세대 없는 칸을 정해요
   4) 표 아래에서 "101동"을 읽고, 못 읽은 동은 앞뒤 번호로 채워요 */
(function(){
const CDN="https://cdn.jsdelivr.net/npm/";
let tessP=null;
const loadTess=()=>tessP||(tessP=new Promise((ok,no)=>{if(window.Tesseract)return ok();const sc=document.createElement("script");sc.src=CDN+"tesseract.js@5.1.1/dist/tesseract.min.js";sc.onload=ok;sc.onerror=()=>{tessP=null;no(new Error("OCR 엔진을 불러오지 못했어요"))};document.head.appendChild(sc)}));
async function mkWorker(lang,params){await loadTess();const w=await Tesseract.createWorker(lang,1,{workerPath:CDN+"tesseract.js@5.1.1/dist/worker.min.js",corePath:CDN+"tesseract.js-core@5.1.1",langPath:CDN+"@tesseract.js-data/"+lang+"/4.0.0"+(lang==="kor"?"_best_int":"")});await w.setParameters(params);return w}
const DIG={tessedit_char_whitelist:"0123456789 "};

/* ---------- 이미지 도구 (회색 Uint8Array) ---------- */
function grayOf(src,s){const W=Math.round((src.naturalWidth||src.width)*s),H=Math.round((src.naturalHeight||src.height)*s),c=document.createElement("canvas");c.width=W;c.height=H;const x=c.getContext("2d");x.imageSmoothingQuality="high";x.drawImage(src,0,0,W,H);
 const d=x.getImageData(0,0,W,H).data,g=new Uint8Array(W*H);for(let i=0,j=0;j<g.length;i+=4,j++)g[j]=(d[i]*77+d[i+1]*150+d[i+2]*29)>>8;return{w:W,h:H,d:g}}
/* 중앙값 필터 (Huang, 창 2r+1) */
function median(I,r){const {w,h,d}=I,o=new Uint8Array(w*h),hist=new Int32Array(256),half=((2*r+1)*(2*r+1))>>1;
 for(let y=0;y<h;y++){hist.fill(0);let n=0;
  const add=(x,v)=>{for(let yy=y-r;yy<=y+r;yy++){const Y=yy<0?0:yy>=h?h-1:yy;const X=x<0?0:x>=w?w-1:x;hist[d[Y*w+X]]+=v}};
  for(let x=-r;x<=r;x++)add(x,1);
  let m=0,lt=0;{let c=0;for(m=0;m<256;m++){if(c+hist[m]>half)break;c+=hist[m]}lt=c}
  for(let x=0;x<w;x++){
   if(x>0){for(let yy=y-r;yy<=y+r;yy++){const Y=yy<0?0:yy>=h?h-1:yy;let X=x-r-1;X=X<0?0:X;let v=d[Y*w+X];hist[v]--;if(v<m)lt--;X=x+r;X=X>=w?w-1:X;v=d[Y*w+X];hist[v]++;if(v<m)lt++}
    while(lt>half){m--;lt-=hist[m]}while(lt+hist[m]<=half){lt+=hist[m];m++}}
   o[y*w+x]=m}}
 return{w,h,d:o}}
/* 1차원 최대/최소 (가로·세로 따로, van Herk–Gil-Werman: 창 크기와 상관없이 빠름) */
function morph(I,k,isMax,horiz){const {w,h,d}=I,o=new Uint8Array(w*h),r=k>>1,len=horiz?w:h,lines=horiz?h:w,n=len+2*r,buf=new Uint8Array(n),g=new Uint8Array(n),hh=new Uint8Array(n),pad=isMax?0:255;
 const op=isMax?(a,b)=>a>b?a:b:(a,b)=>a<b?a:b;
 for(let a=0;a<lines;a++){for(let i=0;i<n;i++){const j=i-r;buf[i]=j<0||j>=len?pad:d[horiz?a*w+j:j*w+a]}
  for(let i=0;i<n;i++)g[i]=i%k===0?buf[i]:op(g[i-1],buf[i]);
  for(let i=n-1;i>=0;i--)hh[i]=(i%k===k-1||i===n-1)?buf[i]:op(hh[i+1],buf[i]);
  for(let i=0;i<len;i++){const lo=i,hi=i+2*r;o[horiz?a*w+i:i*w+a]=op(hh[lo],g[hi])}}
 return{w,h,d:o}}
const close=(I,k)=>morph(morph(morph(morph(I,k,true,true),k,true,false),k,false,true),k,false,false);
/* 이진 영상 덩어리 (8방향) */
function comps(m,w,h){const lab=new Int32Array(w*h),st=[],stack=new Int32Array(w*h);let n=0;
 for(let p=0;p<w*h;p++){if(!m[p]||lab[p])continue;n++;let t=0,x0=w,y0=h,x1=0,y1=0,a=0;stack[t++]=p;lab[p]=n;
  while(t){const q=stack[--t],x=q%w,y=(q-x)/w;a++;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;
   for(let dy=-1;dy<=1;dy++){const yy=y+dy;if(yy<0||yy>=h)continue;for(let dx=-1;dx<=1;dx++){const xx=x+dx;if(xx<0||xx>=w)continue;const r=yy*w+xx;if(m[r]&&!lab[r]){lab[r]=n;stack[t++]=r}}}}
  st.push({x0,y0,w:x1-x0+1,h:y1-y0+1,a})}
 return{lab,st}}
/* 글씨 높이(가장 흔한 숫자 모양 높이) */
function textH(st){const hist={};for(const c of st){if(c.h<6||c.h>200)continue;if(c.w<.3*c.h||c.w>.85*c.h)continue;if(c.a<.2*c.w*c.h||c.a>.75*c.w*c.h)continue;const k=c.h>>1<<1;hist[k]=(hist[k]||0)+1}
 let best=0,bv=-1;for(const k in hist){const v=(hist[k]||0)+(hist[+k-2]||0)+(hist[+k+2]||0);if(v>bv){bv=v;best=+k}}return best}
function textMask(m,w,h,th){const {lab,st}=comps(m,w,h),keep=new Uint8Array(st.length+1);
 st.forEach((c,i)=>{if(c.h>=.65*th&&c.h<=1.35*th&&c.w<=3.4*th&&c.a>=.15*c.w*c.h&&!(c.w<=th*.15&&c.h>th*.9))keep[i+1]=1});
 const o=new Uint8Array(w*h);for(let p=0;p<w*h;p++)if(lab[p]&&keep[lab[p]])o[p]=1;return o}

/* 1) 흰 바탕 검은 글씨로: 원래 크기에서 글씨 위치·색(어두운/밝은)을 찾고, 키운 영상에서 바탕을 나눠 평평하게 */
function flatten(src){
 const G0=grayOf(src,1),B0=median(G0,5),{w,h}=G0,N=w*h,dk=new Uint8Array(N),lt=new Uint8Array(N);
 /* 기준: 바탕과 30 이상 차이 + 주변 대비의 45% 이상 (표 바깥 흰 곳 옆의 회색 칸이 글씨로 잡히지 않게) */
 const MN=morph(morph(G0,11,false,true),11,false,false),MX=morph(morph(G0,11,true,true),11,true,false);
 for(let i=0;i<N;i++){const b=B0.d[i],v=G0.d[i]-b;if(v<-Math.max(30,.45*(b-MN.d[i])))dk[i]=1;else if(v>Math.max(30,.45*(MX.d[i]-b)))lt[i]=1}
 const both=new Uint8Array(N);for(let i=0;i<N;i++)both[i]=dk[i]|lt[i];
 const th0=textH(comps(both,w,h).st)||10;
 const mD=textMask(dk,w,h,th0),mL=textMask(lt,w,h,th0);
 /* 글씨 높이 21px 정도로 키워요 (너무 큰 그림은 3천6백만 화소까지만) */
 const s=Math.min(Math.max(1,Math.min(3.5,21/th0)),Math.sqrt(36e6/(w*h))),G=grayOf(src,s),W=G.w,H=G.h;
 /* 마스크를 키우고 조금 넓혀요 */
 const r=Math.max(1,Math.round(1.5*s)),up=m=>{const o=new Uint8Array(W*H);for(let y=0;y<H;y++){const sy=Math.min(h-1,(y/s)|0);for(let x=0;x<W;x++)o[y*W+x]=m[sy*w+Math.min(w-1,(x/s)|0)]*255}return morph(morph({w:W,h:H,d:o},2*r+1,true,true),2*r+1,true,false).d};
 const MD=up(mD),ML=up(mL),n=new Uint8Array(W*H);
 for(let i=0;i<W*H;i++)n[i]=ML[i]&&!MD[i]?255-G.d[i]:G.d[i];
 const B=close({w:W,h:H,d:n},(Math.round(5*s)|1)),f=new Uint8Array(W*H);
 for(let i=0;i<W*H;i++){if(!MD[i]&&!ML[i]){f[i]=255;continue}let v=n[i]/(B.d[i]+1)*255;v=(v-110)*255/120;f[i]=v<0?0:v>255?255:v}
 return{w:W,h:H,d:f,s,th:th0*s,gray:G}}
/* 영역에 글씨(어두운 점)가 있는지: 빈 칸은 OCR 하지 않아요 */
function inked(I,x0,y0,x1,y1){x0=Math.max(0,x0|0);y0=Math.max(0,y0|0);x1=Math.min(I.w,x1|0);y1=Math.min(I.h,y1|0);let c=0;for(let y=y0;y<y1;y+=2)for(let x=x0;x<x1;x+=2)if(I.d[y*I.w+x]<128&&++c>=6)return true;return false}
function toCanvas(I,x0=0,y0=0,x1=I.w,y1=I.h,pad=0,bgv=255){x0=Math.max(0,Math.floor(x0));y0=Math.max(0,Math.floor(y0));x1=Math.min(I.w,Math.ceil(x1));y1=Math.min(I.h,Math.ceil(y1));
 const cw=Math.max(1,x1-x0),ch=Math.max(1,y1-y0),c=document.createElement("canvas");c.width=cw+pad*2;c.height=ch+pad*2;const x=c.getContext("2d"),im=x.createImageData(c.width,c.height),a=im.data;
 for(let i=0;i<a.length;i+=4){a[i]=a[i+1]=a[i+2]=bgv;a[i+3]=255}
 for(let y=0;y<ch;y++)for(let xx=0;xx<cw;xx++){const v=I.d[(y0+y)*I.w+x0+xx],j=((y+pad)*c.width+xx+pad)*4;a[j]=a[j+1]=a[j+2]=v}
 x.putImageData(im,0,0);return c}

/* 2) 읽은 글자 → 호수 (붙어 읽힌 1203 1204 → 12031204 도 나눔) */
function units(words,ox=0,oy=0){const out=[];
 for(const wd of words){const t=wd.text.replace(/\D/g,"");if(t.length<3)continue;const L=t.length;let parts=null;
  for(const cs of [4,3]){if(L%cs)continue;const ns=[];for(let i=0;i<L;i+=cs)ns.push(+t.slice(i,i+cs));const fl=ns.map(n=>Math.floor(n/100)),li=ns.map(n=>n%100);
   if(new Set(fl).size===1&&fl[0]>=1&&fl[0]<=80&&li.every(l=>l>=1&&l<=15)&&li.every((l,i)=>!i||l===li[i-1]+1)&&(cs===4)===(fl[0]>=10)){parts=ns;break}}
  if(!parts)continue;const b=wd.bbox,k=parts.length,bw=b.x1-b.x0;
  parts.forEach((n,i)=>out.push({n,f:Math.floor(n/100),l:n%100,x:ox+b.x0+bw*(i+.5)/k,y:oy+(b.y0+b.y1)/2,h:b.y1-b.y0}))}
 return out}
const med=a=>{const s=[...a].sort((p,q)=>p-q);return s.length?s[s.length>>1]:0};
function cluster(U,th0){if(!U.length)return null;const th=th0?Math.min(th0,med(U.map(u=>u.h))):med(U.map(u=>u.h)),key=(f,l)=>f*100+l,idx=new Map();U.forEach((u,i)=>{const k=key(u.f,u.l);if(!idx.has(k))idx.set(k,[]);idx.get(k).push(i)});
 const pairs=[];U.forEach(u=>(idx.get(key(u.f+1,u.l))||[]).forEach(j=>{const v=U[j],dy=u.y-v.y;if(Math.abs(u.x-v.x)<th*1.5&&dy>th*1.1&&dy<th*6)pairs.push(dy)}));
 if(!pairs.length)return null;const pitch=med(pairs),par=U.map((_,i)=>i),f=a=>{while(par[a]!==a){par[a]=par[par[a]];a=par[a]}return a};
 /* 칸 너비: 같은 층, 라인 번호 1 차이인 호수 사이 거리 (라인 순서가 2·1·4·3 처럼 뒤집혀 있어도 됨) */
 const hx=[];U.forEach(u=>[1,-1].forEach(dl=>(idx.get(key(u.f,u.l+dl))||[]).forEach(j=>{const v=U[j],dx=Math.abs(v.x-u.x);if(Math.abs(u.y-v.y)<pitch*.35&&dx>th&&dx<th*40)hx.push(dx)})));
 /* 가장 흔한 거리(최빈값): 다른 동까지의 먼 거리는 섞여도 무시돼요 */
 let cw=th*3;if(hx.length){const bw=th*.5,hb={};hx.forEach(d=>{const k=Math.round(d/bw);hb[k]=(hb[k]||0)+1});const k=+Object.keys(hb).sort((a,b)=>((hb[b]||0)+(hb[+b-1]||0)+(hb[+b+1]||0))-((hb[a]||0)+(hb[+a-1]||0)+(hb[+a+1]||0)))[0];cw=med(hx.filter(d=>Math.abs(d/bw-k)<=1.5))}
 /* 옆 칸 잇기: 라인 번호가 오른쪽으로 커지는지(작아지는지)를 그림 전체에서 많은 쪽으로 정하고, 반대 방향은 잇지 않아요
    (딱 붙은 옆 동의 칸이 이어지지 않게. 라인 차이 1·2 따로 정해서 2·1·4·3 순서도 됨) */
 const hp=[],vote={1:0,2:0};
 U.forEach((u,i)=>{for(const dl of [1,2])(idx.get(key(u.f,u.l+dl))||[]).forEach(j=>{const v=U[j],dx=v.x-u.x;
  if(Math.abs(u.y-v.y)<pitch*.35&&[1,2].slice(0,dl).some(m=>Math.abs(Math.abs(dx)-m*cw)<cw*.4)){const sg=Math.sign(dx);hp.push([i,j,dl,sg]);vote[dl]+=sg}})});
 hp.forEach(([i,j,dl,sg])=>{if(!vote[dl]||sg===Math.sign(vote[dl]))par[f(i)]=f(j)});
 U.forEach((u,i)=>{for(const df of [1,2])(idx.get(key(u.f+df,u.l))||[]).forEach(j=>{const v=U[j];if(Math.abs(u.x-v.x)<th*1.5&&Math.abs((u.y-v.y)-pitch*df)<pitch*.35)par[f(i)]=f(j)})});
 const G={};U.forEach((u,i)=>(G[f(i)]=G[f(i)]||[]).push(u));return{groups:Object.values(G).filter(g=>g.length>=5),pitch}}
/* 표마다 칸 높이(p)를 따로 구해요: 같은 라인에서 층 차이로 나눈 세로 거리 */
function geom(g,p0){const byl={};g.forEach(u=>(byl[u.l]=byl[u.l]||[]).push(u));const sl=[];
 for(const l in byl){const c=byl[l].sort((q,r)=>q.f-r.f);for(let i=1;i<c.length;i++){const df=c[i].f-c[i-1].f;if(df>=1&&df<=3){const v=(c[i-1].y-c[i].y)/df;if(v>p0*.5&&v<p0*1.6)sl.push(v)}}}
 const p=sl.length>=3?med(sl):p0,a=med(g.map(u=>u.y+p*u.f));g=g.filter(u=>Math.abs(u.y-(a-p*u.f))<p*.4);const xs={};g.forEach(u=>(xs[u.l]=xs[u.l]||[]).push(u.x));
 let lx={};for(const l in xs)lx[l]=med(xs[l]);const n=Object.keys(lx).length;for(const l in lx)if(xs[l].length<2&&n>2)delete lx[l];
 g=g.filter(u=>lx[u.l]!==undefined&&Math.abs(u.x-lx[u.l])<p);return{a,lx,g,p}}
function merge(groups,p){let G=groups.map(g=>geom(g,p)).filter(T=>T.g.length>=4),ch=true;
 while(ch){ch=false;outer:for(let i=0;i<G.length;i++)for(let j=i+1;j<G.length;j++){const A=G[i],B=G[j];if(Math.abs(A.a-B.a)>Math.min(A.p,B.p)*.3||Math.abs(A.p-B.p)>Math.min(A.p,B.p)*.12)continue;
  const com=Object.keys(A.lx).filter(l=>B.lx[l]!==undefined);let ok=com.length&&com.every(l=>Math.abs(A.lx[l]-B.lx[l])<p*.8);
  /* 라인이 겹치지 않으면: 번호와 간격이 이어질 때(예: 1·2라인 조각 + 3·4라인 조각) */
  if(!com.length){const sp=T=>{const ls=Object.keys(T.lx).map(Number).sort((q,r)=>q-r);return ls.length>1?(T.lx[ls[ls.length-1]]-T.lx[ls[0]])/(ls[ls.length-1]-ls[0]):0};
   const [L,R]=Math.min(...Object.values(A.lx))<Math.min(...Object.values(B.lx))?[A,B]:[B,A],lmax=Math.max(...Object.keys(L.lx).map(Number)),rmin=Math.min(...Object.keys(R.lx).map(Number)),cw=sp(L)||sp(R);
   if(cw>0&&rmin>lmax&&rmin-lmax<=2){const gap=R.lx[rmin]-L.lx[lmax];ok=[1,2].slice(0,rmin-lmax).some(m=>Math.abs(gap-m*cw)<cw*.3)}}
  if(ok){G[i]=geom(A.g.concat(B.g),p);G.splice(j,1);ch=true;break outer}}}
 return G}

/* 3) 빠진 칸 다시 읽기 → 라인별 꼭대기층·세대 없는 칸 */
async function solve(F,T,p0,pool,stat){
 const {a,lx}=T,p=T.p||p0,ls0=Object.keys(lx).map(Number),xs=ls0.map(l=>lx[l]).sort((q,r)=>q-r);
 const cw=xs.length>1?Math.min(...xs.slice(1).map((x,i)=>x-xs[i])):p*1.8,hits={};
 T.g.forEach(u=>(hits[u.f]=hits[u.f]||new Set()).add(u.l));
 const cnt={};for(const f in hits)hits[f].forEach(l=>cnt[l]=(cnt[l]||0)+1);
 let lines=ls0.filter(l=>cnt[l]>=2).sort((q,r)=>lx[q]-lx[r]);if(!lines.length)return null;
 /* 라인 사이에 칸 하나가 비어 있으면(첫 판독에서 거의 못 읽은 라인) 그 자리에 라인을 넣고 다시 읽어요 */
 for(let k=lines.length-1;k>0;k--){const A=lines[k-1],B=lines[k],gap=lx[B]-lx[A];if(Math.abs(gap-2*cw)<cw*.3){
  const mids=[];for(let l=Math.min(A,B)+1;l<Math.max(A,B);l++)if(!lines.includes(l))mids.push(l);if(mids.length===1){const l=mids[0];lx[l]=(lx[A]+lx[B])/2;lines.splice(k,0,l)}}}
 const floorsOf=l=>Object.keys(hits).map(Number).filter(f=>hits[f].has(l));
 const gtop=Math.max(...lines.filter(l=>floorsOf(l).length).map(l=>Math.max(...floorsOf(l)))),jobs=[];
 lines.forEach(l=>{const fs=floorsOf(l);if(!fs.length){for(let f=1;f<=gtop;f++)jobs.push([l,f]);return}const top=Math.max(...fs),bot=Math.min(...fs);for(let f=top+1;f<=gtop;f++)jobs.push([l,f]);for(let f=1;f<bot;f++)jobs.push([l,f])});
 /* 정리한 영상으로 먼저, 안 되면 원래 영상(가운데 값으로 여백)으로 한 번 더 */
 await Promise.all(jobs.map(async([l,f])=>{const yc=a-p*f,x=lx[l],box=[x-cw*.46,yc-p*.42,x+cw*.46,yc+p*.42];
  const hit=r=>units(r).some(u=>u.f===f&&u.l===l);
  if(!inked(F,...box))return;
  let r=await pool(toCanvas(F,...box,16));stat.cells++;
  if(!hit(r)){const g=F.gray,sub=[];const [x0,y0,x1,y1]=box.map(Math.round);for(let y=Math.max(0,y0);y<Math.min(g.h,y1);y+=2)for(let xx=Math.max(0,x0);xx<Math.min(g.w,x1);xx+=2)sub.push(g.d[y*g.w+xx]);
   r=await pool(toCanvas(g,...box,16,med(sub)));stat.cells++}
  if(hit(r))(hits[f]=hits[f]||new Set()).add(l)}));
 lines=lines.filter(l=>floorsOf(l).length>=2);if(!lines.length)return null;
 /* 가장 높은 층 위로도 한 줄씩: 한 칸이라도 읽히면 계속 */
 for(let f=gtop+1;f<=gtop+12;f++){const yc=a-p*f;if(yc<p*.4)break;
  const got=await Promise.all(lines.map(async l=>{const x=lx[l],box=[x-cw*.46,yc-p*.42,x+cw*.46,yc+p*.42];if(!inked(F,...box))return null;const r=await pool(toCanvas(F,...box,16));stat.cells++;return units(r).some(u=>u.f===f&&u.l===l)?l:null}));
  const ok=got.filter(l=>l!==null);if(!ok.length)break;ok.forEach(l=>(hits[f]=hits[f]||new Set()).add(l))}
 const tops=lines.map(l=>Math.max(...floorsOf(l))),bots=lines.map(l=>Math.min(...floorsOf(l))),voids={};
 /* 가짜 표 거르기: 라인별 맨 아래~꼭대기 칸 중 읽힌 칸이 40% 미만이거나 층이 3개 미만이면 표가 아님 */
 const want=lines.reduce((s,l,i)=>s+tops[i]-bots[i]+1,0),got=lines.reduce((s,l)=>s+floorsOf(l).length,0);
 if(got<want*.4||Math.max(...tops)-Math.min(...bots)<3)return null;
 bots.forEach((b,i)=>{if(b>1)voids[i]=Array.from({length:b-1},(_,k)=>k+1)});
 return{lines:lines.length,ln:lines,top:Math.max(...tops),tops,voids,x0:xs[0]-cw/2,x1:xs[xs.length-1]+cw/2,ybot:a-p*.5,ytop:a-p*(Math.max(...tops)+.5),cw,p}}

/* 4) 동 이름: 표 아래를 글줄로 나눠 하나씩 "101동" 찾기 */
const RX=/(?:^|[^\d])(\d{3,4})[동둥통몽릉]/;
function bandsOf(I){const {w,h,d}=I,bg=median(I,Math.min(15,Math.max(3,(h>>2)))),m=new Uint8Array(w*h);for(let i=0;i<w*h;i++)if(Math.abs(d[i]-bg.d[i])>30)m[i]=1;
 /* 긴 가로·세로 선 지우기 */
 const L=Math.max(15,w/6|0),LV=Math.max(10,h/8|0),line=new Uint8Array(w*h);
 for(let y=0;y<h;y++){let s=-1;for(let x=0;x<=w;x++){const v=x<w&&m[y*w+x];if(v&&s<0)s=x;if(!v&&s>=0){if(x-s>=L)for(let k=s;k<x;k++)line[y*w+k]=1;s=-1}}}
 for(let x=0;x<w;x++){let s=-1;for(let y=0;y<=h;y++){const v=y<h&&m[y*w+x];if(v&&s<0)s=y;if(!v&&s>=0){if(y-s>=LV)for(let k=s;k<y;k++)line[k*w+x]=1;s=-1}}}
 const out=new Uint8Array(w*h);for(let i=0;i<w*h;i++){out[i]=d[i];if(line[i]||(i%w&&line[i-1])||(i%w<w-1&&line[i+1])||line[i-w]||line[i+w]){out[i]=bg.d[i];m[i]=0}}
 const bands=[];let s=-1;for(let y=0;y<=h;y++){let c=0;if(y<h)for(let x=0;x<w;x++)c+=m[y*w+x];const v=y<h&&c>Math.max(2,w*.01);if(v&&s<0)s=y;if(!v&&s>=0){if(y-s>=6)bands.push([s,y]);s=-1}}
 return{img:{w,h,d:out},bands}}
async function nameOf(wk,gray,res,p,ymax){const {w:W,h:H}=gray,x0=Math.max(0,res.x0-res.cw*.3|0),x1=Math.min(W,res.x1+res.cw*.3|0),y0=Math.max(0,res.ybot|0),y1=Math.min(H,(res.ybot+p*10)|0,ymax|0);
 if(y1-y0<8||x1-x0<8)return null;const sub={w:x1-x0,h:y1-y0,d:new Uint8Array((x1-x0)*(y1-y0))};for(let y=0;y<sub.h;y++)sub.d.set(gray.d.subarray((y0+y)*W+x0,(y0+y)*W+x1),y*sub.w);
 const {img,bands}=bandsOf(sub);let alt=null;
 for(const [b0,b1] of bands.slice(0,8)){const md=med(Array.from(img.d.subarray(Math.max(0,b0)*img.w,b1*img.w).filter((_,i)=>i%7===0)));
  for(const inv of md<128?[true,false]:[false]){let I=img;if(inv)I={w:img.w,h:img.h,d:img.d.map(v=>255-v)};
   const c=toCanvas(I,0,b0-4,I.w,b1+4,16,inv?255-md:md);const {data}=await wk.recognize(c);const t=data.text.replace(/\s/g,""),m=RX.exec(t);if(m)return{v:m[1],sure:true};
   /* "동" 없이 숫자만 있는 이름: 그 줄에 숫자 덩어리가 3~4자리 하나뿐일 때 */
   const nums=t.match(/\d+/g)||[];if(!alt&&nums.length===1&&/^\d{3,4}$/.test(nums[0])&&!/[㎡m²세대평형타입]/.test(t))alt={v:nums[0],sure:false}}}
 return alt}
/* 못 읽은 이름 채우기: 읽은 이름 중 서로 맞는(순서대로 커지는) 것만 남기고, 사이는 번호로 채워요.
   "101동"으로 읽은 이름은 숫자만 읽은 이름보다 2배 믿어요 */
function fill(order,rows=order.map(()=>0)){const n=order.length,vals=order.map(x=>x&&/^\d+$/.test(x.v)?+x.v:null),wt=order.map(x=>x?(x.sure?2:1):0);
 const lens=vals.filter(v=>v).map(v=>String(v).length);let ml=0;if(lens.length){const c={};lens.forEach(l=>c[l]=(c[l]||0)+1);ml=+Object.keys(c).sort((p,q)=>c[q]-c[p])[0]}
 const idx=vals.map((v,i)=>v&&String(v).length===ml?i:-1).filter(i=>i>=0),best=idx.map(()=>0),prev=idx.map(()=>-1);
 idx.forEach((i,a)=>{best[a]=wt[i];for(let b=0;b<a;b++){const j=idx[b];if(vals[i]-vals[j]>=i-j&&vals[i]-vals[j]<=(i-j)*20&&best[b]+wt[i]>best[a]){best[a]=best[b]+wt[i];prev[a]=b}}});
 const keep=new Set();if(idx.length&&Math.max(...best)>=2){let a=best.indexOf(Math.max(...best));while(a>=0){keep.add(idx[a]);a=prev[a]}}
 const v2=vals.map((v,i)=>keep.has(i)?v:null),guess=v2.map(v=>v===null),ks=[...keep].sort((p,q)=>p-q);
 if(!ks.length)return{names:v2.map((_,i)=>String(101+i)),guess};
 /* 사이를 채울 때: 뒤쪽 이름과 같은 줄이고 앞쪽 이름과 다른 줄이면 뒤에서 거꾸로 세요 (블록이 바뀌는 곳) */
 const out=v2.map((v,i)=>{if(v!==null)return v;const p=ks.filter(j=>j<i).pop(),q=ks.find(j=>j>i);
  if(q!==undefined&&(p===undefined||(rows[q]===rows[i]&&rows[p]!==rows[i]&&v2[q]-v2[p]>q-p)))return v2[q]-(q-i);return v2[p]+(i-p)});
 return{names:out.map(String),guess}}

/* 전체 */
/* onStep(단계, 진행률 0~100): 무거운 계산 전에 한 번 쉬어서 화면(로딩·퍼센트)이 먼저 그려지게 해요 */
const tick=()=>new Promise(r=>requestAnimationFrame(()=>setTimeout(r,0)));
async function readLayout(src,onStep=()=>{}){
 const t0=Date.now(),stat={cells:0};onStep("이미지 정리",2);await tick();
 const F=flatten(src);onStep("호수 읽기",12);await tick();
 const n=Math.max(2,Math.min(4,(navigator.hardwareConcurrency||4)-1)),ws=await Promise.all(Array.from({length:n},()=>mkWorker("eng",{...DIG,tessedit_pageseg_mode:"6"})));
 /* 글씨 없는 가로줄에서 잘라 여러 조각을 동시에 읽어요 */
 const blank=y=>{for(let x=0;x<F.w;x+=2)if(F.d[y*F.w+x]<128)return false;return true},cuts=[0],step=Math.max(400,Math.ceil(F.h/(n*2)));
 for(let y=step;y<F.h-step/3;y+=step){let c=-1;for(let d=0;d<step/3&&c<0;d++){if(y+d<F.h&&blank(y+d))c=y+d;else if(blank(y-d))c=y-d}cuts.push(c<0?y:c)}cuts.push(F.h);
 const tiles=cuts.slice(1).map((y1,i)=>[cuts[i],y1]).filter(([a,b])=>b-a>4);
 let tdone=0;const words=(await Promise.all(tiles.map(([a,b],i)=>ws[i%n].recognize(toCanvas(F,0,a,F.w,b,0)).then(r=>(onStep("호수 읽기",18+27*(++tdone)/tiles.length),r)).then(r=>r.data.words.map(wd=>({text:wd.text,bbox:{x0:wd.bbox.x0,x1:wd.bbox.x1,y0:wd.bbox.y0+a,y1:wd.bbox.y1+a}})))))).flat();
 const U=units(words);if(window.__LDBG!==undefined)window.__LDBG={F,U};const cl=cluster(U,F.th);if(!cl){await Promise.all(ws.map(w=>w.terminate()));return{tables:[],stat:{...stat,units:U.length,ms:Date.now()-t0}}}
 const p=cl.pitch,G=merge(cl.groups,p).sort((A,B)=>Math.round(A.a/(p*8))-Math.round(B.a/(p*8))||Math.min(...Object.values(A.lx))-Math.min(...Object.values(B.lx)));
 if(window.__LDBG!==undefined)window.__LDBG={F,G,p,U};
 onStep("빠진 칸 확인",45);
 await Promise.all(ws.map(w=>w.setParameters({tessedit_pageseg_mode:"7"})));
 let wi=0;const queue=[];let busy=0;
 let qn=0,qd=0;const pool=c=>new Promise(res=>{qn++;queue.push([c,r=>{qd++;onStep("빠진 칸 확인",45+25*qd/Math.max(qn,8));res(r)}]);pump()});
 function pump(){while(busy<ws.length&&queue.length){const [c,res]=queue.shift(),w=ws[wi++%ws.length];busy++;w.recognize(c).then(r=>{busy--;res(r.data.words);pump()},()=>{busy--;res([]);pump()})}}
 const R=(await Promise.all(G.map(T=>solve(F,T,p,pool,stat).then(r=>r&&Object.assign(r,{row:Math.round(T.a/(p*8))}))))).filter(Boolean);
 await Promise.all(ws.map(w=>w.terminate()));
 onStep("동 이름 읽기",70);
 const wk=await mkWorker("kor",{tessedit_pageseg_mode:"7"});
 let ri=0;for(const r of R){onStep("동 이름 읽기",70+15*(ri++)/Math.max(1,R.length));const below=R.filter(q=>q!==r&&q.ybot>r.ybot+r.p&&Math.min(q.x1,r.x1)>Math.max(q.x0,r.x0)).map(q=>q.ytop);r.name=await nameOf(wk,F.gray,r,r.p,below.length?Math.min(...below):1e9)}
 await wk.terminate();
 const {names,guess}=fill(R.map(r=>r.name),R.map(r=>r.row));
 const tables=R.map((r,i)=>({id:names[i],lines:r.lines,top:r.top,tops:r.tops,voids:r.voids,guess:guess[i],ln:r.ln,box:[r.x0/F.s,r.ytop/F.s,r.x1/F.s,r.ybot/F.s]}));
 return{tables,stat:{...stat,units:U.length,scale:F.s,ms:Date.now()-t0}}}
window.MAYRIS_LAYOUT={readLayout,flatten,toCanvas,units,mkWorker,cluster,merge,geom};
})();
