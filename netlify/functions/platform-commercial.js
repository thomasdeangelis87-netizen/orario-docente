import crypto from 'node:crypto';
import {json,getJSON,setJSON,listKeys,normalizeCode} from './_lib.js';
import {sendSchoolApprovalEmail} from './_brevo.js';
import {commercialKey,effectiveStatus,changeCommercial,initialCommercial,PLANS} from './_school_commercial.js';
function authorized(req){
 let expected='';try{expected=Netlify.env.get('PLATFORM_ADMIN_KEY')||''}catch{}
 const actual=req.headers.get('x-platform-admin-key')||'';
 if(!expected||!actual)return false;
 return crypto.timingSafeEqual(crypto.createHash('sha256').update(expected).digest(),crypto.createHash('sha256').update(actual).digest());
}
export default async req=>{
 try{
  if(!authorized(req))return json(403,{error:'Accesso amministratore richiesto.'});
  if(req.method==='GET'){
   const keys=await listKeys('schools/');
   const rows=[];
   for(const key of keys){
    const code=key.slice('schools/'.length),school=await getJSON(key);
    if(!school)continue;
    const record=school.commercialManaged?await getJSON(commercialKey(code)):null;
    rows.push({code,name:school.name,mechanicalCode:school.mechanicalCode,
     record:record||{status:'legacy'},effectiveStatus:school.commercialManaged?effectiveStatus(record):'legacy'});
   }
   return json(200,{items:rows,plans:PLANS});
  }
  if(req.method!=='POST')return json(405,{error:'Metodo non consentito.'});
  let body;try{body=await req.json()}catch{return json(400,{error:'Dati non validi.'})}
  const code=normalizeCode(body.code);
  const school=code&&await getJSON('schools/'+code);
  if(!school)return json(404,{error:'Scuola non trovata.'});
  const record=await getJSON(commercialKey(code));
  if(['enroll-trial','enroll-quote'].includes(body.action)){
   if(school.commercialManaged||record)return json(409,{error:'Scuola già inserita nella gestione commerciale.'});
   const license=initialCommercial(code,body.action==='enroll-trial'?'trial':'quote');
   await setJSON(commercialKey(code),license);
   await setJSON('schools/'+code,{...school,commercialManaged:true});
   return json(200,{ok:true,record:license,effectiveStatus:effectiveStatus(license)});
  }
  if(!school.commercialManaged)return json(409,{error:'Inserisci prima la scuola nella gestione commerciale.'});
  const result=changeCommercial(record,body.action,body);
  if(result.status!==200)return json(result.status,{error:result.error});
  await setJSON(commercialKey(code),result.record);
  let emailSent=null,emailError='';
  if(body.action==='activate'){
   try{
    const members=(await getJSON('school-members/'+code))||[];
    const manager=members.find(m=>m.role==='admin'&&m.status==='active');
    if(manager){
     const school=await getJSON('schools/'+code);
     await sendSchoolApprovalEmail({to:manager.email,schoolName:school.name,schoolCode:code,contactName:manager.displayName||'',accountLinked:true,validUntil:result.record.validUntil});
     emailSent=true;
    }else{emailSent=false;emailError='Nessun amministratore attivo.'}
   }catch(e){emailSent=false;emailError=String(e.message||e)}
  }
  return json(200,{ok:true,record:result.record,effectiveStatus:effectiveStatus(result.record),emailSent,emailError});
 }catch(e){console.error('platform-commercial',e);return json(500,{error:'Gestione abbonamenti non disponibile.'})}
};
