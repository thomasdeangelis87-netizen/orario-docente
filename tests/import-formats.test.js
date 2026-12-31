import test from 'node:test';
import assert from 'node:assert/strict';
import '../schedule-file-type.js';
import '../school-upload-dispatcher.js';
import {ocrPage,classesFromCell,gridFromPage} from '../schedule-grid.js';
const {detectScheduleFileKind}=globalThis.OrarioScheduleFileType;
const {dispatchSchoolScheduleUpload}=globalThis.OrarioSchoolUploadDispatcher;
test('recognizes supported file types',async()=>{
 for(const [name,kind] of [['orario.xlsx','excel'],['orario.xls','excel'],['scan.pdf','pdf'],['orario.docx','word'],['foto.jpg','image'],['foto.png','image'],['foto.webp','image'],['x.exe','unknown']])
  assert.equal(await detectScheduleFileKind({name}),kind);
});
test('dispatches each format and refuses unsupported files',async()=>{
 const handlers=Object.fromEntries(['excel','pdf','word','image'].map(k=>[k,()=>k]));
 for(const [name,kind] of [['a.xlsx','excel'],['a.pdf','pdf'],['a.docx','word'],['a.jpg','image']])
  assert.equal(await dispatchSchoolScheduleUpload({name},handlers,detectScheduleFileKind),kind);
 await assert.rejects(()=>dispatchSchoolScheduleUpload({name:'x.exe'},handlers,detectScheduleFileKind));
});
test('OCR coordinates and multiple classes are retained',()=>{
 const page=ocrPage({words:[{text:'LUNEDÌ',bbox:{x0:10,y0:20,x1:50,y1:30}}]},100,100,1,2);
 assert.equal(page.items[0].x,5);
 assert.deepEqual(classesFromCell('3A / 4B + 3A'),['3°A','4°B']);
 assert.equal(gridFromPage(page),null);
});
