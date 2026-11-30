(function(){const base=document.currentScript.src.replace(/go\.js.*$/,"");window.__OUT=null;window.__S=[];const t0=Date.now();
const fmt=x=>`${x.id}${x.guess?"?":""}:${x.lines}L(${x.ln})/${x.top}F${x.tops.some(t=>t<x.top)?"["+x.tops.join(",")+"]":""}${Object.keys(x.voids).length?" X"+JSON.stringify(x.voids).replace(/"/g,""):""}`;
const s=document.createElement("script");s.src=base+"layout-ocr.js";s.onload=async()=>{try{const im=new Image();im.crossOrigin=location.href.includes("jsdelivr")?"anonymous":null;im.src=location.href;await im.decode();
 const r=await MAYRIS_LAYOUT.readLayout(im,st=>window.__S.push(st+"@"+Math.round((Date.now()-t0)/1000)));
 window.__OUT=`n=${r.tables.length} ${Math.round(r.stat.ms/1000)}s cells=${r.stat.cells} units=${r.stat.units} s=${(r.stat.scale||0).toFixed(2)}\n`+r.tables.map(fmt).join(" | ")}catch(e){window.__OUT="ERR "+(e&&e.stack||e)}};document.head.appendChild(s)})();
