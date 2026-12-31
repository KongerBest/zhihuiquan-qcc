const A=require('../../lib/apply'),M=require('../../lib/apply-model'),P=require('../../lib/pathway')
const V=require('../../lib/v2'),B=require('../../lib/material'),X=require('../../lib/xlsx')
const labels={plan:'更新进度计划',schedule:'安排跟进',hand:'提交本步证据',pass:'通过本步',revise:'退回本步',grade:'登记评审成绩',cloudPermission:'调整云端授权',permission:'调整本机授权',close:'确认结题'}
Page({
 data:{cloudCase:null,admin:false,manager:false,mine:false,local:false,link:'',code:'',id:'',today:M.day(),r:null,p:null,files:[],ready:[],error:'',busy:'',hint:'',tab:0,tabs:['当前步骤','计划对照','材料库','辅导记录'],text:'',request:'',due:'',lead:'',jury:'',dates:[],chosen:[],log:[],logPage:0,logPages:0,focusLog:null,showSchedule:false,showGrade:false,allowUpload:false,caseEdit:false,caseName:'',caseTags:'',caseBody:'',planDays:7},
 onLoad(o={}){
  const link=o.link||'',local=!link&&(!!wx.downloadLocal||o.demo==='1')
  this.setData({link,local,admin:!link&&o.admin==='1',code:M.code(o.code),id:o.id||'',jury:M.code(o.jury)})
  this.reload()
 },
 onPullDownRefresh(){this.reload().finally(()=>{if(wx.stopPullDownRefresh)wx.stopPullDownRefresh()})},
 onShow(){
  this.visible=true
  clearInterval(this.poll)
  if(!this.data.link&&!this.data.local)this.poll=setInterval(()=>this.sync(),5500)
 },
 async sync(){
  const d=this.data,previous=this.record
  const idle=()=>this.visible&&!this.gone&&!d.busy&&previous&&previous===this.record&&!d.local&&!d.link
  if(!idle()||this.checking)return
  this.checking=true
  try{
   const next=await this.request('detail')
   if(!idle())return
   if(next.record.version!==previous.version){
    if(d.p&&(!next.record.flow||!!next.record.flow.caseAllowed!==!!d.p.caseAllowed||next.record.flow.cloudGrant!==d.p.cloudGrant)){
     this.show(next,'案例授权已变化，请重新核对。',true)
     return
    }
    if(d.caseEdit||d.showSchedule||d.showGrade||d.text||d.chosen.length||d.tab===1||d.request||d.due){
     this.setData({hint:'云端已有更新，请先保留输入内容，再下拉刷新。'})
     return
    }
    this.show(next,'已同步云端变更',true)
   }else if(!d.caseEdit&&d.manager&&d.p&&d.p.cloudAllowed&&d.p.status==='closed')await this.loadCloudCase()
   if(idle()&&d.syncLost)this.setData({syncLost:false})
  }catch(e){if(idle()){
   if(A.unavailable(e))return this.unavailable()
   this.setData({syncLost:true})
  }}finally{this.checking=false}
 },
 unavailable(){
  clearInterval(this.poll);this.record=null;this.timeline=[]
  this.setData({r:null,p:null,files:[],cloudCase:null,caseEdit:false,caseName:'',caseTags:'',caseBody:'',error:'活动或记录已移除，或当前微信无权查看。'})
  wx.navigateBack({fail:()=>wx.redirectTo({url:'/pages/apply/index'})})
 },
 async loadCloudCase(){
  const record=this.record
  try{
   const item=await require('../../lib/desk').call('readCase',record.id)
   if(!this.gone&&record===this.record&&!this.data.caseEdit)this.setData({cloudCase:item})
  }catch{if(!this.gone&&record===this.record)this.setData({cloudCase:null})}
 },
 editCase(){
  const item=this.data.cloudCase
  if(item&&!this.data.caseEdit)this.setData({caseName:item.title,caseTags:item.tags,caseBody:item.body})
  this.setData({caseEdit:!this.data.caseEdit})
 },
 async saveCloudCase(){
  const {r,caseName,caseTags,caseBody,cloudCase}=this.data
  if(!await V.confirm('保存到微信云端','请核对文字已脱敏。云端内容可供同一微信在授权期间查看、编辑和导出。','已核对'))return
  return this.run('正在保存',async()=>{
   const item=await require('../../lib/desk').call('writeCase',r.id,{grant:this.data.p.cloudGrant,title:caseName,tags:caseTags,body:caseBody,version:cloudCase?cloudCase.created:0,checked:true})
   this.setData({cloudCase:item,caseEdit:false,hint:'已同步到云端教学案例'})
  })
 },
 onHide(){this.visible=false;clearInterval(this.poll);this.stash()},
 onUnload(){clearInterval(this.poll);this.stash();this.gone=true},
 stash(){
  const {r,text,p,chosen}=this.data
  if(!r||!p||!this.draftKey)return
  if(!text.trim()&&!chosen.length){
   if(V.get(this.draftKey,null))try{wx.removeStorageSync('zhq-v2-'+this.draftKey)}catch(e){}
   return
  }
  V.put(this.draftKey,{text,chosen,phase:p.index,status:p.status,turn:this.turn})
 },
 request(op,data={}){
  const {id,code,local,admin,link}=this.data
  return A.api(local,admin,{op,id,code,...data},link)
 },
 async run(label,fn){
  if(this.data.busy)return
  this.setData({busy:label,hint:'',error:''})
  try{await fn()}catch(e){
   if(!this.gone&&A.unavailable(e))return this.unavailable()
   if(!this.gone){const error=e.explain||e.message||'请检查网络后刷新核对';this.setData({error});V.toast(error)}
  }finally{if(!this.gone)this.setData({busy:''})}
 },
 async reload(){return this.run('读取课题',async()=>this.show(await this.request('detail'),'',true))},
 show({event,record:r,admin,mine},hint='',keep=false){
  M.check(event.schemaVersion>=3,'当前云服务尚未开启项目跟进，可在本机演示中试用')
  if(this.gone)return
  const p=P.display(r),manager=!!(this.data.admin&&admin)
  const linked=new Set(p?p.log.reduce((a,l)=>a.concat(l.files||[]),[]):[])
  const allowUpload=r.state!=='withdrawn'&&(!p||p.status!=='closed')&&(mine||manager&&!!p)
  const files=r.files.map(f=>({...f,sizeLabel:B.size(f.size),time:V.time(f.at),locked:linked.has(f.id)||!!f.sealed,canResume:allowUpload&&!!f.checks&&!f.ready&&!f.removing&&(mine?f.source==='小组':manager&&f.source==='讲师'),canDrop:allowUpload&&((mine?f.source==='小组':manager&&f.source==='讲师')||manager&&!f.ready)&&!linked.has(f.id)&&!f.sealed}))
  const ready=files.filter(f=>f.ready)
  const log=p?p.log.map(l=>({...l,materials:(l.files||[]).map(id=>(files.find(f=>f.id===id)||{}).name).filter(Boolean).join('、')})):[]
  const focusLog=p&&log.find(l=>l.i===p.index&&(p.status==='submitted'?['提交证据','重交证据'].includes(l.action):p.status==='revise'?l.action==='退回本步':false))||log[0]||null
  const last=log.find(l=>['提交证据','重交证据','退回本步','本步通过','确认结题'].includes(l.action))
  const turn=last?last.at+'-'+last.action:'start'
  const same=!!(keep&&this.data.p&&p&&this.data.p.index===p.index&&this.data.p.status===p.status&&turn===this.turn)
  this.draftKey='path-'+(this.data.local?'demo':this.data.link?'pc':'cloud')+'-'+r.id+'-'+(manager?'host':'member')
  const cache=V.get(this.draftKey,{})
  const match=keep&&p&&cache.phase===p.index&&cache.status===p.status&&cache.turn===turn
  const text=same?this.data.text:match?cache.text||'':''
  const chosen=(same?this.data.chosen:match&&Array.isArray(cache.chosen)?cache.chosen:[]).filter(id=>ready.some(f=>f.id===id))
  this.record=r;this.timeline=log;this.turn=turn
  const {id,code,state,serial,version,team,title,leader}=r
  const summary=p?{...p}:null
  if(summary)delete summary.log
  this.setData({r:{id,code,state,serial,version,team,title,leader},p:summary,manager,mine,files,log:log.slice(0,12),logPage:0,logPages:Math.ceil(log.length/12),focusLog,chosen,text,allowUpload,ready:ready.map(f=>({...f,pick:chosen.includes(f.id)})),tab:p?this.data.tab:2,
   hint:hint||(!same&&(text||chosen.length)?'已恢复本机未提交内容':''),
   lead:p&&p.lead||r.leader,due:same?this.data.due:'',request:same?this.data.request:'',dates:p?p.steps.map(s=>s.plan):[],caseEdit:false,syncLost:false,cloudCase:null,caseName:'',caseTags:'',caseBody:'',
   showGrade:!!(this.data.jury&&p&&!p.grade),showSchedule:false})
  if(manager&&p&&p.cloudAllowed&&p.status==='closed'&&!this.data.local&&!this.data.link)this.loadCloudCase()
  else if(this.data.cloudCase)this.setData({cloudCase:null})
 },
 logStep(e){
  const page=this.data.logPage+Number(V.field(e).n)
  if(!this.timeline||page<0||page>=this.data.logPages)return
  this.setData({log:this.timeline.slice(page*12,(page+1)*12),logPage:page});V.scroll()
 },
 field(e){const {k}=V.field(e);this.setData({[k]:e.detail.value,error:''})},
 toggle(e){const {k}=V.field(e);this.setData({[k]:!this.data[k]})},
 tab(e){const {i}=V.field(e);this.setData({tab:+i,hint:'',error:''});V.scroll()},
 setDate(e){
  const dates=[...this.data.dates]
  dates[+V.field(e).i]=e.detail.value
  this.setData({dates})
 },
 clearDue(){this.setData({due:''})},
 autoPlan(){
  const {p,planDays}=this.data
  if(!/^\d{1,3}$/.test(String(planDays))||+planDays<1||+planDays>365)return V.toast('每步间隔请填 1 至 365 天')
  this.setData({dates:p.steps.map(s=>s.done?s.plan:M.day((s.i-p.index+1)*Number(planDays)))})
 },
 choose(e){
  const {id}=V.field(e),ids=this.data.chosen
  const chosen=ids.includes(id)?ids.filter(x=>x!==id):[...ids,id]
  this.setData({chosen,ready:this.data.ready.map(f=>({...f,pick:chosen.includes(f.id)}))})
 },
 async act(e){
  if(this.data.busy)return
  const action=V.field(e).k
  const {r,p,manager,mine,text,due,lead,dates,chosen,jury,request}=this.data
  const extra={action,version:r.version,text,lead,due}
  let msg=r.team+' · '+(p.current?p.current.title:'成果评审')
  if(action==='hand'){
   extra.files=chosen;extra.onBehalf=manager&&!mine
   msg+=(extra.onBehalf?'。将以讲师代录身份登记。':'。')+'已选 '+chosen.length+' 份材料，提交后作为证据保留。'
  }
  if(action==='pass')msg+='。通过后进入下一环节，不能撤回。'
  if(action==='schedule')extra.text=request
  if(action==='plan')extra.dates=dates
  if(action==='permission'){
   extra.allow=!p.caseAllowed
   msg=extra.allow?'同意结题后由讲师在本机整理脱敏案例，用于内部教学。此项不授予云端使用权限。原始材料不会自动复制。':'停止本机整理，同时撤销云端授权并删除关联云端案例。已保存的本机和导出副本请联系讲师删除。'
  }
  if(action==='cloudPermission'){
   extra.allow=!p.cloudAllowed
   msg=extra.allow?'同意结题后由活动讲师将脱敏案例文字保存在微信云端，用于内部教学。讲师可跨设备查看、编辑和导出，包括此前保存的案例。保留至撤销授权，撤销时删除云端案例。已导出的文件需联系讲师删除。不同意不影响结题。':'确认撤销并删除云端案例？此操作不可恢复。本机和导出副本请联系讲师删除。申报和结题记录不受影响。'
  }
  if(action==='close')msg+='。结题后，步骤、附件与成绩将锁定。'+(!p.grade?'当前没有登记成绩，确认无需评审？':'')
  if(action==='grade'){extra.jury=M.code(jury);if(p.grade){extra.replace=p.grade.code;msg+='。将替换此前登记的 '+p.grade.total+' 分，原记录保留。'}}
  if(!await V.confirm(labels[action],msg,'确认'))return
  return this.run(labels[action],async()=>{
   const result=await this.request('project',extra)
   const consumed=['hand','pass','revise','close'].includes(action)
   if(consumed)V.put(this.draftKey,{})
   this.show(result,labels[action]+' · 已保存',!consumed)
   this.setData({showSchedule:false,showGrade:false})
   V.scroll()
  })
 },
 fileFn(){
  let version=this.data.r.version
  return async(action,args)=>{
   const result=await this.request('file',{action,...args,version})
   if(result.version)version=result.version
   return result
  }
 },
 async fileAction(e){
  const {k,id}=V.field(e)
  if(this.data.busy)return
  const f=this.data.files.find(x=>x.id===id)
  if(k==='drop'&&!await V.confirm('移除材料','确认永久移除「'+f.name+'」？','移除'))return
  return this.run('准备材料',async()=>{
   const fn=this.fileFn(),progress=busy=>{if(!this.gone)this.setData({busy})}
   if(k==='open')return B.open(fn,f,progress)
   this.stash()
   const add=k==='add'||k==='resume'
   const file=add?await B.pick():null
   if(add&&!file)return
   try{
    if(add)await B.upload(fn,file,progress,k==='resume'?f:null)
    else await B.drop(fn,id,progress)
   }catch(err){
    try{this.show(await this.request('detail'),'',true)}catch(ignore){}
    throw err
   }
   this.show(await this.request('detail'),add?(this.data.p?'上传完成，可在当前步骤勾选材料':this.data.r.state==='returned'?'材料已更新，请返回申报详情，核对后重新提交':'申报材料已上传'):'材料已移除',true)
  })
 },
 copy(){
  const {p,r}=this.data
  V.copy([r.team+' · '+r.title,r.serial+'　'+p.label,p.current&&p.current.title,p.lead&&'责任人 '+p.lead,p.due&&'请于 '+p.due+' 前跟进',this.data.focusLog&&this.data.focusLog.text].filter(Boolean).join('\n'))
 },
 exportOne(){X.download((this.data.local?'演示-':'')+'辅导记录-'+this.data.r.serial,P.listSheets([this.record]))},
 async saveCase(){
  const {local,r,caseName,caseTags,caseBody}=this.data
  if(!await V.confirm('确认已脱敏','请核对无姓名、电话、工号、客户及其他敏感信息。仅在本机案例库保存文字，默认不在课堂展示。','已核对'))return
  return this.run('正在核对授权',async()=>{
   const latest=await this.request('detail')
   M.check(latest.admin&&latest.record.flow&&latest.record.flow.caseAllowed&&latest.record.flow.status==='closed','授权或状态已变化，请刷新')
   const F=require('../../lib/firm'),db=local?{caseManage:[]}:F.read()
   const id='p-'+r.id
   M.check(!db.caseManage.some(c=>c.id===id),'此项目已整理，请到案例库编辑原记录')
   F.append(db,'caseManage',{id,title:caseName,tags:caseTags,body:caseBody,source:'仅内部教学 · 组长同意 · '+r.serial,allow:false})
   if(!local)M.check(F.write(db),'请检查本机存储空间')
   this.setData({caseEdit:false,hint:local?'演示校验完成，未写入正式案例库':'已存入本机案例库，默认不对外展示'})
   V.scroll()
  })
 }
})
