'use strict'
const assert=require('node:assert/strict')
const Notify=require('../cloudfunctions/zhqApply/review-notice')
const Client=require('../miniprogram/lib/review-reminder')
const {run}=require('../cloudfunctions/zhqApply/apply-service')
const D=require('../miniprogram/lib/apply-demo')
async function main(){
 const template='fictional_template_for_offline_unit_test'
 const settings={ZHQ_REVIEW_NOTICES:'on',ZHQ_REVIEW_TEMPLATE:template,ZHQ_REVIEW_FIELDS:'{"thing2":"subject","phrase4":"result","time5":"reviewedAt"}'}
 assert.equal(Notify.config({}),null)
 assert.equal(Notify.config({...settings,ZHQ_REVIEW_NOTICES:''}),null)
 assert.equal(Notify.config({...settings,ZHQ_REVIEW_STAGE:'online'}),null)
 assert.equal(Notify.config({...settings,ZHQ_REVIEW_FIELDS:'{"thing2":"reason"}'}),null)
 const policy=Notify.config(settings)
 assert.equal(policy.stage,'trial')
 const db=D.memory()
 const token=await D.seedData(db)
 const call=(p,op,q={},enabled=true)=>run(db,p,{op,code:token,...q},Date.now,D.makeId,enabled?template:'')
 const teacher=(op,q)=>call('teacher',op,q)
 const active=(await teacher('manage')).rows.filter(r=>r.state==='pending')
 const [a,b]=active.map(({id,version})=>({id,version}))
 const who=db.get(a.id).owner,other=db.get(b.id).owner
 const own=(q,p=who)=>call(p,'reviewNotice',{...a,template,accept:true,...q})
 assert.equal((await call(who,'detail',a,false)).notice,undefined)
 assert.equal((await teacher('detail',a)).notice,undefined)
 const seen=(await call(who,'detail',a)).notice
 assert.deepEqual(seen,{template,requested:false})
 await assert.rejects(call(who,'reviewNotice',{...a,template,accept:true},false))
 await assert.rejects(own({},other))
 await assert.rejects(own({template:'forged'}))
 const g=await own({openid:'fake',to:'fake',data:'fake'})
 assert(!JSON.stringify(g.record).includes(template))
 assert.equal(g.notice.requested,true)
 assert.equal(g.record.version,a.version)
 assert.equal((await own({accept:false})).notice.requested,false)
 await own({})
 const op={op:'batchReview',approve:false,note:'内部退回测试请补充原因',entries:[a,b]}
 const reply=await teacher(op.op,op)
 const sent=[]
 const sender=async job=>{sent.push(job);return {errCode:0}}
 assert.equal(await Notify.deliver(db,null,op,reply,sender),undefined)
 assert.deepEqual(await Notify.deliver(db,policy,op,reply,sender),{pending:0,accepted:1})
 await Notify.deliver(db,policy,op,reply,sender)
 assert.equal(sent.length,1)
 const j=sent[0]
 assert.equal(j.touser,who)
 assert.equal(j.templateId,template)
 assert.equal(j.data.phrase4.value,'待修改')
 assert(!JSON.stringify(j).includes(op.note))
 assert(!JSON.stringify(j).includes(active[0].team))
 assert(!JSON.stringify(j).includes('fake'))
 await assert.rejects(own({}))
 const r=(await call(who,'detail',a)).record
 const next=await call(who,'submit',{id:r.id,version:r.version,form:{...r.form,reason:'已根据反馈增加统计周期并说明原因'},consent:true,settingRev:1})
 assert.equal(next.notice.requested,false)
 const v={id:r.id,version:next.record.version}
 await own(v)
 const ack=await teacher('approve',v)
 const result=await Notify.deliver(db,policy,{op:'approve'},ack,()=>Promise.reject(Error('模拟失败')))
 assert.equal(result.pending,1)
 assert(Client.status({delivery:result}).includes('未确认'))
 assert.equal((await call(who,'detail',a)).record.state,'approved')
 for(const value of ['accept','reject','ban','filter','fail']){
  global.wx={requestSubscribeMessage:({tmplIds,success,fail})=>{
   assert.deepEqual(tmplIds,[template]);if(value==='fail')fail({});else success({[template]:value})
  }}
  assert.equal(await Client.optIn(template),value==='accept')
 }
 delete global.wx
 console.log('PASS consent, cancellation, default off, no recipient delegation, batch once, reapproval and simulated send failure. Network disabled')
}
main().catch(e=>{console.error(e.stack);process.exitCode=1})
