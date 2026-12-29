import test from 'node:test';
import assert from 'node:assert/strict';
import {studentKey,studentClasses,studentTeachers,projectStudentSchedule,makeStudentHandler} from '../netlify/functions/_student_schedule.js';

const schedule={schoolCode:'SA-123',version:3,validFrom:'2026-09-10',periodTimes:{0:['08:00–09:00']},
 classCells:[{className:'1A',day:0,period:1,subject:'Italiano',teacher:'Rossi'},{className:'2B',day:0,period:1,subject:'Matematica',teacher:'Verdi'}],
 entries:[{activity:'1A',day:0,period:1,subject:'Italiano',teacher:'Rossi'},{activity:'2B',day:0,period:1,subject:'Matematica',teacher:'Verdi'}]};
function fixture(){
 const db=new Map([['schools/SA-123',{name:'Scuola',status:'active'}]]);
 let user={id:'student-1',email:'s@example.test'},member=null;
 const handler=makeStudentHandler({currentUser:async()=>user,getJSON:async k=>db.get(k)||null,setJSON:async(k,v)=>db.set(k,v),getMembership:async()=>member,getOfficialSchedule:async()=>schedule});
 const call=async(method='GET',body=null,query='')=>{
  const res=await handler(new Request('https://example.test/.netlify/functions/student-schedule'+query,{method,...(body?{body:JSON.stringify(body),headers:{'content-type':'application/json'}}:{})}));
  return {status:res.status,data:await res.json()};
 };
 return {db,call,setUser:v=>user=v,setMember:v=>member=v};
}
test('class and teacher projections include only requested lessons and times',()=>{
 assert.deepEqual(studentClasses(schedule),['1A','2B']);
 assert.deepEqual(studentTeachers(schedule),['Rossi','Verdi']);
 const p=projectStudentSchedule(schedule,'class','1a');
 assert.equal(p.rows.length,1);assert.equal(p.rows[0].time,'08:00–09:00');
 assert.equal(projectStudentSchedule(schedule,'teacher','verdi').rows[0].className,'2B');
 assert.equal(projectStudentSchedule(schedule,'class','3C'),null);
});
test('authentication, enrollment and read-only views',async()=>{
 const f=fixture();f.setUser(null);assert.equal((await f.call()).status,401);
 f.setUser({id:'student-1'});
 assert.equal((await f.call()).data.enrollment,null);
 assert.equal((await f.call('POST',{action:'classes',code:'SA-123'})).status,200);
 assert.equal((await f.call('POST',{action:'enroll',code:'SA-123',className:'9Z'})).status,400);
 assert.equal((await f.call('POST',{action:'enroll',code:'SA-123',className:'1A'})).status,200);
 assert.equal(f.db.get(studentKey('student-1')).className,'1A');
 const mine=await f.call('GET',null,'?kind=class&name=1A');
 assert.equal(mine.data.schedule.rows[0].teacher,'Rossi');
 const other=await f.call('GET',null,'?kind=class&name=2B');
 assert.equal(other.data.schedule.rows[0].teacher,'Verdi');
 const teacher=await f.call('GET',null,'?kind=teacher&name=Rossi');
 assert.equal(teacher.data.schedule.rows[0].className,'1A');
 assert.equal((await f.call('POST',{action:'publish'})).status,400);
});
test('invalid schools and teacher accounts cannot enroll',async()=>{
 const f=fixture();
 assert.equal((await f.call('POST',{action:'enroll',code:'XX',className:'1A'})).status,400);
 assert.equal((await f.call('POST',{action:'classes',code:'NO-123'})).status,404);
 f.setMember({status:'active',role:'teacher'});
 assert.equal((await f.call('POST',{action:'enroll',code:'SA-123',className:'1A'})).status,409);
});
test('other identities cannot access enrollment without their own profile',async()=>{
 const f=fixture();
 await f.call('POST',{action:'enroll',code:'SA-123',className:'1A'});
 f.setUser({id:'student-2'});
 assert.equal((await f.call()).data.enrollment,null);
 assert.equal((await f.call('GET',null,'?kind=teacher&name=Rossi')).data.schedule,undefined);
});
