'use strict'
const crypto=require('crypto')
const lib=name=>require('./'+name)
const A=lib('apply-service'),M=lib('apply-model'),R=lib('room-service'),J=lib('jury-service')
const K=lib('contest'),L=lib('class-log'),P=lib('pathway'),{check}=M
function makeId(type){
 if(type==='entry')return 'r_'+crypto.randomBytes(12).toString('hex')
 return Array.from(crypto.randomBytes(type==='event'?12:10),b=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b%32]).join('')
}
function store(db,name){
 const col=db.collection(name)
 const adapt=table=>({
  async get(id){return (await table.doc(id).get()).data||null},
  async put(id,body){const {_id,...data}=body;await table.doc(id).set({data})},
  async remove(id){await table.doc(id).remove()}
 })
 return {...adapt(col),
  async add(id,data){await col.add({data:{...data,_id:id}})},
  async many(ids){return (await col.where({_id:db.command.in(ids)}).limit(ids.length).get()).data},
  atomic:job=>db.runTransaction(tx=>job(adapt(tx.collection(name)))),
  async list(filter,fields){
   const result=[]
   for(;;){
    let q=col.where(filter)
    if(fields)q=q.field(fields)
    const rows=(await q.orderBy('created','desc').orderBy('_id','asc').skip(result.length).limit(25).get()).data
    result.push(...rows)
    if(rows.length<25)return result
   }
  }
 }
}
async function target(db,uid,kind,code){
 check(typeof code==='string'&&(kind==='room'?/^[A-Z2-9]{10}$/:/^[A-Z2-9]{12}$/).test(code),'无效活动码')
 const obj=await db[kind].get((kind==='apply'?'e_':kind==='jury'?'j_':'')+code)
 if(!obj||obj.code!==code||(kind==='room'?obj.host:obj.owner)!==uid)throw {unavailable:true,explain:'活动已删除或当前账号无权访问'}
 return obj
}
async function act(db,uid,{kind,input:e}){
 check(['apply','room','jury'].includes(kind)&&e&&typeof e==='object','未知操作')
 if(kind==='apply'&&e.op==='project')check(!['permission','cloudPermission'].includes(e.action),'请由组长在小程序操作授权')
 const action=kind==='jury'?e.action:e.op
 check(typeof action==='string'&&/^[A-Za-z]{1,25}$/.test(action)&&!['jury','join','owned','mine','receipt','withdraw','discard'].includes(action),'请在小程序处理该操作')
 const service=db[kind]
 const original=action==='create'?null:await target(db,uid,kind,e.code)
 if(kind==='jury'&&action==='register'){
  const contest=original
  check(contest.event&&contest.published&&e.revision===contest.revision,'仅可登记已公布的关联评审')
  let added=0,skipped=0
  for(const entry of contest.entries){
   const project=await service.get(entry.ref)
   check(project&&project.code===contest.event,'原项目已变化')
   if(project.flow?.grade||project.flow?.status==='closed'){skipped++;continue}
   await A.run(service,uid,{op:'project',code:contest.event,id:entry.ref,version:project.version,action:'grade',jury:contest.code},Date.now,makeId)
   added++
  }
  return {added,skipped}
 }
 if(kind==='apply'&&action==='registrar'){
  const event=original
  check(event.settingRev===e.settingRev&&e.consent===true,'请核对活动设置并确认已取得代录许可')
  const imported=lib('intake').checkRows(e.text,event,event.registry.filter(x=>x.state!=='withdrawn'))
  check(!imported.errors,'资料有误或重复，请重新核对预览')
  let count=0
  for(const x of imported.rows){
   try{await A.run(service,uid,{op:'submit',form:x.form,consent:true,code:e.code,settingRev:e.settingRev},Date.now,makeId);count++}
   catch(err){check(false,'已代录 '+count+' 组，剩余资料请刷新核对后重新提交。'+(err.explain||''))}
  }
  return {count:imported.rows.length}
 }

 return kind==='room'?R.run(service,uid,e,Date.now,()=>makeId('room')):
  A.run(service,uid,kind==='jury'?{...e,op:'jury'}:e,Date.now,makeId)
}
async function state(db,uid){
 const [all,classes,contests,saved]=await Promise.all([
  db.apply.list({owner:uid,docType:'event'}),
  db.room.list({host:uid},{code:true,name:true,created:true,'members.signed':true,'members.result.time':true,'members.work.state':true,'exam.closed':true,'exam.end':true,'task.due':true,history:true,sign:true,locked:true}),
  db.apply.list({owner:uid,docType:'jury'}),
  db.desk.list({owner:uid,docType:'case'})
 ])
 const events=all.map(s=>{
  const {name,code,kind,end,fixEnd,paused,stats,prefix,progress,revision}=s
  const approved=s.registry.filter(x=>x.state==='approved')
  const late=approved.filter(x=>x.due&&x.due<M.day()&&x.flowState!=='closed').length
  return {name,code,kind,end,fixEnd,paused,stats,prefix,late,progress:progress||P.counts(approved),revision,...M.windowInfo(s,M.day())}
 })
 const projects=all.flatMap(s=>s.registry.filter(x=>x.state==='approved').map(({submitKey,...x})=>({...x,eventName:s.name})))
 const rooms=classes.map(c=>({
  code:c.code,name:c.name,created:c.created,count:(c.members||[]).length,present:(c.members||[]).filter(m=>m.signed).length,
  examEnd:c.exam&&!c.exam.closed&&c.exam.end>Date.now()?c.exam.end:0,examCount:(c.members||[]).filter(m=>m.result).length,
  taskDue:c.task?.due||'',missing:(c.members||[]).filter(m=>!m.work||m.work.state==='待修改').length,
  historyCount:(c.history||[]).length,sign:c.sign,locked:c.locked,review:(c.members||[]).filter(m=>m.work&&m.work.state==='待批改').length
 }))
 const juries=contests.map(c=>({
  name:c.name,code:c.code,track:c.track,created:c.created,published:c.published,judges:c.judges,entered:c.panel.length,
  n:J.tally(c).n,items:c.entries.length,waiting:c.wait.length
 }))

 const cases=[]
 for(const x of saved){
  const r=await db.apply.get(x.ref)
  if(r?.flow?.cloudAllowed===true&&r.flow.cloudGrant>0&&r.flow.status==='closed'&&events.some(e=>e.code===r.code)){
   const {title,body,tags,created,ref}=x
   cases.push({title,body,tags,created,ref,grant:r.flow.cloudGrant})
  }
 }
 return {events,projects,rooms,juries,cases,date:M.day(),org:{name:'我的微信云端',demo:false}}
}
async function projected(db,uid,{kind,code,scene}){
 check(['apply','jury','room'].includes(kind),'未知活动')
 const s=await target(db,uid,kind,code)
 const at=Date.now()
 if(kind==='room'){
  const r=R.output(s,uid,at)
  return {...L.screen(r),scene,kind:'room'}
 }
 if(kind==='jury'){
  const {name,judges,published,track,entries,panel}=s
  const tally=J.tally(s)
  return {kind:'jury',name,judges,track,entered:panel.length,items:entries.length,n:tally.n,now:at,policy:K.policy(s),published:!!published,
   ranks:published?tally.rank.map(x=>({team:x.team,place:x.place,total:x.total})):[]}
 }
 const {name,stats,end,fixEnd}=s
 const {units}=M.summary(s,s.registry)
 return {kind:'apply',name,stats,end,fixEnd,units:units.map(({dept,count,goal,rate})=>({dept,count,goal,rate})),now:at}
}

exports.run=async (database,uid,route,data)=>{
 const apply=store(database,'zhq_apply_v1')
 const db={apply,jury:apply,room:store(database,'zhq_room_v2'),desk:store(database,'zhq_desk_v1')}
 switch(route){
  case 'state':return state(db,uid)
  case 'act':return act(db,uid,data)
  case 'pulse':{
   const s=await target(db,uid,'apply',data.code)
   return {revision:s.revision,total:s.stats.total,pending:s.stats.pending}
  }
  case 'report':{
   const today=M.day()
   const list=data.code?[await target(db,uid,'apply',data.code)]:await apply.list({owner:uid,docType:'event'})
   return lib('reports').summary(list.map(e=>({event:{...e,...M.windowInfo(e,today)},rows:e.registry})),today)
  }
  case 'case':return require('./case')(database,uid,data,true)
  case 'screen':return projected(db,uid,data)
  default:check(false,'不支持的操作')
 }
}
