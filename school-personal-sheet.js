(function(root){
  const clean=v=>String(v??'').trim().replace(/\s+/g,' ');
  const norm=v=>clean(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
  const labels=v=>clean(v).split(/\s*[+/;&]\s*|(?<=\.)\s+(?=[A-ZÀ-Ÿ][A-ZÀ-Ÿ' ]+\s+[A-Z]\.(?:\s|$))/).map(s=>clean(s).replace(/[,;]+$/,'')).filter(Boolean);
  function classKey(v){
    const s=norm(v).replace(/[\s°º^.'’]/g,'');
    const m=s.match(/^([1-5])([A-Z])(.*)$/);
    if(!m)return '';
    const suffix=({ENO:'E',SALA:'S','SAL/V':'S','S/V':'S'})[m[3]]??m[3];
    return m[1]+m[2]+suffix;
  }
  function words(v){return norm(v).replace(/[.,]/g,'').split(' ').filter(Boolean)}
  function matchesShort(short,full){
    const a=words(short),b=words(full);
    if(!a.length||!b.length)return false;
    if(a.join(' ')===b.join(' '))return true;
    if(a.length>=2&&a.every((w,i)=>w===b[i])&&a.length===b.length)return true;
    if(a.length===b.length&&a.slice().sort().join(' ')===b.slice().sort().join(' '))return true;
    if(a.length<2)return false;
    const first=a[0],last=a[a.length-1];
    if(/^[A-Z]$/.test(last)){
      const surname=a.slice(0,-1).join(' ');
      if(b.slice(0,-1).join(' ')===surname&&b.at(-1).startsWith(last))return true;
      if(b.slice(1).join(' ')===surname&&b[0].startsWith(last))return true;
      if(b.join(' ').startsWith(surname+' '+last))return true;
    }
    if(/^[A-Z]$/.test(first)){
      const surname=a.slice(1).join(' ');
      if(b.slice(1).join(' ')===surname&&b[0].startsWith(first))return true;
      if(b.slice(0,-1).join(' ')===surname&&b.at(-1).startsWith(first))return true;
    }
    return false;
  }
  function personalSheet({name,rows}){
    for(let h=0;h<Math.min(rows.length,15);h++){
      const header=rows[h]||[],teacherCol=header.findIndex(v=>/^(?:DOCENTE|DOCENTI|INSEGNANTE|NOMINATIVO)$/.test(norm(v)));
      if(teacherCol<0)continue;
      const subjectCol=header.findIndex(v=>/^(?:MATERIA|DISCIPLINA)$/.test(norm(v)));
      const dayNames=['LUNEDI','MARTEDI','MERCOLEDI','GIOVEDI','VENERDI','SABATO'];
      const days=header.map(v=>dayNames.findIndex(d=>norm(v).replace(/\s/g,'').startsWith(d)));
      if(days.filter(d=>d>=0).length<4)continue;
      let periodRow=-1;
      for(let r=h+1;r<Math.min(rows.length,h+6);r++){
        if((rows[r]||[]).filter(v=>/^\s*[1-9]\d?\s*[°º]?\s*$/.test(String(v??''))).length>=4){periodRow=r;break}
      }
      if(periodRow<0)continue;
      const columns=[];
      for(let c=0;c<days.length;c++)if(days[c]>=0){
        const next=days.findIndex((v,i)=>i>c&&v>=0),end=next<0?(rows[periodRow]||[]).length:next;
        for(let j=c;j<end;j++){
          const m=String(rows[periodRow]?.[j]??'').match(/^\s*([1-9]\d?)\s*[°º]?\s*$/);
          if(m&&Number(m[1])<=10)columns.push({col:j,day:days[c],period:Number(m[1])});
        }
      }
      if(columns.length>=4)return {name,rows,periodRow,teacherCol,subjectCol,columns};
    }
    return null;
  }
  function supplementPersonalClasses(sheets,parsed={entries:[],classCells:[],teachers:[]}){
    const layouts=sheets.map(personalSheet).filter(Boolean);
    const warnings=[];
    for(const s of sheets)if(/SOSTEGNO/i.test(s.name)&&!layouts.some(l=>l.name===s.name))
      warnings.push(`Il foglio «${s.name}» non è stato riconosciuto. Verifica gli orari di sostegno prima di pubblicare.`);
    const people=new Map(),assignments=[];
    for(const layout of layouts){
      for(const row of layout.rows.slice(layout.periodRow+1)){
        const name=clean(row?.[layout.teacherCol]),subject=layout.subjectCol>=0?clean(row?.[layout.subjectCol]):'';
        if(!name||/^(?:PO\s*=|DOCENTE$|TOTALE?\b)/i.test(name))continue;
        const support=/SOSTEGNO/i.test(layout.name)||/^SOST/i.test(subject);
        let hasClass=false;
        for(const {col,day,period} of layout.columns){
          const raw=clean(row[col]);
          const classes=String(row[col]??'').split(/\n|\s*\+\s*|\s*;\s*|\s*\/\s*(?=[1-5]\s*[°º^]?\s*[A-Z])/).map(clean).filter(v=>classKey(v)||/^(?:D|PO|DISPOSIZIONE|POTENZIAMENTO)$/i.test(v));
          for(const activity of classes){hasClass=true;assignments.push({name,subject,support,activity,day,period,source:layout.name})}
        }
        if(hasClass&&!people.has(norm(name)))people.set(norm(name),name);
      }
    }
    const roster=[...people.values()],ambiguous=new Set();
    function canonical(name){
      const exact=roster.find(n=>norm(n)===norm(name));if(exact)return exact;
      const matches=roster.filter(n=>matchesShort(name,n));
      if(matches.length>1)ambiguous.add(name);
      return matches.length===1?matches[0]:name;
    }
    function entryNames(e){return [...labels(e.teacher),...(Array.isArray(e.coTeachers)?e.coTeachers.flatMap(labels):[])].map(canonical)
      .filter((n,i,a)=>a.findIndex(x=>norm(x)===norm(n))===i)}
    const entries=(parsed.entries||[]).map(e=>{
      const names=entryNames(e);return {...e,teacher:names[0]||e.teacher,coTeachers:names.slice(1)};
    });
    const classCells=(parsed.classCells||[]).map(c=>{
      const names=entryNames(c);return {...c,teacher:names.join(' + '),coTeachers:[]};
    });
    const classLabels=new Map();
    for(const cell of classCells){const k=classKey(cell.className);if(k&&!classLabels.has(k))classLabels.set(k,cell.className)}
    const index=new Map(),subjectsByTeacher=new Map();
    const slotKey=(name,d,p)=>norm(name)+'|'+d+'|'+p;
    function indexEntry(e){
      for(const name of entryNames(e)){
        const key=slotKey(name,e.day,e.period),items=index.get(key)||[];items.push(e);index.set(key,items);
        if(e.subject&&!/[+/;&]/.test(e.subject)){
          const set=subjectsByTeacher.get(norm(name))||new Set();set.add(e.subject);subjectsByTeacher.set(norm(name),set);
        }
      }
    }
    entries.forEach(indexEntry);
    let added=0;
    for(const a of assignments){
      const teacher=canonical(a.name),key=slotKey(teacher,a.day,a.period),same=index.get(key)||[],classId=classKey(a.activity)||norm(a.activity);
      if(same.some(e=>(classKey(e.activity)||norm(e.activity))===classId))continue;
      const slotSubjects=[...new Set(same.map(e=>e.subject).filter(v=>v&&!/[+/;&]/.test(v)))];
      const known=[...(subjectsByTeacher.get(norm(teacher))||[])];
      const subject=/^(?:D|DISPOSIZIONE)$/i.test(a.activity)?'Disponibilità':a.support?'Sostegno':slotSubjects.length===1?slotSubjects[0]:known.length===1?known[0]:'';
      const activity=classLabels.get(classId)||a.activity,time=same[0]?.time||'';
      const entry={teacher,subject,day:a.day,period:a.period,time,activity,source:a.source,sourceLines:subject?[subject]:[]};
      entries.push(entry);indexEntry(entry);if(classKey(activity))classCells.push({className:activity,teacher,subject,day:a.day,period:a.period,time});added++;
    }
    if(ambiguous.size)warnings.push(`Nomi abbreviati ambigui da verificare · ${ambiguous.size}. Separa i nomi completi prima di pubblicare.`);
    const teacherMap=new Map();
    for(const e of entries)for(const name of entryNames(e))if(!teacherMap.has(norm(name)))teacherMap.set(norm(name),{name,subject:e.subject||''});
    return {...parsed,entries,classCells,teachers:[...teacherMap.values()],blockingImportWarnings:warnings,
      personalClassReview:{added,unmatched:ambiguous.size,sheetsAnalyzed:layouts.map(l=>l.name)}};
  }
  function flexibleClassSheets(sheets,fileName,maxPeriods=10){
    const dayNames=['LUNEDI','MARTEDI','MERCOLEDI','GIOVEDI','VENERDI','SABATO'];
    const layouts=[];
    for(const sheet of sheets){
      const rows=sheet.rows;
      for(let h=0;h<Math.min(20,rows.length);h++){
        const header=rows[h]||[],cols=new Map();
        header.forEach((v,c)=>{const k=classKey(v);if(k&&!cols.has(k))cols.set(k,{col:c,label:clean(v)})});
        if(cols.size<5)continue;
        const firstCol=Math.min(...[...cols.values()].map(v=>v.col));
        if(firstCol<1)continue;
        let dayCol=-1,periodCol=-1,best=0;
        for(let c=0;c<firstCol;c++){
          const dayHits=rows.slice(h+1).filter(r=>dayNames.some(d=>norm(r?.[c]).replace(/\s/g,'').startsWith(d))).length;
          if(dayHits>best){best=dayHits;dayCol=c}
        }
        if(dayCol<0||best<3)continue;
        best=0;
        for(let c=0;c<firstCol;c++)if(c!==dayCol){
          const hits=rows.slice(h+1).filter(r=>/^\s*(?:[1-9]|10)\s*[°º]?\s*$/.test(String(r?.[c]??''))).length;
          if(hits>best){best=hits;periodCol=c}
        }
        if(periodCol<0||best<10)continue;
        let day=-1;const slots=new Map();let personScore=0,subjectScore=0;
        for(const row of rows.slice(h+1)){
          const d=dayNames.findIndex(n=>norm(row?.[dayCol]).replace(/\s/g,'').startsWith(n));
          if(d>=0)day=d;
          const m=String(row?.[periodCol]??'').match(/^\s*([1-9]\d?)\s*[°º]?\s*$/),period=Number(m?.[1]);
          if(day<0||!period||period>maxPeriods)continue;
          slots.set(day+'-'+period,row);
          if(slots.size<=12)for(const {col} of cols.values()){
            const v=clean(row[col]);
            if(/\b[A-ZÀ-Ÿ]\.(?:\s|$|[+/])/i.test(v))personScore++;
            if(/\b(?:ITALIANO|MATEMATICA|INGLESE|FRANCESE|DIRITTO|CUCINA|ACCOGLIENZA|ALIMENTI|FISICA|RELIGIONE|STORIA|GEOGRAFIA|SALA)\b/i.test(v))subjectScore++;
          }
        }
        if(slots.size>=10)layouts.push({name:sheet.name,cols,slots,personScore,subjectScore});
        break;
      }
    }
    const teachers=layouts.filter(l=>l.personScore>l.subjectScore&&l.personScore>0);
    const subjects=layouts.filter(l=>l.subjectScore>l.personScore&&l.subjectScore>0);
    let pair=null,score=0;
    for(const t of teachers)for(const s of subjects){
      const overlap=[...t.cols.keys()].filter(k=>s.cols.has(k)).length*[...t.slots.keys()].filter(k=>s.slots.has(k)).length;
      if(overlap>score){score=overlap;pair=[t,s]}
    }
    if(!pair||score<50){
      const teacher=teachers.slice().sort((a,b)=>b.personScore-a.personScore)[0];
      if(!teacher||teacher.personScore<3)return null;
      pair=[teacher,{name:'',cols:new Map(),slots:new Map()}];
    }
    const [t,s]=pair,entries=[],classCells=[],people=new Map();
    for(const [slot,tr] of t.slots){
      const [day,period]=slot.split('-').map(Number),sr=s.slots.get(slot)||[];
      for(const [key,tc] of t.cols){
        const sc=s.cols.get(key),teacher=clean(tr[tc.col]),subject=sc?clean(sr[sc.col]):'';
        if(!teacher&&!subject)continue;
        const activity=tc.label;
        classCells.push({className:activity,day,period,time:'',teacher,subject});
        if(teacher){
          entries.push({teacher,subject,day,period,time:'',activity,sourceLines:subject?[subject]:[]});
          if(!people.has(norm(teacher)))people.set(norm(teacher),{name:teacher,subject});
        }
      }
    }
    if(!entries.length)return null;
    return {source:fileName+' · '+[t.name,s.name].filter(Boolean).join(' + '),entries,classCells,teachers:[...people.values()],
      maxPeriods:Math.max(...entries.map(e=>e.period)),inferredTeacherGrid:!s.name};
  }
  root.OrarioPersonalSheet={classKey,matchesShort,personalSheet,supplementPersonalClasses,flexibleClassSheets};
})(typeof window!=='undefined'?window:globalThis);
