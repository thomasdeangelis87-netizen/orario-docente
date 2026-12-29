import {json,currentUser,getJSON,setJSON,getMembership,normalizeCode} from './_lib.js';
import {getOfficialSchedule} from './_school_schedule_core.js';

export const studentKey=id=>`student-enrollments/${encodeURIComponent(String(id||''))}`;
const label=v=>typeof v==='string'?v.trim().replace(/\s+/g,' ').slice(0,120):'';
const key=v=>label(v).toLocaleUpperCase('it');
const classPattern=/^\d{1,2}\s*[A-Z][A-Z0-9 ./-]{0,20}$/i;
export function studentClasses(schedule){
 const source=Array.isArray(schedule?.classCells)&&schedule.classCells.length
   ?schedule.classCells.map(c=>c.className)
   :(schedule?.entries||[]).map(e=>e.activity);
 return [...new Map(source.map(label).filter(n=>classPattern.test(n)).map(n=>[key(n),n])).values()]
   .sort((a,b)=>a.localeCompare(b,'it',{numeric:true}));
}
export function studentTeachers(schedule){
 return [...new Map((schedule?.entries||[]).map(e=>label(e.teacher)).filter(Boolean).map(n=>[key(n),n])).values()]
   .sort((a,b)=>a.localeCompare(b,'it'));
}
export function projectStudentSchedule(schedule,kind,name){
 const allowed=kind==='class'?studentClasses(schedule):kind==='teacher'?studentTeachers(schedule):[];
 const selected=allowed.find(n=>key(n)===key(name));
 if(!selected)return null;
 let rows=[];
 if(kind==='class'){
  const cells=(schedule.classCells||[]).filter(c=>key(c.className)===key(selected));
  rows=cells.length?cells.map(c=>({day:c.day,period:c.period,time:label(c.time||schedule.periodTimes?.[c.day]?.[c.period-1]),subject:label(c.subject),teacher:label(c.teacher),className:selected}))
   :(schedule.entries||[]).filter(e=>key(e.activity)===key(selected)).map(e=>({day:e.day,period:e.period,time:label(e.time||schedule.periodTimes?.[e.day]?.[e.period-1]),subject:label(e.subject),teacher:label(e.teacher),className:selected}));
 }else{
  rows=(schedule.entries||[]).filter(e=>key(e.teacher)===key(selected)).map(e=>({day:e.day,period:e.period,time:label(e.time||schedule.periodTimes?.[e.day]?.[e.period-1]),subject:label(e.subject),teacher:selected,className:label(e.activity)}));
 }
 rows=rows.filter(r=>Number.isInteger(r.day)&&r.day>=0&&r.day<6&&Number.isInteger(r.period)&&r.period>=1&&r.period<=20)
  .sort((a,b)=>a.day-b.day||a.period-b.period);
 return {kind,name:selected,rows,version:Number(schedule.version)||1,validFrom:label(schedule.validFrom)};
}
export function makeStudentHandler(overrides={}){
 const deps={currentUser,getJSON,setJSON,getMembership,getOfficialSchedule,...overrides};
 return async(req,context={})=>{
  try{
   if(!['GET','POST'].includes(req.method))return json(405,{error:'Metodo non consentito'});
   const user=await deps.currentUser(req,context);
   if(!user?.id)return json(401,{error:'Accedi per continuare.'});
   const enrollment=await deps.getJSON(studentKey(user.id));
   if(enrollment&&enrollment.userId!==user.id)return json(403,{error:'Profilo non valido.'});
   if(req.method==='POST'){
    let body;
    try{body=await req.json()}catch{return json(400,{error:'Dati non validi.'})}
    if(body.action==='classes'||body.action==='enroll'){
     const code=normalizeCode(body.code);
     if(!/^[A-Z0-9-]{3,40}$/.test(code))return json(400,{error:'Codice scuola non valido.'});
     const school=await deps.getJSON(`schools/${code}`);
     if(school?.status!=='active')return json(404,{error:'Scuola non trovata o non attiva.'});
     const schedule=await deps.getOfficialSchedule(code,deps.getJSON);
     if(!schedule?.entries?.length)return json(409,{error:'La scuola non ha ancora pubblicato l’orario.'});
     const classes=studentClasses(schedule);
     if(body.action==='classes')return json(200,{school:label(school.name),classes});
     const member=await deps.getMembership(user);
     if(member?.status==='active')return json(409,{error:'Questo account è già collegato come docente o referente.'});
     const className=classes.find(c=>key(c)===key(body.className));
     if(!className)return json(400,{error:'Seleziona una classe presente nell’orario della scuola.'});
     const next={userId:user.id,code,className,updatedAt:new Date().toISOString()};
     await deps.setJSON(studentKey(user.id),next);
     return json(200,{ok:true,enrollment:{code,className,school:label(school.name)}});
    }
    return json(400,{error:'Operazione non valida.'});
   }
   if(!enrollment)return json(200,{enrollment:null});
   const code=normalizeCode(enrollment.code);
   const school=await deps.getJSON(`schools/${code}`);
   if(school?.status!=='active')return json(403,{error:'Scuola non attiva.'});
   const schedule=await deps.getOfficialSchedule(code,deps.getJSON);
   if(!schedule)return json(409,{error:'Orario non ancora pubblicato.'});
   const url=new URL(req.url);
   const summary={code,className:enrollment.className,school:label(school.name)};
   if(!url.searchParams.has('kind'))return json(200,{enrollment:summary,classes:studentClasses(schedule),teachers:studentTeachers(schedule)});
   const kind=url.searchParams.get('kind')||'class';
   const name=url.searchParams.get('name')||(kind==='class'?enrollment.className:'');
   const projection=projectStudentSchedule(schedule,kind,name);
   if(!projection)return json(404,{error:'Orario non trovato. Controlla la classe selezionata.'});
   return json(200,{enrollment:summary,
    classes:studentClasses(schedule),teachers:studentTeachers(schedule),schedule:projection});
  }catch(error){
   console.error('student-schedule',error);
   return json(500,{error:'Servizio orari non disponibile. Riprova.'});
  }
 };
}
