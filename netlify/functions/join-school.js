import {json,currentUser,normalizeCode,getJSON,setJSON,normalizeEmail} from './_lib.js';
import {connectVerifiedSchool} from './_connect_verified.js';
export default async(req,context)=>{
  try{
    if(req.method!=='POST')return json(405,{error:'Metodo non consentito'});
    const user=await currentUser(req,context);
    if(!user?.id)return json(401,{error:'Accesso richiesto'});
    let body;try{body=await req.json()}catch{return json(400,{error:'Dati non validi'})}
    const code=normalizeCode(body.code);
    if(!code)return json(400,{error:'Inserisci il codice scuola'});
    const {status,...result}=await connectVerifiedSchool(user,code,body.displayName);
    if(result.accountChange)return json(status,result);
    if(status===202){
      const key='link-requests-by-user/'+encodeURIComponent(user.id);
      const old=await getJSON(key);
      if(old?.status==='pending'&&old.code!==code)return json(409,{error:'Annulla prima la richiesta in attesa.'});
      const request={userId:user.id,email:normalizeEmail(user.email),code,schoolName:result.school.name,status:'pending',displayName:String(body.displayName||'').slice(0,120),requestedAt:new Date().toISOString()};
      await setJSON(key,request);
      const list=(await getJSON('school-link-requests/'+code))||[];
      const ix=list.findIndex(x=>x.userId===user.id);
      if(ix>=0)list[ix]=request;else list.push(request);
      await setJSON('school-link-requests/'+code,list);
      return json(202,{...result,request});
    }
    return json(status,result);
  }catch(e){console.error('join-school',e);return json(500,{error:'Errore collegamento scuola'})}
};
