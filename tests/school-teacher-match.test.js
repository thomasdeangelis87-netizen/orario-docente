import test from 'node:test';
import assert from 'node:assert/strict';
import '../school-teacher-match.js';

const match=globalThis.OrarioSchoolTeacherMatch;
const lesson={teacher:'ROSSI M.',coTeachers:['BIANCHI L.','VERDI A.'],day:0,period:2,activity:'3A',subject:'Cucina'};
test('include il docente in compresenza e conserva gli altri nomi',()=>{
  const [entry]=match.teacherEntries([lesson],'bianchi l.');
  assert.equal(entry.teacher,'bianchi l.');
  assert.deepEqual(entry.coTeachers,['ROSSI M.','VERDI A.']);
  assert.equal(entry.period,2);
  assert.deepEqual(lesson.coTeachers,['BIANCHI L.','VERDI A.']);
});
test('riconosce etichette multiple senza corrispondenze parziali',()=>{
  const entries=[{teacher:'ROSSI M. + BIANCHI L.',coTeachers:['VERDI A.']},lesson];
  assert.equal(match.teacherEntries(entries,'BIANCHI L.').length,2);
  assert.equal(match.teacherEntries(entries,'ROSSI').length,0);
  assert.equal(match.teacherEntries(entries,'').length,0);
  assert.deepEqual(match.teacherNames([{name:'ROSSI M.'}],entries),['ROSSI M.','BIANCHI L.','VERDI A.']);
});
test('non duplica i docenti e mantiene separati gli impegni',()=>{
  assert.deepEqual(match.namesForEntry({teacher:'ROSSI M. / BIANCHI L.',coTeachers:['rossi m.','VERDI A.']}),['ROSSI M.','BIANCHI L.','VERDI A.']);
  assert.equal(match.teacherEntries([lesson,{...lesson,period:3}],'BIANCHI L.').length,2);
});

test('separa anche nomi consecutivi con iniziali e virgole finali',()=>{
  assert.deepEqual(match.namesForEntry({teacher:'PIEZZO L. SANGIOVANNI D.'}),['PIEZZO L.','SANGIOVANNI D.']);
  assert.deepEqual(match.namesForEntry({teacher:'GUERCIO A,'}),['GUERCIO A']);
});
