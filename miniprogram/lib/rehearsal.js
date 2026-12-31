// The guided lesson owns a separate in-memory store. It has no network or storage adapter.
const D=require('./apply-demo'),M=require('./apply-model'),Service=require('./apply-service'),P=require('./pathway')
const A=require('./apply'),{registration}=require('./registration')
 const labels=['小组申报','讲师退回','补正重交','通过立项','项目辅导']
 const tips=[
  ['组长','先提交一份申报','选题理由只有感受，没有基准数据。先交给讲师审阅。'],
  ['讲师','说清楚需要补什么','检查选题理由，写明统计周期、样本量和现状值，再退回小组。'],
  ['组长','在原单补充依据','点「填入示例数据」，核对修改后的理由，再次提交。'],
  ['讲师','比较两版，确认立项','核对退回意见是否落实。通过后，系统为原申报分配立项编号。'],
  ['组长','提交第一步证据','立项后可以逐步交件。先提交选题依据，再听讲师的建议。'],
  ['讲师','给出第一次辅导意见','看完小组证据，为下一步现状调查指定取数方法。'],
  ['完成','已进入「现状调查」','两次提交保留在同一份申报中。可以下载登记表、审核台账和辅导记录。']
 ]
 const original='近期发现漏装现象，返工影响交付，希望通过小组活动降低漏装率。'
 const evidence='近四周抽检 1,200 件，其中 24 件漏装，漏装率为 2.00%。统一按同一装配工位的首检结果统计，每件只计一次。'
 const backNote='请补充统计周期、抽检数量和漏装件数，说明目前的漏装率和计算口径。'
 const follow='统计范围和计算口径已明确。下一步请按班次、工位分层，找出漏装集中的环节。'

const actions=['submit','return','revise','approve','hand','pass']
const buttons=['提交申报','退回小组补正','重新提交','通过立项','提交本步证据','通过本步，7 天后复核']
const downloads=['小组登记表','申报台账','全程辅导']
function create(){
 const store=D.memory()
 const sample={...D.sampleForm(0),title:'降低装配工位漏装率',reason:original,team:'晨光圈',track:'班组长'}
 let step=0,event,doc=null,flow=null
 const call=(actor,op,fields={})=>Service.run(store,actor,{op,code:event&&event.code,...fields},Date.now,D.makeId)

 function snapshot(){
  const value=step===1?backNote:step===2||step===4?doc.form.reason:step===5?follow:''
  return {event,doc,flow,step,sample,op:actions[step]||'',btn:buttons[step]||'',tip:tips[step],value}
 }
 async function begin(){
  event=(await call('trainer','create',{settings:{...D.sampleSettings(),name:'春季 QCC 改善提案征集',prefix:'QC-'+M.day().slice(0,4),targets:'装配一部 1'}})).event
  return snapshot()
 }
 async function move(op,input){
  M.check(!!event&&step<actions.length&&op===actions[step],'请跟随当前步骤演练')
  const text=M.txt(input)
  const ref=doc?{id:doc.id,version:doc.version}:{}
  if(op==='submit'||op==='revise'){
   if(step===2&&(!text||text===doc.form.reason))throw Error('请修改选题理由，或点「填入示例数据」。')
   await call('student','submit',{...ref,settingRev:event.settingRev,consent:true,form:step===0?sample:{...doc.form,reason:text}})
  }
  if(op==='return'||op==='approve')await call('trainer',op,{...ref,note:op==='return'?text:'已核对统计范围、样本量与现状值，同意立项。'})
  if(op==='hand')await call('student','project',{...ref,action:'hand',text})
  if(op==='pass')await call('trainer','project',{...ref,action:'pass',text,due:M.day(7),lead:sample.leader})
  const state=await call('trainer','manage')
  const group=await call('student','detail',{id:state.rows[0].id})
  event=state.event;doc=group.record;flow=P.display(doc)
  step++

  return snapshot()
 }
 function file(index){
  M.check(step===6&&Number.isInteger(index)&&!!downloads[index],'请先完成演练')
  const sheets=index===0?registration(event,doc,false,true):index===1?A.sheets(event,[doc],false):P.listSheets([doc])
  return {title:'演练-'+sample.team+'-'+downloads[index],sheets}
 }
 return {begin,move,file}
}
module.exports={create,tips,labels,downloads,evidence,original,backNote,follow}
