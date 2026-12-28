import {json,currentUser,requireMember,getJSON,setJSON,normalizeEmail} from './_lib.js';
import {enrollmentKey,validEmail} from './_enrollment.js';
import {sendTeacherInvitation} from './_brevo.js';

export default async(req,context)=>{
  try{
    const user=await currentUser(req,context);
    if(!user?.id)return json(401,{error:'Accesso richiesto'});
    const access=await requireMember(user,['admin','coordinator']);
    if(access.error)return access.error;
    if(req.method!=='POST')return json(405,{error:'Metodo non consentito'});
    let body;try{body=await req.json()}catch{return json(400,{error:'Dati non validi'})}
    const code=access.membership.code,action=body.action;
    if(!['authorize','block','invite'].includes(action))return json(400,{error:'Azione non valida'});
    const input=Array.isArray(body.emails)?body.emails:[body.email];
    if(!input.length||input.length>500)return json(400,{error:'Inserisci da 1 a 500 email'});
    const emails=[...new Set(input.map(validEmail))];
    if(emails.includes(''))return json(400,{error:'Elenco contenente email non valide'});
    if(action==='invite'&&emails.length!==1)return json(400,{error:'Invita un docente alla volta'});
    const now=new Date().toISOString();
    for(const email of emails){
      await setJSON(enrollmentKey(code,email),{enabled:action!=='block',updatedAt:now,updatedBy:user.id});
    }
    let emailSent=false;
    if(action==='invite'){
      try{await sendTeacherInvitation({to:emails[0],schoolName:access.school.name,code});emailSent=true}
      catch(e){return json(200,{ok:true,count:1,emailSent:false,warning:'Email non inviata. Il docente è autorizzato e può registrarsi con questa email.'})}
    }
    return json(200,{ok:true,count:emails.length,emailSent});
  }catch(e){console.error('school-enrollment',e);return json(500,{error:'Errore nella gestione delle autorizzazioni'})}
};
