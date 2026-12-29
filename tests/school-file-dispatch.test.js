import test from 'node:test';
import assert from 'node:assert/strict';
import '../schedule-file-type.js';
import '../school-upload-dispatcher.js';
const detect=globalThis.OrarioScheduleFileType.detectScheduleFileKind;
const dispatch=globalThis.OrarioSchoolUploadDispatcher.dispatchSchoolScheduleUpload;
test('instrada Excel, PDF, Word e fotografie',async()=>{
 const handlers=Object.fromEntries(['excel','pdf','word','image'].map(k=>[k,()=>k]));
 for(const [name,kind] of [['orario.xlsx','excel'],['orario.pdf','pdf'],['orario.DOCX','word'],['orario.jpeg','image'],['orario.webp','image']]){
  assert.equal(await dispatch({name},handlers,detect),kind);
 }
 await assert.rejects(()=>dispatch({name:'vecchio.doc'},handlers,detect),/non supportato/);
});
