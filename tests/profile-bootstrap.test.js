import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const start=html.indexOf(" // Only this account's saved data may be restored.");
const end=html.indexOf(' // School permissions are never restored',start);
assert.ok(start>=0&&end>start);
const bootstrap=html.slice(start,end);
function restore(user,persistent){
 const context={user,meta:user.userMetadata||{},persistent,state:null,hasCloudState:false,
  EMPTY_STATE:{meta:{firstName:'',lastName:''},slots:{}},
  validState:x=>!!(x&&x.meta&&x.slots&&typeof x.slots==='object'),
  clone:x=>JSON.parse(JSON.stringify(x)),cleanCell:x=>String(x||'').trim()};
 runInNewContext(bootstrap,context);
 return JSON.parse(JSON.stringify(context.state));
}
test('new accounts start without lessons, including the former seeded account',()=>{
 for(const email of ['new@example.test','thomasdeangelisconsulting@gmail.com']){
  assert.deepEqual(restore({email,userMetadata:{full_name:'Nuovo Docente'}},null).slots,{});
 }
});
test('a saved personal schedule is preserved',()=>{
 const state={meta:{firstName:'Ada',lastName:'Rossi'},slots:{'0-0':['1A','08:00']}};
 assert.deepEqual(restore({email:'ada@example.test'}, {state}),state);
});
test('a legacy Identity copy remains available for migration',()=>{
 const state={meta:{firstName:'Ada'},slots:{'1-0':['2B','09:00']}};
 assert.deepEqual(restore({userMetadata:{orarioDocente:state}},null),state);
});
