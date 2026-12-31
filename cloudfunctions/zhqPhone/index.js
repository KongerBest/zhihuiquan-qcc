'use strict'
const cloud=require('wx-server-sdk')
cloud.init({env:cloud.DYNAMIC_CURRENT_ENV,throwOnNotFound:false})
const db=cloud.database({throwOnNotFound:false}),table='zhq_desk_v1',col=db.collection(table)
function check(v,message){if(!v)throw {explain:message}}
const valid=id=>typeof id==='string'&&/^\d{13}-[a-f0-9]{40}$/.test(id)
const pin=id=>String(parseInt(id.slice(-8),16)%10000).padStart(4,'0')
async function run(user,input){
 const {action,id}=input
 if(action==='readCase'||action==='writeCase')return require('./case')(db,user,input,action==='writeCase')
 const now=Date.now()
 if(action==='devices'){
  const rows=(await col.where({type:'session',internal:1,user,expires:db.command.gt(now)}).limit(50).get()).data
  return rows.map(({id,since,expires})=>({id,pin:pin(id),since,expires})).sort((a,b)=>b.since-a.since)
 }
 if(action==='rooms'){
  const rows=(await db.collection('zhq_room_v2').where({host:user}).field({code:true,name:true,created:true}).orderBy('created','desc').limit(50).get()).data
  return rows.filter(r=>/^[A-Z2-9]{10}$/.test(r.code)).map(({code,name})=>({code,name,teacher:true}))
 }
 check(valid(id),'请在质慧圈网页重新获取登录码')
 const key='q_'+id,until=Number(id.slice(0,13))
 if(action==='revoke'){
  return db.runTransaction(async tx=>{
   const ref=tx.collection(table).doc(key),row=(await ref.get()).data
   check(row&&row.user===user,'会话已结束')
   await ref.set({data:{type:'ended',expires:Math.max(until,now)}})
   return true
  })
 }
 check(until>now&&until<=now+125000,'二维码已失效，请在电脑上刷新')
 if(action==='inspect'){
  check(!(await col.doc(key).get()).data,'此码已使用，请在电脑上刷新')
  return {pin:pin(id),until}
 }
 check(['approve','deny'].includes(action),'不支持该操作')
 const ok=action==='approve'
 // Unique insert consumes each challenge once, even across concurrent phones.
 try{await col.add({data:{_id:key,...(ok?{type:'session',internal:1,id,user,since:now,expires:now+8*3600000}:{type:'ended',expires:until})}})}
 catch(e){if((await col.doc(key).get()).data)throw {explain:'此码已使用，请刷新后重试'};throw e}
 // Tombstones survive the full challenge window. Cleanup only expired auth records.
 try{await col.where({type:db.command.in(['session','ended']),expires:db.command.lt(now-60000)}).remove()}catch{}
 return true
}
exports.main=async e=>{
 try{
  const {OPENID,APPID}=cloud.getWXContext()
  check(APPID==='wx0000000000000000'&&OPENID&&!e.httpMethod,'请通过质慧圈小程序操作')
  return {ok:true,value:await run(OPENID,e)}
 }catch(e){return {ok:false,message:e.explain||'微信会话服务暂不可用，请重试'}}
}
