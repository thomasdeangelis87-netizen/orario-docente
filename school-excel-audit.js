(function(root){
  const norm=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase();
  function auditIgnoredSupport(sheets){
    const warnings=[];
    for(const {name,rows} of sheets){
      if(!/^SOSTEGNO(?:\s|$)/.test(norm(name)))continue;
      const header=rows.findIndex(r=>norm(r?.[1])==='DOCENTE');
      const periodRow=header>=0?rows.slice(header+1,header+5).findIndex(r=>(r||[]).filter(v=>/^\s*[1-6]\s*[°º]\s*$/.test(String(v??''))).length>=6):-1;
      let count=0;
      if(periodRow>=0){
        const index=header+1+periodRow;
        const cols=rows[index].map((v,c)=>/^\s*[1-6]\s*[°º]\s*$/.test(String(v??''))?c:-1).filter(c=>c>=0);
        for(const row of rows.slice(index+1)){
          const teacher=norm(row?.[1]);
          if(!teacher||teacher.startsWith('PO='))continue;
          for(const c of cols)if(/^[1-5]/.test(String(row[c]??'').trim()))count++;
        }
      }
      warnings.push(`Il foglio «${name}» non è incluso nell’importazione${periodRow>=0?` (${count} celle con classe)`:''}. Occorre integrare e verificare gli orari di sostegno prima di pubblicare.`);
    }
    return warnings;
  }
  root.OrarioExcelAudit={auditIgnoredSupport};
})(typeof window!=='undefined'?window:globalThis);
