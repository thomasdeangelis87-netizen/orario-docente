import test from 'node:test';
import assert from 'node:assert/strict';
import {enrollmentDecision,enrollmentKey,domainKey,schoolDomain,identityConfirmed,needsEnrollmentCheck,hasAuthorization} from '../netlify/functions/_enrollment.js';
import {memberIdKey,emailKey} from '../netlify/functions/_lib.js';
const user={id:'u1',email:'docente@scuola.example'};
const code='TEST-12345';
function store(){const db=new Map();return {db,read:async k=>db.get(k)}}
test('nessun accesso per sola scelta della scuola o email non confermata',async()=>{
 const {read}=store();
 assert.equal((await enrollmentDecision({user,confirmed:true,code,read})).allowed,false);
 assert.equal((await enrollmentDecision({user,confirmed:false,code,read})).reason,'email-unconfirmed');
});
test('elenco autorizzato e dominio esclusivo consentono solo la scuola associata',async()=>{
 const {db,read}=store();
 db.set(enrollmentKey(code,user.email),{enabled:true});
 assert.equal((await enrollmentDecision({user,confirmed:true,code,read})).reason,'authorized-email');
 db.clear();db.set(domainKey('scuola.example'),{code,verified:true});
 assert.equal((await enrollmentDecision({user,confirmed:true,code,read})).reason,'verified-domain');
 assert.equal(await hasAuthorization('OTHER-12345',user.email,read),false);
 db.set(enrollmentKey(code,user.email),{enabled:false});
 assert.equal((await enrollmentDecision({user,confirmed:true,code,read})).reason,'blocked-email');
 assert.equal(await hasAuthorization(code,user.email,read),false);
});
test('domini condivisi e identità non confermate non autorizzano',async()=>{
 for(const d of ['istruzione.it','docenti.istruzione.it','gmail.com','@outlook.com','invalid'])assert.equal(schoolDomain(d),'');
 assert.equal(await identityConfirmed(user,async()=>({id:'u1',email:user.email,confirmedAt:''})),false);
 assert.equal(await identityConfirmed(user,async()=>({id:'u1',email:user.email,confirmedAt:'2026-01-01'})),true);
});
test('revoca, uscita e account concorrenti bloccano il ricollegamento automatico',async()=>{
 const {db,read}=store();
 db.set(enrollmentKey(code,user.email),{enabled:true,updatedAt:'2026-01-01'});
 db.set(memberIdKey(user.id),{status:'revoked',code});
 assert.equal((await enrollmentDecision({user,confirmed:true,code,read})).reason,'revoked');
 db.set(memberIdKey(user.id),{status:'left',code,leftAt:'2026-02-01'});
 assert.equal((await enrollmentDecision({user,confirmed:true,code,read})).reason,'left');
 db.delete(memberIdKey(user.id));db.set('members-by-email/'+emailKey(user.email),{status:'active',userId:'other'});
 assert.equal((await enrollmentDecision({user,confirmed:true,code,read})).reason,'account-conflict');
});
test('gli accessi legacy automatici richiedono verifica',()=>{
 assert.equal(needsEnrollmentCheck({role:'teacher',assignedBy:'self-service-school-directory'}),true);
 assert.equal(needsEnrollmentCheck({role:'teacher',assignedBy:'manager-id'}),false);
 assert.equal(needsEnrollmentCheck({role:'admin'}),false);
});
