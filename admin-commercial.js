(function(){
 const el=id=>document.getElementById(id);
 const escapeText=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const labels={legacy:'Accredito preesistente',trial:'Prova gratuita',active:'Abbonamento attivo',quote:'Preventivo richiesto',expired:'Scaduto',suspended:'Sospeso',missing:'Scheda mancante',blocked:'Bloccato'};
 const date=v=>v?new Date(v).toLocaleDateString('it-IT',{timeZone:'Europe/Rome'}):'—';
 let items=[],plans={};
 async function refresh(){
  const msg=el('commercialMsg'),box=el('commercialList');msg.textContent='Caricamento…';
  try{
   const data=await api('/.netlify/functions/platform-commercial');items=data.items||[];plans=data.plans||{};
   const active=items.filter(x=>x.effectiveStatus==='active'),ordered=active.reduce((a,x)=>a+(Number(x.record.price)||0),0);
   msg.textContent=items.length+' schede · '+active.length+' abbonamenti attivi · '+ordered+' € valore annuo dei piani attivi';
   box.innerHTML=items.map(({code,name,record:r,effectiveStatus:s})=>`<article class="req">
    <strong>${escapeText(name)}</strong> <span class="pill">${escapeText(labels[s]||s)}</span>
    <p class="meta">Codice ${escapeText(code)} · Fine prova ${date(r.trialEndsAt)} · Scadenza abbonamento ${date(r.validUntil)}<br>
    Piano ${escapeText(plans[r.plan]?.label||'—')} · Ordine ${escapeText(r.orderReference||'—')} · Pagamento ${r.paymentStatus==='paid'?'registrato':r.paymentStatus==='ordered'?'ordine registrato':'non registrato'}
    ${r.quoteRequestedAt?'<br>Preventivo richiesto il '+date(r.quoteRequestedAt)+' · '+escapeText(plans[r.quotePlan]?.label||''):''}</p>
    ${s==='legacy'?`<div class="row"><button class="btn" data-action="enroll-trial" data-code="${escapeText(code)}">Assegna prova</button><button class="btn" data-action="enroll-quote" data-code="${escapeText(code)}">Gestisci con preventivo</button></div>`:`<div class="row"><select data-plan="${escapeText(code)}">${Object.entries(plans).map(([k,p])=>`<option value="${k}" ${k===(r.plan||r.quotePlan||'medium')?'selected':''}>${escapeText(p.label)} · ${p.price} €/anno</option>`).join('')}</select>
    <button class="btn" data-print="${escapeText(code)}">Stampa proposta</button>
    <button class="btn primary" data-activate="${escapeText(code)}">Attiva / rinnova ordine</button>
    <button class="btn" data-action="${s==='suspended'?'restore':'suspend'}" data-code="${escapeText(code)}">${s==='suspended'?'Ripristina':'Sospendi'}</button>
    ${r.status==='active'&&r.paymentStatus!=='paid'?`<button class="btn" data-action="payment-recorded" data-code="${escapeText(code)}">Registra pagamento</button>`:''}</div>
   </div>`}</article>`).join('')||'<p class="meta">Nessuna nuova licenza gestita. Le scuole precedenti restano invariate.</p>';
   box.querySelectorAll('[data-activate]').forEach(b=>b.onclick=async()=>{
    const code=b.dataset.activate,plan=[...box.querySelectorAll('[data-plan]')].find(x=>x.dataset.plan===code).value;
    const orderReference=prompt('Inserisci il riferimento dell’ordine formalizzato per attivare un anno di servizio.');
    if(!orderReference?.trim()||!confirm('Confermi l’attivazione del piano '+plans[plan].label+'?'))return;
    await action({action:'activate',code,plan,orderReference,paymentStatus:'ordered'});
   });
   box.querySelectorAll('[data-action]').forEach(b=>b.onclick=async()=>{
    if(confirm(b.dataset.action.startsWith('enroll-')?'Confermi il passaggio della scuola esistente alla gestione commerciale? Alla scadenza della prova, o fino all’ordine, l’accesso scuola sarà bloccato.':'Confermi questa operazione sulla licenza?'))await action({action:b.dataset.action,code:b.dataset.code});
   });
   box.querySelectorAll('[data-print]').forEach(b=>b.onclick=()=>{
    const code=b.dataset.print,item=items.find(x=>x.code===code),plan=[...box.querySelectorAll('[data-plan]')].find(x=>x.dataset.plan===code).value,p=plans[plan];
    const win=window.open('','_blank');if(!win){msg.textContent='Consenti le finestre popup per stampare.';return}
    win.document.write('<!doctype html><html lang="it"><meta charset="utf-8"><title>Proposta Orario Docente</title><body style="font:16px system-ui;max-width:700px;margin:50px auto"><h1>Orario Docente</h1><h2>Bozza di proposta economica</h2><p>Scuola '+escapeText(item.name)+'</p><p>Piano '+escapeText(p.label)+'</p><p>Canone annuale '+p.price+' € (regime IVA da indicare in offerta definitiva).</p><p>Orario scuola, docenti e alunni, importazione documenti e aggiornamenti.</p><p>Completare con dati fiscali del fornitore, condizioni e validità prima dell’invio.</p></body></html>');
    win.document.close();win.focus();win.print();
   });
  }catch(e){msg.textContent=e.message}
 }
 async function action(payload){
  const msg=el('commercialMsg');msg.textContent='Salvataggio…';
  try{const r=await api('/.netlify/functions/platform-commercial',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
   await refresh();if(r.emailSent===false)msg.textContent+=' · Email non inviata: '+r.emailError;
  }catch(e){msg.textContent=e.message}
 }
 window.commercialRefresh=refresh;
 document.getElementById('commercialRefresh').onclick=refresh;
})();
