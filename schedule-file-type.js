(function(root){
  async function detectScheduleFileKind(file){
    const name=String(file?.name||'').trim().toLowerCase(),type=String(file?.type||'').trim().toLowerCase();
    if(type==='application/pdf'||name.endsWith('.pdf'))return 'pdf';
    if(/spreadsheet|excel|ms-excel/.test(type)||/\.xlsx?$/.test(name))return 'excel';
    if(/\.docx?$/.test(name)||/wordprocessingml|msword/.test(type))return 'word';
    if(/^image\/(png|jpeg|webp|heic|heif|tiff)$/.test(type)||/\.(png|jpe?g|webp|heic|heif|tiff?)$/.test(name))return 'image';
    if(file&&typeof file.slice==='function'){
      const bytes=new Uint8Array(await file.slice(0,8).arrayBuffer());
      if(String.fromCharCode(...bytes.slice(0,5))==='%PDF-')return 'pdf';
      if(bytes[0]===137&&bytes[1]===80&&bytes[2]===78&&bytes[3]===71||bytes[0]===255&&bytes[1]===216)return 'image';
    }
    return 'unknown';
  }
  root.OrarioScheduleFileType={detectScheduleFileKind};
})(typeof window!=='undefined'?window:globalThis);
