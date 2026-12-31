// Reconstruct a regular weekday grid from positioned OCR words.
// Coordinates use the same top-left origin as the PDF layout parser.
const days=['LUNEDI','MARTEDI','MERCOLEDI','GIOVEDI','VENERDI','SABATO'];
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9]/g,'');
const center=i=>i.x+(i.width||0)/2;
export function ocrPage(data,width,height,number=1,scale=1){
  const words=data.words||data.blocks?.flatMap(b=>(b.paragraphs||[]).flatMap(p=>(p.lines||[]).flatMap(l=>l.words||[])))||[];
  const items=words.filter(w=>w.text?.trim()&&w.bbox).map(w=>{
    const b=w.bbox;
    return {str:w.text,x:b.x0/scale,y:b.y1/scale,width:(b.x1-b.x0)/scale,height:(b.y1-b.y0)/scale};
  });
  return {number,width,height,items,boxes:[]};
}
export function gridFromPage(page,maxPeriods=12){
  const items=(page.items||[]).filter(i=>Number.isFinite(i.x)&&Number.isFinite(i.y));
  const headers=[];
  for(const item of items){
    const n=norm(item.str),day=days.findIndex(d=>n===d);
    if(day>=0)headers.push({day,x:center(item),y:item.y});
  }
  let best=[];
  for(const h of headers){
    const band=headers.filter(x=>Math.abs(x.y-h.y)<Math.max(5,page.height*.012));
    const unique=[...new Map(band.map(x=>[x.day,x])).values()];
    if(unique.length>best.length)best=unique;
  }
  best.sort((a,b)=>a.x-b.x);
  if(best.length<4||best.some((x,i)=>i&&x.day<=best[i-1].day))return null;
  const spacing=(best.at(-1).x-best[0].x)/(best.length-1);
  if(spacing<=0)return null;
  const left=best[0].x-spacing*.6,headerY=Math.max(...best.map(h=>h.y));
  const anchors=[];
  for(const i of items){
    if(center(i)>=left||i.y<=headerY+3)continue;
    const raw=String(i.str).trim();
    if(/^(?:[01]?\d|2[0-3])[:h.]\s*[0-5]\d(?:\s*[-–]\s*.*)?$/i.test(raw)||/^[1-9]\d?\s*[ª°º]?$/.test(raw))
      anchors.push(i.y-(i.height||0)/2);
  }
  anchors.sort((a,b)=>a-b);
  const rows=anchors.filter((y,i)=>!i||y-anchors[i-1]>Math.max(4,page.height*.012)).slice(0,maxPeriods);
  if(rows.length<2)return null;
  const table=Array.from({length:rows.length},()=>Array(6).fill(''));
  for(const item of items){
    const x=center(item),y=item.y-(item.height||0)/2;
    if(x<left||y<=headerY+3)continue;
    const col=best.reduce((a,b)=>Math.abs(b.x-x)<Math.abs(a.x-x)?b:a);
    if(Math.abs(col.x-x)>spacing*.55)continue;
    let r=0;for(let j=1;j<rows.length;j++)if(Math.abs(rows[j]-y)<Math.abs(rows[r]-y))r=j;
    if(y<rows[0]-(rows[1]-rows[0])*.5||y>rows.at(-1)+(rows.at(-1)-rows.at(-2))*.5)continue;
    const old=table[r][col.day];table[r][col.day]=(old+' '+item.str).trim();
  }
  return table.some(r=>r.some(Boolean))?table:null;
}
export function classFromCell(value){
  const m=String(value||'').match(/\b([1-5])\s*[°º^]?\s*([A-Z]{1,5})\b/i);
  return m?m[1]+'°'+m[2].toUpperCase():'';
}

export function classesFromCell(value){
 const found=[...String(value||'').matchAll(/\b([1-5])\s*[°º^]?(?:\s*)([A-Z]{1,5})\b/gi)];
 return [...new Set(found.map(m=>m[1]+'°'+m[2].toUpperCase()))];
}
