(function(root){
  async function dispatchSchoolScheduleUpload(file,handlers,detectFileKind){
    if(!file)throw new Error('Nessun file selezionato.');
    const kind=await detectFileKind(file);
    if(['pdf','excel','word','image'].includes(kind)&&typeof handlers[kind]==='function')return handlers[kind](file);
    throw new Error('Formato non supportato. Usa Excel, PDF, Word o una foto.');
  }
  root.OrarioSchoolUploadDispatcher={dispatchSchoolScheduleUpload};
})(typeof window!=='undefined'?window:globalThis);
