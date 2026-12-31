const clean=v=>String(v??'').trim().replace(/\s+/g,' ');
const norm=v=>clean(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
const split=v=>clean(v).split(/\s+\/\s+(?=[1-5]\s*(?:[°^]\s*)?[A-Z](?=\s|$))/i).map(clean).filter(Boolean);
const clone=v=>JSON.parse(JSON.stringify(v));
const unique=values=>[...new Map(values.map(clean).filter(Boolean).map(v=>[norm(v),v])).values()];
const valid=e=>e&&e.day!==null&&e.day!==undefined&&e.period!==null&&e.period!==undefined&&Number.isInteger(Number(e.day))&&Number(e.day)>=0&&Number(e.day)<6&&Number.isInteger(Number(e.period))&&Number(e.period)>=1&&Number(e.period)<=10&&!!clean(e.activity);

export function summarizeSchool(entries=[]){
 const classes=new Map(),teachers=new Map();let invalid=0;
 for(const e of entries){
  if(!valid(e)||!clean(e.teacher)){invalid++;continue}
  const slot=e.day+'-'+e.period,ck=slot+'|'+norm(e.activity),tk=slot+'|'+norm(e.teacher);
  if(!classes.has(ck))classes.set(ck,new Set());
  if(!teachers.has(tk))teachers.set(tk,new Set());
  classes.get(ck).add(norm(e.teacher));teachers.get(tk).add(norm(e.activity));
 }
 return {entries:entries.length,sharedClassSlots:[...classes.values()].filter(s=>s.size>1).length,
  multiClassSlots:[...teachers.values()].filter(s=>s.size>1).length,invalidEntries:invalid};
}

// Add only information present in the official schedule. Existing conflicting
// personal entries are left untouched for the teacher to review.
export function planPersonalRepair({slots={},entries=[],teacher='',time=()=>''}){
 const result=clone(slots),groups=new Map();
 let invalidEntries=0;
 for(const e of entries){
  if(!valid(e)){invalidEntries++;continue}
  const key=Number(e.day)+'-'+(Number(e.period)-1);
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(e);
 }
 const stats={expectedSlots:groups.size,missingSlots:0,missingActivities:0,missingCoTeachers:0,missingSubjects:0,missingSourceLines:0,conflicts:0,changedSlots:0,invalidEntries};
 for(const [key,items] of groups){
  const [day,period]=key.split('-').map(Number);
  const activities=unique(items.map(e=>e.activity));
  const companions=unique(items.flatMap(e=>Array.isArray(e.coTeachers)?e.coTeachers:[])).filter(n=>norm(n)!==norm(teacher));
  const current=result[key],present=split(current?.[0]);
  if(current?.[0]&&!present.some(a=>activities.some(b=>norm(a)===norm(b)))){
   stats.conflicts++;continue;
  }
  let changed=false;
  if(!current?.[0]){stats.missingSlots++;changed=true}
  else stats.missingActivities+=activities.filter(a=>!present.some(b=>norm(a)===norm(b))).length;
  const merged=unique([...present,...activities]);
  if(merged.length!==present.length)changed=true;
  const oldInfo=current?.[2]&&typeof current[2]==='object'?current[2]:{};
  const oldCo=Array.isArray(oldInfo.coTeachers)?oldInfo.coTeachers:[];
  const missing=companions.filter(a=>!oldCo.some(b=>norm(a)===norm(b)));
  stats.missingCoTeachers+=missing.length;if(missing.length)changed=true;
  const subjects=unique(items.map(e=>e.subject));
  const sources=unique(items.flatMap(e=>Array.isArray(e.sourceLines)?e.sourceLines:[]));
  const oldSubjects=Array.isArray(oldInfo.subjects)?oldInfo.subjects:[];
  const oldSources=Array.isArray(oldInfo.sourceLines)?oldInfo.sourceLines:[];
  const newSubjects=subjects.filter(a=>!oldSubjects.some(b=>norm(a)===norm(b)));
  const newSources=sources.filter(a=>!oldSources.some(b=>norm(a)===norm(b)));
  stats.missingSubjects+=newSubjects.length;stats.missingSourceLines+=newSources.length;
  if(newSubjects.length||newSources.length)changed=true;
  if(!changed)continue;
  const info={...oldInfo,coTeachers:unique([...oldCo,...companions]),
    subjects:unique([...oldSubjects,...subjects]),sourceLines:unique([...oldSources,...sources]),
    teacherLabels:Array.isArray(oldInfo.teacherLabels)?oldInfo.teacherLabels:[]};
  result[key]=[merged.join(' / '),current?.[1]||time(day,period),info];
  stats.changedSlots++;
 }
 return {slots:result,stats};
}
