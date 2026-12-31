import test from 'node:test';
import assert from 'node:assert/strict';
import {safeDiagnostic,safeHistory} from '../netlify/functions/school-help-chat.js';

test('invia solo conteggi numerici consentiti',()=>{
 assert.deepEqual(safeDiagnostic({missingCoTeachers:2,conflicts:0,teacher:'Nome',email:'a@example.org',missingSlots:-1}),{missingCoTeachers:2,conflicts:0});
 assert.equal(safeDiagnostic({file:'orario'}),null);
 assert.equal(safeDiagnostic({expectedSlots:Infinity}),null);
});
test('cronologia limitata e senza ruoli privilegiati o email',()=>{
 const h=safeHistory([{role:'system',content:'no'},{role:'user',content:'scrivi a test@example.org 12345678'},{role:'assistant',content:'ok'}]);
 assert.deepEqual(h,[{role:'user',content:'scrivi a [email] [numero]'},{role:'assistant',content:'ok'}]);
 assert.equal(safeHistory(Array.from({length:10},()=>({role:'user',content:'ciao'}))).length,6);
});
