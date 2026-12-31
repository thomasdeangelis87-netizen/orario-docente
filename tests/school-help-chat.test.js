import test from 'node:test';
import assert from 'node:assert/strict';
import {makeHelpChatHandler} from '../netlify/functions/school-help-chat.js';
const req=method=>new Request('https://example.test/.netlify/functions/school-help-chat',{method});
const records={
 'accreditation-by-user/u1':{id:'other'},
 'accreditations/other':{id:'other',accountUserId:'u2',status:'approved',schoolCode:'SECRET'},
 'accreditations-index':['other','mine'],
 'accreditations/mine':{id:'mine',accountUserId:'u1',status:'pending',schoolName:'Scuola A',scheduleAttachment:{name:'x.xlsx'}}
};
const deps={currentUser:async()=>({id:'u1'}),getJSON:async k=>records[k],getMembership:async()=>null};
test('accesso richiesto',async()=>assert.equal((await makeHelpChatHandler({currentUser:async()=>null})(req('GET'))).status,401));
test('richiesta propria e nessun codice altrui',async()=>{
 const data=await (await makeHelpChatHandler(deps)(req('GET'))).json();
 assert.equal(data.requestId,'mine');assert.equal(data.status,'pending');assert.equal(data.schoolCode,'');
});
test('codice riservato ai ruoli autorizzati',async()=>{
 for(const role of ['teacher','coordinator','admin']){
  const handler=makeHelpChatHandler({...deps,getMembership:async()=>({role}),requireMember:async()=>({membership:{role,code:'SCU-123'},school:{name:'Scuola'}})});
  const data=await (await handler(req('GET'))).json();
  assert.equal(data.schoolCode,role==='teacher'?'':'SCU-123');
  assert.equal(data.canManage,role!=='teacher');
 }
});
test('ruolo non valido non ottiene il codice',async()=>{
 const handler=makeHelpChatHandler({...deps,getMembership:async()=>({role:'admin'}),requireMember:async()=>({error:true})});
 assert.equal((await (await handler(req('GET'))).json()).schoolCode,'');
});
test('metodi non supportati',async()=>assert.equal((await makeHelpChatHandler(deps)(req('DELETE'))).status,405));
