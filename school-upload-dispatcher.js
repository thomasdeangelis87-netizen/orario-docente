(function(root){
  async function dispatchSchoolScheduleUpload(file,handlers,detectFileKind){
    if(!file)throw new Error('Nessun file selezionato.');
    const kind=await detectFileKind(file);
    if(['pdf','excel','word','image'].includes(kind)&&typeof handlers[kind]==='function')return handlers[kind](file);
    throw new Error(`Formato non supportato (${file.type||file.name||'sconosciuto'}). Usa Excel, PDF, Word .docx, PNG, JPEG o WebP.`);
  }
  root.OrarioSchoolUploadDispatcher={dispatchSchoolScheduleUpload};
})(typeof window!=='undefined'?window:globalThis);
