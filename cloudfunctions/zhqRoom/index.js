// WeChat cloud function for 质慧圈. Only this collection is used.
'use strict'
const cloud=require('wx-server-sdk')
const crypto=require('crypto')
const {run}=require('./room-service')
cloud.init({env:cloud.DYNAMIC_CURRENT_ENV,throwOnNotFound:false})
const db=cloud.database({throwOnNotFound:false})
const collection='zhq_room_v2'
const data=db.collection(collection)
function newID(){
 const chars='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
 return Array.from(crypto.randomBytes(10),v=>chars[v%32]).join('')
}
function adapter(table){
 return {
  async get(id){
   const {data:doc}=await table.doc(id).get()
   return doc||null
  },
  async remove(id){await table.doc(id).remove()},
  async put(id,body){
   const patch=Object.assign({},body)
   delete patch._id
   await table.doc(id).set({data:patch})
  }
 }
}
const store={
 ...adapter(data),
 async add(id,doc){
  await data.add({data:{...doc,_id:id}})
 },
 atomic(work){return db.runTransaction(tx=>work(adapter(tx.collection(collection))))}
}
exports.main=async input=>{
 try{
   const ctx=cloud.getWXContext()
   if(ctx.APPID!=='wx0000000000000000'||!ctx.OPENID)return {ok:false,message:'请使用当前小程序的微信身份'}
   const value=await run(store,ctx.OPENID,input,Date.now,newID)
   return {ok:true,value}
 }catch(err){
   if(err&&err.explain)return {ok:false,message:err.explain}
   // No form fields, identifiers, invitation codes or full SDK messages in application logs.
   const code=String(err&&err.errCode||err&&err.code||'').slice(0,40)
   console.error('zhqRoom operation failed',code)
   const retryable=/transaction (?:write )?conflict|write conflict|transaction_conflict/i.test(String(err.message||''))
   return {ok:false,message:retryable?'同一时间交件较多，请刷新核对后重试':'服务暂时不可用，请刷新核对记录后再试',retryable,code}
 }
}
