(function(root){
  const MAX_XML=16*1024*1024;
  const W='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const clean=v=>String(v??'').trim().replace(/\s+/g,' ');
  async function readDocxXml(buffer){
    const bytes=new Uint8Array(buffer),view=new DataView(buffer);
    const u16=i=>view.getUint16(i,true),u32=i=>view.getUint32(i,true);
    if(bytes.length<22)throw new Error('Documento Word non valido.');
    let end=-1;
    for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65557);i--)if(u32(i)===0x06054b50&&i+22+u16(i+20)===bytes.length){end=i;break}
    if(end<0)throw new Error('Archivio Word non riconosciuto.');
    const count=u16(end+10),start=u32(end+16);let pos=start;
    for(let n=0;n<count;n++){
      if(pos+46>bytes.length||u32(pos)!==0x02014b50)throw new Error('Archivio Word danneggiato.');
      const flags=u16(pos+8),method=u16(pos+10),size=u32(pos+20),rawSize=u32(pos+24);
      const nameLen=u16(pos+28),extra=u16(pos+30),comment=u16(pos+32),offset=u32(pos+42);
      if(pos+46+nameLen+extra+comment>bytes.length)throw new Error('Archivio Word danneggiato.');
      const name=new TextDecoder().decode(bytes.slice(pos+46,pos+46+nameLen));
      if(name==='word/document.xml'){
        if(flags&1||rawSize>MAX_XML||size>MAX_XML||offset+30>bytes.length||u32(offset)!==0x04034b50)throw new Error('Documento Word cifrato, troppo grande o non valido.');
        const dataStart=offset+30+u16(offset+26)+u16(offset+28);
        if(dataStart+size>bytes.length)throw new Error('Archivio Word danneggiato.');
        const data=bytes.slice(dataStart,dataStart+size);
        let raw;
        if(method===0)raw=data;
        else if(method===8&&typeof DecompressionStream!=='undefined'){
          const reader=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
          const chunks=[];let total=0;
          try{while(true){const {value,done}=await reader.read();if(done)break;total+=value.length;if(total>MAX_XML)throw new Error('Documento Word troppo grande.');chunks.push(value)}}
          finally{await reader.cancel().catch(()=>{})}
          raw=new Uint8Array(total);let at=0;for(const chunk of chunks){raw.set(chunk,at);at+=chunk.length}
        }else throw new Error('Compressione Word non supportata da questo browser.');
        if(raw.length!==rawSize)throw new Error('Dimensione del documento Word non valida.');
        const xml=new TextDecoder().decode(raw);
        if(/<!DOCTYPE|<!ENTITY/i.test(xml))throw new Error('Documento Word non valido.');
        return xml;
      }
      pos+=46+nameLen+extra+comment;
    }
    throw new Error('Nel documento non trovo il contenuto Word.');
  }
  function expandWordRows(rows){
    const out=[],vertical=new Map();
    for(const row of rows){
      const values=[];let col=row.before||0;
      for(let i=0;i<col;i++)values[i]='';
      for(const cell of row.cells){
        const span=Math.max(1,Math.min(100,Number(cell.span)||1));
        const text=cell.merge==='continue'?(vertical.get(col)||''):clean(cell.text);
        if(cell.merge==='start'||cell.merge==='continue')for(let j=0;j<span;j++)vertical.set(col+j,text);
        else for(let j=0;j<span;j++)vertical.delete(col+j);
        values[col]=text;for(let j=1;j<span;j++)values[col+j]='';col+=span;
      }
      out.push(values);
    }
    return out;
  }
  function wordTablesToSheets(xml,Parser=root.DOMParser){
    const doc=new Parser().parseFromString(xml,'application/xml');
    if(doc.getElementsByTagName('parsererror').length)throw new Error('Tabelle Word non leggibili.');
    const children=(el,tag)=>Array.from(el?.children||[]).filter(n=>n.namespaceURI===W&&n.localName===tag);
    const first=(el,tag)=>children(el,tag)[0];
    const attr=(el,tag)=>el?.getAttributeNS(W,tag)||'';
    const text=el=>{const ps=el?.localName==='p'?[el]:Array.from(el?.getElementsByTagNameNS(W,'p')||[]);return clean(ps.map(p=>Array.from(p.getElementsByTagNameNS(W,'t')).map(n=>n.textContent).join('')).join(' '))};
    const body=doc.getElementsByTagNameNS(W,'body')[0];if(!body)return [];
    const sheets=[];let heading='';
    for(const node of Array.from(body.children)){
      if(node.namespaceURI!==W)continue;
      if(node.localName==='p'){const t=text(node);if(t)heading=t.slice(0,100);continue}
      if(node.localName!=='tbl')continue;
      const rows=children(node,'tr').map(tr=>{
        const before=Number(attr(first(first(tr,'trPr'),'gridBefore'),'val'))||0;
        const cells=children(tr,'tc').map(tc=>{
          const pr=first(tc,'tcPr'),span=Number(attr(first(pr,'gridSpan'),'val'))||1,vm=first(pr,'vMerge');
          return {text:text(tc),span,merge:vm?(attr(vm,'val')==='restart'?'start':'continue'):''};
        });return {before:Math.min(100,before),cells};
      });
      if(rows.length)sheets.push({name:(heading||'Tabella')+' '+(sheets.length+1),rows:expandWordRows(rows)});
      heading='';
    }
    return sheets;
  }
  function tsvToPage(tsv,width,height,scale=1,number=1){
    const items=[];
    for(const line of String(tsv||'').split(/\r?\n/)){
      const f=line.split('\t');if(f.length<12||f[0]!=='5')continue;
      const str=f.slice(11).join('\t').trim(),left=Number(f[6]),top=Number(f[7]),w=Number(f[8]),h=Number(f[9]);
      if(!str||![left,top,w,h].every(Number.isFinite)||w<=0||h<=0)continue;
      items.push({str,x:left/scale,y:(top+h)/scale,width:w/scale,height:h/scale});
    }
    return {number,width:width/scale,height:height/scale,items,boxes:[],lines:[],ocr:true};
  }
  async function recognizeCanvas(canvas,worker,number=1,scale=1){
    const {data}=await worker.recognize(canvas,{}, {tsv:true});
    const page=tsvToPage(data.tsv,canvas.width,canvas.height,scale,number);
    if(!page.items.length)throw new Error('Non riesco a leggere il testo della scansione.');
    return page;
  }
  function classGridFromPage(page,classKey,name='Scansione'){
    const items=(page.items||[]).filter(i=>i.str&&i.width>0&&i.height>0);
    if(!items.length)return null;
    const heights=items.map(i=>i.height).sort((a,b)=>a-b),height=heights[Math.floor(heights.length/2)]||8;
    const lines=[];
    for(const item of items.slice().sort((a,b)=>a.y-b.y||a.x-b.x)){
      let line=lines.find(l=>Math.abs(l.y-item.y)<=Math.max(2,height*.55));
      if(!line){line={y:item.y,items:[]};lines.push(line)}line.items.push(item);
    }
    for(const l of lines)l.items.sort((a,b)=>a.x-b.x);
    let header=null,columns=[];
    for(const line of lines){
      const groups=[];
      for(const i of line.items){
        const prev=groups.at(-1),gap=prev?i.x-prev.right:Infinity;
        if(!prev||gap>Math.max(7,height*1.5)||/^\s*[1-5]\s*[°º^]?/.test(i.str))groups.push({text:i.str,left:i.x,right:i.x+i.width});
        else{prev.text+=' '+i.str;prev.right=i.x+i.width}
      }
      const cls=groups.filter(g=>classKey(g.text));
      if(cls.length>=5){header=line;columns=cls;break}
    }
    if(!header)return null;
    const centers=columns.map(c=>(c.left+c.right)/2),step=(centers.at(-1)-centers[0])/(centers.length-1);
    const left=Math.max(centers[0]-step/2,columns[0].left-Math.min(step*.25,height*2));
    const dayNames=['LUNEDI','MARTEDI','MERCOLEDI','GIOVEDI','VENERDI','SABATO'];
    const norm=s=>clean(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/\s/g,'');
    const markers=[],periods=[];
    for(const l of lines.filter(l=>l.y>header.y+height*.5)){
      const gutter=l.items.filter(i=>i.x+i.width/2<left),text=norm(gutter.map(i=>i.str).join(' '));
      const d=dayNames.findIndex(n=>text.includes(n));if(d>=0)markers.push({day:d,y:l.y});
      const p=gutter.map(i=>String(i.str)).find(v=>/^\s*(?:[1-9]|10)\s*[ª°º]?\s*$/.test(v));
      if(p)periods.push({period:parseInt(p,10),y:l.y});
    }
    const rows=periods.map(p=>{
      const marker=markers.filter(m=>m.y<=p.y+height*1.3).at(-1);
      return marker?{...p,day:marker.day}:null;
    }).filter(Boolean);
    if(new Set(rows.map(r=>r.day)).size<3)return null;
    const cells=rows.map(()=>columns.map(()=>[]));
    for(const l of lines.filter(l=>l.y>header.y+height*.5)){
      let ri=0;for(let i=1;i<rows.length;i++)if(Math.abs(rows[i].y-l.y)<Math.abs(rows[ri].y-l.y))ri=i;
      if(Math.abs(rows[ri].y-l.y)>height*2.5)continue;
      for(const i of l.items){
        const x=i.x+i.width/2;if(x<left)continue;
        let ci=0;for(let c=1;c<centers.length;c++)if(Math.abs(centers[c]-x)<Math.abs(centers[ci]-x))ci=c;
        cells[ri][ci].push(i.str);
      }
    }
    const entries=[],classCells=[];let teacherLike=0;
    rows.forEach((r,ri)=>columns.forEach((c,ci)=>{
      const teacher=clean(cells[ri][ci].join(' '));if(!teacher||/^(?:LIBERO|[-—])$/i.test(teacher))return;
      if(/\b[A-ZÀ-Ÿ]\.(?:\s|$|[+/])/i.test(teacher))teacherLike++;
      const e={teacher,subject:'',day:r.day,period:r.period,time:'',activity:c.text,source:name,sourceLines:[]};
      entries.push(e);classCells.push({className:c.text,teacher,subject:'',day:r.day,period:r.period,time:''});
    }));
    if(!entries.length||teacherLike<3)return null;
    return {source:name,entries,classCells,teachers:[],maxPeriods:Math.max(...rows.map(r=>r.period))};
  }
  root.OrarioSchoolDocuments={readDocxXml,expandWordRows,wordTablesToSheets,tsvToPage,recognizeCanvas,classGridFromPage};
})(typeof window!=='undefined'?window:globalThis);
