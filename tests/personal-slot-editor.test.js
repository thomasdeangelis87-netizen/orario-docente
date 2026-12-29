import test from 'node:test';
import assert from 'node:assert/strict';
import '../personal-slot-editor.js';
const {values,update}=globalThis.OrarioPersonalSlotEditor;
test('modifica classe e orario conservando i dettagli originali',()=>{
 const original=['3A','08:00',{subjects:['Cucina'],coTeachers:['Rossi'],sourceLines:['Cucina con Rossi'],extra:1}];
 const next=update(original,{...values(original),activity:'4B',time:'09:00'});
 assert.equal(next[0],'4B');
 assert.equal(next[1],'09:00');
 assert.deepEqual(next[2].coTeachers,['Rossi']);
 assert.deepEqual(next[2].sourceLines,['Cucina con Rossi']);
 assert.equal(next[2].extra,1);
 assert.equal(next[2].personalEdited,true);
 assert.equal(original[0],'3A');
});
test('crea una casella vuota con materia e compresenze modificabili',()=>{
 const next=update([],{activity:'2A / 2B',time:'10:00',subjects:'Cucina',coTeachers:'Rossi; Bianchi',room:'Lab 2',notes:'Nota'});
 assert.deepEqual(next[2].coTeachers,['Rossi','Bianchi']);
 assert.deepEqual(next[2].subjects,['Cucina']);
 assert.deepEqual(next[2].sourceLines,['Nota']);
 assert.equal(next[2].room,'Lab 2');
 assert.equal(update([],{}),null);
});
test('aggiorna dettagli senza conservare etichette importate obsolete',()=>{
 const old=['3A','08:00',{coTeachers:['Rossi'],teacherLabels:['Rossi'],sourceLines:['Rossi']}];
 const next=update(old,{...values(old),coTeachers:'Bianchi',notes:'Bianchi'});
 assert.deepEqual(next[2].coTeachers,['Bianchi']);
 assert.deepEqual(next[2].sourceLines,['Bianchi']);
 assert.equal(next[2].teacherLabels,undefined);
});
test('la modifica manuale aggiorna anche le classi usate dalla vista personale',()=>{
 const old=['3A / 3B','08:00',{activities:['3A','3B']}];
 const next=update(old,{...values(old),activity:'4A / 4B'});
 assert.deepEqual(next[2].activities,['4A','4B']);
});
