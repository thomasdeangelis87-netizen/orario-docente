(function(root){
  const clean=v=>String(v??'').trim();
  const list=v=>clean(v).split(/\s*;\s*|\n|\s+\+\s+/).map(clean).filter(Boolean);
  function values(slot=[],defaultTime=''){
    const info=slot[2]&&typeof slot[2]==='object'?slot[2]:{};
    return {
      activity:clean(slot[0]),time:clean(slot[1]||defaultTime),
      subjects:(Array.isArray(info.subjects)?info.subjects:[]).join('; '),
      coTeachers:(Array.isArray(info.coTeachers)?info.coTeachers:[]).join('; '),
      room:clean(info.room),notes:(Array.isArray(info.sourceLines)?info.sourceLines:[]).join('\n')
    };
  }
  function update(slot,changes,defaultTime=''){
    const old=values(slot,defaultTime);
    const next=Object.fromEntries(Object.keys(old).map(k=>[k,clean(changes[k])]));
    if(!next.activity)return null;
    const info=slot?.[2]&&typeof slot[2]==='object'?{...slot[2]}:{};
    const detailChanged=['subjects','coTeachers','room','notes'].some(k=>old[k]!==next[k]);
    if(detailChanged){
      info.subjects=list(next.subjects);
      info.coTeachers=list(next.coTeachers);
      info.room=next.room;
      info.sourceLines=list(next.notes);
      delete info.teacherLabels;
    }
    if(old.activity!==next.activity)info.activities=next.activity.split(' / ').map(clean).filter(Boolean);
    info.personalEdited=true;
    return [next.activity,next.time,info];
  }
  root.OrarioPersonalSlotEditor={values,update};
})(typeof window!=='undefined'?window:globalThis);
