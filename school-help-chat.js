/* Guided help for accreditation and the school portal. */
(() => {
  const onSchoolsPage=location.pathname.startsWith('/scuole');
  let session=null, opened=false;
  let aiHistory=[];
  const make=(tag,props={},text='')=>{
    const el=document.createElement(tag);
    Object.assign(el,props);
    if(text)el.textContent=text;
    return el;
  };
  const style=make('style',{},'');
  style.textContent='#od-help{position:fixed;right:16px;bottom:64px;z-index:9000;font:15px/1.45 system-ui,sans-serif;color:#142744}#od-help *{box-sizing:border-box}#od-help button{cursor:pointer;font:inherit;border:1px solid #b9c9dc;border-radius:12px;padding:9px 12px;background:white;color:#142744}#od-help .od-toggle,#od-help .od-send{background:#12386d;color:white;border:0}#od-help .od-panel{width:min(380px,calc(100vw - 32px));height:min(540px,calc(100dvh - 145px));background:white;border:1px solid #bdcce0;border-radius:18px;box-shadow:0 12px 40px #10274444;display:flex;flex-direction:column;margin-bottom:8px;overflow:hidden}#od-help [hidden]{display:none!important}#od-help .od-head{background:#12386d;color:white;padding:13px;display:flex;align-items:center;justify-content:space-between}#od-help .od-log{flex:1;overflow:auto;padding:12px;background:#f3f6fb;min-height:80px}#od-help .od-msg{white-space:pre-wrap;padding:9px 11px;background:white;border-radius:12px;margin:6px 0;overflow-wrap:anywhere}#od-help .od-me{background:#dce9ff;margin-left:24px}#od-help .od-actions{display:flex;flex-wrap:wrap;gap:6px;padding:8px 12px}#od-help form{display:flex;gap:6px;padding:8px 12px}#od-help input[type=text]{min-width:0;flex:1;border:1px solid #b9c9dc;border-radius:10px;padding:8px;font:inherit}#od-help .od-note{font-size:11px;color:#52637b;padding:0 12px 8px}';
  document.head.append(style);
  const root=make('div',{id:'od-help'});
  const panel=make('section',{className:'od-panel',hidden:true});
  panel.setAttribute('aria-label','Assistente Orario Docente');
  const head=make('div',{className:'od-head'});
  head.append(make('strong',{},'Assistente Orario Docente'));
  const close=make('button',{type:'button'},'Chiudi');
  head.append(close);
  const log=make('div',{className:'od-log'});
  log.setAttribute('role','log');log.setAttribute('aria-live','polite');
  const actions=make('div',{className:'od-actions'});
  const form=make('form');
  const input=make('input',{type:'text',placeholder:'Scrivi un messaggio…',maxLength:500});
  input.setAttribute('aria-label','Messaggio per l’assistente');
  const send=make('button',{type:'submit',className:'od-send'},'Invia');
  form.append(input,send);
  const note=make('div',{className:'od-note'},'Le domande e la cronologia della chat possono essere inviate al servizio AI di OpenAI. Questa chat è separata da ChatGPT. Non inserire password o dati degli alunni.');
  const toggle=make('button',{type:'button',className:'od-toggle'},'💬 Assistente scuola');
  toggle.setAttribute('aria-expanded','false');
  panel.append(head,log,actions,form,note);root.append(panel,toggle);document.body.append(root);

  function say(text,me=false){
    log.append(make('div',{className:'od-msg'+(me?' od-me':'')},text));
    log.scrollTop=log.scrollHeight;
  }
  function button(label,fn){
    const b=make('button',{type:'button'},label);
    b.onclick=()=>Promise.resolve(fn()).catch(e=>say(e.message||'Operazione non riuscita.'));
    actions.append(b);
  }
  async function headers(){
    const h={'Content-Type':'application/json'};
    const cookie=document.cookie.split(';').map(x=>x.trim()).find(x=>x.startsWith('nf_jwt='));
    if(cookie){h['X-Orario-Identity']=decodeURIComponent(cookie.slice(7));return h}
    const user=window.netlifyIdentity?.currentUser?.();
    if(user?.jwt)h['X-Orario-Identity']=await user.jwt();
    return h;
  }
  async function api(method,body){
    const response=await fetch('/.netlify/functions/school-help-chat',{
      method,headers:await headers(),credentials:'same-origin',cache:'no-store',
      ...(body?{body:JSON.stringify(body)}:{})
    });
    const data=await response.json().catch(()=>({}));
    if(!response.ok)throw new Error(data.error||'Servizio temporaneamente non disponibile.');
    return data;
  }
  async function refresh(){
    try{session=await api('GET')}catch{session=null}
    renderActions();
  }
  function accreditation(){
    if(onSchoolsPage){
      const target=document.getElementById('schoolAccountGate');
      const area=document.getElementById('schoolAccreditationArea');
      (area&&!area.classList.contains('hidden')?area:target)?.scrollIntoView({behavior:'smooth'});
      say('Completa i dati dell’istituto e del referente nel modulo. Puoi allegare l’orario e inviare la richiesta.');
    }else location.href='/scuole.html';
  }
  function upload(){
    if(session?.canManage){
      if(onSchoolsPage){location.href='/?assistente=orario';return}
      const nav=document.getElementById('schoolPortalNavBtn');
      const uploadButton=document.getElementById('schoolUploadBtn');
      if(!nav||!uploadButton){say('Apri Portale scuola per caricare il file.');return}
      nav.click();
      if(uploadButton.disabled){say('Il portale non è ancora pronto. Riprova dopo la sincronizzazione.');return}
      uploadButton.click();
      return;
    }
    if(session?.status==='pending'&&session.requestId){
      const file=make('input',{type:'file',accept:'.xlsx,.xls,.pdf,.doc,.docx,.png,.jpg,.jpeg,.webp'});
      file.hidden=true;root.append(file);
      file.onchange=async()=>{
        const selected=file.files[0];file.remove();if(!selected)return;
        if(!confirm('Allegare '+selected.name+' alla richiesta di '+session.schoolName+'?'))return;
        try{
          const h=await headers();delete h['Content-Type'];
          h['Content-Type']=selected.type||'application/octet-stream';
          h['X-File-Name']=encodeURIComponent(selected.name);
          const response=await fetch('/.netlify/functions/school-accreditation-schedule?requestId='+encodeURIComponent(session.requestId),{method:'POST',headers:h,body:selected,credentials:'same-origin'});
          const result=await response.json().catch(()=>({}));
          if(!response.ok)throw new Error(result.error||'Allegato non salvato.');
          say('Orario allegato alla richiesta. Dopo l’approvazione il referente potrà pubblicarlo dal Portale scuola.');
          await refresh();
        }catch(e){say(e.message)}
      };
      file.click();return;
    }
    say('Per caricare un orario serve un accreditamento oppure un ruolo autorizzato nel Portale scuola.');
    accreditation();
  }
  function code(){
    if(session?.canManage&&session.schoolCode){
      say('Il codice di '+session.schoolName+' è '+session.schoolCode+'. Condividilo con i docenti autorizzati. Potrebbero dover attendere l’approvazione del referente.');
    }else say('Il codice viene assegnato dopo l’approvazione della scuola. Accedi con l’account referente per consultarne lo stato.');
  }
  function teachers(){
    say('Il docente crea un account, accede, apre Orario scuola e collega l’istituto tramite codice o ricerca. Se richiesto, il referente approva il collegamento. Poi seleziona il proprio nome e importa l’orario.');
  }
  async function supportApi(method,body){
    const response=await fetch('/.netlify/functions/support-cases',{
      method,headers:await headers(),credentials:'same-origin',cache:'no-store',
      ...(body?{body:JSON.stringify(body)}:{})
    });
    const data=await response.json().catch(()=>({}));
    if(!response.ok)throw new Error(data.error||'Supporto non disponibile.');
    return data;
  }
  async function askAI(question,diagnostic=null){
    const result=await api('POST',{question,history:diagnostic?[]:aiHistory,...(diagnostic?{diagnostic}:{})});
    aiHistory=[...aiHistory,{role:'user',content:question},{role:'assistant',content:result.answer}].slice(-6);
    say(result.answer);
  }
  async function explainDiagnosis(stats){
    say('Invio al servizio AI soltanto i conteggi della diagnosi e la richiesta di spiegazione. Nessun nome o file dell’orario.');
    await askAI('Spiega questi risultati della diagnosi e indicami come risolvere eventuali problemi.',stats);
  }
  async function diagnoseSchedule(){
    if(!window.OrarioSupport){say('Apri l’app con il tuo account per diagnosticare l’orario.');return}
    const d=await window.OrarioSupport.diagnose();
    actions.replaceChildren();
    if(!d.available){say(d.message);button('Segnala al supporto',()=>reportIssue('altro',{}));return}
    const s=d.plan.stats;
    say('Confronto con l’orario scuola versione '+d.version+'. Fasce attese '+s.expectedSlots+
      ', fasce mancanti '+s.missingSlots+', classi mancanti '+s.missingActivities+
      ', nomi in compresenza mancanti '+s.missingCoTeachers+', conflitti da verificare '+s.conflicts+
      '. Nella scuola risultano '+d.school.sharedClassSlots+' fasce con più docenti e '+d.school.multiClassSlots+' con più classi per docente.');
    if(s.changedSlots)button('Ripara il mio orario',async()=>{say(await window.OrarioSupport.repair());await diagnoseSchedule()});
    button('Chiedi spiegazione AI dei conteggi',()=>explainDiagnosis({
      expectedSlots:s.expectedSlots,missingSlots:s.missingSlots,missingActivities:s.missingActivities,
      missingCoTeachers:s.missingCoTeachers,missingSubjects:s.missingSubjects,missingSourceLines:s.missingSourceLines,
      conflicts:s.conflicts,changedSlots:s.changedSlots,invalidEntries:s.invalidEntries,
      sharedClassSlots:d.school.sharedClassSlots,multiClassSlots:d.school.multiClassSlots
    }));
    button('Ripristina copia locale',async()=>say(await window.OrarioSupport.restore()));
    if(session?.canManage)button('Rianalizza file scuola',upload);
    button('Segnala al supporto',()=>reportIssue('compresenze',s));
    button('Le mie segnalazioni',myCases);
  }
  async function myCases(){
    const data=await supportApi('GET');
    if(!data.items.length){say('Non hai ancora segnalazioni.');return}
    for(const c of data.items)say('Segnalazione '+c.id+' · '+(c.status==='resolved'?'risolta':'aperta')+
      '\n'+c.description+(c.reply?'\nRisposta: '+c.reply:''));
  }
  function reportIssue(category='altro',metrics={}){
    const box=make('form',{className:'od-report'});
    box.style.cssText='display:flex;flex-direction:column;gap:8px;background:white;padding:10px;border-radius:12px;margin:6px 0';
    const title=make('strong',{},'Segnalazione al supporto');
    const select=make('select');
    for(const [v,label] of [['compresenze','Compresenze'],['classi','Classi'],['ore','Ore'],['caricamento','Caricamento'],['altro','Altro']]){
      const opt=make('option',{value:v},label);select.append(opt);
    }
    select.value=category;
    const desc=make('textarea',{placeholder:'Descrivi il problema senza dati degli alunni o password.',maxLength:1000,required:true,rows:3});
    const notice=make('small',{},'Al supporto saranno inviati email account, codice scuola se associato, descrizione e conteggi della diagnosi.');
    const submit=make('button',{type:'submit'},'Invia segnalazione');
    const cancel=make('button',{type:'button'},'Annulla');cancel.onclick=()=>box.remove();
    box.append(title,select,desc,notice,submit,cancel);log.append(box);log.scrollTop=log.scrollHeight;
    box.onsubmit=async e=>{
      e.preventDefault();if(desc.value.trim().length<10){say('Aggiungi una descrizione di almeno 10 caratteri.');return}
      submit.disabled=true;
      try{
        const r=await supportApi('POST',{action:'create',category:select.value,description:desc.value,metrics});
        box.remove();say('Segnalazione inviata al supporto della piattaforma. Riferimento '+r.id+'.');
      }catch(error){say(error.message);submit.disabled=false}
    };
    desc.focus();
  }

  function sayOnceActive(){button('Guida collegamento',teachers)}
  function renderActions(){
    actions.replaceChildren();
    if(session?.canManage){
      button('Carica orario',upload);button('Codice scuola',code);
    }else if(session?.status==='pending'){
      button('Stato richiesta',()=>say('La richiesta per '+session.schoolName+' è in attesa di approvazione.'+(session.hasAttachment?' L’orario è già allegato.':'')));
      button('Allega orario',upload);
    }else if(session?.status==='active'){
      sayOnceActive();
    }else{
      button('Accredita scuola',accreditation);
    }
    if(session&&!onSchoolsPage)button('Diagnostica orario',diagnoseSchedule);
    if(session)button('Segnalazioni',myCases);
    button('Guida docenti',teachers);
  }
  async function open(){
    opened=true;panel.hidden=false;toggle.setAttribute('aria-expanded','true');
    if(!log.childElementCount)say('Ciao! Ti aiuto con accreditamento, orario e codice scuola.');
    await refresh();input.focus();
    if(session?.status==='pending')say('La richiesta per '+session.schoolName+' è in attesa di approvazione.');
    else if(session?.canManage)say('Sei collegato a '+session.schoolName+'. Puoi caricare l’orario o consultare il codice.');
  }
  function hide(){opened=false;panel.hidden=true;toggle.setAttribute('aria-expanded','false');toggle.focus()}
  toggle.onclick=()=>opened?hide():open();close.onclick=hide;
  window.addEventListener('orario-auth-ready',()=>{if(opened)refresh()});
  window.addEventListener('orario-login',()=>{if(opened)refresh()});
  window.addEventListener('orario-logout',()=>{session=null;aiHistory=[];renderActions()});
  form.onsubmit=async e=>{
    e.preventDefault();const q=input.value.trim();if(!q)return;
    input.value='';say(q,true);
    if(/compresenz|diagnos|ripar|non (?:mi |si )?(?:visualizz|ved|legg|caric|funzion)|manc(?:a|ano|anti)/i.test(q)){
      if(!session){say('Accedi per diagnosticare l’orario.');return}
      if(onSchoolsPage){say('Apri l’app con il tuo account per diagnosticare l’orario.');button('Apri app',()=>location.href='/');return}
      await diagnoseSchedule();return;
    }
    if(/codice/i.test(q)&&/caric|alleg|orario/i.test(q)){await refresh();code();actions.replaceChildren();if(session?.canManage||session?.status==='pending')button('Scegli orario',upload);button('Guida docenti',teachers);return}
    if(/codice/i.test(q)){await refresh();code();return}
    if(/caric|alleg|orario.*(file|questo)|questo.*orario/i.test(q)){say('Usa il pulsante per scegliere il file.');actions.replaceChildren();button('Scegli orario',upload);button('Guida docenti',teachers);return}
    if(/accredit|iscritt|registr/i.test(q)){if(session?.canManage){say('La scuola è già attiva.');code()}else if(session?.status==='pending')say('La richiesta è in attesa di approvazione. Puoi allegare l’orario con il pulsante.');else{say('Puoi richiedere l’accreditamento con il modulo.');actions.replaceChildren();button('Apri accreditamento',accreditation)}return}
    if(/docent|colleg/i.test(q)){teachers();return}
    if(!session){say('Per le domande personalizzate accedi al tuo account. Puoi comunque usare i pulsanti della guida.');return}
    send.disabled=true;
    try{await askAI(q)}
    catch(e){say(e.message)}
    finally{send.disabled=false;input.focus()}
  };
  if(new URLSearchParams(location.search).get('assistente')==='orario')open();
})();
