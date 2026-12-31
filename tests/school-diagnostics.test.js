import test from 'node:test';
import assert from 'node:assert/strict';
import {planPersonalRepair,summarizeSchool} from '../school-diagnostics.js';
const entries=[
 {day:0,period:1,activity:'5° B ENO',teacher:'Thomas',coTeachers:['Scarano']},
 {day:0,period:2,activity:'2° B',teacher:'Thomas',coTeachers:['Di Polito']},
 {day:0,period:2,activity:'3° A SAL / V',teacher:'Thomas',coTeachers:[]},
 {day:0,period:3,activity:'1° A',teacher:'Thomas',coTeachers:[]}
];
test('aggiunge compresenze e classi senza sovrascrivere conflitti',()=>{
 const slots={'0-0':['5° B ENO','08:00',{coTeachers:[]}],'0-1':['2° B','09:00',{}],'0-2':['4° C','10:00',{}]};
 const p=planPersonalRepair({slots,entries,teacher:'Thomas',time:()=>''});
 assert.equal(p.stats.missingCoTeachers,2);assert.equal(p.stats.missingActivities,1);assert.equal(p.stats.conflicts,1);
 assert.equal(p.slots['0-2'][0],'4° C');assert.equal(p.slots['0-1'][0],'2° B / 3° A SAL / V');
 assert.deepEqual(slots['0-0'][2].coTeachers,[]);
});
test('crea fasce mancanti e riparazione idempotente',()=>{
 const p=planPersonalRepair({entries,teacher:'Thomas',time:()=> '08:00'});
 assert.equal(p.stats.missingSlots,3);
 assert.equal(planPersonalRepair({slots:p.slots,entries,teacher:'Thomas'}).stats.changedSlots,0);
});
test('rileva sovrapposizioni e classi simultanee',()=>{
 const s=summarizeSchool([{day:0,period:1,activity:'1A',teacher:'A'},{day:0,period:1,activity:'1A',teacher:'B'},{day:0,period:1,activity:'2A',teacher:'A'}]);
 assert.equal(s.sharedClassSlots,1);assert.equal(s.multiClassSlots,1);
});
