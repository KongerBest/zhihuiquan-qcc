'use strict'
// One QCC workspace per organization. Every query, including key lookups for attachments,
// must be constrained by organization and service before returning a document.
const {DatabaseSync}=require('node:sqlite')
const crypto=require('node:crypto')
const {promisify}=require('node:util')
const {check}=require('../miniprogram/lib/apply-model')
const scrypt=promisify(crypto.scrypt)
const token=()=>crypto.randomBytes(32).toString('base64url')
const hash=s=>crypto.createHash('sha256').update(s).digest('hex')
const id=()=>crypto.randomBytes(12).toString('hex')
const derive=(password,salt)=>scrypt(password,salt,32,{N:32768,r:8,p:1,maxmem:67108864})
async function credential(password){
 check(typeof password==='string'&&password.length>=8&&password.length<=120,'工作区密码请设为 8 至 120 位')
 const salt=crypto.randomBytes(16)
 return {salt,key:await derive(password,salt)}
}
async function verify(row,password){
 if(typeof password!=='string'||password.length>120||!row)return false
 return crypto.timingSafeEqual(await derive(password,row.salt),row.secret)
}
const getDB=filename=>{
 const db=new DatabaseSync(filename,{enableForeignKeyConstraints:true})
 db.exec("PRAGMA busy_timeout=5000;PRAGMA journal_mode=WAL;PRAGMA synchronous=FULL;PRAGMA foreign_keys=ON;PRAGMA trusted_schema=OFF")
 db.exec(`CREATE TABLE IF NOT EXISTS org (
   id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE, salt BLOB NOT NULL, secret BLOB NOT NULL, created INTEGER NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS docs (
   org TEXT NOT NULL REFERENCES org(id), bucket TEXT NOT NULL, key TEXT NOT NULL,
   owner TEXT NOT NULL, type TEXT NOT NULL, code TEXT NOT NULL, created INTEGER NOT NULL,
   json TEXT NOT NULL, PRIMARY KEY(org,bucket,key)
  ) STRICT;
  CREATE INDEX IF NOT EXISTS doc_list ON docs(org,bucket,owner,type,created DESC);
  CREATE TABLE IF NOT EXISTS invites (
   id TEXT PRIMARY KEY, org TEXT NOT NULL REFERENCES org(id), secret TEXT NOT NULL UNIQUE, kind TEXT NOT NULL,
   code TEXT NOT NULL, purpose TEXT NOT NULL, name TEXT NOT NULL, expires INTEGER NOT NULL,
   scene TEXT NOT NULL, joinAllowed INTEGER NOT NULL
  ) STRICT;
  CREATE INDEX IF NOT EXISTS invite_scope ON invites(org,kind,code,purpose);
  CREATE TABLE IF NOT EXISTS guests (
   secret TEXT PRIMARY KEY, invite TEXT NOT NULL REFERENCES invites(id) ON DELETE CASCADE,
   uid TEXT NOT NULL, seen INTEGER NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS audit (
   id INTEGER PRIMARY KEY AUTOINCREMENT, org TEXT NOT NULL REFERENCES org(id),
   at INTEGER NOT NULL, kind TEXT NOT NULL, operation TEXT NOT NULL, code TEXT NOT NULL, actor TEXT NOT NULL
  ) STRICT;
  CREATE INDEX IF NOT EXISTS audit_list ON audit(org,id DESC);
  PRAGMA user_version=1;`)
 return db
}
function store(db,org,bucket,onlyCode=''){
 const getStmt=db.prepare('SELECT json FROM docs WHERE org=? AND bucket=? AND key=?')
 const get=k=>{
  const row=getStmt.get(org,bucket,k)
  return row?JSON.parse(row.json):null
 }
 const save=(key,r,add)=>{
  const type=r.docType||(bucket==='room'&&r.host?'room':'part')
  const vals=[org,bucket,key,r.owner||r.host||'',type,r.code||'',r.created||0,JSON.stringify(r)]
  const q='INSERT INTO docs(org,bucket,key,owner,type,code,created,json) VALUES(?,?,?,?,?,?,?,?)'
  if(add)check(!get(key),'编号冲突，请重试')
  db.prepare(q+(add?'':' ON CONFLICT(org,bucket,key) DO UPDATE SET owner=excluded.owner,type=excluded.type,code=excluded.code,created=excluded.created,json=excluded.json')).run(...vals)
 }
 const list=(owner,type,offset=0,n=5000)=>{
  const args=[org,bucket,owner,type]
  if(onlyCode)args.push(onlyCode)
  const q='SELECT key,json FROM docs WHERE org=? AND bucket=? AND owner=? AND type=?'+(onlyCode?' AND code=?':'')+' ORDER BY created DESC, key LIMIT ? OFFSET ?'
  return db.prepare(q).all(...args,n,offset)
 }
 const adapter={
  get,put:(k,r)=>save(k,r,false),add:(k,r)=>save(k,r,true),
  many:ids=>ids.map(get).filter(Boolean),
  keys:(owner,type)=>list(owner,type).map(r=>r.key),
  owned:(owner,type,offset,n)=>list(owner,type,offset,n).map(r=>JSON.parse(r.json)),
  remove:k=>db.prepare('DELETE FROM docs WHERE org=? AND bucket=? AND key=?').run(org,bucket,k),
  // The HTTP dispatcher starts a transaction for the entire action, including the audit record.
  atomic:work=>work(adapter)
 }
 return adapter
}
function record(db,org,kind,operation,code='',actor='教师'){
 db.prepare('INSERT INTO audit(org,at,kind,operation,code,actor) VALUES(?,?,?,?,?,?)').run(org,Date.now(),kind,operation,code,actor)
}
async function transact(db,fn){
 db.exec('BEGIN IMMEDIATE')
 try{
  const value=await fn()
  db.exec('COMMIT')
  return value
 }catch(e){db.exec('ROLLBACK');throw e}
}
function queue(){
 let tail=Promise.resolve()
 return fn=>{
  const next=tail.then(fn)
  tail=next.catch(()=>{})
  return next
 }
}
module.exports={getDB,credential,verify,derive,id,token,hash,store,record,transact,queue}
