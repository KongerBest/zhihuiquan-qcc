// Local recovery only, keyed by the authenticated member and the server's round.
// No names, correct answers, requests or credentials are kept here.
const KEY='zhq-v3-class-drafts',LIMIT=24,DAY=86400000
function slot(r,kind,scope){
 if(!r||r.teacher||!r.me||!r.me.id||!r[kind])return null
 const part=r[kind],me=r.me
 if(kind==='exam'&&(!part.open||me.result)||kind==='task'&&me.work&&me.work.state!=='待修改')return null
 return {id:[scope,r.code,me.id,kind].join('/'),round:part.id,revision:kind==='task'&&me.work?me.work.n:0}
}
function valid(kind,value,r){
 if(kind==='task')return typeof value==='string'&&value.length<=1500&&!!value.trim()
 return Array.isArray(value)&&value.length===r.exam.items.length&&value.every((n,i)=>Number.isInteger(n)&&n>=-1&&n<r.exam.items[i].options.length)&&value.some(v=>v!==-1)
}
function read(){
 try{
  const a=wx.getStorageSync(KEY)
  if(!Array.isArray(a))return []
  const alive=a.filter(x=>x&&typeof x.id==='string'&&x.expires>Date.now()).slice(0,LIMIT)
  if(a.length!==alive.length)store(alive)
  return alive
 }catch{return []}
}
function store(a){
 try{
  if(!a.length)wx.removeStorageSync(KEY)
  else wx.setStorageSync(KEY,a)
  return true
 }catch{return false}
}
function save(r,kind,scope,value,now){
 const x=slot(r,kind,scope)
 if(!x)return false
 const a=read().filter(v=>v.id!==x.id)
 if(valid(kind,value,r)){
  const ttl=kind==='exam'?Math.min(3*3600000,r.exam.end-(now||r.now)):7*DAY
  if(!(ttl>0))return false
  a.unshift({...x,value,expires:Date.now()+ttl})
 }
 return store(a.slice(0,LIMIT))
}
function load(r,kind,scope){
 if(!r||r.teacher||!r.me)return null
 const x=slot(r,kind,scope)
 const id=[scope,r.code,r.me.id,kind].join('/')
 const a=read(),item=a.find(v=>v.id===id)
 if(!item)return null
 if(!x||x.round!==item.round||x.revision!==item.revision||!valid(kind,item.value,r)){
  store(a.filter(v=>v.id!==id));return null
 }
 return item.value
}
function clear(r,kind,scope){
 if(!r||r.teacher||!r.me)return false
 const id=[scope,r.code,r.me.id,kind].join('/')
 return store(read().filter(v=>v.id!==id))
}
module.exports={save,load,clear,slot}
