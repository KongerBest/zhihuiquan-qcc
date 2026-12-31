'use strict'
// Opt-in only. Never accept a recipient, page, template mapping or message body
// from an RPC. Delivery failure cannot roll back an already completed review.
const M=require('./apply-model')
function config(env={}){
 if(env.ZHQ_REVIEW_NOTICES!=='on')return null
 const template=env.ZHQ_REVIEW_TEMPLATE
 if(typeof template!=='string'||!/^[a-zA-Z0-9_-]{24,128}$/.test(template))return null
 let fields
 try{fields=JSON.parse(env.ZHQ_REVIEW_FIELDS)}catch(e){return null}
 if(!fields||Array.isArray(fields)||typeof fields!=='object')return null
 const pairs=Object.entries(fields)
 const types={thing:['subject','result'],phrase:['result'],time:['reviewedAt']}
 if(!pairs.length||pairs.length>5||!pairs.some(x=>x[1]==='result'))return null
 for(const [key,value] of pairs){
  const match=/^(thing|phrase|time)[1-9]\d?$/.exec(key)
  if(!match||!types[match[1]].includes(value))return null
 }
 const stage=env.ZHQ_REVIEW_STAGE||'trial'
 return ['trial','developer','formal'].includes(stage)?{template,pairs,stage}:null
}
function message(r,policy){
 const values={subject:'QCC 课题申报',result:M.STATES[r.state],reviewedAt:M.dateTime(r.trail[r.trail.length-1].at)}
 const data={}
 for(const [key,field] of policy.pairs)data[key]={value:values[field]}
 return {touser:r.owner,templateId:policy.template,data,miniprogramState:policy.stage,
  page:'pages/apply/index?role=team&event='+r.code+'&id='+r.id}
}
async function deliver(store,policy,input,result,send){
 if(!policy||!['approve','return','batchReview'].includes(input.op))return
 const rows=input.op==='batchReview'?result.reviewed:[result.record]
 if(!Array.isArray(rows)||!rows.length||rows.length>10)return
 try{
  const jobs=await store.atomic(async db=>{
   const jobs=[]
   for(const row of rows){
    if(!row||!/^r_[a-f0-9]{24}$/.test(row.id))continue
    const r=await db.get(row.id)
    if(!r||r.id!==row.id||r.code!==row.code||r.docType!=='entry'||r.schema!==1||r.round!==row.round||r.state!==row.state||!['approved','returned'].includes(r.state))continue
    if(!r.notice||r.notice.template!==policy.template||r.notice.round!==r.round||!r.owner)continue
    jobs.push(message(r,policy))
    delete r.notice
    await db.put(r.id,r)
   }
   return jobs
  })
  if(!jobs.length)return
  const confirmed=await Promise.all(jobs.map(async job=>{
   try{const reply=await send(job);return !!reply&&reply.errCode===0}catch(e){return false}
  }))
  return {pending:jobs.length-confirmed.filter(Boolean).length,accepted:confirmed.filter(Boolean).length}
 }catch(e){return {unknown:true}}
}
module.exports={config,deliver}
