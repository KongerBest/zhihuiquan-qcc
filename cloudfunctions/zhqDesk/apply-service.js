// The hosted adapter supplies the authenticated principal. No client-provided role or identity is used.
const M=require('./apply-model')
const P=require('./pathway')
const files=require('./entry-files')
const J=require('./jury-service')
const {check,fail,nameKey,code}=M
const NO_ACCESS='没有权限查看这份资料，或记录已不存在'
const STALE='记录已更新，请刷新后再操作'
const NOT_FOUND='活动码无效或活动已结束，请向老师核对'
function trusted(doc,type){
 return doc&&doc.schema===1&&doc.docType===type&&!Object.prototype.hasOwnProperty.call(doc,'_openid')&&!Object.prototype.hasOwnProperty.call(doc,'_uid')
}
function brief(r){
 const {id,code,state,serial,round,version,updated,created}=r
 const {team,dept,leader,title,type,track}=r.form
 return {id,code,state,serial,round,version,updated,created,team,dept,leader,title,type,track,size:M.people(r.form).length,...P.overview(r)}
}
function listed(row){
 // Upgrade the view of an already approved 0.2 record without modifying its stored data.
 const {submitKey,...safe}=row
 return safe.state==='approved'&&!safe.flowState?{...safe,...P.overview({state:safe.state,form:safe})}:safe
}
function updateIndex(s,r,stamp){
 // The owned-list query omits the full log. Keep only the four fields used for progress.
 if(r.flow){
  const {index,status,due,lead}=r.flow
  r.stepIndex={index,status,due:due||'',lead:lead||''}
 }
 const compact=r.state==='withdrawn'?{id:r.id,state:r.state,version:r.version}:brief(r)
 if(r.submitKey)compact.submitKey=r.submitKey
 s.registry=s.registry.filter(row=>row.id!==r.id).concat(compact)
 s.updated=stamp;s.revision++
 s.stats=M.summary(s,s.registry).stat
 s.progress=P.counts(s.registry)
}
const uploaded=r=>(r.files||[]).filter(x=>x.ready&&x.source==='小组').map(x=>x.id)
const complete=r=>check(!(r.files||[]).some(x=>!x.ready),'存在未传完的材料，请先续传或移除后重试')
function evaluate(s,r,approve,note,step){
 check(r.state==='pending',STALE)
 step.note=M.clean(note,'审核意见',500,!approve,true)
 if(approve){
  complete(r)
  for(const file of r.files||[])file.sealed=true
  s.sequence++
  r.serial=s.prefix+'-'+String(s.sequence).padStart(3,'0')
  r.state='approved';step.action='通过立项'
 }else{
  r.returnFiles=uploaded(r)
  r.state='returned';step.action='退回修改'
 }
}
function showRecord(r){
 return Object.assign(brief(r),{form:r.form,trail:r.trail,changes:r.changes||[],flow:r.flow||null,files:r.files||[]})
}
function showEvent(s,today,owner){
 const {name,kind,end,fixEnd,memo,paused,code,settingRev}=s
 const view=Object.assign({schemaVersion:3,name,kind,end,fixEnd,memo,paused,code,settingRev},M.windowInfo(s,today))
 if(owner)Object.assign(view,{stats:s.stats,progress:s.progress||{},prefix:s.prefix,targets:s.targets,revision:s.revision})
 else view.targets=s.targets.map(t=>({dept:t.dept}))
 return view
}
function getPage(n){
 check(n===undefined||Number.isInteger(n)&&n>=0&&n<=100000,'无效页码')
 return n||0
}
const validID=id=>typeof id==='string'&&/^r_[a-f0-9]{24}$/.test(id)
const byDate=(a,b)=>b.updated-a.updated||a.id.localeCompare(b.id)
async function run(store,principal,input,clock,makeId,reviewTemplate=''){
 check(typeof principal==='string'&&principal.length>0,'请在微信内打开小程序后重试')
 check(input&&typeof input==='object','请求无效')
 const op=input.op
 if(op==='jury')return J.run(store,principal,input,clock,makeId)
 const now=clock(),today=M.day(0,now)
 if(op==='mine'||op==='owned'){
  const admin=op==='owned',page=getPage(input.page),type=admin?'event':'entry'
  const docs=await store.owned(principal,type,page*25,26)
  const list=docs.slice(0,25).filter(d=>trusted(d,type)&&d.owner===principal)
  return {rows:list.map(s=>admin?showEvent(s,today,true):brief(s)),more:docs.length>25}
 }
 if(op==='create'){
  const props=M.settings(input.settings,today)
  const token=makeId('event')
  const s=Object.assign(props,{schema:1,docType:'event',owner:principal,code:token,registry:[],paused:false,
   settingRev:1,revision:1,sequence:0,stats:M.summary(props,[]).stat,updated:now,created:now})
  await store.add('e_'+token,s)
  return {event:showEvent(s,today,true),rows:[]}
 }
 const token=code(input.code)
 check(/^[A-Z2-9]{12}$/.test(token),NOT_FOUND)
 const eventID='e_'+token
 function validateEvent(s){
  check(trusted(s,'event')&&s.code===token,NOT_FOUND)
  return s.owner===principal
 }
 function validateRecord(r,id){
  check(trusted(r,'entry')&&r.id===id&&r.code===token,NO_ACCESS)
 }
 const id=input.id
 function packet(s,r,date,admin){
  const mine=r.owner===principal
  const out={event:showEvent(s,date,admin),record:showRecord(r),mine,admin}
  if(mine&&reviewTemplate&&r.state==='pending')out.notice={template:reviewTemplate,requested:!!(r.notice&&r.notice.round===r.round&&r.notice.template===reviewTemplate)}
  return out
 }
 // A technical receipt is not an access credential. Only the original authenticated
 // applicant may recover the result, even if another actor knows the request key.
 const key=input.submitKey
 if(op==='receipt'||op==='submit'&&key!==undefined)
  check(typeof key==='string'&&/^[a-zA-Z0-9_-]{20,40}$/.test(key),'本机核对标识无效，请从我的申报核对')
 async function lookup(db,s,admin,date){
  const row=s.registry.find(x=>x.submitKey===key)
  if(!row)return null
  const r=await db.get(row.id)
  validateRecord(r,row.id)
  if(r.owner!==principal||r.submitKey!==key||id&&r.id!==id)return null
  return {...packet(s,r,date,admin),confirmed:true}
 }
 if(op==='receipt'){
  const s=await store.get(eventID),admin=validateEvent(s)
  return await lookup(store,s,admin,today)||{confirmed:false}
 }
 if(op==='reviewNotice'){
  check(validID(id)&&reviewTemplate&&input.template===reviewTemplate,'审核提醒尚未启用或模板已更新')
  check(typeof input.accept==='boolean','请确认订阅选择')
  return store.atomic(async db=>{
   const s=await db.get(eventID),admin=validateEvent(s)
   const r=await db.get(id)
   validateRecord(r,id)
   check(r.owner===principal,NO_ACCESS)
   check(r.state==='pending'&&r.version===input.version,STALE)
   if(input.accept)r.notice={template:reviewTemplate,round:r.round,at:clock()}
   else delete r.notice
   await db.put(id,r)
   return packet(s,r,today,admin)
  })
 }
 if(op==='file'){
   check(validID(id),NO_ACCESS)
   const io=async db=>{
    const s=await db.get(eventID),admin=validateEvent(s),r=await db.get(id)
    validateRecord(r,id)
    const stamp=clock(),out=await files.run(db,r,input,admin,r.owner===principal,stamp,makeId)
    if(input.action==='read')return out
    if(input.action!=='append'||out.file.ready){
     r.updated=stamp;r.version++;updateIndex(s,r,stamp)
     await db.put(eventID,s)
    }
    await db.put(id,r)
    return {...out,version:r.version}
   }
   return input.action==='read'?io(store):store.atomic(io)
 }
 if(op==='batchReview'){
   const rows=input.entries
   check(Array.isArray(rows)&&rows.length&&rows.length<=10&&rows.every(x=>x&&validID(x.id))&&new Set(rows.map(x=>x.id)).size===rows.length,'请勾选 1 至 10 个不同的小组')
   check(typeof input.approve==='boolean','请选择审核结果')
   return store.atomic(async db=>{
    const s=await db.get(eventID);check(validateEvent(s),NO_ACCESS)
    const stamp=clock(),items=[]
    for(const pair of rows){
     const r=await db.get(pair.id);validateRecord(r,pair.id)
     check(pair.version===r.version&&s.registry.some(x=>x.id===r.id&&x.version===r.version),STALE)
     const step={at:stamp,action:'',note:'',changed:[]}
     evaluate(s,r,input.approve,input.note,step)
     r.trail.push(step);r.trail=r.trail.slice(-60);r.updated=stamp;r.version++
     updateIndex(s,r,stamp)
     items.push(r)
    }
    for(const r of items)await db.put(r.id,r)
    await db.put(eventID,s)
    return {reviewed:items.map(brief),event:showEvent(s,today,true)}
   })
 }
 if(op==='join'||op==='manage'||op==='detail'||op==='export'){
   const s=await store.get(eventID)
   const admin=validateEvent(s)
   if(op==='join')return {event:showEvent(s,today,false)}
   if(op==='detail'){
    check(validID(id),NO_ACCESS)
    const r=await store.get(id)
    validateRecord(r,id)
    check((admin&&r.state!=='withdrawn')||r.owner===principal,NO_ACCESS)
    return packet(s,r,today,admin)
   }
   check(admin,NO_ACCESS)
   if(op==='manage'){
    // Only compact list fields are sent. Never expose a withdrawn form to an organizer.
    const rows=s.registry.filter(r=>r.state!=='withdrawn').sort(byDate).map(listed)
    return {event:showEvent(s,today,true),rows}
   }
   check(!input.full||Array.isArray(input.ids)&&input.ids.length===1,'完整档案请逐项读取')
   check(input.revision===s.revision,'导出期间有新变动，请刷新后重新导出')
   check(Array.isArray(input.ids)&&input.ids.length>0&&input.ids.length<=20,'导出批次无效')
   check(input.ids.every(i=>validID(i)&&s.registry.some(r=>r.id===i&&r.state!=='withdrawn')),NO_ACCESS)
   const batch=await store.many(input.ids)
   return {rows:input.ids.map(i=>{
    const r=batch.find(x=>x.id===i)
    validateRecord(r,i)
    check(r.state!=='withdrawn'&&r.version===s.registry.find(row=>row.id===i).version,STALE)
    const {flow,changes,files,...row}=showRecord(r)
    return input.full?{...row,flow,files}:row
   })}
 }
 // Only an empty activity or a small self-test can be discarded. Real participants block deletion.
 if(op==='discard'){
   return store.atomic(async tx=>{
     const s=await tx.get(eventID)
     check(validateEvent(s),NO_ACCESS)
     check(s.paused&&s.revision===input.revision&&input.confirmName===s.name,'请暂停收件并核对活动名称及版本')
     check(s.registry.length<=3,'活动已收件，请保留记录')
     for(const row of s.registry){
       const r=await tx.get(row.id)
       validateRecord(r,row.id)
       check(r.owner===principal,'有其他小组的申报，不能删除活动')
       check(!(r.files||[]).length&&!r.flow,'请保留已上传材料或有活动记录的课题')
     }
     for(const row of s.registry)await tx.remove(row.id)
     await tx.remove(eventID)
     return {removed:s.registry.length}
   })
 }
 const edit=op==='settings'||op==='pause'
 const submit=op==='submit'
 const review=op==='approve'||op==='return'
 const project=op==='project'
 const withdraw=op==='withdraw'
 check(edit||submit||review||withdraw||project,'无法识别的操作')
 const create=submit&&!id
 if(!edit&&!create)check(validID(id),NO_ACCESS)
 const recordID=create?makeId('entry'):id
 return store.atomic(async tx=>{
   const s=await tx.get(eventID),admin=validateEvent(s)
   const stamp=clock(),date=M.day(0,stamp)
   if(submit&&key&&s.registry.some(x=>x.submitKey===key)){
    const prior=await lookup(tx,s,admin,date)
    check(prior,'请从我的申报核对收件记录')
    return prior
   }
   if(edit){
     check(admin,NO_ACCESS)
     check(input.settingRev===s.settingRev,STALE)
     if(op==='pause'){
       check(typeof input.paused==='boolean','操作无效')
       s.paused=input.paused
     }else{
       const next=M.settings(input.settings,date,{...s,total:s.registry.length})
       check(!next.targets.length||s.registry.every(r=>r.state==='withdrawn'||next.targets.some(t=>t.dept===r.dept)),'请保留已有申报的部门名称，或清空目标名单')
       Object.assign(s,next)
     }
     s.settingRev++
   }else{
     let r
     if(create){
       check(s.registry.length<1000,'本场已达到容量上限，请联系老师另开一场')
       check(!s.registry.some(row=>row.id===recordID),'编号冲突，请重新提交')
       r={schema:1,docType:'entry',id:recordID,code:token,owner:principal,created:stamp,round:0,serial:'',version:0,trail:[]}
     }else{
       r=await tx.get(recordID)
       validateRecord(r,recordID)
       check(project?admin||r.owner===principal:review?admin:r.owner===principal,NO_ACCESS)
       check(r.version===input.version,STALE)
       check(s.registry.some(row=>row.id===recordID&&row.version===r.version),STALE)
     }
     const step={at:stamp,action:'',note:'',changed:[]}
     if(submit){
       const w=M.windowInfo(s,date)
       check(input.settingRev===s.settingRev,'活动说明或截止日已更新，请重新打开活动核对后提交')
       check(create||r.state==='returned'||r.state==='withdrawn',STALE)
       check(r.state==='returned'?w.fix:w.open,s.paused?'老师已暂停收件':'已过截止时间，请联系老师')
       check(input.consent===true,'请确认已获小组同意并核对资料')
       const form=M.formFields(input.form||{},s,0,stamp)
       const conflict=s.registry.some(row=>row.id!==r.id&&row.state!=='withdrawn'&&nameKey(row.dept)===nameKey(form.dept)&&
         (nameKey(row.team)===nameKey(form.team)||nameKey(row.title)===nameKey(form.title)))
       check(!conflict,'同一部门已有相同小组名或课题，请检查原申报记录')
       if(!create){
        r.changes=P.compare(r.form,form)
        if(r.state==='returned'){
         complete(r)
         const before=r.returnFiles||[],after=uploaded(r)
         const added=after.filter(id=>!before.includes(id)).length,removed=before.filter(id=>!after.includes(id)).length
         if(added||removed)r.changes.push({key:'files',name:'申报材料',from:before.length+' 份',to:after.length+' 份（新增 '+added+'，移除 '+removed+'）'})
         delete r.returnFiles
        }
        step.changed=r.changes.map(x=>x.name)
       }
       if(r.state==='returned')check(step.changed.length,'请根据退回意见修改后再提交')
       step.action=create?'提交申报':'重新提交'
       delete r.notice
       if(key)r.submitKey=key
       else delete r.submitKey
       r.form=form;r.state='pending';r.round++
     }else if(project){
       if(input.action==='close')complete(r)
       if(input.action==='grade'){
        check(admin&&r.state==='approved'&&(!r.flow||r.flow.status!=='closed'),'仅讲师可为未结题项目登记成绩')
        const g=await J.publishedGrade(tx,M.code(input.jury),principal,r)
        const p=r.flow||(r.flow=P.empty())
        check(!p.grade||p.grade.code!==g.code,'该成绩已登记')
        check(!p.grade||input.replace===p.grade.code,'请确认是否更新已登记的评审结果')
        check(!p.grade||p.log.length<120,'辅导记录已满，无法替换成绩')
        p.grade=g
        p.log.push({at:stamp,i:p.index,title:'成果评审',actor:'讲师',action:'登记成绩',text:g.name+' · '+g.total+' 分 · 第 '+g.place+' 名'})
       }else{
        if(input.action==='cloudPermission')check(tx.clearCase,'请从微信小程序操作云端授权')
        P.advance(r,input,admin,r.owner===principal,stamp)
        if(tx.clearCase&&input.allow===false&&['permission','cloudPermission'].includes(input.action))await tx.clearCase(r.id)
       }
     }else if(withdraw){
       check(r.state==='pending'||r.state==='returned',STALE)
       delete r.notice
       r.state='withdrawn';step.action='小组撤回'
     }else{
       evaluate(s,r,op==='approve',input.note,step)
     }
     r.updated=stamp;r.version++
     if(!project)r.trail.push(step)
     if(r.trail.length>60)r.trail=r.trail.slice(-60)
     // Keep the index free of personal details after a withdrawal.
     updateIndex(s,r,stamp)
     await tx.put(r.id,r)
     await tx.put(eventID,s)
     return packet(s,r,date,admin)
   }
   s.updated=stamp;s.revision++
   s.stats=M.summary(s,s.registry).stat
   await tx.put(eventID,s)
   return {event:showEvent(s,date,true)}
 })
}
module.exports={run}
