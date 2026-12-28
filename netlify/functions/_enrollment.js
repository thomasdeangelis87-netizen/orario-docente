import {emailKey,normalizeEmail,normalizeCode,memberIdKey} from './_lib.js';

export const enrollmentKey=(code,email)=>`school-enrollment/${normalizeCode(code)}/${emailKey(email)}`;
export const domainKey=domain=>`verified-school-domains/${domain}`;
export function validEmail(value){
  const email=normalizeEmail(value);
  return email.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)?email:'';
}
export function schoolDomain(value){
  const d=String(value||'').trim().toLowerCase().replace(/^@/,'');
  const shared=['istruzione.it','gmail.com','googlemail.com','outlook.com','hotmail.com','live.com','yahoo.com','yahoo.it','icloud.com','libero.it','virgilio.it','alice.it','pec.it','outlook.it'];
  if(!/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63}$/.test(d)||shared.some(s=>d===s||d.endsWith('.'+s)))return '';
  return d;
}
export function needsEnrollmentCheck(m){
  return m?.role==='teacher'&&(!m.assignedBy||['self-service-school-directory','school-code','authorized-email','verified-domain'].includes(m.assignedBy));
}
export async function hasAuthorization(code,email,read){
  email=validEmail(email);if(!email)return false;
  const entry=await read(enrollmentKey(code,email));
  if(entry?.enabled===false)return false;
  if(entry?.enabled===true)return true;
  const domain=schoolDomain(email.split('@')[1]);
  const binding=domain&&await read(domainKey(domain));
  return binding?.verified===true&&binding.code===normalizeCode(code);
}
// A confirmed Identity account is required for every new automatic association.
// The platform operator verifies exclusive ownership before registering a domain.
export async function enrollmentDecision({user,confirmed,code,read}){
  code=normalizeCode(code);
  const email=validEmail(user?.email);
  if(!user?.id||!email||!confirmed)return {allowed:false,reason:'email-unconfirmed'};
  const previous=await read(memberIdKey(user.id));
  const byEmail=await read('members-by-email/'+emailKey(email));
  if(previous?.status==='active'&&(!needsEnrollmentCheck(previous)||previous.code!==code))return {allowed:false,reason:'already-linked'};
  if(byEmail?.status==='active'&&byEmail.userId!==user.id)return {allowed:false,reason:'account-conflict'};
  if(previous?.status==='revoked'&&previous.code===code)return {allowed:false,reason:'revoked'};
  const entry=await read(enrollmentKey(code,email));
  const explicit=entry?.enabled===true;
  // Leaving a school must not immediately grant access again through its domain.
  if(previous?.status==='left'&&previous.code===code){
    const changed=Date.parse(entry?.updatedAt||''),left=Date.parse(previous.leftAt||'');
    if(!explicit||!Number.isFinite(changed)||!Number.isFinite(left)||changed<=left)return {allowed:false,reason:'left'};
  }
  if(entry?.enabled===false)return {allowed:false,reason:'blocked-email'};
  if(explicit)return {allowed:true,reason:'authorized-email'};
  const domain=schoolDomain(email.split('@')[1]);
  const binding=domain&&await read(domainKey(domain));
  if(binding?.verified===true&&binding.code===code)return {allowed:true,reason:'verified-domain'};
  return {allowed:false,reason:'review-required'};
}
export async function identityConfirmed(user,getIdentity){
  if(!user?.id)return false;
  const account=await getIdentity(user.id);
  return !!account?.confirmedAt&&account.id===user.id&&normalizeEmail(account.email)===normalizeEmail(user.email);
}
