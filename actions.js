import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {USERS} from './storage.js';
import {check,integer,iso,timestamp,seed,audit,rental,vehicle,amounts,paymentsResult,openCase,resolve,evaluate,tick,importCsv,validateProtocol,decodePhoto,CATEGORIES,RuleError} from './domain.js';
export const STAFF=['PRACOVNIK','VEDOUCI'],FLEET=['SPRAVCE','VEDOUCI'];
const allowed=(u,roles)=>check(roles.includes(u.role),'Tuto akci vaše role nesmí provést.',403);
export const current=s=>Date.now()/1000+s.clock_offset;
export function publicState(s){const out=structuredClone(s);out.now=current(s);out.users=Object.entries(USERS).map(([login,u])=>({login,...u}));for(const r of out.rentals){r.amounts=amounts(r);r.initial_payments=paymentsResult(s,r);r.final_payments=paymentsResult(s,r,true);if(r.hand)for(const [k,p] of Object.entries(r.hand.photos)){delete p.data;p.url=`/api/photo/${r.id}/${k}`;}}for(const doc of Object.values(out.invoices))delete doc.pdf_base64;out.audit=out.audit.slice(-200);return out;}
export async function action(s,path,p,u,now,renderPdf){
 const actor=u.login,rid=p.rental_id;
 if(path==='/api/demo/reset'){allowed(u,['VEDOUCI']);for(const key of Object.keys(s))delete s[key];Object.assign(s,seed(Date.now()/1000));return {message:'Zkušební data byla obnovena.'};}
 if(path==='/api/demo/advance'){allowed(u,['VEDOUCI']);s.clock_offset+=integer(p.seconds,'Posun času',1,172800);tick(s,current(s));audit(s,actor,'Posun testovacích hodin','demo',current(s),String(p.seconds));return {message:'Zkušební čas byl posunut.'};}
 if(path==='/api/demo/fault'){allowed(u,['VEDOUCI']);check(['import','invoice'].includes(p.kind)&&typeof p.enabled==='boolean','Neplatná simulace.');s.faults[p.kind]=p.enabled;tick(s,now);audit(s,actor,'Nastavit simulaci',p.kind,now,String(p.enabled));return {message:'Nastavení simulace uloženo.'};}
 if(path==='/api/import'){allowed(u,STAFF);return importCsv(s,p.csv,actor,now);}
 if(path==='/api/vehicle'){
  allowed(u,FLEET);const v=vehicle(s,p.id);check(p.version===v.version,'Záznam mezitím změnil jiný uživatel. Načtěte aktuální verzi.',409);check(['DOSTUPNE','PRONAJATE','ODSTAVENE'].includes(p.status),'Neplatný stav auta.');const reason=String(p.reason||'').trim();check(reason.length>=1&&reason.length<=500,'Doplňte zdůvodnění kontroly.');
  if(rid){const r=rental(s,rid);check(r.vehicle_id===v.id,'Kontrola patří jinému vozu.');check(r.status==='VRACEN'&&r.settle_ack&&paymentsResult(s,r,true).status==='OK','Kontrolu pro uzavření potvrďte až po vrácení a ověřeném vypořádání.');check(['DOSTUPNE','ODSTAVENE'].includes(p.status),'Po vrácení vyberte dostupné nebo odstavené.');r.availability_checked=true;}
  Object.assign(v,{status:p.status,version:v.version+1,updated_at:timestamp(now),reason});audit(s,actor,'Uložit dostupnost',v.id,now,reason);return {message:'Dostupnost byla uložena.'};
 }
 const r=rental(s,rid);allowed(u,STAFF);
 if(path==='/api/start'){check(r.status==='POTVRZEN','Kontrolu nelze zahájit v tomto stavu.');if(r.payment_start===null){r.payment_start=now;audit(s,actor,'Zahájit kontrolu úhrady',rid,now);}evaluate(s,r,now);return {message:'Kontrola úhrady zahájena. Lhůta 15 minut se neopakuje.'};}
 if(path==='/api/hand/protocol'){check(r.status==='POTVRZEN','Předávací protokol už nelze měnit.');r.hand={...validateProtocol(p),photos:r.hand?.photos||{},author:actor};audit(s,actor,'Uložit předávací protokol',rid,now);return {message:'Protokol uložen; předání zatím nepotvrzeno.'};}
 if(path==='/api/photo'){check(r.status==='POTVRZEN'&&r.hand,'Nejdříve uložte rozpracovaný předávací protokol.');r.hand.photos[p.category]=decodePhoto(p);audit(s,actor,'Uložit fotografii',rid,now,p.category);return {message:'Fotografie uložena.'};}
 if(path==='/api/demo/photos'){
  check(r.status==='POTVRZEN'&&r.hand,'Nejdříve uložte rozpracovaný protokol.');for(const k of CATEGORIES){const b=readFileSync(fileURLToPath(new URL(`./samples/photos/${k}.png`,import.meta.url)));r.hand.photos[k]={data:b.toString('base64'),type:'image/png',name:k+'.png',bytes:b.length};}audit(s,actor,'Vložit označené testovací fotografie',rid,now);return {message:'Vloženo pět zřetelně označených testovacích snímků.'};
 }
 if(path==='/api/hand'){
  check(r.status==='POTVRZEN','Vůz nelze předat v tomto stavu.');check(r.payment_start!==null,'Nejdříve zahajte kontrolu úhrady.');check(r.docs_verified,'Doklady nejsou ověřené.');check(r.hand&&CATEGORIES.every(k=>r.hand.photos[k]),'Doplňte protokol a všech pět kategorií fotografií.');check(paymentsResult(s,r).status==='OK','Cena i kauce musí být potvrzené poskytovatelem.');check(vehicle(s,r.vehicle_id).status==='DOSTUPNE','Vozidlo není v evidenci dostupné.');check(!s.rentals.some(x=>x.id!==rid&&x.vehicle_id===r.vehicle_id&&x.status==='PREDAN'),'Vozidlo už má aktivní pronájem.');r.status='PREDAN';audit(s,actor,'Potvrdit fyzické předání',rid,now);return {message:'Vůz předán. Lze zaznamenat jeho vrácení.'};
 }
 if(path==='/api/return'){
  check(['PREDAN','VRACEN'].includes(r.status),'Vrácení nelze zapsat v tomto stavu.');check(!r.invoice_id&&!Object.values(s.payments).some(x=>x.rental_id===rid&&['VRATKA_KAUCE','DOPLATEK'].includes(x.purpose)&&x.status==='CONFIRMED'),'Po konečné platbě nebo PDF jsou podklady uzamčené. Opravu řeší vedoucí mimo modul.');const proto=validateProtocol(p,r.hand.km);check(iso(proto.at)>=iso(r.hand.at),'Vrácení nemůže předcházet předání.');const extra=integer(p.extra_minor,'Doplatek'),reason=String(p.extra_reason||'').trim();check(extra===0||(reason.length>=1&&reason.length<=1000),'Doplatek musí mít uvedený důvod.');Object.assign(r,{returned:{...proto,author:actor},extra_minor:extra,extra_reason:reason,status:'VRACEN',data_version:r.data_version+1,settle_ack:false,availability_checked:false,wait_since:null,escalate_at:null});audit(s,actor,'Uložit vrácení a přepočítat vypořádání',rid,now,JSON.stringify(amounts(r)));return {message:'Vrácení uloženo. Výpočet kauce byl aktualizován.'};
 }
 if(path==='/api/settle'){check(r.status==='VRACEN','Nejdříve zapište vrácení.');check(p.performed===true,'Potvrďte skutečné provedení vypořádání mimo aplikaci.');r.settle_ack=true;audit(s,actor,'Potvrdit provedení vypořádání',rid,now);evaluate(s,r,now);return {message:'Provedení zaznamenáno; o potvrzení rozhoduje import poskytovatele.'};}
 if(path==='/api/case'){check(r.case,'Pronájem nemá výjimku.');check(['obsluha','vedouci'].includes(p.owner),'Výjimku může převzít obsluha nebo vedoucí.');const note=String(p.note||'').trim();check(note.length>=1&&note.length<=2000,'Doplňte poznámku (1–2 000 znaků).');Object.assign(r.case,{note,owner:p.owner});audit(s,actor,'Změnit poznámku a odpovědnost',rid,now);return {message:'Poznámka a odpovědnost uloženy; stav platby se nezměnil.'};}
 if(path==='/api/invoice'){
  check(r.status==='VRACEN'&&r.settle_ack&&r.returned&&r.availability_checked,'Chybí vrácení, vypořádání nebo kontrola dostupnosti správce.');check(paymentsResult(s,r,true).status==='OK','Všechny konečné platby musí být potvrzené.');
  const fail=reason=>{r.invoice_error=true;openCase(s,r,'DOCUMENT_ERROR',reason,now);audit(s,actor,'Chyba vyúčtování',rid,now);return {error:'DOCUMENT_ERROR: vyúčtování nevzniklo, pronájem zůstává otevřený.'};};
  if(s.faults.invoice)return fail('Simulované selhání uložení PDF; opravte úložiště a opakujte.');
  const id=`INV-${rid}-v${r.data_version}`;
  if(!s.invoices[id]){const snap={id,rental_id:rid,customer:r.customer,vehicle:vehicle(s,r.vehicle_id).plate,hand_at:r.hand.at,returned_at:r.returned.at,price_minor:r.price_minor,deposit_minor:r.deposit_minor,extra_minor:r.extra_minor,reason:r.extra_reason,created_at:timestamp(now),delivered_at:null,...amounts(r)};
   try{snap.pdf_base64=(await renderPdf(snap)).toString('base64');}catch{return fail('Vyúčtování nelze vytvořit; zkontrolujte podklady a PDF knihovnu.');}s.invoices[id]=snap;audit(s,actor,'Vytvořit vyúčtování',rid,now,id);
  }
  r.invoice_id=id;r.invoice_error=false;resolve(s,r,now);return {message:'Vyúčtování připraveno k předání.',invoice_id:id};
 }
 if(path==='/api/close'){check(r.status==='VRACEN'&&r.invoice_id&&r.availability_checked&&paymentsResult(s,r,true).status==='OK','Pronájem není připravený k ukončení.');check(p.delivered===true,'Potvrďte fyzické předání vyúčtování a potvrzení zákazníkovi.');r.status='UKONCEN';r.closed_at=timestamp(now);s.invoices[r.invoice_id].delivered_at=timestamp(now);audit(s,actor,'Potvrdit předání dokumentů a ukončit',rid,now);return {message:'Pronájem ukončen po předání dokumentů zákazníkovi.'};}
 throw new RuleError('Akce neexistuje.',404);
}
