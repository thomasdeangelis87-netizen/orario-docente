import test from 'node:test';
import assert from 'node:assert/strict';
import {gridFromPage,ocrPage,classFromCell} from '../schedule-grid.js';
import '../schedule-file-type.js';
import '../school-upload-dispatcher.js';
test('riconosce Word e immagini e li invia al parser corretto',async()=>{
 const detect=globalThis.OrarioScheduleFileType.detectScheduleFileKind;
 const dispatch=globalThis.OrarioSchoolUploadDispatcher.dispatchSchoolScheduleUpload;
 for(const [name,kind] of [['orario.docx','word'],['orario.doc','word'],['foto.jpg','image']]){
  assert.equal(await detect({name}),kind);
  assert.equal(await dispatch({name},{[kind]:async()=>kind},detect),kind);
 }
});
test('ricostruisce una griglia OCR mantenendo le celle vuote',()=>{
 const items=['Lunedì','Martedì','Mercoledì','Giovedì','Venerdì'].map((str,i)=>({str,x:100+i*100,y:30,width:40,height:10}));
 items.push({str:'08:00',x:10,y:100,width:40,height:10},{str:'09:00',x:10,y:160,width:40,height:10},
 {str:'3A',x:105,y:100,width:20,height:10},{str:'5B',x:305,y:160,width:20,height:10});
 const rows=gridFromPage({width:600,height:250,items});
 assert.equal(rows[0][0],'3A');assert.equal(rows[0][1],'');assert.equal(rows[1][2],'5B');
 assert.equal(classFromCell('CUCINA 3A'), '3°A');
});
test('coordinate OCR scalate nel sistema pagina',()=>{
 const p=ocrPage({words:[{text:'3A',bbox:{x0:20,y0:40,x1:60,y1:60}}]},100,100,2,2);
 assert.deepEqual(p.items[0],{str:'3A',x:10,y:30,width:20,height:10});
});
