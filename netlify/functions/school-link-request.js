import {json,currentUser,getJSON,setJSON,normalizeCode,normalizeEmail} from './_lib.js';
import {connectVerifiedSchool} from './_connect_verified.js';

export default async(req,context)=>{
  try{
    const user=await currentUser(req,context);
    if(!user?.id)return json(401,{error:'Accesso richiesto'});
    const key='link-requests-by-user/'+encodeURIComponent(user.id);
    if(req.method==='GET'){
      let request=await getJSON(key);
      if(request?.status==='pending'){
        const result=await connectVerifiedSchool(user,request.code,request.displayName);
        if(result.status===200){
          request={...request,status:'approved',decidedAt:new Date().toISOString(),decidedBy:'verified-enrollment'};
          await setJSON(key,request);
          const list=(await getJSON('school-link-requests/'+request.code))||[];
          await setJSON('school-link-requests/'+request.code,list.map(x=>x.userId===user.id?request:x));
        }
      }
      return json(200,{request:request||null});
    }
    if(req.method!=='POST')return json(405,{error:'Metodo non consentito'});
    let body;try{body=await req.json()}catch{return json(400,{error:'Dati non validi'})}
    const old=await getJSON(key);
    if(body.action==='cancel-request'){
      if(old?.status!=='pending')return json(404,{error:'Nessuna richiesta in attesa'});
      const request={...old,status:'cancelled',decidedAt:new Date().toISOString()};
      await setJSON(key,request);
      const list=(await getJSON('school-link-requests/'+old.code))||[];
      await setJSON('school-link-requests/'+old.code,list.map(x=>x.userId===user.id?request:x));
      return json(200,{ok:true,request});
    }
    const code=normalizeCode(body.schoolId);
    if(!code)return json(400,{error:'Seleziona una scuola'});
    if(old?.status==='pending'&&old.code!==code)return json(409,{error:'Annulla prima la richiesta in attesa.'});
    const {status,...result}=await connectVerifiedSchool(user,code,body.displayName);
    if(result.accountChange)return json(status,result);
    if(status!==202){
      if(status===200&&old?.status==='pending'){
        const request={...old,status:'approved',decidedAt:new Date().toISOString(),decidedBy:'verified-enrollment'};
        await setJSON(key,request);
        const list=(await getJSON('school-link-requests/'+code))||[];
        await setJSON('school-link-requests/'+code,list.map(x=>x.userId===user.id?request:x));
      }
      return json(status,result);
    }
    const school=result.school;
    const request={userId:user.id,email:normalizeEmail(user.email),code,schoolName:school.name,status:'pending',
      displayName:String(body.displayName||'').slice(0,120),requestedAt:new Date().toISOString()};
    await setJSON(key,request);
    const list=(await getJSON('school-link-requests/'+code))||[];
    const ix=list.findIndex(x=>x.userId===user.id);
    if(ix>=0)list[ix]=request;else list.push(request);
    await setJSON('school-link-requests/'+code,list);
    return json(202,{...result,request});
  }catch(e){console.error('school-link-request',e);return json(500,{error:'Errore collegamento scuola'})}
};
