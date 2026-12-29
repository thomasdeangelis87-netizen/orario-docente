import test from 'node:test';
import assert from 'node:assert/strict';
import '../school-personal-sheet.js';
const {classKey,supplementPersonalClasses}=globalThis.OrarioPersonalSheet;
function sheet(name,teacher,subject,activity){
 const header=['','DOCENTE','MATERIA','LUNEDI','','MARTEDI','MERCOLEDI','GIOVEDI','VENERDI','SABATO'];
 const periods=['','','','1°','2°','1°','1°','1°','1°','1°'];
 const person=['',teacher,subject,'',activity];
 return {name,rows:[header,[],periods,person]};
}
const parsed={entries:[{teacher:'AMORELLI E.',activity:'5^ A ACC',subject:'MATEMATICA',day:0,period:2}],classCells:[{className:'5^ A ACC',teacher:'AMORELLI E.',subject:'MATEMATICA',day:0,period:2}],teachers:[{name:'AMORELLI E.'}]};
test('mantiene le due classi alla stessa ora',()=>{
 const result=supplementPersonalClasses([sheet('Foglio2','Amorelli Ernesto','A026','5°AT')],parsed);
 assert.equal(result.entries.length,2);
 assert.equal(result.entries[0].teacher,'Amorelli Ernesto');
 assert.equal(result.entries[1].activity,'5°AT');
 assert.equal(result.entries[1].subject,'MATEMATICA');
 assert.equal(result.entries[1].period,2);
 assert.equal(parsed.entries.length,1);
});
test('riconosce abbreviazioni comuni senza duplicare la stessa classe',()=>{
 assert.equal(classKey('3^ A S/V'),classKey('3°AS'));
 assert.equal(classKey('4^ A ENO'),classKey('4°AE'));
 assert.equal(supplementPersonalClasses([sheet('Foglio2','Amorelli Ernesto','A026','5^ A ACC')],parsed).entries.length,1);
});
test('importa sostegno da un foglio separato e lo associa alla classe',()=>{
 const result=supplementPersonalClasses([
  sheet('Foglio2','Amorelli Ernesto','A026','5^ A ACC'),
  sheet('sostegno','Rossi Maria','Sostegno','5°A ACC')
 ],parsed);
 assert.equal(result.entries.length,2);
 assert.equal(result.entries[1].teacher,'Rossi Maria');
 assert.equal(result.entries[1].subject,'Sostegno');
 assert.equal(result.entries[1].activity,'5^ A ACC');
 assert.deepEqual(result.blockingImportWarnings,[]);
});
test('non assegna un nome abbreviato quando ci sono due candidati',()=>{
 const result=supplementPersonalClasses([
  sheet('Foglio2','Amorelli Ernesto','A026','5°AT'),
  sheet('altro','Amorelli Enzo','A026','5°AT')
 ],parsed);
 assert.equal(result.entries[0].teacher,'AMORELLI E.');
 assert.match(result.blockingImportWarnings[0],/ambigui/);
});
test('segnala un foglio sostegno non riconosciuto',()=>{
 const result=supplementPersonalClasses([{name:'sostegno',rows:[['formato sconosciuto']]}],parsed);
 assert.match(result.blockingImportWarnings[0],/non è stato riconosciuto/);
});
test('riconosce matrici con intestazioni spostate e colonne riordinate',()=>{
 const make=(name,subject,reverse=false)=>{
  const classes=['1A','1B','2A','2B','3A'];
  if(reverse)classes.reverse();
  const rows=[[],[],['Giorno','Ora',...classes]];
  for(let d=0;d<3;d++)for(let p=1;p<=4;p++)rows.push([['LUNEDI','MARTEDI','MERCOLEDI'][d],p,...classes.map((_,i)=>subject?'MATEMATICA':['ROSSI M.','BIANCHI A.','VERDI P.','NERI L.','BLU G.'][i])]);
  return {name,rows};
 };
 const data=globalThis.OrarioPersonalSheet.flexibleClassSheets([make('docenti',false),make('materie',true,true)],'test.xlsx');
 assert.equal(data.entries.length,60);
 assert.equal(data.entries[0].subject,'MATEMATICA');
 assert.equal(data.entries[0].activity,'1A');
});
