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

test('risolve nomi completi e iniziali senza scegliere omonimi',()=>{
 assert.equal(match.resolveProfileTeacher(['ROSSI M.','BIANCHI A.'],{firstName:'Mario',lastName:'Rossi'}),'ROSSI M.');
 assert.equal(match.resolveProfileTeacher(['Rossi Mario','Rossi Marco'],{firstName:'M',lastName:'Rossi'}),'');
 assert.equal(match.resolveProfileTeacher(['De Angelis Thomas'],{firstName:'Thomas',lastName:'De Angelis'}),'De Angelis Thomas');
});
test('unifica il compresente abbreviato con il docente intestatario di altre pagine',()=>{
 const result=match.canonicalizeSchedule({teachers:[{name:'Rossi Mario'},{name:'Bianchi Anna'}],entries:[{teacher:'Bianchi Anna',coTeachers:['ROSSI M.'],day:0,period:1,activity:'3A'}],classCells:[]});
 assert.deepEqual(result.entries[0].coTeachers,['Rossi Mario']);
 assert.equal(match.teacherEntries(result.entries,'Rossi Mario').length,1);
});
test('ricostruisce tutte le pagine e le classi nello stesso intervallo per un compresente',()=>{
 const entries=[
  {teacher:'Rossi Mario',coTeachers:['Bianchi Anna'],day:0,period:2,activity:'3A',subject:'Cucina'},
  {teacher:'Bianchi Anna',day:0,period:2,activity:'3B',subject:'Cucina'},
  {teacher:'Bianchi Anna',day:2,period:7,activity:'4A',subject:'Cucina'}
 ];
 const own=match.teacherEntries(entries,'Bianchi Anna');
 const {slots,maxP}=match.personalSlotsFromEntries(own,'Bianchi Anna',()=> '09:00');
 assert.equal(slots['0-1'][0],'3A / 3B');
 assert.deepEqual(slots['0-1'][2].coTeachers,['Rossi Mario']);
 assert.equal(slots['2-6'][0],'4A');
 assert.equal(maxP,7);
});
