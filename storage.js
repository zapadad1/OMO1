import {DatabaseSync} from 'node:sqlite';
import {mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {randomBytes,pbkdf2Sync,createHash,timingSafeEqual} from 'node:crypto';
import {seed,check} from './domain.js';
export const USERS={obsluha:{name:'Pracovník autopůjčovny',role:'PRACOVNIK'},spravce:{name:'Správce vozového parku',role:'SPRAVCE'},vedouci:{name:'Vedoucí pobočky',role:'VEDOUCI'}};
const hash=t=>createHash('sha256').update(t).digest('hex');
export function storage(dir){
 mkdirSync(dir,{recursive:true});const db=new DatabaseSync(join(dir,'app.sqlite3'));db.exec('PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS store(id INTEGER PRIMARY KEY,value TEXT NOT NULL); CREATE TABLE IF NOT EXISTS users(login TEXT PRIMARY KEY,salt TEXT,hash TEXT); CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,login TEXT,expires REAL);');
 if(!db.prepare('SELECT 1 FROM store').get())db.prepare('INSERT INTO store VALUES(1,?)').run(JSON.stringify(seed(Date.now()/1000)));
 for(const name of Object.keys(USERS))if(!db.prepare('SELECT 1 FROM users WHERE login=?').get(name)){const salt=randomBytes(16).toString('hex');db.prepare('INSERT INTO users VALUES(?,?,?)').run(name,salt,pbkdf2Sync('demo123',Buffer.from(salt,'hex'),120000,32,'sha256').toString('hex'));}
 return {db,load:()=>JSON.parse(db.prepare('SELECT value FROM store WHERE id=1').get().value),save(s){s.version++;db.prepare('UPDATE store SET value=? WHERE id=1').run(JSON.stringify(s));},login(name,password){const row=db.prepare('SELECT salt,hash FROM users WHERE login=?').get(String(name));check(row&&timingSafeEqual(pbkdf2Sync(String(password),Buffer.from(row.salt,'hex'),120000,32,'sha256'),Buffer.from(row.hash,'hex')),'Nesprávný účet nebo heslo.',401);const token=randomBytes(32).toString('base64url');db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(hash(token),name,Date.now()/1000+28800);return token;},user(token){const row=db.prepare('SELECT login FROM sessions WHERE token=? AND expires>?').get(hash(token||''),Date.now()/1000);check(row,'Přihlaste se testovacím účtem.',401);return {login:row.login,...USERS[row.login]};},logout(token){db.prepare('DELETE FROM sessions WHERE token=?').run(hash(token||''));},close(){db.close();}};
}
