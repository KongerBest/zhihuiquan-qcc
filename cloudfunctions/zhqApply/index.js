// Case revocation also removes the linked cloud copy in the same transaction.
'use strict'
const cloud=require('wx-server-sdk')
const crypto=require('crypto')
const {run}=require('./apply-service')
const notices=require('./review-notice')
const policy=notices.config(process.env)
cloud.init({env:cloud.DYNAMIC_CURRENT_ENV,throwOnNotFound:false})
const db=cloud.database({throwOnNotFound:false})
const collection='zhq_apply_v1'
const data=db.collection(collection)
function newID(type){
 if(type==='entry')return 'r_'+crypto.randomBytes(12).toString('hex')
 const chars='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
 return Array.from(crypto.randomBytes(12),v=>chars[v%32]).join('')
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
 async owned(owner,docType,offset,count){
  const result=await data.where({owner,docType}).field(docType==='event'?{registry:false}:docType==='jury'?{entries:false,panel:false,wait:false,audit:false,rubric:false}:{trail:false,files:false,changes:false,notice:false,returnFiles:false,flow:false}).orderBy('created','desc').orderBy('_id','asc').skip(offset).limit(count).get()
  return docType==='entry'?result.data.map(d=>({...d,flow:d.stepIndex||null})):result.data
 },
 async many(ids){
   const batch=await data.where({_id:db.command.in(ids)}).limit(ids.length).get()
   return batch.data
 },
 async add(id,doc){
  await data.add({data:{...doc,_id:id}})
 },
 atomic(work){return db.runTransaction(tx=>work({
   ...adapter(tx.collection(collection)),
   async clearCase(id){
    const ref=tx.collection('zhq_desk_v1').doc('c_'+id)
    const row=(await ref.get()).data
    if(row&&row.docType==='case'&&row.ref===id)await ref.remove()
   }
 }))}
}
exports.main=async input=>{
 try{
   const ctx=cloud.getWXContext()
   if(ctx.APPID!=='wx0000000000000000'||!ctx.OPENID)return {ok:false,message:'请使用当前小程序的微信身份'}
   const value=await run(store,ctx.OPENID,input,Date.now,newID,policy?policy.template:'')
   const status=await notices.deliver(store,policy,input,value,job=>cloud.openapi.subscribeMessage.send(job))
   if(status)value.delivery=status
   return {ok:true,value}
 }catch(err){
   if(err&&err.explain)return {ok:false,message:err.explain,unavailable:['manage','detail'].includes(input.op)&&['没有权限查看这份资料，或记录已不存在','活动码无效或活动已结束，请向老师核对'].includes(err.explain)}
   // No form fields, identifiers, invitation codes or full SDK messages in application logs.
   const code=String(err&&err.errCode||err&&err.code||'').slice(0,40)
   console.error('zhqApply operation failed',code)
   return {ok:false,message:'服务暂时不可用，请刷新核对记录后再试',code}
 }
}
