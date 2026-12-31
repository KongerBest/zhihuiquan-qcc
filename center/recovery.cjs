'use strict'
// A new participant asks in person. Only the workspace owner can associate an
// unassigned guest with an existing record for this same event. No lookup by name.
const {randomInt}=require('node:crypto')
const S=require('./services.cjs'),DB=require('./db.cjs')
const {check}=require('../miniprogram/lib/apply-model')
function records(db,org,kind,code){
 const target=S.target(db,org,kind,code)
 const eligible=uid=>typeof uid==='string'&&/^member-[a-f0-9]{24}$/.test(uid)
 if(kind==='room')return target.members.filter(m=>eligible(m.uid)).map(m=>({id:m.id,uid:m.uid,label:[m.team,m.name].filter(Boolean).join(' · ')}))
 if(kind==='jury')return [...target.panel,...target.wait].filter(j=>eligible(j.uid)).map(j=>({id:j.id,uid:j.uid,label:j.name+' · '+(j.marks?'已入席':'等待入席')}))
 const rows=db.prepare("SELECT key,owner,json FROM docs WHERE org=? AND bucket='apply' AND code=? AND type='entry' ORDER BY created").all(org,code)
 const owners=new Map()
 for(const row of rows){
  if(!eligible(row.owner))continue
  const r=JSON.parse(row.json)
  let item=owners.get(row.owner)
  if(!item){item={id:row.key,uid:row.owner,titles:[]};owners.set(row.owner,item)}
  item.titles.push(r.form.team+'（'+r.form.leader+'）')
 }
 return [...owners.values()].map(x=>({id:x.id,uid:x.uid,label:x.titles.join('、')}))
}
function create(clock){
 const pending=new Map()
 function purge(){
  for(const [pin,p] of pending)if(clock()>=p.expires)pending.delete(pin)
 }
 function request(db,r,secret){
  const key=DB.hash(secret)
  const guest=db.prepare('SELECT uid FROM guests WHERE secret=? AND invite=?').get(key,r.id)
  check(guest&&!records(db,r.org,r.kind,r.code).some(t=>t.uid===guest.uid),'当前设备在本场已有身份，请直接进入。换人请使用另一台设备。')
  purge()
  for(const [pin,p] of pending)if(p.key===key&&p.invite===r.id)return {pin,expires:p.expires}
  check(pending.size<200,'等待找回的设备较多，请稍后重试')
  let pin=''
  do{pin=String(randomInt(10000000,100000000))}while(pending.has(pin))
  const expires=Math.min(clock()+300000,r.expires)
  pending.set(pin,{db,org:r.org,key,uid:guest.uid,invite:r.id,expires})
  return {pin,expires}
 }
 function assigned(db,r,uid){
  if(!uid)return false
  if(r.kind==='apply')return !!db.prepare("SELECT 1 FROM docs WHERE org=? AND bucket='apply' AND owner=? AND code=? AND type='entry' LIMIT 1").get(r.org,uid,r.code)
  return records(db,r.org,r.kind,r.code).some(t=>t.uid===uid)
 }
 function confirmed(db,r,secret){
  const guest=db.prepare('SELECT uid FROM guests WHERE secret=? AND invite=?').get(DB.hash(secret),r.id)
  check(guest&&assigned(db,r,guest.uid),'暂未完成，请老师在电脑的「邀请参与 → 找回记录」中核验。')
 }
 async function approve(who,body){
  const {db,org}=who
  const inv=db.prepare("SELECT * FROM invites WHERE org=? AND id=? AND purpose='phone' AND expires>?").get(org,body.id,clock())
  check(inv,'本场邀请已关闭，请重新邀请')
  const list=records(db,org,inv.kind,inv.code)
  if(body.op==='list')return list.map(({id,label})=>({id,label}))
  check(body.op==='confirm'&&body.checked===true,'请先当面核对身份')
  purge()
  const p=pending.get(body.pin)
  check(p&&p.db===db&&p.invite===inv.id&&p.org===org,'核验码已失效或不属于本场，请在新设备上重新取码')
  const old=list.find(x=>x.id===body.record)
  check(old&&old.label===body.label,'原记录已变化，请重新核对参与者')
  check(!list.some(t=>t.uid===p.uid),'新设备已参加本场，请使用没有本场记录的设备')
  await DB.transact(db,async()=>{
   db.prepare('DELETE FROM guests WHERE invite=? AND uid=?').run(inv.id,old.uid)
   const updated=db.prepare('UPDATE guests SET uid=?,seen=? WHERE invite=? AND secret=? AND uid=?').run(old.uid,clock(),inv.id,p.key,p.uid)
   check(updated.changes===1,'该设备已断开，请重新取码')
   DB.record(db,org,inv.kind,'recover',inv.code)
  })
  pending.delete(body.pin)
  return {ok:true}
 }
 return {request,confirmed,approve,purge,assigned}
}
module.exports={create}
