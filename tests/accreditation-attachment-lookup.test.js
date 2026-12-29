import test from 'node:test';
import assert from 'node:assert/strict';
import {findSchoolAccreditation} from '../netlify/functions/_accreditation_attachment.js';
const records={'accreditations-index':['REQ-1','REQ-2'],'accreditations/REQ-1':{status:'approved',schoolCode:'OTHER'},'accreditations/REQ-2':{status:'approved',schoolCode:'SAIS-16298'}};
const read=async key=>records[key]||null;
test('ritrova l’allegato tramite il codice scuola anche senza riferimento diretto',async()=>{
 assert.equal((await findSchoolAccreditation({code:'SAIS-16298'},read)).id,'REQ-2');
});
test('non restituisce richieste di altre scuole',async()=>{
 assert.equal(await findSchoolAccreditation({code:'UNKNOWN',accreditationId:'REQ-1'},read),null);
});
test('usa il riferimento diretto solo se associato alla scuola',async()=>{
 assert.equal((await findSchoolAccreditation({code:'SAIS-16298',accreditationId:'REQ-2'},read)).id,'REQ-2');
});
