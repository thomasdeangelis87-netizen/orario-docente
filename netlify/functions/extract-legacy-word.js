import WordExtractor from 'word-extractor';
import {currentUser,json} from './_lib.js';
export default async(req,context)=>{
  try{
    if(!await currentUser(req,context))return json(401,{error:'Accesso richiesto'});
    if(req.method!=='POST')return json(405,{error:'Metodo non consentito'});
    if(Number(req.headers.get('content-length')||0)>4*1024*1024)return json(413,{error:'File troppo grande (massimo 4 MB)'});
    const bytes=Buffer.from(await req.arrayBuffer());
    if(!bytes.length||bytes.length>4*1024*1024)return json(413,{error:'File vuoto o troppo grande (massimo 4 MB)'});
    if(bytes.subarray(0,8).toString('hex')!=='d0cf11e0a1b11ae1')return json(400,{error:'Documento Word .doc non riconosciuto'});
    const doc=await new WordExtractor().extract(bytes);
    return json(200,{text:doc.getBody()});
  }catch(e){return json(422,{error:'Impossibile leggere il documento Word. Prova a salvarlo in formato DOCX.'})}
};
