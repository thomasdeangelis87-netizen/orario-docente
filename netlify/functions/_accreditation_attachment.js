const normalize=value=>String(value||'').trim().toUpperCase().replace(/[^A-Z0-9-]/g,'');
const safeId=value=>String(value||'').trim().replace(/[^A-Z0-9._-]/gi,'');
export async function findSchoolAccreditation(school,read){
 const code=normalize(school?.code);
 if(!code)return null;
 const matches=record=>record?.status==='approved'&&normalize(record.schoolCode)===code;
 const direct=safeId(school.accreditationId);
 if(direct){const record=await read('accreditations/'+direct);if(matches(record))return {...record,id:direct}}
 const index=await read('accreditations-index');
 for(const item of Array.isArray(index)?index.slice(0,2000):[]){
  const id=safeId(item);if(!id)continue;
  const record=await read('accreditations/'+id);
  if(matches(record))return {...record,id};
 }
 return null;
}
