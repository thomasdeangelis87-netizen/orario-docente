import test from 'node:test';
import assert from 'node:assert/strict';
import '../school-excel-audit.js';
const audit=globalThis.OrarioExcelAudit.auditIgnoredSupport;
test('segnala il sostegno non importato e conta solo le classi nelle colonne orarie',()=>{
 const rows=[[],[null,'DOCENTE'],[],[null,null,null,'1°','2°','3°','4°','5°','6°'],[1,'Docente',null,'1A','LIBERO','2B','','D','3C'],[null,'PO= POTENZIAMENTO',null,'1A']];
 const warnings=audit([{name:'sostegno',rows}]);
 assert.equal(warnings.length,1);
 assert.match(warnings[0],/3 celle/);
});
test('non blocca fogli ordinari e segnala strutture di sostegno non riconosciute',()=>{
 assert.deepEqual(audit([{name:'Foglio1',rows:[]}]),[]);
 assert.match(audit([{name:'Sostegno',rows:[]}])[0],/non è incluso/);
});
