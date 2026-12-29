import {json,currentUser,getMembership,getJSON,setJSON,normalizeEmail} from './_lib.js';
import {commercialKey,effectiveStatus,PLANS,TRIAL_DAYS} from './_school_commercial.js';
export default async (req,context)=>{
 try{
  if(!['GET','POST'].includes(req.method))return json(405,{error:'Metodo non consentito.'});
  const user=await currentUser(req,context);
  if(!user?.id)return json(401,{error:'Accesso richiesto.'});
  const m=await getMembership(user);
  if(!m)return req.method==='GET'?json(200,{linked:false,plans:PLANS,trialDays:TRIAL_DAYS}):json(403,{error:'Account non collegato.'});
  const school=await getJSON('schools/'+m.code);
  if(!school)return json(200,{linked:false,plans:PLANS,trialDays:TRIAL_DAYS});
  const record=school.commercialManaged?await getJSON(commercialKey(m.code)):null;
  if(req.method==='POST'){
   if(!school.commercialManaged||!record||m.status!=='active'||!['admin','coordinator'].includes(m.role))
    return json(403,{error:'Richiesta riservata ai gestori della scuola.'});
   let body;try{body=await req.json()}catch{return json(400,{error:'Dati non validi.'})}
   if(body.action!=='request-quote'||!Object.hasOwn(PLANS,body.plan))return json(400,{error:'Seleziona un piano valido.'});
   const updated={...record,quoteRequestedAt:new Date().toISOString(),quotePlan:body.plan,quoteRequestedBy:normalizeEmail(user.email)};
   await setJSON(commercialKey(m.code),updated);
   return json(200,{ok:true});
  }
  return json(200,{linked:true,schoolName:school.name,role:m.role,managed:!!school.commercialManaged,
   status:school.commercialManaged?effectiveStatus(record):'legacy',
   trialEndsAt:record?.trialEndsAt||null,validUntil:record?.validUntil||null,plan:record?.plan||null,
   plans:PLANS,trialDays:TRIAL_DAYS});
 }catch(e){console.error('school-commercial-status',e);return json(500,{error:'Stato abbonamento non disponibile.'})}
};
