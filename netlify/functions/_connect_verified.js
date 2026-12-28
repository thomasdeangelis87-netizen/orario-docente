import {requestAccountChange} from './_account_change.js';
import {emailKey} from './_lib.js';
import {getJSON,setJSON,setMembership,normalizeCode,normalizeEmail,memberIdKey} from './_lib.js';
import {enrollmentDecision,identityConfirmed,needsEnrollmentCheck} from './_enrollment.js';

export async function connectVerifiedSchool(user,code,displayName=''){
  code=normalizeCode(code);
  const school=await getJSON('schools/'+code);
  if(!school||school.status!=='active')return {status:404,error:'Scuola non accreditata.'};
  const previous=await getJSON(memberIdKey(user.id));
  if(previous?.status==='active'){
    if(previous.code!==code)return {status:409,error:'Account già collegato a un’altra scuola.'};
    if(!needsEnrollmentCheck(previous))return {status:200,ok:true,school,membership:previous,alreadyConnected:true};
  }
  const {admin}=await import('@netlify/identity');
  let confirmed=false;
  try{confirmed=await identityConfirmed(user,id=>admin.getUser(id))}catch{return {status:503,error:'Verifica account temporaneamente non disponibile.'}}
  const decision=await enrollmentDecision({user,confirmed,code,read:getJSON});
  if(decision.reason==='account-conflict'&&confirmed){
    const owner=await getJSON('members-by-email/'+emailKey(user.email));
    if(owner?.code===code){
      const request=await requestAccountChange({user,code,school,read:getJSON,write:setJSON});
      return {status:202,pending:true,accountChange:true,request,school,
        message:'Richiesta di cambio account inviata alla piattaforma per la verifica.'};
    }
  }
  if(!decision.allowed){
    if(['revoked','left','blocked-email','account-conflict','already-linked'].includes(decision.reason))
      return {status:403,error:'Accesso non autorizzato. Contatta il referente della scuola.'};
    return {status:202,pending:true,reason:decision.reason,school:{code,name:school.name},
      message:decision.reason==='email-unconfirmed'?'Conferma prima la tua email.':'Il referente deve autorizzare il tuo indirizzo email.'};
  }
  const membership={userId:user.id,email:normalizeEmail(user.email),code,role:'teacher',status:'active',
    joinedAt:new Date().toISOString(),assignedBy:decision.reason,displayName:String(displayName||'').slice(0,120)};
  await setMembership(user.email,membership);
  const members=(await getJSON('school-members/'+code))||[];
  const ix=members.findIndex(m=>m.userId===user.id||normalizeEmail(m.email)===membership.email);
  if(ix>=0)members[ix]=membership;else members.push(membership);
  await setJSON('school-members/'+code,members);
  return {status:200,ok:true,school,membership};
}
