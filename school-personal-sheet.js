(function(root){
  const clean=v=>String(v??'').trim().replace(/\s+/g,' ');
  const norm=v=>clean(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
  const labels=v=>clean(v).split(/\s*[+/;&]\s*|(?<=\.)\s+(?=[A-ZÀ-Ÿ][A-ZÀ-Ÿ' ]+\s+[A-Z]\.(?:\s|$))/).map(s=>clean(s).replace(/[,;]+$/,'')).filter(Boolean);
  function classKey(v){
    const s=norm(v).replace(/[\s°º^.'’]/g,'');
    const m=s.match(/^([1-5])([A-Z])(.*)$/);
    if(!m)return '';
    const suffix=({ENO:'E',SALA:'S', 'SAL/V':'S','S/V':'S'})[m[3]]??m[3];
    return m[1]+m[2]+suffix;
  }
  function matchesShort(short,full){
    const a=norm(short).replace(/[.,]/g,'').split(' '), b=norm(full).replace(/[.,]/g,'').split(' ');
    if(a.length<1||b.length<2)return false;
    const initial=a[a.length-1];
    if(/^[A-Z]$/.test(initial)&&a.length>1){
      const surname=a.slice(0,-1).join(' ');
      return b.slice(0,-1).join(' ')===surname&&b.at(-1).startsWith(initial) ||
        norm(full).startsWith(surname+' '+initial);
    }
    return norm(full)===norm(short)||norm(full).startsWith(norm(short)+' ');
  }
  function supplementPersonalClasses(sheets,parsed){
    const sheet=sheets.find(({name,rows})=>!/^SOSTEGNO/i.test(norm(name))&&
      rows.slice(0,12).some(r=>norm(r?.[1])==='DOCENTE'&&norm(r?.[2])==='MATERIA'));
    if(!sheet)return {...parsed,personalClassReview:{added:0,unmatched:0}};
    const rows=sheet.rows, h=rows.findIndex(r=>norm(r?.[1])==='DOCENTE'&&norm(r?.[2])==='MATERIA');
    const dayNames=['LUNEDI','MARTEDI','MERCOLEDI','GIOVEDI','VENERDI','SABATO'];
    const days=(rows[h]||[]).map(v=>dayNames.indexOf(norm(v).replace(/\s/g,'')));
    const columns=[];
    for(let c=0;c<days.length;c++)if(days[c]>=0){
      const day=days[c], end=days.findIndex((v,i)=>i>c&&v>=0);
      for(let j=c;j<(end<0?(rows[h+2]||[]).length:end);j++){
        const match=String(rows[h+2]?.[j]??'').match(/^\s*([1-6])\s*[°º]?\s*$/);
        if(match)columns.push({col:j,day,period:Number(match[1])});
      }
    }
    if(columns.length<6)return {...parsed,personalClassReview:{added:0,unmatched:1}};
    const roster=rows.slice(h+3).map(r=>({name:clean(r?.[1]),subject:clean(r?.[2]),row:r}))
      .filter(x=>x.name&&!/^PO\s*=|^DOCENTE$/.test(norm(x.name))&&!/^SOST/i.test(x.subject));
    const shortNames=[...new Set((parsed.entries||[]).flatMap(e=>labels(e.teacher)))];
    const shortToFull=new Map();
    for(const short of shortNames){
      const matches=roster.filter(x=>matchesShort(short,x.name));
      if(matches.length===1){
        const key=norm(matches[0].name);
        const existing=shortToFull.get(key)||[];
        if(!existing.some(n=>norm(n).replace(/[.,]/g,'')===norm(short).replace(/[.,]/g,'')))existing.push(short);
        shortToFull.set(key,existing);
      }
    }
    const entries=[...(parsed.entries||[])], classCells=[...(parsed.classCells||[])];
    let added=0,unmatched=0;
    for(const person of roster){
      const candidates=shortToFull.get(norm(person.name))||[];
      for(const {col,day,period} of columns){
        const activity=clean(person.row[col]), key=classKey(activity);
        if(!key)continue;
        if(candidates.length!==1){unmatched++;continue}
        const teacher=candidates[0], same=(parsed.entries||[]).filter(e=>e.day===day&&e.period===period&&labels(e.teacher).some(n=>norm(n).replace(/[.,]/g,'')===norm(teacher).replace(/[.,]/g,'')));
        if(same.some(e=>classKey(e.activity)===key))continue;
        const subjects=[...new Set(same.map(e=>clean(e.subject)).filter(s=>s&&!/[+/;&]/.test(s)))];
        const subject=subjects.length===1?subjects[0]:'';
        const time=same[0]?.time||'';
        entries.push({teacher,subject,day,period,time,activity,sourceLines:subject?[subject]:[],source:sheet.name});
        classCells.push({className:activity,teacher,subject,day,period,time});
        added++;
      }
    }
    return {...parsed,entries,classCells,personalClassReview:{added,unmatched}};
  }
  root.OrarioPersonalSheet={classKey,supplementPersonalClasses};
})(typeof window!=='undefined'?window:globalThis);
