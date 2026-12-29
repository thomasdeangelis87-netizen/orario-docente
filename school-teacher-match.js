(function(root){
  const clean=value=>String(value??'').trim().replace(/\s+/g,' ');
  const norm=value=>clean(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
  const split=value=>String(value??'').split(/\s*(?:\+|\/|&|;|\n)\s*|(?<=\.)\s+(?=[A-ZÀ-Ÿ][A-ZÀ-Ÿ' ]+\s+[A-Z]\.(?:\s|$))/).map(s=>clean(s).replace(/[,;]+$/,'')).filter(Boolean);
  function unique(values){
    const seen=new Set();
    return values.map(clean).filter(value=>{const key=norm(value);if(!key||seen.has(key))return false;seen.add(key);return true});
  }
  function namesForEntry(entry){
    return unique([...split(entry?.teacher),...(Array.isArray(entry?.coTeachers)?entry.coTeachers.flatMap(split):[])]);
  }
  function teacherEntries(entries,teacher){
    const target=norm(teacher);
    if(!target)return [];
    return (entries||[]).filter(entry=>namesForEntry(entry).some(name=>norm(name)===target)).map(entry=>{
      const primary=split(entry.teacher);
      if(primary.some(name=>norm(name)===target))return entry;
      return {...entry,teacher:clean(teacher),coTeachers:namesForEntry(entry).filter(name=>norm(name)!==target)};
    });
  }
  function teacherNames(teachers,entries){
    return unique([...(teachers||[]).flatMap(t=>split(typeof t==='string'?t:t?.name||'')),...(entries||[]).flatMap(namesForEntry)]);
  }
  function words(value){return norm(value).replace(/[.,]/g,'').split(' ').filter(Boolean)}
  function matchesIdentityLabel(label,full){
    const a=words(label),b=words(full);
    if(!a.length||!b.length)return false;
    if(a.join(' ')===b.join(' ')||a.length===b.length&&a.slice().sort().join(' ')===b.slice().sort().join(' '))return true;
    if(a.length<2||b.length<2)return false;
    const first=a[0],last=a[a.length-1];
    if(/^[A-Z]$/.test(last)){
      const rest=a.slice(0,-1).join(' ');
      if(b.slice(0,-1).join(' ')===rest&&b.at(-1).startsWith(last))return true;
      if(b.slice(1).join(' ')===rest&&b[0].startsWith(last))return true;
      if(b.join(' ').startsWith(rest+' '+last))return true;
    }
    if(/^[A-Z]$/.test(first)){
      const rest=a.slice(1).join(' ');
      if(b.slice(1).join(' ')===rest&&b[0].startsWith(first))return true;
      if(b.slice(0,-1).join(' ')===rest&&b.at(-1).startsWith(first))return true;
    }
    return false;
  }
  function resolveProfileTeacher(names,profile={}){
    const first=norm(profile.firstName||''),last=norm(profile.lastName||'');
    const full=norm(profile.fullName||[first,last].filter(Boolean).join(' '));
    if(!full&&!last)return '';
    const list=unique(names||[]);
    const exact=list.filter(n=>[full,first&&last?last+' '+first:''].filter(Boolean).includes(norm(n)));
    if(exact.length===1)return exact[0];
    if(exact.length>1)return '';
    if(!first||!last)return '';
    const matches=list.filter(n=>matchesIdentityLabel(last+' '+first.charAt(0),n)||matchesIdentityLabel(first.charAt(0)+' '+last,n));
    return matches.length===1?matches[0]:'';
  }
  function canonicalizeSchedule(data){
    const roster=unique((data.teachers||[]).map(t=>typeof t==='string'?t:t.name));
    const full=roster.filter(n=>{const w=words(n);return w.length>=2&&w.every(x=>x.length>1)});
    function canonical(n){
      const matches=full.filter(f=>matchesIdentityLabel(n,f));
      return matches.length===1?matches[0]:n;
    }
    function entry(e){
      const names=unique(namesForEntry(e).map(canonical));
      return {...e,teacher:names[0]||e.teacher,coTeachers:names.slice(1)};
    }
    const entries=(data.entries||[]).map(entry);
    const classCells=(data.classCells||[]).map(c=>{const n=entry(c);return {...c,teacher:n.teacher,coTeachers:n.coTeachers}});
    const teachers=teacherNames(roster.map(canonical).map(name=>({name})),entries).map(name=>({name,subject:''}));
    return {...data,entries,classCells,teachers};
  }
  function personalSlotsFromEntries(entries,teacher,timeFor=e=>e.time||'',maxPeriods=10){
    const slots={};let maxP=6;
    const add=(arr,value)=>{const v=clean(value);if(v&&!arr.some(x=>norm(x)===norm(v)))arr.push(v)};
    for(const e of entries||[]){
      const d=Number(e.day),p=Number(e.period)-1;
      if(d<0||d>=6||p<0||p>=maxPeriods||!Number.isInteger(d)||!Number.isInteger(p))continue;
      const key=d+'-'+p,activity=clean(e.activity||e.subject||'Lezione');
      if(!slots[key])slots[key]=[activity,timeFor(e)||'',{coTeachers:[],subjects:[],sourceLines:[],teacherLabels:[],activities:[activity]}];
      const slot=slots[key],info=slot[2];
      add(info.activities,activity);slot[0]=info.activities.join(' / ');
      add(info.subjects,e.subject);
      for(const n of namesForEntry(e))if(norm(n)!==norm(teacher))add(info.coTeachers,n);
      for(const line of e.sourceLines||[])add(info.sourceLines,line);
      if(e.room&&!info.room)info.room=e.room;
      maxP=Math.max(maxP,p+1);
    }
    return {slots,maxP};
  }
  root.OrarioSchoolTeacherMatch={namesForEntry,teacherEntries,teacherNames,matchesIdentityLabel,resolveProfileTeacher,canonicalizeSchedule,personalSlotsFromEntries};
})(typeof window!=='undefined'?window:globalThis);
