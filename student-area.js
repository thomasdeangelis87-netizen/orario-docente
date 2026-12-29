(() => {
 const $=id=>document.getElementById(id);
 const days=['Lunedì','Martedì','Mercoledì','Giovedì','Venerdì','Sabato'];
 let signup=false,userId='',enrollment=null,classes=[],teachers=[],mode='mine',sequence=0,recovery=false;
 function status(message='',error=false){$('studentStatus').textContent=message;$('studentStatus').classList.toggle('error',error)}
 function panel(id){for(const p of ['studentAuth','studentSetup','studentDashboard'])$(p).hidden=p!==id;$('studentLogout').hidden=!userId}
 function authMode(value){
  signup=value;$('nameField').hidden=!value;$('studentName').required=value;
  $('studentPassword').autocomplete=value?'new-password':'current-password';
  $('authSubmit').textContent=value?'Crea account':'Accedi';
  $('showLogin').setAttribute('aria-pressed',String(!value));
  $('showSignup').setAttribute('aria-pressed',String(value));status();
 }
 async function api(body=null,query=''){
  const cookie=document.cookie.split(';').map(x=>x.trim()).find(x=>x.startsWith('nf_jwt='));
  const headers={};
  if(cookie){try{headers['X-Orario-Identity']=decodeURIComponent(cookie.slice(7))}catch{headers['X-Orario-Identity']=cookie.slice(7)}}
  if(body)headers['Content-Type']='application/json';
  const response=await fetch('/.netlify/functions/student-schedule'+query,{method:body?'POST':'GET',headers,credentials:'omit',cache:'no-store',...(body?{body:JSON.stringify(body)}:{})});
  const data=await response.json();
  if(!response.ok)throw new Error(data.error||'Servizio non disponibile.');
  return data;
 }
 function options(el,items,placeholder=''){
  el.replaceChildren();
  if(placeholder){const o=new Option(placeholder,'');el.add(o)}
  for(const name of items)el.add(new Option(name,name));
 }
 async function run(button,fn){
  if(button)button.disabled=true;status();
  try{await fn()}catch(e){status(e.message||'Operazione non riuscita.',true)}
  finally{if(button)button.disabled=false}
 }
 function renderGrid(data){
  const grid=$('scheduleGrid');grid.replaceChildren();
  for(let d=0;d<6;d++){
   const col=document.createElement('section');col.className='day';
   const title=document.createElement('h2');title.textContent=days[d];col.append(title);
   const rows=data.rows.filter(r=>r.day===d);
   if(!rows.length){const empty=document.createElement('div');empty.className='lesson';empty.textContent='Nessuna lezione';col.append(empty)}
   for(const r of rows){
    const lesson=document.createElement('div');lesson.className='lesson';
    const title=document.createElement('strong');title.textContent=r.period+'ª ora · '+(r.subject||'Lezione');lesson.append(title);
    for(const text of [r.time,mode==='teacher'?r.className:r.teacher])if(text){const small=document.createElement('small');small.textContent=text;lesson.append(small)}
    col.append(lesson);
   }
   grid.append(col);
  }
  $('scheduleMeta').textContent='Versione '+data.version+(data.validFrom?' · In vigore dal '+data.validFrom:'');
 }
 async function browse(next=mode){
  mode=next;
  const serial=++sequence;
  for(const [id,m] of [['myClassTab','mine'],['otherClassTab','class'],['teacherTab','teacher']])$(id).setAttribute('aria-pressed',String(mode===m));
  $('browseField').hidden=mode==='mine';
  if(mode!=='mine')options($('browseSelect'),mode==='class'?classes:teachers);
  await loadSchedule(serial);
 }
 async function loadSchedule(serial=++sequence){
  const kind=mode==='teacher'?'teacher':'class';
  const name=mode==='mine'?enrollment.className:$('browseSelect').value;
  if(!name){$('scheduleGrid').replaceChildren();status('Nessun orario disponibile.');return}
  const data=await api(null,'?'+new URLSearchParams({kind,name}));
  if(serial!==sequence||!userId)return;
  enrollment=data.enrollment;classes=data.classes;teachers=data.teachers;
  $('schoolName').textContent=enrollment.school;
  $('dashboardTitle').textContent='La mia classe · '+enrollment.className;
  renderGrid(data.schedule);panel('studentDashboard');
 }
 async function refresh(){
  const data=await api();
  if(!userId)return;
  if(!data.enrollment){enrollment=null;panel('studentSetup');return}
  enrollment=data.enrollment;classes=data.classes;teachers=data.teachers;panel('studentDashboard');
  $('schoolName').textContent=enrollment.school;$('dashboardTitle').textContent='La mia classe · '+enrollment.className;
  if(!classes.includes(enrollment.className)){panel('studentSetup');status('La classe non è più presente. Seleziona quella aggiornata.',true);return}
  await browse('mine');
 }
 async function accept(user){
  if(recovery && user?.id)return;
  if(!user?.id){userId='';enrollment=null;classes=[];teachers=[];++sequence;panel('studentAuth');return}
  if(userId===user.id)return;
  userId=user.id;
  await run(null,refresh);
 }
 $('showLogin').onclick=()=>authMode(false);
 $('showSignup').onclick=()=>authMode(true);
 $('studentAuthForm').onsubmit=e=>{
  e.preventDefault();run($('authSubmit'),async()=>{
   if(!window.OrarioIdentity)throw new Error('Accesso in preparazione. Riprova.');
   const email=$('studentEmail').value.trim(),password=$('studentPassword').value;
   if(signup){
    const result=await window.OrarioIdentity.signup(email,password,{full_name:$('studentName').value.trim()});
    $('studentPassword').value='';
    if(!result.confirmedAt){status('Controlla la tua email e conferma l’account. Poi torna in Area alunni per accedere.');return}
    const user=await window.OrarioIdentity.login(email,password);await accept(user||await window.OrarioIdentity.getUser());
   }else{const user=await window.OrarioIdentity.login(email,password);await accept(user||await window.OrarioIdentity.getUser())}
   $('studentPassword').value='';
  });
 };
 $('recover').onclick=()=>run($('recover'),async()=>{
  const email=$('studentEmail').value.trim();if(!email)throw new Error('Inserisci prima la tua email.');
  await window.OrarioIdentity.requestPasswordRecovery(email);status('Controlla la tua email per il recupero della password.');
 });
 $('lookupForm').onsubmit=e=>{
  e.preventDefault();run(e.submitter,async()=>{
   const code=$('schoolCode').value.trim().toUpperCase();
   $('enrollForm').hidden=true;
   const data=await api({action:'classes',code});
   if(!data.classes.length)throw new Error('Nessuna classe riconosciuta nell’orario pubblicato.');
   options($('classSelect'),data.classes,'Scegli una classe');
   $('enrollForm').hidden=false;status('Scuola trovata · '+data.school);
  });
 };
 $('schoolCode').oninput=()=>{$('enrollForm').hidden=true};
 $('enrollForm').onsubmit=e=>{
  e.preventDefault();run(e.submitter,async()=>{
   await api({action:'enroll',code:$('schoolCode').value.trim(),className:$('classSelect').value});
   await refresh();status('Classe salvata.');
  });
 };
 $('changeClass').onclick=()=>{panel('studentSetup');$('schoolCode').value=enrollment?.code||'';$('enrollForm').hidden=true;status()};
 $('myClassTab').onclick=()=>run(null,()=>browse('mine'));
 $('otherClassTab').onclick=()=>run(null,()=>browse('class'));
 $('teacherTab').onclick=()=>run(null,()=>browse('teacher'));
 $('browseSelect').onchange=()=>run(null,()=>loadSchedule());
 $('studentLogout').onclick=()=>run($('studentLogout'),async()=>{await window.OrarioIdentity.logout();await accept(null);authMode(false)});
 window.addEventListener('orario-auth-ready',e=>accept(e.detail));
 window.addEventListener('orario-login',e=>accept(e.detail));
 window.addEventListener('orario-logout',()=>accept(null));
 window.addEventListener('orario-auth-error',e=>{panel('studentAuth');status(e.detail||'Accesso non disponibile.',true)});
 window.addEventListener('orario-confirmation',()=>status('Email confermata. Accedi per scegliere la classe.'));
 window.addEventListener('orario-recovery',()=>{
  recovery=true;panel('studentAuth');
  $('studentAuthForm').onsubmit=e=>{e.preventDefault();run($('authSubmit'),async()=>{
   await window.OrarioIdentity.updateUser({password:$('studentPassword').value});
   recovery=false;await window.OrarioIdentity.logout();location.replace('/alunni.html');
  })};
  $('nameField').hidden=true;$('studentName').required=false;$('studentEmail').required=false;
  $('studentEmail').hidden=true;$('studentPassword').autocomplete='new-password';
  $('authSubmit').textContent='Salva nuova password';status('Imposta una nuova password.');
 });
 authMode(false);
})();
