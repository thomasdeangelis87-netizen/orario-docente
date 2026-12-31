(() => {
 const panel=document.getElementById('supportPanel');
 if(!panel)return;
 const list=document.getElementById('supportCasesList'),message=document.getElementById('supportCasesMsg');
 const make=(tag,text='')=>{const el=document.createElement(tag);el.textContent=text;return el};
 async function refresh(){
  message.textContent='Caricamento…';
  try{
   const data=await api('/.netlify/functions/support-cases?scope=admin');
   list.replaceChildren();
   for(const c of data.items){
    const row=make('article');row.className='req';
    row.append(make('strong',(c.status==='resolved'?'Risolta':'Aperta')+' · '+c.category+' · '+c.id));
    const meta=make('p',(c.email||'')+' · '+(c.schoolCode||'Scuola non associata')+' · '+c.createdAt);meta.className='meta';
    const desc=make('p',c.description);desc.style.whiteSpace='pre-wrap';
    const stats=make('p',Object.entries(c.metrics||{}).map(([k,v])=>k+': '+v).join(' · '));stats.className='meta';
    const reply=make('textarea');reply.rows=3;reply.maxLength=1500;reply.placeholder='Risposta visibile all’utente';reply.value=c.reply||'';
    const resolved=make('input');resolved.type='checkbox';resolved.checked=c.status==='resolved';
    const label=make('label',' Segna come risolta');label.prepend(resolved);
    const save=make('button','Salva risposta');save.className='btn primary';save.type='button';
    save.onclick=async()=>{
     if(!reply.value.trim()){message.textContent='Inserisci una risposta.';return}
     save.disabled=true;
     try{
      await api('/.netlify/functions/support-cases?scope=admin',{method:'POST',headers:{'Content-Type':'application/json'},
       body:JSON.stringify({action:'reply',id:c.id,reply:reply.value,resolved:resolved.checked})});
      await refresh();message.textContent='Risposta salvata.';
     }catch(e){message.textContent=e.message;save.disabled=false}
    };
    row.append(meta,desc,stats,reply,label,save);list.append(row);
   }
   message.textContent=data.items.length+' segnalazioni.';
  }catch(e){message.textContent=e.message}
 }
 document.getElementById('supportCasesRefresh').onclick=refresh;
})();
