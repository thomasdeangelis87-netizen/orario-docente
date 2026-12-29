import test from 'node:test';
import assert from 'node:assert/strict';
import '../school-document-import.js';
import '../school-personal-sheet.js';
const docs=globalThis.OrarioSchoolDocuments;
test('mantiene le celle unite verticalmente e le colonne Word',()=>{
 const rows=docs.expandWordRows([
  {cells:[{text:'Lunedì',merge:'start'},{text:'1'},{text:'Rossi M.',span:2}]},
  {cells:[{merge:'continue'},{text:'2'},{text:'Bianchi A.'},{text:'Verdi P.'}]},
  {before:1,cells:[{text:'3'},{text:'Neri L.'}]}
 ]);
 assert.deepEqual(rows,[['Lunedì','1','Rossi M.',''],['Lunedì','2','Bianchi A.','Verdi P.'],['','3','Neri L.']]);
});
test('converte le coordinate OCR in elementi di pagina',()=>{
 const tsv='level\tpage_num\tblock_num\tpar_num\tline_num\tword_num\tleft\ttop\twidth\theight\tconf\ttext\n5\t1\t1\t1\t1\t1\t40\t60\t80\t20\t91\tLunedì\n';
 const p=docs.tsvToPage(tsv,1200,800,2,4);
 assert.equal(p.number,4);assert.equal(p.width,600);
 assert.deepEqual(p.items[0],{str:'Lunedì',x:20,y:40,width:40,height:10});
 assert.equal(p.ocr,true);
});
test('ricostruisce una griglia fotografata con classi e docenti',()=>{
 const items=[],add=(str,x,y,width=24)=>items.push({str,x,y,width,height:10});
 ['1A','1B','2A','2B','3A'].forEach((v,i)=>add(v,120+i*80,20));
 ['LUNEDI','MARTEDI','MERCOLEDI'].forEach((d,i)=>{
  add(d,5,50+i*50,48);add('1',65,50+i*50,8);
  add('2',65,75+i*50,8);
  for(let c=0;c<5;c++){add('ROSSI M.',115+c*80,50+i*50,42);add('BIANCHI A.',115+c*80,75+i*50,46)}
 });
 const result=docs.classGridFromPage({items},globalThis.OrarioPersonalSheet.classKey);
 assert.equal(result.entries.length,30);
 assert.deepEqual(result.entries[0].activity,'1A');
 assert.equal(result.entries[5].teacher,'BIANCHI A.');
});
test('rifiuta un file Word non valido',async()=>{
 await assert.rejects(()=>docs.readDocxXml(new Uint8Array(10).buffer),/Word/);
});
test('legge un archivio Word non compresso',async()=>{
 const name=Buffer.from('word/document.xml'),xml=Buffer.from('<w:document/>');
 const local=Buffer.alloc(30);local.writeUInt32LE(0x04034b50,0);local.writeUInt32LE(xml.length,18);local.writeUInt32LE(xml.length,22);local.writeUInt16LE(name.length,26);
 const central=Buffer.alloc(46);central.writeUInt32LE(0x02014b50,0);central.writeUInt32LE(xml.length,20);central.writeUInt32LE(xml.length,24);central.writeUInt16LE(name.length,28);
 const end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(1,8);end.writeUInt16LE(1,10);end.writeUInt32LE(central.length+name.length,12);end.writeUInt32LE(local.length+name.length+xml.length,16);
 const zip=Buffer.concat([local,name,xml,central,name,end]);
 const buffer=zip.buffer.slice(zip.byteOffset,zip.byteOffset+zip.length);
 assert.equal(await docs.readDocxXml(buffer),'<w:document/>');
});
