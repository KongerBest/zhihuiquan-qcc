'use strict'
const crypto=require('node:crypto')
const DB=require('./db.cjs')
const lib=name=>require('../miniprogram/lib/'+name+'.js')
const A=lib('apply-service'),R=lib('room-service'),L=lib('class-log'),M=lib('apply-model'),P=lib('pathway')
const J=lib('jury-service'),K=lib('contest'),D=lib('apply-demo')
const {check}=M
const HOST='teacher'
const symbols='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
function makeId(type){
 if(type==='entry')return 'r_'+DB.id()
 return [...crypto.randomBytes(type==='event'?12:10)].map(c=>symbols[c%32]).join('')
}
const guestOps={
 apply:new Set(['join','mine','detail','receipt','submit','withdraw','project','file']),
 room:new Set(['read','join','rate','vote','hand','submit','attend','hit','getFile','history','past','revisions']),
 jury:new Set(['join','read','mark'])
}
function allowed(kind){
 check(['apply','room','jury'].includes(kind),'未知功能')
}
const get=(db,org,kind)=>DB.store(db,org,kind==='jury'?'apply':kind)
function valid(kind,code){
 allowed(kind)
 check(typeof code==='string'&&new RegExp('^[A-Z2-9]{'+(kind==='room'?10:12)+'}$').test(code),'活动编号无效')
}
function target(db,org,kind,code){
 valid(kind,code)
 const obj=get(db,org,kind).get((kind==='apply'?'e_':kind==='jury'?'j_':'')+code)
 check(obj&&obj.code===code&&(kind==='room'?obj.host:obj.owner)===HOST,'本工作区没有该活动')
 return obj
}
function isRead(kind,e){
 const action=kind==='jury'?e.action:e.op
 return ['owned','mine','read','receipt','detail','export','manage','getFile','history','past','revisions'].includes(action)||
  kind==='apply'&&(e.op==='join'||e.op==='file'&&e.action==='read')
}
async function act(db,who,body){
 const {org,guest,uid}=who,{kind,input:e}=body
 allowed(kind)
 check(e&&typeof e==='object'&&!Array.isArray(e),'操作无效')
 const action=kind==='jury'?e.action:e.op
 check(typeof action==='string'&&/^[A-Za-z]{1,25}$/.test(action),'请选择操作')
 if(guest){
  check(guest.kind===kind&&guestOps[kind].has(action),'邀请不允许此操作')
  if(action!=='mine')check(guest.code===e.code,'仅能参与所邀请的活动')
  if(kind==='apply'&&action==='project')check(['hand','permission'].includes(e.action),'仅组长可交件或授权')
 }else check(uid===HOST,'请重新登录')
 if(kind==='apply')check(e.op!=='jury','评审请走联席评审入口')
 const service=DB.store(db,org,kind==='room'?'room':'apply',guest?guest.code:'')
 if(!guest&&kind==='jury'&&action==='register'){
  const contest=target(db,org,kind,e.code)
  check(contest.event&&contest.published&&e.revision===contest.revision,'仅可登记已公布的关联评审')
  let added=0,skipped=0
  for(const entry of contest.entries){
   const project=service.get(entry.ref)
   check(project&&project.code===contest.event,'原项目已变化')
   if(project.flow?.grade||project.flow?.status==='closed'){skipped++;continue}
   await A.run(service,uid,{op:'project',code:contest.event,id:entry.ref,version:project.version,action:'grade',jury:contest.code},Date.now,makeId)
   added++
  }
  DB.record(db,org,'jury','register',e.code)
  return {added,skipped}
 }
 if(!guest&&kind==='apply'&&action==='registrar'){
  const event=target(db,org,kind,e.code)
  check(event.settingRev===e.settingRev&&e.consent===true,'请核对活动设置并确认已取得代录许可')
  const imported=lib('intake').checkRows(e.text,event,event.registry.filter(x=>x.state!=='withdrawn'))
  check(!imported.errors,'资料有误或重复，请重新核对预览')
  for(const x of imported.rows)await A.run(service,uid,{op:'submit',form:x.form,consent:true,code:e.code,settingRev:e.settingRev},Date.now,makeId)
  DB.record(db,org,'apply','registrar',e.code)
  return {count:imported.rows.length}
 }
 const value=kind==='room'?await R.run(service,uid,e,Date.now,()=>makeId('room')):
  await A.run(service,uid,kind==='jury'?{...e,op:'jury'}:e,Date.now,makeId)
 if(!isRead(kind,e)&&action!=='chunk'&&!(action==='file'&&e.action==='append')){
  const key=e.code||value.code||value.event&&value.event.code||''
  DB.record(db,org,kind,['file','project'].includes(action)&&e.action?action+'.'+e.action:action,key,guest?'参与者':'教师')
  if(action==='discard')db.prepare('DELETE FROM invites WHERE org=? AND kind=? AND code=?').run(org,kind,key)
 }
 if(guest&&kind==='apply'&&action==='mine')value.rows=value.rows.filter(r=>r.code===guest.code)
 return value
}
function state(db,org){
 const apply=get(db,org,'apply'),room=get(db,org,'room')
 const all=apply.owned(HOST,'event')
 const events=all.map(s=>{
  const {name,code,kind,end,fixEnd,paused,stats,prefix,progress,revision}=s
  const approved=s.registry.filter(x=>x.state==='approved')
  const late=approved.filter(x=>x.due&&x.due<M.day()&&x.flowState!=='closed').length
  return {name,code,kind,end,fixEnd,paused,stats,prefix,late,progress:progress||P.counts(approved),revision,...M.windowInfo(s,M.day())}
 })
 const projects=all.flatMap(s=>s.registry.filter(x=>x.state==='approved').map(({submitKey,...x})=>({...x,eventName:s.name})))
 const rooms=room.owned(HOST,'room').map(c=>({
  code:c.code,name:c.name,created:c.created,count:c.members.length,present:c.members.filter(m=>m.signed).length,
  examEnd:c.exam&&!c.exam.closed&&c.exam.end>Date.now()?c.exam.end:0,examCount:c.members.filter(m=>m.result).length,
  taskDue:c.task?.due||'',missing:c.members.filter(m=>!m.work||m.work.state==='待修改').length,
  historyCount:(c.history||[]).length,sign:c.sign,locked:c.locked,review:c.members.filter(m=>m.work&&m.work.state==='待批改').length
 }))
 const juries=apply.owned(HOST,'jury').map(c=>({
  name:c.name,code:c.code,track:c.track,created:c.created,published:c.published,judges:c.judges,entered:c.panel.length,
  n:J.tally(c).n,items:c.entries.length,waiting:c.wait.length
 }))
 const cases=DB.store(db,org,'case').owned(HOST,'case').filter(x=>{
  const r=apply.get(x.ref)
  return r&&r.flow&&r.flow.caseAllowed&&r.flow.status==='closed'
 })
 const audit=db.prepare('SELECT at,kind,operation,actor FROM audit WHERE org=? ORDER BY id DESC LIMIT 18').all(org)
 return {events,projects,rooms,juries,cases,audit,date:M.day()}
}
function report(db,org,code){
 const events=code?[target(db,org,'apply',code)]:get(db,org,'apply').owned(HOST,'event')
 const today=M.day()
 return lib('reports').summary(events.map(e=>({event:{...e,...M.windowInfo(e,today)},rows:e.registry})),today)
}
function saveCase(db,org,data){
 const r=get(db,org,'apply').get(data.id)
 check(r&&r.docType==='entry'&&r.flow&&r.flow.status==='closed'&&r.flow.caseAllowed,'仅可整理已经结题并获得授权的项目')
 check(data.checked===true,'请先核对已脱敏')
 const title=M.clean(data.title,'脱敏标题',80,true),tags=M.clean(data.tags,'关键词',100,true)
 const body=M.clean(data.body,'案例正文',2000,true,true)
 const d=DB.store(db,org,'case')
 const row={docType:'case',owner:HOST,ref:r.id,title,tags,body,created:Date.now()}
 d.put('c_'+r.id,row)
 DB.record(db,org,'case','save')
 return row
}
function projected(db,org,invite){
 const s=target(db,org,invite.kind,invite.code)
 const at=Date.now()
 if(invite.kind==='room'){
  const r=R.output(s,HOST,at)
  return {...L.screen(r),scene:invite.scene,kind:'room'}
 }
 if(invite.kind==='jury'){
  const {name,judges,published,track,entries,panel}=s
  const tally=J.tally(s)
  return {kind:'jury',name,judges,track,entered:panel.length,items:entries.length,n:tally.n,now:at,policy:K.policy(s),published:!!published,
   ranks:published?tally.rank.map(x=>({team:x.team,place:x.place,total:x.total})):[]}
 }
 const {name,stats,end,fixEnd}=s
 const {units}=M.summary(s,s.registry)
 return {kind:'apply',name,stats,end,fixEnd,units:units.map(({dept,count,goal,rate})=>({dept,count,goal,rate})),now:at}
}
async function seed(db,org){
 const app=get(db,org,'apply')
 const code=await D.seedData(app)
 const initial=app.get('e_'+code)
 const r=initial.registry.find(x=>x.state==='approved')
 const run=(op,e)=>A.run(app,HOST,{op,...e},Date.now,makeId)
 const next=await run('project',{code,id:r.id,version:r.version,action:'plan',dates:P.steps(r.type).map((x,i)=>M.day(i*4-2))})
 await run('project',{code,id:r.id,version:next.record.version,action:'hand',onBehalf:true,text:'连续四周记录 24 次换线，开始到首件确认耗时平均 28 分钟。主要等待环节为样件送检。'})
 const training=get(db,org,'room')
 const room=(actor,input)=>R.run(training,actor,input,Date.now,()=>makeId('room'))
 const c=await room(HOST,{op:'create',name:'改善课题实战工作坊',plan:'现场分组讨论，收集事实后投票选择下一步。'})
 const host=(op,args={})=>room(HOST,{code:c.code,op,...args})
 await host('sign',{value:true})
 await host('task',{text:'记录课题的范围、基线和目标，说明数据来源。'})
 await host('bank',{text:lib('room').bank})
 const poll=await host('poll',{title:'哪个环节最值得先验证？',options:'备料等待\n首件送检\n工装调整\n操作交接'})
 for(let i=0;i<8;i++){
  const team=['青禾圈','向日葵圈','星火圈','同心圈'][i%4]
  const act=(op,args={})=>room('student'+i,{code:c.code,op,...args})
  const member=await act('join',{name:['小何','小陆','小吴','小沈','小田','小周','小范','小米'][i],team})
  if(i<6){
   await act('attend')
   await act('vote',{choice:[0,1,2,1,1,2][i],round:poll.poll.id})
  }
  if(i<4)await host('points',{team,delta:[18,12,15,8][i]})
  if(i===0)await act('hand',{round:member.task.id,text:'基线为前四周 24 次换线的平均时长，拟按工位分层核对。'})
 }
 await run('jury',{action:'create',name:'现场发表 · 联席评审演练',event:code,track:r.track,entries:[{ref:r.id}],judges:2,trim:false,weight:0,rubric:0})
 DB.record(db,org,'org','sample')
}
module.exports={act,report,valid,makeId,target,state,saveCase,projected,seed,HOST,isRead}
