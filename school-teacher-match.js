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
  root.OrarioSchoolTeacherMatch={namesForEntry,teacherEntries,teacherNames};
})(typeof window!=='undefined'?window:globalThis);
