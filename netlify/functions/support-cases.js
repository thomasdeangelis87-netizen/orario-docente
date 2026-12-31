import crypto from 'node:crypto';
import {json,currentUser,getJSON,setJSON,getMembership,requireMember} from './_lib.js';

const categories=new Set(['compresenze','classi','ore','caricamento','altro']);
const metricNames=['expectedSlots','missingSlots','missingActivities','missingCoTeachers','missingSubjects','missingSourceLines','conflicts','changedSlots','invalidEntries','entries','sharedClassSlots','multiClassSlots'];
const userKey=id=>'support-by-user/'+encodeURIComponent(id);
const caseKey=id=>'support-cases/'+id;
const validId=id=>typeof id==='string'&&/^[a-f0-9-]{36}$/.test(id);
function platformKey(){
 try{return Netlify.env.get('PLATFORM_ADMIN_KEY')||''}catch{return process.env.PLATFORM_ADMIN_KEY||''}
}
function adminAuthorized(req,key){
 const supplied=String(req.headers.get('x-platform-admin-key')||'');
 if(!key||!supplied)return false;
 const a=crypto.createHash('sha256').update(key).digest(),b=crypto.createHash('sha256').update(supplied).digest();
 return crypto.timingSafeEqual(a,b);
}
function metrics(input){
 const out={};
 for(const k of metricNames){const n=Number(input?.[k]);if(Number.isInteger(n)&&n>=0&&n<=50000)out[k]=n}
 return out;
}
export function makeSupportCasesHandler(overrides={}){
 const deps={currentUser,getJSON,setJSON,getMembership,requireMember,platformKey,...overrides};
 return async(req,context)=>{
  try{
   if(!['GET','POST'].includes(req.method))return json(405,{error:'Metodo non consentito'});
   const admin=new URL(req.url).searchParams.get('scope')==='admin';
   if(admin&&!adminAuthorized(req,deps.platformKey()))return json(403,{error:'Accesso amministratore richiesto.'});
   const user=admin?null:await deps.currentUser(req,context);
   if(!admin&&!user?.id)return json(401,{error:'Accedi al tuo account.'});
   if(req.method==='GET'){
    const ids=await deps.getJSON(admin?'support-index':userKey(user.id));
    const items=[];
    for(const id of (Array.isArray(ids)?ids:[]).slice(0,admin?100:30)){
     if(!validId(id))continue;
     const item=await deps.getJSON(caseKey(id));
     if(item&&(admin||item.userId===user.id))items.push(item);
    }
    return json(200,{items});
   }
   let body;try{body=await req.json()}catch{return json(400,{error:'Dati non validi'})}
   if(admin){
    if(body.action!=='reply'||!validId(body.id))return json(400,{error:'Azione non valida'});
    const item=await deps.getJSON(caseKey(body.id));
    if(!item)return json(404,{error:'Segnalazione non trovata'});
    const reply=String(body.reply||'').trim().slice(0,1500);
    if(!reply)return json(400,{error:'Inserisci una risposta.'});
    item.reply=reply;item.status=body.resolved===true?'resolved':'open';item.updatedAt=new Date().toISOString();
    await deps.setJSON(caseKey(item.id),item);
    return json(200,{ok:true});
   }
   if(body.action!=='create'||!categories.has(body.category))return json(400,{error:'Categoria non valida'});
   const description=String(body.description||'').trim().slice(0,1000);
   if(description.length<10)return json(400,{error:'Descrivi il problema in almeno 10 caratteri.'});
   let ids=await deps.getJSON(userKey(user.id));if(!Array.isArray(ids))ids=[];
   const now=new Date(),cutoff=now.getTime()-86400000;
   let recent=0;
   for(const id of ids.slice(0,30)){
    if(!validId(id))continue;
    const c=await deps.getJSON(caseKey(id));if(c?.userId===user.id&&Date.parse(c.createdAt)>cutoff)recent++;
   }
   if(recent>=5)return json(429,{error:'Hai già inviato 5 segnalazioni nelle ultime 24 ore.'});
   let schoolCode='';
   const membership=await deps.getMembership(user);
   if(membership){
    const access=await deps.requireMember(user,[]);
    if(!access.error)schoolCode=access.membership.code;
   }
   const id=crypto.randomUUID(),item={id,userId:user.id,email:user.email||'',schoolCode,category:body.category,
    description,metrics:metrics(body.metrics),status:'open',createdAt:now.toISOString(),reply:''};
   await deps.setJSON(caseKey(id),item);
   await deps.setJSON(userKey(user.id),[id,...ids].slice(0,100));
   const index=await deps.getJSON('support-index');
   await deps.setJSON('support-index',[id,...(Array.isArray(index)?index:[])].slice(0,1000));
   return json(200,{ok:true,id});
  }catch(error){console.error('support-cases',error?.name||'error');return json(502,{error:'Supporto temporaneamente non disponibile.'})}
 };
}
export default makeSupportCasesHandler();
