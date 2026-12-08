import {parse} from 'csv-parse/sync';
import {PNG} from 'pngjs';
import jpeg from 'jpeg-js';
export class RuleError extends Error {constructor(message,status=400){super(message);this.status=status;}}
export function check(ok,message,status=400){if(!ok)throw new RuleError(message,status);}
export function integer(x,name,min=0,max=100000000){check(Number.isSafeInteger(x)&&x>=min&&x<=max,`${name}: očekává se celé číslo ${min}–${max}.`);return x;}
export function iso(x){check(typeof x==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/.test(x)&&Number.isFinite(Date.parse(x)),'Neplatný čas ISO 8601 s pásmem.');const [y,m,d,h,mi,se]=x.slice(0,19).split(/[-T:]/).map(Number);check(m>=1&&m<=12&&d>=1&&d<=new Date(Date.UTC(y,m,0)).getUTCDate()&&h<24&&mi<60&&se<60,'Neplatné datum nebo čas.');return Date.parse(x);}
export const timestamp=t=>new Date(t*1000).toISOString();
export const CATEGORIES=['PREDNI','ZADNI','LEVA','PRAVA','PALUBNI'];
export function seed(now){return {version:1,clock_offset:0,vehicles:[['1HK 2401','Škoda Scala'],['2HK 0318','Škoda Fabia'],['3HK 5210','Toyota Corolla']].map(([plate,model],i)=>({id:`V00${i+1}`,plate,model,status:'DOSTUPNE',version:1,updated_at:timestamp(now),reason:'Zkušební technická kontrola'})),rentals:['Jan Novák','Eva Malá','Petr Dvořák'].map((customer,i)=>({id:`R-00${i+1}`,vehicle_id:`V00${i+1}`,customer,email:`zakaznik${i+1}@example.test`,planned_from:timestamp(now),planned_to:timestamp(now+86400),price_minor:200000,deposit_minor:500000,extra_minor:0,extra_reason:'',docs_verified:true,status:'POTVRZEN',hand:null,returned:null,payment_start:null,initial_ok_at:null,wait_since:null,escalate_at:null,settle_ack:false,availability_checked:false,data_version:1,import_version:0,invoice_id:null,closed_at:null,case:null,invoice_error:false})),payments:{},invoices:{},audit:[],faults:{import:false,invoice:false}};}
export function audit(s,actor,action,target,now,detail=''){s.audit.push({at:timestamp(now),actor,action,target,detail});}
export function rental(s,id){const r=s.rentals.find(r=>r.id===id);check(r,'Pronájem neexistuje.',404);return r;}
export function vehicle(s,id){const v=s.vehicles.find(v=>v.id===id);check(v,'Vozidlo neexistuje.',404);return v;}
export const amounts=r=>({refund_minor:Math.max(r.deposit_minor-r.extra_minor,0),due_minor:Math.max(r.extra_minor-r.deposit_minor,0)});
export function paymentsResult(s,r,final=false){
 if(s.faults.import)return {status:'IMPORT_ERROR',reasons:['Simulovaný výpadek zdroje plateb.']};
 const expected={NAJEM:r.price_minor,KAUCE:r.deposit_minor};if(final){const a=amounts(r);expected.VRATKA_KAUCE=a.refund_minor;expected.DOPLATEK=a.due_minor;}
 const reasons=[],waiting=[],matched=[];
 for(const [purpose,want] of Object.entries(expected)){
  const rows=Object.values(s.payments).filter(p=>p.rental_id===r.id&&p.purpose===purpose),confirmed=rows.filter(p=>p.status==='CONFIRMED');
  if(want===0){if(confirmed.length)reasons.push(`${purpose}: neočekávaný nenulový převod.`);continue;}
  if(confirmed.length>1){reasons.push(`${purpose}: více potvrzených transakcí.`);continue;}
  if(rows.some(p=>p.amount_minor!==want||p.currency!=='CZK'||p.status==='FAILED')){reasons.push(`${purpose}: nesprávná částka, měna nebo FAILED.`);continue;}
  if(confirmed.length===1)matched.push(confirmed[0].transaction_id);else waiting.push(`${purpose}: chybí potvrzení ${(want/100).toFixed(2)} Kč.`);
 }
 return {status:reasons.length?'NESHODA':waiting.length?'CEKA':'OK',reasons:[...reasons,...waiting],matched_ids:matched};
}
export function openCase(s,r,kind,reason,now,owner='obsluha'){
 const old=r.case;if(old?.status==='OTEVRENA'&&old.kind===kind){old.reason=reason;return;}
 r.case={kind,reason,status:'OTEVRENA',owner,note:old?.note||'',opened_at:timestamp(now)};audit(s,'systém','Otevřít výjimku',r.id,now,kind);
}
export function resolve(s,r,now){if(r.case?.status==='OTEVRENA'){r.case.status='VYRESENA';audit(s,'systém','Vyřešit výjimku',r.id,now);}}
export function evaluate(s,r,now){
 if(r.status==='POTVRZEN'&&r.payment_start!==null){
  if(r.initial_ok_at===null&&now>=r.payment_start+900){r.status='STORNO_K_VYROVNANI';openCase(s,r,'LHUTA','Uplynulo 15 minut bez ověřené ceny i kauce. Přijaté částky musí obsluha vyrovnat mimo modul.',now);audit(s,'systém','Uplynutí lhůty 15 min',r.id,now);return;}
  const result=paymentsResult(s,r);
  if(result.status==='OK'){r.initial_ok_at??=now;resolve(s,r,now);}else if(['NESHODA','IMPORT_ERROR'].includes(result.status))openCase(s,r,result.status,result.reasons.join(' '),now);
 }else if(r.status==='VRACEN'&&r.settle_ack){
  const result=paymentsResult(s,r,true);
  if(result.status==='OK'){r.wait_since=null;r.escalate_at=null;if(!r.invoice_error)resolve(s,r,now);}
  else{if(r.wait_since===null){r.wait_since=now;r.escalate_at=now+86400;}openCase(s,r,result.status,result.reasons.join(' '),now);if(now>=r.escalate_at){r.case.owner='vedouci';r.escalate_at=now+86400;audit(s,'systém','Eskalace po 24 h',r.id,now,'Odpovědnost převzal vedoucí; další připomínka za 24 h.');}}
 }
}
export function tick(s,now){for(const r of s.rentals)evaluate(s,r,now);}
export function importCsv(s,text,actor,now){
 check(!s.faults.import,'IMPORT_ERROR: zdroj plateb je nedostupný.',503);check(typeof text==='string'&&Buffer.byteLength(text)<2000000,'CSV je příliš velké nebo není text.');
 let records;try{records=parse(text,{delimiter:';',bom:true,skip_empty_lines:true,relax_column_count:true});}catch{throw new RuleError('CSV nelze přečíst. Zkontrolujte uvozovky a oddělovače.');}
 const headers=['transaction_id','rental_id','purpose','amount_minor','currency','status','paid_at'];check(JSON.stringify(records.shift())===JSON.stringify(headers),'CSV musí mít přesnou hlavičku: '+headers.join(';'));check(records.length<=5000,'CSV může mít nejvýše 5 000 řádků.');
 const result={imported:0,skipped:0,errors:[]},affected=new Set();
 records.forEach((cols,i)=>{try{
  check(cols.length===7,'Chybný počet sloupců.');const p=Object.fromEntries(headers.map((h,j)=>[h,cols[j].trim()]));
  check(/^[A-Za-z0-9_-]{1,80}$/.test(p.transaction_id),'Neplatné transaction_id.');const r=rental(s,p.rental_id);check(['NAJEM','KAUCE','VRATKA_KAUCE','DOPLATEK'].includes(p.purpose),'Neznámý účel.');
  check(/^\d+$/.test(p.amount_minor),'Částka musí být celé kladné haléře.');p.amount_minor=integer(Number(p.amount_minor),'Částka',1);check(p.currency==='CZK','Podporována pouze měna CZK.');check(['PENDING','CONFIRMED','FAILED'].includes(p.status),'Neznámý stav platby.');if(p.paid_at)iso(p.paid_at);check(p.status!=='CONFIRMED'||p.paid_at,'CONFIRMED vyžaduje paid_at.');
  const old=Object.hasOwn(s.payments,p.transaction_id)?s.payments[p.transaction_id]:null;
  if(old){check(['rental_id','purpose','amount_minor','currency'].every(k=>old[k]===p[k]),'Konflikt ID: částku, účel ani pronájem nelze přepsat.');if((old.status===p.status&&old.paid_at===p.paid_at)||(old.status==='CONFIRMED'&&p.status!=='CONFIRMED')){result.skipped++;return;}check(['PENDING','FAILED'].includes(old.status)&&p.status==='CONFIRMED','Nepovolená změna potvrzení nebo času platby.');}
  check(r.status!=='UKONCEN','Uzavřený pronájem nelze měnit novým importem. Opravu řeší vedoucí mimo modul.');p.imported_at=timestamp(now);Object.defineProperty(s.payments,p.transaction_id,{value:p,writable:true,enumerable:true,configurable:true});r.import_version++;affected.add(r.id);result.imported++;
 }catch(e){if(!(e instanceof RuleError))throw e;result.errors.push({line:i+2,reason:e.message});}});
 for(const id of affected)evaluate(s,rental(s,id),now);audit(s,actor,'Import CSV','platby',now,`${result.imported} uložených, ${result.skipped} přeskočených, ${result.errors.length} chybných.`);return result;
}
export function validateProtocol(p,oldKm=0){const km=integer(p.km,'Nájezd',oldKm,2000000),fuel=integer(p.fuel,'Palivo',0,100);iso(p.at);const description=String(p.description??'').trim();check(description.length>=1&&description.length<=2000,'Doplňte popis stavu (1–2 000 znaků).');return {km,fuel,at:p.at,description};}
export function decodePhoto(p){
 check([...CATEGORIES,'POSKOZENI'].includes(p.category),'Neznámá kategorie fotky.');check(typeof p.data==='string'&&p.data.length%4===0&&/^[A-Za-z0-9+/]*={0,2}$/.test(p.data),'Neplatná data fotografie.');const b=Buffer.from(p.data,'base64');check(b.length>0&&b.length<=5*1024*1024,'Fotografie musí mít nejvýše 5 MB.');let type;
 try{if(b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))){check(b.length>24,'Neúplný PNG.');check(b.readUInt32BE(16)*b.readUInt32BE(20)<=40000000,'Fotografie má příliš mnoho pixelů.');const im=PNG.sync.read(b,{checkCRC:true});check(im.width*im.height<=40000000,'Fotografie má příliš mnoho pixelů.');type='image/png';}
 else if(b[0]===255&&b[1]===216&&b[2]===255){jpeg.decode(b,{maxResolutionInMP:40,maxMemoryUsageInMB:256});type='image/jpeg';}else throw new RuleError('Povoleny pouze soubory PNG a JPEG.');}
 catch(e){if(e instanceof RuleError)throw e;throw new RuleError('Fotografii nelze přečíst.');}
 return {data:b.toString('base64'),type,name:String(p.name||'foto').slice(0,120),bytes:b.length};
}
