import http from 'node:http';
import {readFileSync,realpathSync,statSync} from 'node:fs';
import {resolve,dirname,join,extname,sep} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {storage} from './storage.js';
import {RuleError,check,tick,rental} from './domain.js';
import {current,publicState,action} from './actions.js';
import {invoicePdf} from './pdf.js';
const BASE=dirname(fileURLToPath(import.meta.url));
export function createApp({dataDir=process.env.APP_DATA_DIR||join(BASE,'.data'),renderPdf=invoicePdf}={}){
 const store=storage(dataDir);let chain=Promise.resolve();
 // All read-modify-write operations, including async PDF generation, are serialized.
 const locked=fn=>{const job=chain.then(fn);chain=job.catch(()=>{});return job;};
 const send=(res,status,data,type='application/json; charset=utf-8',headers={})=>{const raw=Buffer.isBuffer(data)?data:Buffer.from(JSON.stringify(data));res.writeHead(status,{'Content-Type':type,'Content-Length':raw.length,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers});res.end(raw);};
 const cookie=req=>{const match=String(req.headers.cookie||'').match(/(?:^|;\s*)session=([^;]+)/);return match?.[1]||'';};
 async function body(req){const chunks=[];let n=0;for await(const b of req){n+=b.length;check(n<=8*1024*1024,'Požadavek přesahuje 8 MB.',413);chunks.push(b);}check(n>0,'Prázdný požadavek.');let p;try{p=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{throw new RuleError('Neplatný JSON.');}check(p&&typeof p==='object'&&!Array.isArray(p),'Očekává se objekt.');return p;}
 const server=http.createServer(async(req,res)=>{try{
  const path=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  if(req.method==='GET'){
   if(path==='/api/me')return send(res,200,store.user(cookie(req)));
   if(path.startsWith('/api/')){store.user(cookie(req));return await locked(()=>{const s=store.load(),before=JSON.stringify(s);tick(s,current(s));if(JSON.stringify(s)!==before)store.save(s);
    if(path==='/api/state')return send(res,200,publicState(s));
    if(path.startsWith('/api/photo/')){const bits=path.split('/');check(bits.length===5,'Neplatná cesta.',404);const p=rental(s,bits[3]).hand?.photos[bits[4]];check(p,'Fotografie nenalezena.',404);return send(res,200,Buffer.from(p.data,'base64'),p.type);}
    if(path.startsWith('/api/invoices/')){const id=path.split('/').at(-1).replace(/\.pdf$/,'');const doc=s.invoices[id];check(doc?.pdf_base64,'Vyúčtování neexistuje.',404);return send(res,200,Buffer.from(doc.pdf_base64,'base64'),'application/pdf',{'Content-Disposition':`inline; filename="${id}.pdf"`});}
    throw new RuleError('Rozhraní neexistuje.',404);
   });}
   let file;if(['/', '/index.html'].includes(path))file=join(BASE,'static/index.html');else if(path.startsWith('/static/')||path.startsWith('/samples/'))file=resolve(BASE,'.'+path);else throw new RuleError('Soubor neexistuje.',404);
   try{file=realpathSync(file);}catch{throw new RuleError('Soubor neexistuje.',404);}check(['static','samples'].some(root=>file.startsWith(join(BASE,root)+sep))&&statSync(file).isFile(),'Soubor neexistuje.',404);
   const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.csv':'text/csv; charset=utf-8','.ttf':'font/ttf','.txt':'text/plain; charset=utf-8'};return send(res,200,readFileSync(file),types[extname(file)]||'application/octet-stream');
  }
  check(req.method==='POST','Nepodporovaná metoda.',405);check(req.headers['x-app-request']==='1','Chybí hlavička aplikace.',403);
  if(req.headers.origin)check(new URL(req.headers.origin).host===req.headers.host,'Nepovolený původ požadavku.',403);const p=await body(req);
  if(path==='/api/login'){const name=String(p.login||'');const token=store.login(name,String(p.password||''));return send(res,200,store.user(token),'application/json; charset=utf-8',{'Set-Cookie':`session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800`});}
  const u=store.user(cookie(req));if(path==='/api/logout'){store.logout(cookie(req));return send(res,200,{ok:true},undefined,{'Set-Cookie':'session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'});}
  return await locked(async()=>{const s=store.load(),now=current(s);tick(s,now);store.save(s);const result=await action(s,path,p,u,now,renderPdf);store.save(s);send(res,200,result);});
 }catch(e){if(!res.headersSent)send(res,e instanceof RuleError?e.status:500,{error:e instanceof RuleError?e.message:'Chyba serveru. Zkontrolujte terminál.'});if(!(e instanceof RuleError))console.error(e);}});
 const timer=setInterval(()=>locked(()=>{const s=store.load(),before=JSON.stringify(s);tick(s,current(s));if(JSON.stringify(s)!==before)store.save(s);}).catch(console.error),1000);timer.unref();
 return {server,store,async close(){clearInterval(timer);await new Promise(r=>server.close(r));await chain;store.close();}};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){const args=process.argv.slice(2),pick=(k,f)=>args.includes(k)?args[args.indexOf(k)+1]:f;const port=Number(pick('--port',process.env.PORT||8000)),host=pick('--host',process.env.HOST||'127.0.0.1');check(Number.isInteger(port)&&port>=0&&port<=65535,'Neplatný port.');const app=createApp();app.server.listen(port,host,()=>console.log(`Autopůjčovna: http://${host}:${app.server.address().port} | vedouci / demo123`));for(const sig of ['SIGINT','SIGTERM'])process.on(sig,async()=>{await app.close();process.exit(0);});}
