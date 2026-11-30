const CDN="https://cdn.jsdelivr.net/npm/";
let tessP=null;
const loadTess=()=>tessP||(tessP=new Promise((ok,no)=>{if(window.Tesseract)return ok();const sc=document.createElement("script");sc.src=CDN+"tesseract.js@5.1.1/dist/tesseract.min.js";sc.onload=ok;sc.onerror=()=>{tessP=null;no()};document.head.appendChild(sc)}));
/* 이름표 후보: 검정이든 진한 색이든, 꽉 찬 작은 박스 안에 밝은 글씨가 있는 곳 */
function findTags(cv){
 const W=cv.width,H=cv.height,N=W*H,d=cv.getContext("2d").getImageData(0,0,W,H).data,m=new Uint8Array(N),L=new Uint8Array(N);
 for(let i=0;i<N;i++){const r=d[i*4],g=d[i*4+1],b=d[i*4+2],mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=r*.3+g*.59+b*.11;L[i]=l;if(l<70||(mx-mn>80&&l<130)||(l>228&&mx-mn<18))m[i]=1}
 /* 비슷한 색끼리만 이어 붙여요 — 나무 그늘 같은 얼룩덜룩한 곳은 깔끔한 박스가 안 돼요 */
 const seen=new Uint8Array(N),st=new Int32Array(N),out=[];
 const near=(q,R,G,B)=>{const j=q*4;return Math.abs(d[j]-R)+Math.abs(d[j+1]-G)+Math.abs(d[j+2]-B)<60};
 for(let p=0;p<N;p++){if(!m[p]||seen[p])continue;const R=d[p*4],G=d[p*4+1],B=d[p*4+2];let t=0,n=0,x0=W,y0=H,x1=0,y1=0;st[t++]=p;seen[p]=1;
  while(t){const q=st[--t],x=q%W,y=(q-x)/W;n++;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;
   if(n>40000)break;
   for(const r of [x>0?q-1:-1,x<W-1?q+1:-1,y>0?q-W:-1,y<H-1?q+W:-1])if(r>=0&&m[r]&&!seen[r]&&near(r,R,G,B)){seen[r]=1;st[t++]=r}}
  const w=x1-x0+1,h=y1-y0+1;
  if(h<10||h>90||w<20||w>220||w/h<1.3||w/h>4.5||n<w*h*.3)continue;
  /* 박스 안쪽(가장자리 제외)에 밝은 글씨 픽셀이 있어야 해요 */
  const L0=L[p];let br=0,tot=0;for(let y=y0+Math.ceil(h*.2);y<=y1-Math.ceil(h*.2);y++)for(let x=x0+Math.ceil(w*.1);x<=x1-Math.ceil(w*.1);x++){tot++;if(Math.abs(L[y*W+x]-L0)>70)br++}
  const fr=br/Math.max(1,tot);if(fr<.05||fr>.6)continue;
  out.push({x0,y0,w,h,fill:n/(w*h),white:L0>200})}
 return out.sort((a,b)=>(a.white-b.white)||b.fill-a.fill).slice(0,70)}
async function ocrWorker(){
 await loadTess();
 const w=await Tesseract.createWorker("eng",1,{workerPath:CDN+"tesseract.js@5.1.1/dist/worker.min.js",corePath:CDN+"tesseract.js-core@5.1.1",langPath:CDN+"@tesseract.js-data/eng/4.0.0"});
 await w.setParameters({tessedit_char_whitelist:"0123456789",tessedit_pageseg_mode:"7"});
 return w}
/* 박스 안의 밝은 무채색 글씨만 검정으로 바꿔 숫자를 읽어요 */
async function readNum(w,cv,t,force){
 const s=Math.max(2,Math.min(8,100/t.h)),pad=24,c=document.createElement("canvas");c.width=Math.round(t.w*s)+pad*2;c.height=Math.round(t.h*s)+pad*2;const x=c.getContext("2d");
 x.fillStyle="#000";x.fillRect(0,0,c.width,c.height);x.imageSmoothingQuality="high";x.drawImage(cv,t.x0,t.y0,t.w,t.h,pad,pad,t.w*s,t.h*s);
 const im=x.getImageData(0,0,c.width,c.height),a=im.data;
 /* 바탕이 밝으면 어두운 글씨, 어두우면 밝은 글씨를 검정으로 */
 const ls=new Float32Array(a.length/4),ins=[];for(let i=0,j=0;i<a.length;i+=4,j++){ls[j]=a[i]*.3+a[i+1]*.59+a[i+2]*.11;const xx=j%c.width,yy=(j/c.width)|0;if(xx>pad&&xx<c.width-pad&&yy>pad&&yy<c.height-pad)ins.push(ls[j])}
 ins.sort((p,q)=>p-q);const med=ins[ins.length>>1]||0;let cd=0,cb=0;for(const v of ins){if(v<med-50)cd++;else if(v>med+50)cb++}const dark=force===undefined?cd>=cb:force;
 for(let i=0,j=0;i<a.length;i+=4,j++){const r=a[i],g=a[i+1],b=a[i+2],l=ls[j],xx=j%c.width,yy=(j/c.width)|0,inb=xx>pad&&xx<c.width-pad&&yy>pad&&yy<c.height-pad,txt=!inb?false:force===false?(l>160&&Math.max(r,g,b)-Math.min(r,g,b)<80):dark?l<med-50:l>med+50;a[i]=a[i+1]=a[i+2]=txt?0:255}
 x.putImageData(im,0,0);
 const {data}=await w.recognize(c);return{txt:data.text.replace(/\D/g,""),c:data.confidence}}
async function placeTags(w,cv,bld){
 const tags=findTags(cv),ids=bld.map(b=>({b,id:b.id.replace(/\D/g,"")})).filter(x=>x.id).sort((a,b)=>b.id.length-a.id.length),found={};
 for(const t of tags){let r=await readNum(w,cv,t),hit=ids.find(z=>r.txt.startsWith(z.id));if(!hit){r=await readNum(w,cv,t,false);hit=ids.find(z=>r.txt.startsWith(z.id))}if(!hit){r=await readNum(w,cv,t,true);hit=ids.find(z=>r.txt.startsWith(z.id))}
  if(hit&&(!found[hit.b.id]||found[hit.b.id].c<r.c))found[hit.b.id]={c:r.c,p:[Math.round((t.x0+t.w/2)/cv.width*1000)/10,Math.round((t.y0+t.h/2)/cv.height*1000)/10,Math.round(t.w/cv.width*1000)/10,Math.round(t.h/cv.height*1000)/10]}}
 return Object.fromEntries(Object.entries(found).map(([k,v])=>[k,v.p]))}
/* 동호수배치도 읽기: 회색 "101동" 띠 → 그 위 평형 줄의 세로 구분선으로 라인 수 → 칸 높이로 층수 */
async function readTableOld(w,cv){
 const W=cv.width,H=cv.height,N=W*H,d=cv.getContext("2d").getImageData(0,0,W,H).data,L=new Float32Array(N),C=new Uint8Array(N),G=new Uint8Array(N),k=W/1200;
 for(let i=0;i<N;i++){const r=d[i*4],g=d[i*4+1],b=d[i*4+2],mx=Math.max(r,g,b),sa=mx-Math.min(r,g,b),l=r*.3+g*.59+b*.11;L[i]=l;C[i]=sa>45&&l>60?1:0;G[i]=(l>35&&l<100&&sa<25)||(l>150&&l<222&&sa<14)?1:0}
 const seen=new Uint8Array(N),st=new Int32Array(N),bars=[];
 for(let p=0;p<N;p++){if(!G[p]||seen[p])continue;const L0=L[p];let t=0,n=0,x0=W,y0=H,x1=0,y1=0;st[t++]=p;seen[p]=1;
  while(t){const q=st[--t],x=q%W,y=(q-x)/W;n++;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;
   for(const r of [x>0?q-1:-1,x<W-1?q+1:-1,y>0?q-W:-1,y<H-1?q+W:-1])if(r>=0&&G[r]&&!seen[r]&&Math.abs(L[r]-L0)<40){seen[r]=1;st[t++]=r}}
  const w2=x1-x0+1,h=y1-y0+1;if(h>=8*k&&h<=45*k&&w2>=50*k&&w2/h>2.5&&n/(w2*h)>.6)bars.push({x0,y0,w:w2,h})}
 const rowC=(y,a,b)=>{let s=0;for(let x=a;x<b;x++)s+=C[y*W+x];return s/Math.max(1,b-a)};
 const dv=(y,x)=>L[y*W+x]<Math.min(L[y*W+x-2],L[y*W+x+2])-15,dh=(y,x)=>L[y*W+x]<Math.min(L[(y-2)*W+x],L[(y+2)*W+x])-15;
 const peaks=(arr,thr)=>{const g=[];arr.forEach((v,i)=>{if(v<thr)return;if(g.length&&i-g[g.length-1][g[g.length-1].length-1]<=2)g[g.length-1].push(i);else g.push([i])});return g.map(z=>Math.round(z.reduce((a,b)=>a+b,0)/z.length))};
 const out=[];
 for(const bar of bars.slice(0,60)){
  const x0=bar.x0,x1=bar.x0+bar.w;let y=bar.y0-2,lim=bar.y0-Math.round(60*k);
  while(y>lim&&rowC(y,x0,x1)<.3)y--;if(y<=lim)continue;
  const tb=y;while(y>0&&rowC(y,x0,x1)>=.3)y--;const tt=y+1;if(tb-tt<6)continue;
  /* 세로 구분선 */
  const vs=[];for(let x=Math.max(2,x0-3);x<Math.min(W-2,x1+3);x++){let c=0;for(let yy=tt;yy<=tb;yy++)c+=dv(yy,x);vs.push(c/(tb-tt+1))}
  const inner=peaks(vs,.6).map(v=>v+Math.max(2,x0-3)).filter(v=>v>x0+4&&v<x1-4);
  const edges=[x0,...inner,x1],bands=edges.slice(1).map((e,i)=>[edges[i]+3,e-3]).filter(([a,b])=>b-a>4);
  if(!bands.length||bands.length>12)continue;
  /* 표 맨 아래 줄과 줄마다 맨 위 */
  y=tt-1;while(y>0&&rowC(y,x0,x1)<.15)y--;const gb=y;if(tt-gb>80*k)continue;
  /* 표 전체 폭이 비는 곳(제목과의 간격)에서 멈춰요 */
  let tT=gb;{let yy=gb,e=0;while(yy>0){if(rowC(yy,x0,x1)>.03){tT=yy;e=0}else if(++e>6*k)break;yy--}}
  const tops=bands.map(([a,b])=>{let yy=gb,gap=0,top=gb;while(yy>=tT){if(rowC(yy,a,b)>.4){top=yy;gap=0}else if(++gap>40*k)break;yy--}return top});
  const [a0,b0]=bands[tops.indexOf(Math.min(...tops))],hs=[];for(let yy=Math.max(2,Math.min(...tops));yy<=Math.min(H-3,gb);yy++){let c=0;for(let x=a0;x<b0;x++)c+=dh(yy,x);hs.push(c/(b0-a0))}
  const rs=peaks(hs,.5),df=rs.slice(1).map((v,i)=>v-rs[i]).sort((p,q)=>p-q),md=df.length>2?df[df.length>>1]:16*k,ok=df.filter(v=>Math.abs(v-md)<md*.3),pm=ok.length?ok.reduce((p,q)=>p+q,0)/ok.length:md;
  const span=rs.length>3?rs[rs.length-1]-rs[0]:0,per=span?span/Math.max(1,Math.round(span/pm)):pm,tmin=Math.min(...tops);
  /* 색칸 아래에 테두리로 이어진 흰 줄(필로티·경로당 등)이 있으면 층으로 더 세요. 1호·2호 줄처럼 띄어져 있으면 안 세요 */
  const ex=[x0,...inner,x1],edgeAt=y=>ex.some(e=>{for(let x=Math.max(2,e-2);x<=Math.min(W-3,e+2);x++){const v=L[y*W+x];if(v<Math.min(L[y*W+x-2]||255,L[y*W+x+2]||255)-15||v<120)return true}return false});
  let extra=0,yb=gb;while(extra<3){const y1=Math.round(yb+per*.25),y2=Math.round(yb+per*.75);if(y2>=tt-2)break;let ok=true;for(let yy=y1;yy<=y2;yy++)if(!edgeAt(yy)){ok=false;break}if(!ok||rowC(Math.round(yb+per*.5),x0,x1)>.4)break;extra++;yb+=per}
  const topF=Math.round((gb-tmin+1)/per)+extra;
  /* 줄마다 꼭대기 층, 그 아래 색이 없는 칸(X·필로티)은 세대 없는 칸 */
  const lt=tops.map(t=>topF-Math.round((t-tmin)/per)),top=Math.max(...lt);if(top<3||top>80)continue;
  const yOf=f=>Math.round(tmin+(topF-f+.5)*per);
  const voids={};bands.forEach(([a,b],li)=>{for(let f=1;f<lt[li];f++){const yc=yOf(f);let c=0;for(let yy=yc-2;yy<=yc+2;yy++)c+=rowC(yy,a,b);if(c/5<.4)(voids[li]=voids[li]||[]).push(f)}});
  const r=await readNum(w,cv,bar);if(r.txt.length<2||r.txt.length>4)continue;
  const id=r.txt.length===4&&/^\d{3}[58]$/.test(r.txt)?r.txt.slice(0,3):r.txt.slice(0,3);
  if(!out.some(o=>o.id===id))out.push({id,lines:bands.length,top,tops:lt,voids})}
 return out.sort((a,b)=>a.id.localeCompare(b.id))}
/* 동호수배치도 읽기 (디자인 무관): 칸 테두리선으로 표를 찾고, 몇 줄의 호수(예: 1201 1202)를 읽어 라인·층을 정해요 */
async function workerWith(lang,params){await loadTess();const w=await Tesseract.createWorker(lang,1,{workerPath:CDN+"tesseract.js@5.1.1/dist/worker.min.js",corePath:CDN+"tesseract.js-core@5.1.1",langPath:CDN+"@tesseract.js-data/"+lang+"/4.0.0"+(lang==="kor"?"_best_int":"")});await w.setParameters(params);return w}
function lineMaps(cv){
 const W=cv.width,H=cv.height,N=W*H,d=cv.getContext("2d").getImageData(0,0,W,H).data,L=new Float32Array(N);
 for(let i=0;i<N;i++)L[i]=(d[i*4]+d[i*4+1]+d[i*4+2])/3;
 const T=18,Hm=new Uint8Array(N),Vm=new Uint8Array(N);
 for(let y=2;y<H-2;y++)for(let x=2;x<W-2;x++){const i=y*W+x,l=L[i];
  const u=L[i-2*W],dn=L[i+2*W];if((l-u>T&&l-dn>T)||(u-l>T&&dn-l>T)){Hm[i]=1;Hm[i+W]=1}
  const a=L[i-2],b=L[i+2];if((l-a>T&&l-b>T)||(a-l>T&&b-l>T)){Vm[i]=1;Vm[i+1]=1}}
 /* 교차점에서 끊긴 선 잇기(6px 이하 빈틈) */
 for(let x=0;x<W;x++){let last=-99;for(let y=0;y<H;y++)if(Vm[y*W+x]){if(y-last>1&&y-last<=7)for(let k=last+1;k<y;k++)Vm[k*W+x]=1;last=y}}
 for(let y=0;y<H;y++){let last=-99,r=y*W;for(let x=0;x<W;x++)if(Hm[r+x]){if(x-last>1&&x-last<=7)for(let k=last+1;k<x;k++)Hm[r+k]=1;last=x}}
 return{W,H,L,Hm,Vm}}
function findGrids(M){
 const {W,H,Hm,Vm}=M,segs=[];
 for(let x=3;x<W-3;x++){let s=-1;for(let y=0;y<=H;y++){const v=y<H&&Vm[y*W+x];if(v&&s<0)s=y;if(!v&&s>=0){if(y-s>=60)segs.push([x,s,y]);s=-1}}}
 const V=[];for(const [x,a,z] of segs){const l=V.find(l=>x-l[0]<=3&&a<l[2]&&z>l[1]);if(l){l[0]=x;l[1]=Math.min(l[1],a);l[2]=Math.max(l[2],z)}else V.push([x,a,z])}
 V.sort((p,q)=>p[0]-q[0]);const n=V.length,par=V.map((_,i)=>i),f=a=>{while(par[a]!==a){par[a]=par[par[a]];a=par[a]}return a};
 for(let i=0;i<n;i++)for(let j=i+1;j<n&&V[j][0]-V[i][0]<=200;j++)if(Math.abs(V[j][2]-V[i][2])<=8)par[f(i)]=f(j);
 const G={};V.forEach((l,i)=>(G[f(i)]=G[f(i)]||[]).push(l));
 const hcov=(y,a,b)=>{let c=0;for(let x=a;x<b;x++)c+=Hm[y*W+x];return c/Math.max(1,b-a)};
 const out=[];
 for(const g of Object.values(G)){if(g.length<2)continue;
  const X0=Math.min(...g.map(l=>l[0])),X1=Math.max(...g.map(l=>l[0])),bot=g.map(l=>l[2]).sort((p,q)=>p-q)[g.length>>1],top=Math.min(...g.map(l=>l[1]));
  if(X1-X0<20||bot-top<80)continue;
  const ya=Math.round(bot-(bot-top)*.45),prof=[];for(let x=X0-2;x<=X1+2;x++){let c=0;for(let y=ya;y<bot;y++)c+=Vm[y*W+x];prof.push(c/(bot-ya))}
  const bx=[];prof.forEach((v,i)=>{if(v>=.8&&(i===0||v>=prof[i-1])&&(i===prof.length-1||v>prof[i+1])){const x=i+X0-2;if(!bx.length||x-bx[bx.length-1]>3)bx.push(x)}});
  if(bx.length<2)continue;
  const cols=bx.slice(1).map((b,i)=>{const a=bx[i],xa=a+2,xb=b-2,ys=[];if(xb-xa>=8)for(let y=Math.max(0,top-5);y<Math.min(H,bot+3);y++)if(hcov(y,xa,xb)>=.94){if(ys.length&&y-ys[ys.length-1][ys[ys.length-1].length-1]<=2)ys[ys.length-1].push(y);else ys.push([y])}
   return{a,b,ys:ys.map(q=>Math.round(q.reduce((s,v)=>s+v,0)/q.length))}});
  const df=[];cols.forEach(c=>c.ys.slice(1).forEach((y,i)=>{const d=y-c.ys[i];if(d>6)df.push(d)}));if(!df.length)continue;
  df.sort((p,q)=>p-q);const pitch=df[df.length>>1];
  cols.forEach(c=>{let n=0,t=null,e=null;for(let i=1;i<c.ys.length;i++){const d=c.ys[i]-c.ys[i-1];if(Math.abs(d-pitch)<=pitch*.25){n++;if(t===null)t=c.ys[i-1];e=c.ys[i]}else if(d<6)continue;else if(n)break}c.n=n;c.t=t;c.e=e});
  const ws=cols.filter(c=>c.n>=3).map(c=>c.b-c.a).sort((p,q)=>p-q),w0=ws[ws.length>>1]||0;let cur=[];
  /* 표 사이 좁은 틈에서만 나눠요. 폭이 정상인데 가로선을 못 찾은 칸은 같은 표로 두고 나중에 호수로 채워요 */
  const busyCol=c=>{let s1=0,s2=0,n=0;for(let y=ya;y<bot;y+=2)for(let x=c.a+3;x<c.b-2;x+=2){const v=M.L[y*W+x];s1+=v;s2+=v*v;n++}const m=s1/n;return Math.sqrt(Math.max(0,s2/n-m*m))>12};
  for(const c of [...cols,{n:0,a:0,b:0}]){const wOk=c.b-c.a>=w0*.75&&c.b-c.a<=w0*1.35&&busyCol(c);if(c.n>=3||(wOk&&cur.length&&c.b))cur.push(c);else{while(cur.length&&cur[cur.length-1].n<3)cur.pop();if(cur.length)out.push({x0:cur[0].a,x1:cur[cur.length-1].b,bot,pitch,cols:cur});cur=[]}}}
 /* 겹치는 표는 라인이 많은 쪽만 */
 out.sort((p,q)=>q.cols.length-p.cols.length||Math.max(...q.cols.map(c=>c.n))-Math.max(...p.cols.map(c=>c.n)));
 const keep=[];for(const t of out){if(Math.max(...t.cols.map(c=>c.n))<4)continue;const ov=keep.find(k=>Math.min(k.x1,t.x1)-Math.max(k.x0,t.x0)>Math.min(k.x1-k.x0,t.x1-t.x0)*.5&&Math.abs(k.bot-t.bot)<=Math.max(k.pitch,t.pitch)*3);if(!ov)keep.push(t)}
 return keep}
/* 칸 안에 X 대각선이 있는지: 두 대각선 위 점들이 주변보다 어두운지 */
function isX(M,x0,y0,x1,y1){const {W,L}=M,w=x1-x0,h=y1-y0;if(w<6||h<6)return false;
 const v=[];for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x+=2)v.push(L[y*W+x]);v.sort((a,b)=>a-b);const med=v[v.length>>1];
 let hit=0,n=0;for(const dir of [1,-1])for(let i=1;i<10;i++){const tt=i/10;if(tt>.4&&tt<.6)continue;n++;const cx=Math.round(x0+tt*w),cy=Math.round(dir>0?y0+tt*h:y1-tt*h);
  let mn=255;for(let dy=-1;dy<=1;dy++)for(let dx=-2;dx<=2;dx++)mn=Math.min(mn,L[(cy+dy)*W+cx+dx]);if(med-mn>35)hit++}
 return hit/n>=.75}
/* 한 줄을 잘라 키워서 숫자만 읽어요 */
async function readStrip(w,cv,x0,y0,x1,y1){
 const h=y1-y0,s=Math.max(2,Math.min(6,70/h)),c=document.createElement("canvas");c.width=Math.round((x1-x0)*s)+20;c.height=Math.round(h*s)+20;const g=c.getContext("2d");
 g.fillStyle="#fff";g.fillRect(0,0,c.width,c.height);g.imageSmoothingQuality="high";g.drawImage(cv,x0,y0,x1-x0,h,10,10,(x1-x0)*s,h*s);
 const {data}=await w.recognize(c),toks=[];
 for(const wd of data.words){let t=wd.text.replace(/\D/g,"");const cx=x0+((wd.bbox.x0+wd.bbox.x1)/2-10)/s,ww=(wd.bbox.x1-wd.bbox.x0)/s;
  /* 붙어 읽힌 호수(15021503) 나누기 */
  const parts=t.length===8?[t.slice(0,4),t.slice(4)]:t.length===6?[t.slice(0,3),t.slice(3)]:t.length===7?[t.slice(0,3),t.slice(3)]:[t];
  parts.forEach((p,i)=>{const n=+p;if(p.length>=3&&p.length<=4&&n%100>=1&&n%100<=12)toks.push({n,f:Math.floor(n/100),l:n%100,x:cx+(i-(parts.length-1)/2)*ww/parts.length})})}
 return toks}
async function readTable(w,cv){
 const M=lineMaps(cv),grids=findGrids(M),out=[];if(!grids.length)return out;
 const wn=await workerWith("eng",{tessedit_char_whitelist:"0123456789 ",tessedit_pageseg_mode:"7"});
 let wk=null;
 for(const t of grids.slice(0,24)){
  const p=t.pitch,top=Math.min(...t.cols.filter(c=>c.t!==null).map(c=>c.t)),nRows=Math.max(...t.cols.map(c=>Math.round((c.e-top)/p)));
  const rowY=k=>Math.round(top+k*p),ks=new Set([0,1]);
  t.cols.filter(c=>c.t!==null).forEach(c=>ks.add(Math.round((c.t-top)/p)));
  const full=Math.max(...t.cols.filter(c=>c.t!==null).map(c=>Math.round((c.t-top)/p)));ks.add(full+1);ks.add(Math.min(nRows-1,full+3));
  for(let k=nRows-1;k>=Math.max(0,nRows-5);k--)ks.add(k);
  const reads={};
  for(const k of [...ks].filter(k=>k>=0&&k<nRows).sort((a,b)=>a-b))reads[k]=await readStrip(wn,cv,t.x0+1,rowY(k)+1,t.x1-1,rowY(k+1)-1);
  /* 층 = F0 - k : 읽은 호수로 F0을 정해요(가장 많이 맞는 값) */
  const votes={};Object.entries(reads).forEach(([k,ts])=>ts.forEach(z=>{const v=z.f+ +k;votes[v]=(votes[v]||0)+1}));
  const F0=+Object.entries(votes).sort((a,b)=>b[1]-a[1])[0]?.[0];if(!F0||F0<3||F0>90)continue;
  const topF=F0,bottomK=F0-1;
  /* 라인: 꽉 찬 줄에서 읽은 호수 개수와 위치. 없으면 칸 테두리 수 */
  const fullToks=(reads[full+1]||[]).length>=(reads[full]||[]).length?reads[full+1]||[]:reads[full]||[];
  const nl=Math.max(t.cols.length,new Set(fullToks.map(z=>z.l)).size);
  const allT=Object.entries(reads).flatMap(([k,ts])=>ts.map(z=>({...z,k:+k})));
  const colTop=t.cols.map(c=>{if(c.n>=3&&c.t!==null)return F0-Math.round((c.t-top)/p);const fs=allT.filter(z=>z.x>c.a&&z.x<c.b).map(z=>F0-z.k);return fs.length?Math.max(...fs):F0});
  let tops=colTop;if(nl!==t.cols.length)tops=Array(nl).fill(Math.max(...colTop));
  /* 아래쪽 1~3층: 그 줄에서 호수가 없는 칸은 세대 없음 */
  const voids={};
  /* 아래 1~3층에서 칸에 X(대각선)가 그려져 있으면 세대 없음 */
  if(nl===t.cols.length)for(let f=1;f<=3;f++){const k=F0-f;if(k<0||k>=nRows)continue;const y0=rowY(k),y1=rowY(k+1);
   t.cols.forEach((c,li)=>{if(f<tops[li]&&isX(M,c.a+2,y0+2,c.b-2,y1-2))(voids[li]=voids[li]||[]).push(f)})}
  out.push({x0:t.x0,x1:t.x1,bot:rowY(Math.min(nRows,bottomK+1)),endY:t.bot,pitch:p,lines:nl,top:Math.max(...tops),tops,voids})}
 await wn.terminate();
 /* 동 이름: 표 아래(없으면 위)에서 "101동" */
 if(out.length){wk=await workerWith("kor",{tessedit_pageseg_mode:"6"});
  const wd=await workerWith("eng",{tessedit_char_whitelist:"0123456789",tessedit_pageseg_mode:"7"});
  for(const t of out){let id=null;
   /* 표 아래를 글줄(띠) 단위로 나눠 하나씩 읽어요 */
   const X0=Math.max(0,t.x0-6),X1=Math.min(cv.width,t.x1+6),ya=Math.max(0,Math.round(t.bot-2)),yb=Math.min(cv.height,Math.round(t.endY+t.pitch*6));
   if(yb-ya>8){const im=cv.getContext("2d").getImageData(X0,ya,X1-X0,yb-ya).data,w2=X1-X0,bg=[im[0],im[1],im[2]],busy=[];
    for(let y=0;y<yb-ya;y++){let c=0;for(let x=0;x<w2;x++){const j=(y*w2+x)*4;if(Math.abs(im[j]-bg[0])+Math.abs(im[j+1]-bg[1])+Math.abs(im[j+2]-bg[2])>40)c++}busy.push(c/w2>.04)}
    const bands=[];let st=-1;busy.forEach((v,y)=>{if(v&&st<0)st=y;if((!v||y===busy.length-1)&&st>=0){if(y-st>=6)bands.push([st,y]);st=-1}});
    outer:for(const [b0,b1] of bands.slice(0,6))for(const [sh,psm] of [[3,"11"],[0,"7"],[3,"6"]]){
     const bx0=X0+sh,bw=w2-sh*2,by0=ya+b0+sh,bh=b1-b0-sh*2;if(bh<5||bw<10)continue;
     const mid=cv.getContext("2d").getImageData(bx0+2,by0+Math.round(bh/2),1,1).data,pad=30,s2=2,c=document.createElement("canvas");c.width=bw*s2+pad*2;c.height=bh*s2+pad*2;const g=c.getContext("2d");
     g.fillStyle=sh?`rgb(${mid[0]},${mid[1]},${mid[2]})`:`rgb(${bg})`;g.fillRect(0,0,c.width,c.height);g.drawImage(cv,bx0,by0,bw,bh,pad,pad,bw*s2,bh*s2);
     await wk.setParameters({tessedit_pageseg_mode:psm});const {data}=await wk.recognize(c);const m=data.text.match(/(?:^|[^\d])(\d{2,4})\s*[동둥통몽]/);if(m){id=m[1];break outer}}}
   t.id=id}
  await wk.terminate();await wd.terminate()}
 /* 이름을 못 읽은 표는 앞뒤 번호로 채워요 */
 const lens=out.filter(t=>t.id).map(t=>t.id.length),ml=lens.sort((a,b)=>a-b)[lens.length>>1];
 out.forEach(t=>{if(t.id&&ml&&t.id.length>ml)t.id=t.id.slice(-ml)});
 out.sort((a,b)=>Math.round(a.bot/400)-Math.round(b.bot/400)||a.x0-b.x0);
 out.forEach((t,i)=>{if(!t.id){const prev=out.slice(0,i).reverse().find(z=>z.id&&/^\d+$/.test(z.id));t.id=prev?String(+prev.id+1):String(101+i);t.guess=true}});
 const seen=new Set();return out.filter(t=>{if(seen.has(t.id))return false;seen.add(t.id);return true}).map(t=>({id:t.id,lines:t.lines,top:t.top,tops:t.tops,voids:t.voids,guess:t.guess}))}

window.__runLayout=async(src)=>{const im=new Image();im.crossOrigin=null;im.src=src;await im.decode();
 const k2=Math.min(1,3000/im.width),big=document.createElement("canvas");big.width=Math.round(im.width*k2);big.height=Math.round(im.height*k2);big.getContext("2d").drawImage(im,0,0,big.width,big.height);
 const w=await ocrWorker();let t1=[],t2=[],e1=null,e2=null;try{t1=await readTableOld(w,big)}catch(e){e1=String(e)}try{t2=await readTable(w,big)}catch(e){e2=String(e)}await w.terminate();
 const tbl=t2.filter(x=>!x.guess).length>t1.length?t2:t1;
 const fmt=x=>`${x.id}${x.guess?"?":""}:${x.lines}L/${x.top}F${x.tops&&x.tops.some(t=>t<x.top)?"["+x.tops.join(",")+"]":""}${Object.keys(x.voids||{}).length?" X"+JSON.stringify(x.voids):""}`;
 return {size:[im.width,im.height],pick:tbl===t2?"new":"old",n:tbl.length,res:tbl.map(fmt).join(" | "),other:(tbl===t2?t1:t2).map(fmt).join(" | "),e1,e2}};
"ok";
