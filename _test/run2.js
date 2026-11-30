window.__run2=async(src)=>{const im=new Image();im.crossOrigin="anonymous";im.src=src;await im.decode();const steps=[];const t=Date.now();
 const r=await MAYRIS_LAYOUT.readLayout(im,s=>steps.push(s+"@"+Math.round((Date.now()-t)/1000)));
 const fmt=x=>`${x.id}${x.guess?"?":""}:${x.lines}L/${x.top}F${x.tops.some(t=>t<x.top)?"["+x.tops.join(",")+"]":""}${Object.keys(x.voids).length?" X"+JSON.stringify(x.voids):""}`;
 return {n:r.tables.length,res:r.tables.map(fmt).join(" | "),stat:r.stat,steps:steps.join(" ")}};
