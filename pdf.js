import PDFDocument from 'pdfkit';
import {fileURLToPath} from 'node:url';
export function invoicePdf(s){return new Promise((resolve,reject)=>{
 try{
 const doc=new PDFDocument({size:'A4',margin:45,info:{Title:'Zkušební vyúčtování '+s.rental_id,Author:'Zapadlo Adam'}}),chunks=[];
 doc.on('data',x=>chunks.push(x));doc.on('end',()=>resolve(Buffer.concat(chunks)));doc.on('error',reject);doc.font(fileURLToPath(new URL('./static/DejaVuSans.ttf',import.meta.url)));
 const line=(t,size=11)=>doc.fontSize(size).text(t,{width:500}).moveDown(.65);
 line('Vyúčtování pronájmu vozidla',18);line('Modelová autopůjčovna – školní prototyp',10);doc.moveDown();
 for(const [k,v] of [['Dokument',s.id],['Pronájem',s.rental_id],['Zákazník',s.customer],['Vozidlo',s.vehicle],['Předání',s.hand_at],['Vrácení',s.returned_at]])line(k+': '+v);
 doc.moveDown();
 for(const [k,v] of [['Cena pronájmu',s.price_minor],['Přijatá kauce',s.deposit_minor],['Doplatek podle smlouvy',s.extra_minor],['Vratka kauce',s.refund_minor],['Další úhrada nad kauci',s.due_minor]])line(`${k}: ${(v/100).toLocaleString('cs-CZ',{minimumFractionDigits:2,maximumFractionDigits:2})} Kč`);
 line('Důvod doplatku: '+(s.reason||'Bez doplatku.'),10);line('Platební vypořádání ověřeno podle importovaných potvrzení.',10);line('Předání dokumentů zákazníkovi potvrzuje obsluha v aplikaci.',10);line('Vytvořeno: '+s.created_at,9);line('Jde o zkušební dokument, nikoli skutečnou fakturu.',9);doc.end();
 }catch(e){reject(e);}
});}
