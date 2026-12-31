import test from 'node:test';
import assert from 'node:assert/strict';
import {makeSupportCasesHandler} from '../netlify/functions/support-cases.js';
function setup(user={id:'u1',email:'a@example.org'}){
 const db=new Map();
 const handler=makeSupportCasesHandler({currentUser:async()=>user,getJSON:async k=>db.get(k),setJSON:async(k,v)=>db.set(k,v),
  getMembership:async()=>null,platformKey:()=> 'admin-test-key'});
 const req=(method,body,admin=false,key='')=>new Request('https://x.test/.netlify/functions/support-cases'+(admin?'?scope=admin':''),{
  method,headers:{'content-type':'application/json','x-platform-admin-key':key},...(body?{body:JSON.stringify(body)}:{})});
 return {db,handler,req};
}
test('richiede autenticazione e protegge il pannello',async()=>{
 const {handler,req}=setup(null);
 assert.equal((await handler(req('GET'))).status,401);
 assert.equal((await handler(req('GET',null,true,'wrong'))).status,403);
 assert.equal((await handler(req('GET',null,true,'admin-test-key'))).status,200);
});
test('segnalazione privata, metriche limitate e risposta amministrativa',async()=>{
 const {handler,req,db}=setup();
 const created=await (await handler(req('POST',{action:'create',category:'compresenze',description:'Manca un nome in compresenza',metrics:{missingCoTeachers:3,secret:'x'}}))).json();
 assert.ok(created.id);
 let own=await (await handler(req('GET'))).json();
 assert.deepEqual(own.items[0].metrics,{missingCoTeachers:3});
 assert.equal((await handler(req('POST',{action:'reply',id:created.id,reply:'Verificato'},true,'admin-test-key'))).status,200);
 own=await (await handler(req('GET'))).json();assert.equal(own.items[0].reply,'Verificato');
 assert.equal(db.get('support-cases/'+created.id).userId,'u1');
});
test('un altro utente non legge le segnalazioni',async()=>{
 const {handler,req,db}=setup();
 await handler(req('POST',{action:'create',category:'ore',description:'Manca la seconda ora'}));
 const other=makeSupportCasesHandler({currentUser:async()=>({id:'u2'}),getJSON:async k=>db.get(k),setJSON:async()=>{},getMembership:async()=>null});
 assert.deepEqual((await (await other(req('GET'))).json()).items,[]);
});
