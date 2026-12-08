// Lokální virtuální DOM, bez skutečného prohlížeče nebo přenosu do cloudu.
import {test,before,beforeEach,after} from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM,VirtualConsole} from 'jsdom';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createApp} from '../server.js';
const ROOT=dirname(dirname(fileURLToPath(import.meta.url))),dir=mkdtempSync(join(tmpdir(),'uhk-dom-'));let app,base,dom,w,cookie,issues;
before(async()=>{app=createApp({dataDir:dir});await new Promise(r=>app.server.listen(0,'127.0.0.1',r));base=`http://127.0.0.1:${app.server.address().port}`;});
async function wait(f){const stop=Date.now()+6000;while(!f()){if(Date.now()>stop)throw Error('DOM očekávání nesplněno: '+f.toString());await new Promise(r=>setTimeout(r,15));}}
async function request(path,data){const res=await fetch(base+'/api/'+path,{method:data?'POST':'GET',headers:{'Content-Type':'application/json','X-App-Request':'1',Cookie:cookie},body:data?JSON.stringify(data):undefined});if(res.headers.get('set-cookie'))cookie=res.headers.get('set-cookie').split(';')[0];return await res.json();}
const $=q=>w.document.querySelector(q);
function submit(id){$(id).dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));}
async function click(q,next){$(q).click();if(next)await wait(next);}
beforeEach(async()=>{
 cookie='';await request('login',{login:'vedouci',password:'demo123'});await request('demo/reset',{});cookie='';issues=[];
 const virtualConsole=new VirtualConsole();virtualConsole.on('jsdomError',e=>issues.push(e.message));dom=new JSDOM(readFileSync(join(ROOT,'static/index.html'),'utf8'),{url:base,runScripts:'outside-only',virtualConsole});w=dom.window;
 w.fetch=async(path,options={})=>{const res=await fetch(base+path,{...options,headers:{...options.headers,Cookie:cookie}});if(res.headers.get('set-cookie'))cookie=res.headers.get('set-cookie').split(';')[0];return res;};w.confirm=()=>true;
 w.eval(readFileSync(join(ROOT,'static/app.js'),'utf8'));await wait(()=>$('#login'));
});
after(async()=>{dom?.window.close();await app.close();rmSync(dir,{recursive:true,force:true});});
test('DOM 01 Prihlaseni a filtr pracuji, zadne chyby JavaScriptu',async()=>{submit('#login');await wait(()=>$('#search'));$('#search').value='R-002';$('#search').dispatchEvent(new w.Event('input'));assert.equal(w.document.querySelectorAll('#rental-table tbody tr').length,1);assert.match($('#rental-table').textContent,/Eva Malá/);assert.deepEqual(issues,[]);w.close();});
test('DOM 02 Opravneni spravce a prepinani obrazovek',async()=>{$('#login-name').value='spravce';submit('#login');await wait(()=>$('#search'));await click('[data-view="detail"]',()=>$('#page-error'));assert.equal($('#hand-form'),null);await click('[data-view="vehicles"]',()=>$('.vehicle-form'));assert.ok($('.vehicle-form'));assert.deepEqual(issues,[]);w.close();});
test('DOM 03 Klikaci logika happy path a validace, nejde o vizualni test prohlizece',async()=>{
 submit('#login');await wait(()=>$('#search'));await click('[data-open="R-001"]',()=>$('#hand-form'));
 await click('#start-payment',()=>$('#start-payment')?.textContent.includes('Znovu'));
 submit('#hand-form');await wait(()=>!$('#sample-photos').disabled);
 await click('#confirm-hand',()=>$('#page-error').textContent.includes('pět kategorií'));assert.match($('#page-error').textContent,/pět kategorií/);
 await click('#sample-photos',()=>w.document.querySelectorAll('.photo-grid img').length>=5);
 const upload=async file=>{const input=$('#csv-file'),text=readFileSync(join(ROOT,'samples',file),'utf8');Object.defineProperty(input,'files',{value:[{size:Buffer.byteLength(text),text:async()=>text}],configurable:true});submit('#import-form');await wait(()=>$('#toast').textContent.startsWith('Import:'));};
 await upload('01_cena_a_kauce.csv');await click('#confirm-hand',()=>$('#return-form'));
 $('#extra').value='-1';$('#extra-reason').value='Zachovat rozepsaný důvod';submit('#return-form');await wait(()=>$('#return-form .errorbox').textContent.includes('nezápornou'));assert.equal($('#extra-reason').value,'Zachovat rozepsaný důvod');
 $('#extra').value='700';$('#extra-reason').value='Palivo podle smlouvy';submit('#return-form');await wait(()=>$('#settle-form'));
 $('#settle-form input').checked=true;submit('#settle-form');await wait(()=>$('#toast').textContent.includes('Provedení zaznamenáno'));
 await upload('02_vratka_4300.csv');await click('[data-view="vehicles"]',()=>$('.vehicle-form'));$('.vehicle-form [name="confirm_return"]').checked=true;submit('.vehicle-form');await wait(()=>$('#toast').textContent.includes('Dostupnost byla uložena'));
 await click('[data-view="detail"]',()=>$('#create-invoice'));await click('#create-invoice',()=>$('#close-form'));assert.match(w.document.body.textContent,/4\s*300/);
 $('#close-form input').checked=true;submit('#close-form');await wait(()=>w.document.body.textContent.includes('Pronájem úspěšně ukončen'));const s=await request('state');assert.equal(s.rentals[0].status,'UKONCEN');assert.deepEqual(issues,[]);w.close();
});
