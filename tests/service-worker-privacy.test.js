import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync(new URL('../sw.js',import.meta.url),'utf8');
test('il service worker non intercetta API, Identity e richieste autenticate',()=>{
 const handlers={};
 vm.runInNewContext(source,{self:{addEventListener:(name,fn)=>handlers[name]=fn},location:{origin:'https://example.it'},URL});
 for(const path of ['/.netlify/functions/profile','/.netlify/identity/user','/api/profile']){
  let intercepted=false;
  handlers.fetch({request:{method:'GET',url:'https://example.it'+path,headers:new Headers()},respondWith:()=>intercepted=true});
  assert.equal(intercepted,false);
 }
 let intercepted=false;
 handlers.fetch({request:{method:'GET',url:'https://example.it/index.html',headers:new Headers({authorization:'Bearer test'})},respondWith:()=>intercepted=true});
 assert.equal(intercepted,false);
});
