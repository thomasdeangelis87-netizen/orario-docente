import test from 'node:test';
import assert from 'node:assert/strict';
import {initialCommercial,effectiveStatus,canUseCommercial,changeCommercial,PLANS,commercialKey,requestMode} from '../netlify/functions/_school_commercial.js';
const now=new Date('2026-12-29T12:00:00Z');
test('prova di 30 giorni e blocco alla scadenza senza cancellare dati',()=>{
 const r=initialCommercial('SAIS-12345','trial',now),school={commercialManaged:true};
 assert.equal(r.trialEndsAt,'2027-01-28T12:00:00.000Z');
 assert.equal(effectiveStatus(r,now),'trial');
 assert.equal(canUseCommercial(school,r,now),true);
 assert.equal(canUseCommercial(school,r,new Date(r.trialEndsAt)),false);
 assert.equal(canUseCommercial(school,null,now),false);
 assert.equal(canUseCommercial({},null,now),true);
});
test('preventivo senza accesso e attivazione dopo ordine valido',()=>{
 const r=initialCommercial('X-123','quote',now);
 assert.equal(effectiveStatus(r,now),'quote');
 assert.equal(changeCommercial(r,'activate',{plan:'medium'},now).status,400);
 assert.equal(changeCommercial(r,'activate',{plan:'bad',orderReference:'1'},now).status,400);
 const active=changeCommercial(r,'activate',{plan:'medium',orderReference:'ORD-1'},now).record;
 assert.equal(active.price,349);assert.equal(active.paymentStatus,'ordered');
 assert.equal(active.validUntil,'2027-12-29T12:00:00.000Z');
 assert.equal(canUseCommercial({commercialManaged:true},active,now),true);
 assert.equal(changeCommercial(active,'payment-recorded',{},now).record.paymentStatus,'paid');
});
test('sospensione e ripristino non azzerano la prova',()=>{
 const r=initialCommercial('X','trial',now);
 const suspended=changeCommercial(r,'suspend',{},now).record;
 assert.equal(effectiveStatus(suspended,now),'suspended');
 const restored=changeCommercial(suspended,'restore',{},now).record;
 assert.equal(restored.trialEndsAt,r.trialEndsAt);
 assert.equal(effectiveStatus(restored,new Date(r.trialEndsAt)),'expired');
});
test('rinnovo anticipato conserva il periodo residuo',()=>{
 const a=changeCommercial(initialCommercial('X','quote',now),'activate',{plan:'small',orderReference:'1'},now).record;
 const b=changeCommercial(a,'activate',{plan:'large',orderReference:'2'},now).record;
 assert.equal(b.validUntil,'2028-12-29T12:00:00.000Z');
 assert.equal(PLANS.large.price,549);
 assert.equal(commercialKey('saIs-123'),'school-commercial/SAIS-123');
 assert.equal(requestMode('bad'),'trial');
});
