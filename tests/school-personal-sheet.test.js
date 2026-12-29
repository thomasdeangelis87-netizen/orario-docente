import test from 'node:test';
import assert from 'node:assert/strict';
import '../school-personal-sheet.js';
const {classKey,supplementPersonalClasses}=globalThis.OrarioPersonalSheet;
function sheet(activity){
 const header=['','DOCENTE','MATERIA','LUNEDI','','MARTEDI','MERCOLEDI','GIOVEDI','VENERDI','SABATO'];
 const periods=['','','','1°','2°','1°','1°','1°','1°','1°'];
 const person=['','Amorelli Ernesto','A026','',activity];
 return [{name:'Foglio2',rows:[header,[],periods,person]}];
}
const parsed={entries:[{teacher:'AMORELLI E.',activity:'5^ A ACC',subject:'MATEMATICA',day:0,period:2}],classCells:[]};
test('mantiene le due classi alla stessa ora quando le sigle sono distinte',()=>{
 const result=supplementPersonalClasses(sheet('5°AT'),parsed);
 assert.equal(result.entries.length,2);
 assert.equal(result.entries[1].activity,'5°AT');
 assert.equal(result.entries[1].subject,'MATEMATICA');
 assert.equal(result.entries[1].period,2);
 assert.equal(parsed.entries.length,1);
});
test('riconosce abbreviazioni comuni senza duplicare la stessa classe',()=>{
 assert.equal(classKey('3^ A S/V'),classKey('3°AS'));
 assert.equal(classKey('4^ A ENO'),classKey('4°AE'));
 assert.equal(supplementPersonalClasses(sheet('5^ A ACC'),parsed).entries.length,1);
});
test('non associa un docente ambiguo a una classe',()=>{
 const ambiguous={...parsed,entries:[...parsed.entries,{...parsed.entries[0],teacher:'AMORELLI E. + AMORELLI E.'}]};
 const result=supplementPersonalClasses([...sheet('5°AT').map(s=>({...s,rows:[...s.rows,['','Amorelli Enzo','A026']]}))],ambiguous);
 assert.equal(result.personalClassReview.added,0);
 assert.equal(result.personalClassReview.unmatched,1);
});
