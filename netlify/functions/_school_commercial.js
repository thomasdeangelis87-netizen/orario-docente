export const TRIAL_DAYS=30;
export const PLANS=Object.freeze({
 small:{label:'Fino a 30 classi',price:199},
 medium:{label:'31–60 classi',price:349},
 large:{label:'Oltre 60 classi',price:549}
});
const DAY=86400000;
export const commercialKey=code=>'school-commercial/'+String(code||'').toUpperCase().replace(/[^A-Z0-9-]/g,'');
export const requestMode=value=>value==='quote'?'quote':'trial';
export function initialCommercial(code,mode,now=new Date()){
 const at=now.toISOString(),trial=requestMode(mode)==='trial';
 return {code,status:trial?'trial':'quote',requestedMode:requestMode(mode),createdAt:at,
  trialStartedAt:trial?at:null,trialEndsAt:trial?new Date(now.getTime()+TRIAL_DAYS*DAY).toISOString():null,
  plan:null,validUntil:null,orderReference:'',paymentStatus:'unrecorded',
  history:[{action:trial?'trial-started':'quote-requested',at,by:'platform-admin'}]};
}
export function effectiveStatus(record,now=new Date()){
 if(!record)return 'missing';
 if(record.status==='trial')return Number.isFinite(Date.parse(record.trialEndsAt))&&Date.parse(record.trialEndsAt)>now.getTime()?'trial':'expired';
 if(record.status==='active')return Number.isFinite(Date.parse(record.validUntil))&&Date.parse(record.validUntil)>now.getTime()?'active':'expired';
 return ['quote','suspended'].includes(record.status)?record.status:'blocked';
}
export const canUseCommercial=(school,record,now=new Date())=>!school?.commercialManaged||['trial','active'].includes(effectiveStatus(record,now));
export function changeCommercial(record,action,body={},now=new Date()){
 if(!record)return {status:404,error:'Scheda commerciale non trovata.'};
 const at=now.toISOString(),next={...record,history:[...(record.history||[])]};
 if(action==='activate'){
  if(!Object.hasOwn(PLANS,body.plan))return {status:400,error:'Seleziona un piano valido.'};
  const reference=String(body.orderReference||'').trim().slice(0,160);
  if(!reference)return {status:400,error:'Inserisci il riferimento dell’ordine formalizzato.'};
  const paymentStatus=body.paymentStatus==='paid'?'paid':'ordered';
  const previousEnd=Date.parse(record.validUntil);
  const end=new Date(record.status==='active'&&Number.isFinite(previousEnd)&&previousEnd>now.getTime()?previousEnd:now.getTime());end.setUTCFullYear(end.getUTCFullYear()+1);
  next.status='active';next.plan=body.plan;next.price=PLANS[body.plan].price;
  next.validFrom=at;next.validUntil=end.toISOString();next.orderReference=reference;next.paymentStatus=paymentStatus;
 }else if(action==='suspend'){
  next.status='suspended';
 }else if(action==='restore'){
  if(record.status!=='suspended')return {status:409,error:'La licenza non è sospesa.'};
  const prior=record.previousStatus;
  if(!['trial','active','quote'].includes(prior))return {status:409,error:'Nessuna licenza ripristinabile.'};
  next.status=prior;
 }else if(action==='payment-recorded'){
  if(record.status!=='active')return {status:409,error:'Nessun abbonamento attivo da aggiornare.'};
  next.paymentStatus='paid';
 }else return {status:400,error:'Azione non riconosciuta.'};
 if(action==='suspend'){if(record.status==='suspended')return {status:409,error:'Licenza già sospesa.'};next.previousStatus=record.status}
 if(action==='restore')delete next.previousStatus;
 next.history=[...next.history,{action,at,by:'platform-admin',...(action==='activate'?{plan:next.plan,orderReference:next.orderReference}:{})}].slice(-100);
 return {status:200,record:next};
}
