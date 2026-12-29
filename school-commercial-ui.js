(function(){
 const card=document.getElementById('abbonamento'),status=document.getElementById('commercialSchoolStatus'),form=document.getElementById('commercialQuoteForm'),area=document.getElementById('schoolAccreditationArea');
 let generation=0,activeUser=null;
 const date=v=>v?new Date(v).toLocaleDateString('it-IT',{timeZone:'Europe/Rome'}):'';
 async function request(user,options={}){
  const token=await user.jwt();
  const r=await fetch('/.netlify/functions/school-commercial-status',{...options,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},cache:'no-store'});
  const data=await r.json();if(!r.ok)throw Error(data.error||'Servizio non disponibile');return data;
 }
 async function show(user){
  const id=++generation;activeUser=user;card.classList.add('hidden');form.classList.add('hidden');area.classList.remove('hidden');
  if(!user)return;
  try{
   const d=await request(user);if(id!==generation||!d.linked)return;
   card.classList.remove('hidden');area.classList.add('hidden');
   const texts={trial:'Prova gratuita fino al '+date(d.trialEndsAt),active:'Abbonamento attivo fino al '+date(d.validUntil),quote:'Preventivo richiesto. Attivazione in attesa dell’ordine.',expired:'Prova o abbonamento scaduto. Richiedi il rinnovo.',suspended:'Licenza sospesa. Contatta il gestore.',legacy:'Scuola già accreditata. Nessuna scadenza commerciale registrata.',missing:'Scheda commerciale da verificare.',blocked:'Licenza da verificare.'};
   status.textContent=d.schoolName+' · '+(texts[d.status]||'Stato da verificare');
   if(d.managed&&['admin','coordinator'].includes(d.role))form.classList.remove('hidden');
  }catch(e){if(id===generation){card.classList.remove('hidden');status.textContent='Impossibile verificare lo stato. Ricarica la pagina prima di inviare una nuova richiesta.';area.classList.add('hidden')}}
 }
 form.onsubmit=async e=>{
  e.preventDefault();if(!activeUser)return;const button=form.querySelector('button');button.disabled=true;
  try{await request(activeUser,{method:'POST',body:JSON.stringify({action:'request-quote',plan:document.getElementById('commercialQuotePlan').value})});status.textContent+=' · Richiesta di preventivo registrata.'}
  catch(err){status.textContent=err.message}finally{button.disabled=false}
 };
 if(window.netlifyIdentity){
  netlifyIdentity.on('init',show);netlifyIdentity.on('login',show);netlifyIdentity.on('logout',()=>show(null));
 }
})();
