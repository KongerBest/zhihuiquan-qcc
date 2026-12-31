const A=require('../../lib/apply')
const M=require('../../lib/apply-model')
const P=require('../../lib/pathway')
const C=require('../../lib/center-link')
const Exchange=require('../../lib/exchange')
const Notify=require('../../lib/review-reminder')
const D=require('../../lib/apply-demo')
const {download}=require('../../lib/xlsx')
const get=e=>e.currentTarget.dataset
const scroll=()=>wx.pageScrollTo({scrollTop:0,duration:0})
const confirm=(title,content,button)=>new Promise(resolve=>wx.showModal({title,content,confirmText:button||'确定',success:r=>resolve(!!r.confirm),fail:()=>resolve(false)}))
const listText=targets=>targets.map(t=>t.dept+' '+t.goal).join('\n')
const issueTexts=['请补充选题的现状数据、统计周期和数据来源。','请明确课题的改善对象与范围。','请核对小组成员和分工，名单中无需重复填写组长。','请确认课题类型及所属部门。']
function eventView(s){
 return {...s,external:s.kind===M.KINDS[1],showCode:M.humanCode(s.code)}
}
Page({
 data:{
  syncLost:false,receiptPending:false,notice:null,link:'',batch:false,picks:[],batchText:'',batchSource:'',projects:[],projectSize:0,flowFilter:'',flowTabs:[],discardOn:false,confirmName:'',mode:'landing',role:0,local:false,preview:false,busy:false,busyText:'',error:'',hint:'',roles:A.PAGES,
  activities:[],mine:[],drafts:[],loadingDone:false,invite:'',settings:D.defaultSettings(),kinds:M.KINDS,
  event:null,form:M.blankForm(),record:null,step:1,steps:['课题信息','小组成员','确认提交'],types:M.TYPES,tracks:M.TRACKS,
  issueTexts,note:'',consent:false,memberCount:1,teamList:[],deptNames:[],deptIndex:0,trainOptions:['未填写','全员参加过','部分参加过','均未参加过'],
  list:[],more:false,pageNumber:1,totalPages:1,filters:[],filter:'all',query:'',stats:{},units:[],tab:0,slice:12,searchSize:0,
  expanded:false,changed:false,existing:false,tabNames:['申报列表','部门进度','项目进度'],dataMode:'cloud',hasContacts:false,
  today:M.day(),shareable:false,fromCode:false,source:'',manager:false,log:[],canEdit:false,trainIndex:0,seed:'QCC2DEMA2826',exportNote:'',unitPick:'',editingId:''
 },
 onLoad(opts={}){
   const preview=!!wx.downloadLocal,link=opts.link||'',local=!link&&(preview||opts.demo==='1')
   this.setData({link,local,preview,role:link||opts.code||opts.role==='team'?1:0,invite:M.code(opts.code),shareable:!link&&!local,fromCode:!!opts.code})
   if(opts.draft)this.resume({currentTarget:{dataset:{code:opts.draft,id:opts.record||''}}})
   else if(opts.id&&opts.event)this.detail(opts.event,opts.id)
   else if(opts.event&&opts.role!=='team'&&!link){this.setData({tab:opts.view==='project'?2:opts.view==='units'?1:0,flowFilter:opts.flow||'',filter:['pending','returned'].includes(opts.view)?opts.view:'all'});this.manage(opts.event,true)}
   else if(opts.code&&!(link&&opts.resume==='1'))this.join()
   else this.refresh()
 },
 practice(){if(!this.data.link)wx.navigateTo({url:'/pages/rehearsal/index'})},
 onShow(){
   if(this.hidden&&!this.data.busy&&['landing','manage','detail'].includes(this.data.mode))this.refresh()
   this.hidden=false
   clearInterval(this.syncTimer)
   if(!this.data.preview&&!this.data.link)this.syncTimer=setInterval(()=>this.syncCloud(),5000)
 },
 privacy(){require('../../lib/privacy').open()},
 scanEvent(){
   wx.scanCode({success:r=>{
    const m=/^ZHQA:([A-Z2-9]{12})$/.exec(r.result)
    if(!m)return wx.showToast({title:'请扫描申报活动码',icon:'none'})
    this.setData({invite:m[1]});this.join()
   }})
 },
 async syncCloud(){
  const d=this.data,{event,record,mode,role}=d,epoch=this.epoch
  const safe=()=>!this.hidden&&!this.disposed&&!d.local&&!d.link&&!d.busy&&!d.batch&&!d.discardOn&&!d.note&&!d.picks.length&&d.mode===mode&&d.role===role&&this.epoch===epoch
  if(!safe()||this.syncing||Date.now()<(this.nextSync||0))return
  this.syncing=true
  try{
   if(mode==='landing'){
    const r=await this.request(role===0?'owned':'mine',{page:0})
    if(!safe())return
    if(r.more){if(d.loadingDone)await this.loadList(safe);return}
    this.setData(role===0?{activities:r.rows.map(eventView)}:{mine:r.rows.map(A.styleRow).sort((a,b)=>b.updated-a.updated)})
   }else if(mode==='manage'&&event){
    const r=await this.request('manage',{code:event.code})
    if(safe()&&r.event.revision!==event.revision)this.showManage(r,true,'已同步云端变更',true)
   }else if(mode==='detail'&&event&&record){
    const r=await this.request('detail',{code:event.code,id:record.id})
    if(safe()&&(r.record.version!==record.version||r.event.settingRev!==event.settingRev))this.showRecord(r,'已同步云端变更')
   }else return
   if(safe()){this.nextSync=0;this.misses=0;if(d.syncLost)this.setData({syncLost:false})}
  }catch(e){if(safe()){
   if(A.unavailable(e))return this.unavailable()
   this.misses=(this.misses||0)+1
   this.nextSync=Date.now()+Math.min(30000,4500*2**(this.misses-1))
   if(!d.syncLost)this.setData({syncLost:true})
  }}
  finally{this.syncing=false}
 },
 onHide(){clearInterval(this.syncTimer);this.hidden=true;this.backup()},
 onUnload(){clearInterval(this.syncTimer);this.backup();this.disposed=true},
 onPullDownRefresh(){this.refresh().finally(()=>{if(wx.stopPullDownRefresh)wx.stopPullDownRefresh()})},
 onShareAppMessage(e={}){
   const s=this.data.event
   if(s&&!this.data.local&&this.data.mode==='manage'&&e.from==='button')return {imageUrl:'/assets/apply-share.png',title:s.name+'｜提交 QCC 课题',path:'/pages/apply/index?role=team&code='+s.code}
   return {imageUrl:'/assets/apply-share.png',title:'质慧圈 · QCC 课题申报',path:'/pages/apply/index?role=team'}
 },
 backup(){
   if(this.data.mode==='form'&&this.data.changed){
     try{this.writeDraft()}catch(e){this.setData({error:'本机草稿保存失败，请检查存储空间'})}
   }
 },
 field(e){
   const {k}=get(e)
   const v=e.detail.value
   if(k==='query'){this.setData({query:v,slice:12});this.filterList();return}
   this.setData({[k]:v,error:''})
 },
 setPage(mode,patch={}){
   const title=({landing:'课题申报',settings:'活动设置',manage:'申报管理',form:'小组申报',detail:'申报详情',invited:'确认活动'})[mode]
   wx.setNavigationBarTitle({title})
   this.setData({mode,error:'',hint:'',...patch})
   scroll()
 },
 async unavailable(){
   this.allRows=[];this.nextSync=0;this.misses=0
   this.setPage('landing',{syncLost:false,loadingDone:false,event:null,record:null,activities:[],mine:[],list:[],projects:[],teamList:[],picks:[],note:'',manager:false,batch:false,discardOn:false,hint:'活动或记录已移除，或当前微信无权查看。已返回列表。'})
   const epoch=this.epoch
   try{await this.loadList(()=>!this.disposed&&epoch===this.epoch)}catch{if(!this.disposed&&epoch===this.epoch)this.setData({syncLost:true})}
 },
 async work(label,fn){
   if(this.data.busy)return
   this.epoch=(this.epoch||0)+1
   this.setData({busy:true,busyText:label,error:'',hint:''})
   try{await fn();this.nextSync=0;this.misses=0;if(!this.disposed)this.setData({syncLost:false})}catch(e){
     if(!this.disposed&&A.unavailable(e)&&['manage','detail','landing'].includes(this.data.mode))return await this.unavailable()
     if(!this.disposed){
       const msg=e.explain||'操作没有完成，请检查网络与本机存储后重试'
       this.setData({error:msg})
       wx.showToast({title:msg,icon:'none',duration:3000})
     }
   }finally{
     if(!this.disposed)this.setData({busy:false,busyText:''})
   }
 },
 request(op,args={}){
   return A.api(this.data.local,this.data.role===0,{op,...args},this.data.link)
 },
 scope(){return this.data.link?'pc-'+C.link(this.data.link,'apply').scope:this.data.local},
 async loadList(guard){
   const organiser=this.data.role===0,rows=[]
   let page=0,more=true
   while(more){
     const result=await this.request(organiser?'owned':'mine',{page:page++})
     rows.push(...result.rows)
     more=result.more
   }
   if(typeof guard==='function'&&!guard())return
   if(organiser)this.setData({activities:rows.map(eventView),loadingDone:true})
   else this.setData({mine:rows.map(A.styleRow).sort((a,b)=>b.updated-a.updated),loadingDone:true})
 },
 async refresh(){
   if(this.data.busy)return
   const {mode,event,record}=this.data
   if(mode==='landing'){
    this.setData({drafts:A.drafts(this.scope())})
    return this.work('正在加载',()=>this.loadList())
   }
   if(mode==='manage')return this.manage(event.code,true)
   if(mode==='detail')return this.detail(event.code,record.id)
   if(mode==='invited')return this.join()
 },
 landing(){
   if(this.data.busy)return
   this.backup()
   this.setPage('landing',{batch:false,picks:[],batchText:'',batchSource:'',manager:false,loadingDone:false,event:null,record:null,changed:false,form:M.blankForm(),note:'',teamList:[],list:[],consent:false})
   return this.refresh()
 },
 role(e){
   if(this.data.busy)return
   const k=Number(get(e).role)
   this.setData({role:k,invite:'',loadingDone:false,activities:[],mine:[],error:'',hint:''})
   return this.refresh()
 },
 switchMode(){
   if(this.data.busy||this.data.link||this.data.preview)return
   const local=!this.data.local
   this.setData({local,shareable:!local,invite:'',activities:[],mine:[],drafts:[],loadingDone:false})
   return this.landing()
 },
 async resetDemo(){
   if(!this.data.local||this.data.busy||this.data.mode!=='landing')return
   if(!await confirm('恢复 4 份示例','本机演示中的活动、申报和演示草稿会被替换。微信云端、正式草稿、课堂和评分记录都不会改变。','恢复示例'))return
   if(this.disposed||!this.data.local||this.data.mode!=='landing')return
   return this.work('正在恢复示例',async()=>{
     await A.resetDemo()
     this.allRows=[]
     this.setData({invite:'',activities:[],mine:[],drafts:[],loadingDone:false})
     await this.loadList()
     this.setData({hint:'已恢复 4 份示例，演示截止日已更新。'})
     scroll()
   })
 },
 openSettings(e){
   if(this.data.busy)return
   const existing=!!(e&&get(e).edit)
   const s=this.data.event
   const settings=existing?{name:s.name,kind:s.kind,prefix:s.prefix,end:s.end,fixEnd:s.fixEnd,memo:s.memo,targets:listText(s.targets)}:D.defaultSettings()
   this.setPage('settings',{settings,existing})
 },
 settingField(e){
   const {k,v}=get(e),settings={...this.data.settings,[k]:v||e.detail.value}
   if(k==='end'&&settings.end>settings.fixEnd)settings.fixEnd=settings.end
   this.setData({settings,error:''})
 },
 sampleSettings(){
   if(this.data.local)this.setData({settings:D.sampleSettings()})
 },
 saveSettings(){
   return this.work('正在保存活动',async()=>{
    const {settings,event:s,existing}=this.data
    M.settings(settings,M.day(),existing?{...s,total:s.stats.total}:null)
    const val=await this.request(existing?'settings':'create',existing?{code:s.code,settingRev:s.settingRev,settings}:{settings})
    await this.loadManage(val.event.code,false,existing?'已更新活动':'活动已创建，可把活动码发给小组')
   })
 },
 toggleDiscard(){this.setData({discardOn:!this.data.discardOn,confirmName:''})},
 async discard(){
   const s=this.data.event
   if(this.data.busy)return
   if(!s.paused||this.data.confirmName!==s.name)return wx.showToast({title:'请填写完整的活动名称',icon:'none'})
   if(!await confirm('永久删除本场试填','确认删除「'+s.name+'」？删除后无法恢复。','确认删除'))return
   let removed=false
   await this.work('正在清理',async()=>{
     await this.request('discard',{code:s.code,revision:s.revision,confirmName:this.data.confirmName})
     removed=true
   })
   if(removed)return this.landing()
 },
 async pause(){
   const s=this.data.event
   if(this.data.busy||!await confirm(s.paused?'恢复收件':'暂停收件',s.paused?'恢复后仍按活动设置中的截止日收件。':'暂停后，小组暂时不能新报或补正。已提交的申报仍可审核。'))return
   return this.work('正在更新',async()=>{
     await this.request('pause',{code:s.code,settingRev:s.settingRev,paused:!s.paused})
     await this.loadManage(s.code,true)
   })
 },
 copy(e){
   const k=get(e).k,{event:s,units,record:r}=this.data
   const value=k==='code'?s.code:k==='invite'?A.invite(s):k==='remind'?A.follow(s,units):A.receipt(s,r)
   wx.setClipboardData({data:value})
 },
 join(){
   return this.work('正在核对活动',async()=>{
     const token=A.parseInvite(this.data.invite)
     M.check(token.length===12,'请输入老师发来的 12 位活动码')
     const val=await this.request('join',{code:token})
     const s=eventView(val.event)
     this.setPage('invited',{event:s,invite:s.code,role:1,manager:false,drafts:A.drafts(this.scope()).filter(d=>d.code===s.code&&!d.id)})
   })
 },
 demoJoin(){
   if(this.data.local){this.setData({invite:this.data.seed});return this.join()}
 },
 openManage(e){return this.manage(get(e).code,false)},
 manage(token,keep){return this.work('正在读取申报',()=>this.loadManage(token,keep))},
 async loadManage(token,keep,hint=''){
   const res=await this.request('manage',{code:token})
   this.showManage(res,keep,hint)
 },
 showManage(res,keep,hint='',quiet=false){
   const s=eventView(res.event),rows=res.rows.map(A.styleRow),{stat,units}=M.summary(s,rows)
   const filters=[['all','全部',stat.total],['pending','待审核',stat.pending],['returned','待修改',stat.returned],['approved','已立项',stat.approved]].map(a=>({key:a[0],name:a[1],n:a[2]}))
   this.allRows=rows
   if(quiet){this.setData({event:s,stats:stat,units,filters,hint});this.filterList();return}
   this.setPage('manage',{batch:false,picks:[],batchText:'',batchSource:'',discardOn:false,confirmName:'',event:s,record:null,manager:true,stats:stat,units,filters,hint,hasContacts:false,
    ...(keep?{}:{tab:0,flowFilter:'',query:'',unitPick:'',filter:'all',slice:12,expanded:false})})
   this.filterList()
 },
 filterList(){
   const {filter,query,slice,unitPick,flowFilter,picks,batch}=this.data,q=M.nameKey(query)
   const selected=(this.allRows||[]).filter(r=>(!unitPick||r.dept===unitPick)&&(filter==='all'||r.state===filter)&&(!q||M.nameKey([r.dept,r.leader,r.title,r.team,r.serial,r.track].join(' ')).includes(q)))
   if(batch&&this.data.batchSource)selected.sort((a,b)=>Number(picks.includes(b.id))-Number(picks.includes(a.id)))
   const approved=(this.allRows||[]).filter(r=>r.state==='approved')
   const counts=P.counts(approved)
   const flowTabs=['','submitted','revise','doing','ready','closed'].map(k=>({k,name:k?P.labels[k]:'全部',n:k?counts[k]:approved.length}))
   const projects=approved.filter(x=>(!flowFilter||x.flowState===flowFilter)&&(!q||M.nameKey([x.team,x.title,x.dept,x.serial,x.followBy].join(' ')).includes(q))).map(x=>({...x,label:P.labels[x.flowState],progress:x.stepCount?Math.round(x.phase*100/x.stepCount):0,late:x.due&&x.due<M.day()&&x.flowState!=='closed'})).sort((a,b)=>(+!!b.late)-(+!!a.late)||+(b.flowState==='submitted')-+(a.flowState==='submitted')||(a.due||'9999').localeCompare(b.due||'9999'))
   const n=this.data.tab===2?projects.length:selected.length
   const totalPages=Math.max(1,Math.ceil(n/12)),pageNumber=Math.max(1,Math.min(totalPages,slice/12))
   const start=(pageNumber-1)*12,end=start+12
   this.setData({projects:this.data.tab===2?projects.slice(start,end):[],projectSize:projects.length,flowTabs,
    list:this.data.tab===0?selected.slice(start,end).map(x=>({...x,checked:batch&&picks.includes(x.id)})):[],
    slice:end,pageNumber,totalPages,searchSize:selected.length,more:pageNumber<totalPages})
 },
 select(e){
   if(this.data.busy)return
   const {k,v}=get(e)
   if(k==='more'||k==='previous'){
    this.setData({slice:this.data.slice+(k==='more'?12:-12)})
    wx.pageScrollTo({selector:'#reg-tabs',duration:0})
   }
   if(k==='filter')this.setData({filter:v,slice:12,batch:false,picks:[]})
   if(k==='flow')this.setData({flowFilter:v||'',slice:12})
   if(k==='tab')this.setData({tab:Number(v),slice:12,query:'',unitPick:'',batch:false,picks:[]})
   if(k==='expand')this.setData({expanded:!this.data.expanded})
   if(k==='unit')this.setData({batch:false,picks:[],unitPick:v||'',tab:0,slice:12,filter:'all',query:''})
   if(k==='contacts')this.setData({hasContacts:!this.data.hasContacts})
   this.filterList()
 },
 async fetchRecords(list,s){
    const rows=[]
    for(let i=0;i<list.length;i+=20){
       const res=await this.request('export',{code:s.code,revision:s.revision,ids:list.slice(i,i+20).map(x=>x.id)})
       rows.push(...res.rows)
       this.setData({busyText:'正在整理 '+rows.length+' / '+list.length})
    }
    const check=await this.request('manage',{code:s.code})
    M.check(check.event.revision===s.revision,'活动有新变动，请刷新后重新导出')
    return rows
 },
 async importClass(){
   if(this.data.busy)return
   const {event:s,local}=this.data
   const approved=this.allRows.filter(r=>r.state==='approved')
   if(!approved.length||!await confirm('导入讲师工作台',local?'将 '+approved.length+' 个示例小组放入临时体验班，退出即清空。':'将本场 '+approved.length+' 个立项小组、成员姓名和课题带到本机班级。不导入电话和工号，重复导入仅补充新组。','继续'))return
   await this.work('正在建立辅导班',async()=>{
    const rows=await this.fetchRecords(approved,s)
    const T=require('../../lib/training')
    const state=local?{classes:[],active:''}:T.read()
    const result=require('../../lib/apply-class').bridge(state,s,rows,local)
    if(local){
     result.next.classes.forEach(c=>{c.demo=true})
     require('../../lib/handoff').send(result.next)
    }else{
     try{wx.setStorageSync(T.key,result.next)}catch(e){M.fail('导入失败，请检查本机存储空间，原有班级未变动')}
    }
    wx.navigateTo({url:'/pages/studio/index?tab=2'+(local?'&trial=1':''),success:()=>{
     if(!local)wx.showToast({title:result.added?'已导入 '+result.added+' 组':'本机已导入全部小组',icon:'none'})
    }})
   })
 },
 reuse(){
   const s=this.data.event
   const settings={...D.defaultSettings(),name:s.name,kind:s.kind,targets:listText(s.targets),memo:s.memo,prefix:''}
   this.setPage('settings',{existing:false,settings,hint:'沿用部门名单和填报说明。请修改活动名、前缀和截止日，新活动不带入任何申报。'})
 },
 async exportList(){
   if(this.data.busy)return
   const {event:s,hasContacts}=this.data
   const list=this.allRows
   if(!list||!list.length)return
   if(!await confirm('导出本场 '+list.length+' 份申报','包含成员姓名、课题、部门进度和审核记录。'+(hasContacts?'本次还包含工号和电话。':'默认不含工号和电话。')+'请妥善保管导出的文件。','导出'))return
   return this.work('正在整理申报',async()=>{
    const rows=await this.fetchRecords(list,s)
    const filename=(this.data.local?'演示-':'')+'申报台账-'+s.prefix+'-'+s.code.slice(-4)+(hasContacts?'-含联系方式':'')
    download(filename,A.sheets(s,rows,hasContacts))
    this.setData({hasContacts:false})
   })
 },
 importAdvice(){
   const {event:s,manager}=this.data
   if(this.data.busy||!manager||!s||s.schemaVersion<3)return
   return this.work('请选择审核建议文件',async()=>{
    const pick=wx.pickMaterial||wx.chooseMessageFile
    M.check(pick,'请在手机微信中打开此活动')
    const file=await new Promise(resolve=>pick({type:'file',extension:['json'],count:1,success:r=>resolve(r.tempFiles[0]),fail:()=>resolve(null)}))
    if(!file||this.disposed)return
    M.check(/\.json$/i.test(file.name)&&file.size>0&&file.size<=Exchange.MAX,'请选择原始审核建议文件，大小不能超过 16 KB')
    let raw
    try{
     raw=file.read?require('../../lib/inflate').decode(await file.read(0,file.size)):wx.getFileSystemManager().readFileSync(file.path,'utf8')
    }catch(e){M.fail('无法读取建议，请在微信中重新下载文件后再试')}
    this.setData({busyText:'正在核对申报版本'})
    const result=await this.request('manage',{code:s.code})
    if(this.disposed||this.data.mode!=='manage'||this.data.event.code!==s.code)return
    const advice=Exchange.validate(raw,result.rows)
    const label=advice.approve?'通过立项':'退回修改'
    const teams=advice.rows.map(r=>r.team+' · '+r.title).join('\n')
    if(!await confirm('导入 '+advice.rows.length+' 组建议',teams+'\n建议'+label+(advice.note?'\n'+advice.note:'')+'\n只预填选择和意见，尚未审核。','预填建议'))return
    if(this.disposed||this.data.mode!=='manage')return
    this.showManage(result,false)
    this.setData({batch:true,batchText:advice.note,batchSource:label,picks:advice.rows.map(r=>r.id),query:'',unitPick:'',filter:'pending',expanded:false,tab:0,slice:12})
    this.filterList()
   })
 },
 toggleBatch(){
   if(this.data.busy)return
   const batch=!this.data.batch
   this.setData({filter:batch?'pending':'all',picks:[],batchText:'',batchSource:'',batch,error:'',hint:'',slice:12})
   this.filterList()
 },
 async batchDecide(e){
   const {picks,batchText,event:s}=this.data,approve=get(e).k==='yes'
   if(this.data.busy||!picks.length)return wx.showToast({title:'请先勾选小组',icon:'none'})
   if(!approve&&!batchText.trim())return this.setData({error:'请写明统一退回意见'})
   const rows=this.allRows.filter(r=>picks.includes(r.id)&&r.state==='pending')
   if(rows.length!==picks.length)return this.setData({error:'待审列表有更新，请刷新核对'})
   if(!await confirm(approve?'批量通过立项':'批量退回修改',rows.map(r=>r.team+' · '+r.title).join('\n')+'\n共 '+rows.length+' 组。'+(approve?'将逐组编号。':'请确认退回理由适用于每组。')+(batchText?'\n意见：'+batchText:''),approve?'确认通过':'确认退回'))return
   return this.work('正在批量审核',async()=>{
    const result=await this.request('batchReview',{code:s.code,entries:rows.map(r=>({id:r.id,version:r.version})),approve,note:batchText})
    this.setData({filter:'all'})
    await this.loadManage(s.code,true,'已'+(approve?'立项':'退回')+' '+rows.length+' 组'+Notify.status(result))
   })
 },
 openPath(e){
   const {event,manager,local,record,link}=this.data
   const id=get(e).id||(record&&record.id)
   if(id)wx.navigateTo({url:'/pages/path/index?code='+event.code+'&id='+id+'&admin='+(manager?1:0)+(local?'&demo=1':'')+(link?'&link='+encodeURIComponent(link):'')})
 },
 jury(){
   const {event,local}=this.data
   wx.navigateTo({url:'/pages/jury/index?role=host&event='+event.code+(local?'&demo=1':'')})
 },
 async exportFlow(){
   const s=this.data.event,approved=this.allRows.filter(x=>x.state==='approved')
   if(this.data.busy||!approved.length||!await confirm('导出项目进度','包含全场 '+approved.length+' 个项目的进度、计划与实际、已登记成绩和辅导内容。不含材料原件，请妥善保管。','导出'))return
   return this.work('正在准备项目台账',async()=>{
    const rows=[]
    for(const entry of approved){
     if(this.disposed)return
     const out=await this.request('export',{code:s.code,revision:s.revision,ids:[entry.id],full:true})
     rows.push(...out.rows)
     this.setData({busyText:'正在整理 '+rows.length+' / '+approved.length})
    }
    const check=await this.request('manage',{code:s.code})
    M.check(check.event.revision===s.revision,'活动有新变动，请刷新后重新导出')
    download((this.data.local?'演示-':'')+'项目进度-'+s.prefix,P.listSheets(rows))
   })
 },
 openRow(e){
   const {id,code}=get(e)
   if(this.data.batch&&this.data.mode==='manage'){
    const picks=this.data.picks.includes(id)?this.data.picks.filter(x=>x!==id):[...this.data.picks,id]
    if(picks.length>10)return wx.showToast({title:'每次最多勾选 10 组',icon:'none'})
    this.setData({picks,error:'',batchSource:''})
    return this.filterList()
   }
   return this.detail(code||this.data.event.code,id)
 },
 detail(code,id){
   return this.work('正在查看申报',async()=>{
    const prev=this.data.record,keptNote=this.data.note
    const value=await this.request('detail',{code,id})
    this.showRecord(value)
    if(prev&&prev.id===id&&prev.version===value.record.version&&keptNote)this.setData({note:keptNote})
   })
 },
 showRecord(value,hint=''){
   const s=eventView(value.event),record=A.styleRow(value.record)
   // The separate project page loads the full file history on demand.
   delete record.flow
   const manager=this.data.role===0&&!!value.admin
   this.setPage('detail',{notice:!this.data.local&&!this.data.link&&!manager&&value.mine&&value.notice||null,event:s,record,manager,note:'',form:record.form,teamList:M.people(record.form),hint,changed:false,
     expanded:false,consent:false,log:record.trail.map(t=>({...t,time:M.dateTime(t.at),fields:t.changed.join('、')})).reverse(),
     canEdit:!manager&&value.mine&&(record.state==='returned'?s.fix:record.state==='withdrawn'&&s.open)})
 },
 changeSubscription(){
   const {notice,record:r,event:s}=this.data
   if(!notice||this.data.busy||!r||r.state!=='pending'||this.data.local||this.data.link)return
   return this.work('正在核对订阅',async()=>{
    const accept=!notice.requested
    if(accept&&!await Notify.optIn(notice.template))return this.setData({hint:'未开启本次订阅，可在「我的申报」查看结果。'})
    if(!accept&&!await confirm('取消本轮提醒','本次审核完成时将不再向你发送提醒。','取消订阅'))return
    const value=await this.request('reviewNotice',{code:s.code,id:r.id,version:r.version,template:notice.template,accept})
    this.showRecord(value,accept?'已申请本轮审核提醒，可随时取消。':'已取消本轮审核提醒。')
   })
 },
 addReason(e){
   const t=issueTexts[Number(get(e).i)]
   if(!this.data.note.includes(t))this.setData({note:(this.data.note?this.data.note+'\n':'')+t,error:''})
 },
 async decide(e){
   const {record:r,event:s,note}=this.data
   const approve=get(e).op==='approve'
   if(this.data.busy)return
   if(!approve&&!note.trim()){this.setData({error:'请写清要补充或修改的内容'});wx.showToast({title:'请先写退回意见',icon:'none'});return}
   if(!await confirm(approve?'通过立项':'退回修改',approve?'为「'+r.team+'」分配本场正式编号，确认后锁定申报。':'退回给「'+r.team+'」修改。'+(!s.fix?'目前无法补正，请在活动设置中恢复收件或延长补正期限。':''),approve?'通过':'退回'))return
   return this.work('正在记录审核',async()=>{
    const result=await this.request(approve?'approve':'return',{code:s.code,id:r.id,version:r.version,note})
    this.showRecord(result,(approve?'已立项，编号 '+result.record.serial:'已退回，组长可在我的申报查看意见')+Notify.status(result))
   })
 },
 async withdraw(){
   if(this.data.busy||!await confirm('撤回这份申报','撤回后不计入实报数。仅在首次申报期内可以重新提交。','撤回'))return
   return this.work('正在撤回',async()=>{
    const {event:s,record:r}=this.data
    this.showRecord(await this.request('withdraw',{code:s.code,id:r.id,version:r.version}),'已撤回，不计入活动统计')
   })
 },
 async printForm(){
   const {record:r,event:s,local}=this.data
   if(!r||!s||this.data.busy)return
   if(!await confirm('导出小组申报表','将生成可打印的 Excel 登记表，包含姓名、成员分工和审核意见，预留线下签字位置。默认不含电话和工号。','导出'))return
   const {registration}=require('../../lib/registration')
   download((local?'演示-':'')+'小组申报表-'+(r.serial||r.id.slice(-6)),registration(s,r,false,local))
 },
 review(){
   if(this.data.local||!this.data.manager||this.data.record.state!=='approved')return
   const {event:s,record:r}=this.data
   require('../../lib/handoff').send({team:r.team,event:s.name,title:r.title})
   wx.navigateTo({url:'/pages/review/index?create=1&fromApply=1'})
 },
 back(){
   if(this.data.busy)return
   const {mode,event:s,manager,existing,record:r}=this.data
   if(mode==='settings'&&existing||mode==='detail'&&manager)return this.manage(s.code,true)
   if(mode==='form'&&r){this.backup();return this.detail(s.code,r.id)}
   return this.landing()
 },
 begin(){
   const {event:s,record:r}=this.data
   const id=r?r.id:''
   const d=A.drafts(this.scope()).find(d=>d.code===s.code&&d.id===id&&(!id||d.version===r.version))
   this.openForm(s,r,d)
 },
 openForm(s,r,d){
   const f=d?d.form:r?r.form:M.blankForm()
   this.submitKey=s.schemaVersion>=3&&d&&d.submitKey||''
   this.setPage('form',{event:s,receiptPending:!!this.submitKey,step:1,form:f,record:r,manager:false,editingId:r?r.id:'',deptNames:s.targets.length?['请选择所属单位',...s.targets.map(t=>t.dept)]:[],
    deptIndex:1+s.targets.findIndex(t=>t.dept===f.dept),consent:false,memberCount:1+f.members.split('\n').filter(M.txt).length,
    changed:false,hint:d?'已恢复本机草稿，提交前请核对资料':'',trainIndex:Math.max(0,this.data.trainOptions.indexOf(f.trained))})
 },
 resume(e){
   const {code,id}=get(e)
   return this.work('正在检查草稿',async()=>{
     const d=A.drafts(this.scope()).find(x=>x.code===code&&x.id===id)
     M.check(d,'草稿不存在，请刷新')
     if(d.submitKey){
      const found=await this.request('receipt',{code,id,submitKey:d.submitKey})
      if(found.confirmed)return this.showReceipt(found,d)
     }
     const out=await this.request(id?'detail':'join',{code,id})
     if(id)M.check(out.mine&&out.record.version===d.version,'申报已更新，请从我的申报打开最新版本')
     M.check(id&&out.record.state==='returned'?out.event.fix:out.event.open,'当前已停止收件，请联系老师')
     this.openForm(eventView(out.event),out.record||null,d)
   })
 },
 async clearDraft(e){
   const {code,id}=get(e)
   if(!await confirm('删除本机草稿','不会影响已提交的申报。','删除'))return
   this.setData({drafts:A.saveDraft(this.scope(),{code,id},true)})
 },
 writeDraft(){
   const {local,event:s,record:r,form}=this.data
   const drafts=A.saveDraft(this.scope(),{code:s.code,id:r?r.id:'',version:r?r.version:0,submitKey:this.submitKey||'',form,name:s.name,time:M.dateTime(Date.now())})
   this.setData({drafts})
 },
 saveDraft(){
   try{
     this.writeDraft()
     this.setData({changed:false})
     wx.showToast({title:'已存本机草稿',icon:'none'})
     return this.landing()
   }catch(e){this.setData({error:'草稿保存失败，请检查本机存储空间'})}
 },
 formField(e){
   const {k,v}=get(e)
   const val=v||e.detail.value,patch={}
   let field=val
   if(k==='dept'&&this.data.deptNames.length){patch.deptIndex=Number(val);field=patch.deptIndex?this.data.deptNames[patch.deptIndex]:''}
   if(k==='trained'){patch.trainIndex=Number(val);field=this.data.trainOptions[patch.trainIndex]||'';if(!patch.trainIndex)field=''}
   if(k==='members')patch.memberCount=1+val.split('\n').filter(M.txt).length
   this.setData({...patch,form:{...this.data.form,[k]:field},error:'',changed:true,hint:'',consent:false})
 },
 fillSample(){
   if(!this.data.local)return
   const f={...D.sampleForm(0),team:'晨光圈',title:'缩短收料等待时间',reason:'上月记录 26 批收料，等待时间平均 36 分钟，占用一条运输通道。'}
   const deptNames=this.data.deptNames
   if(deptNames.length)f.dept=deptNames[1]
   this.setData({form:f,deptIndex:deptNames.length?1:0,memberCount:3,changed:true,consent:false,error:''})
 },
 goStep(e){
   if(this.data.busy)return
   const dest=Number(get(e).step)
   try{
     const {step,form,event:s}=this.data
     if(dest>step)M.formFields(form,s,step,Date.now())
     this.setData({step:dest,error:'',hint:'',consent:false,...(dest===3?{teamList:M.people(form)}:{})})
     scroll()
   }catch(e){this.setData({error:e.explain||'请核对表单'});wx.showToast({title:this.data.error,icon:'none'})}
 },
 consent(){this.setData({consent:!this.data.consent,error:''})},
 showReceipt(result,d){
   const {record}=result
   let hint='已核对收件，同一份申报只登记一次。'
   const differs=Object.keys(M.labels).some(k=>M.txt(record.form[k])!==M.txt(d.form[k]))
   if(differs)hint+='本机另有修改未提交，草稿仍在，请先核对当前记录。'
   else try{A.saveDraft(this.scope(),{code:d.code,id:d.id||''},true)}catch(e){hint+='请清理本机草稿。'}
   this.submitKey=''
   A.expire()
   this.showRecord(result,hint)
 },
 verifyReceipt(){
   if(!this.submitKey||this.data.mode!=='form')return
   return this.work('正在核对收件',async()=>{
    const {event:s,record:r,form}=this.data
    const key={code:s.code,id:r?r.id:'',submitKey:this.submitKey}
    const result=await this.request('receipt',key)
    if(result.confirmed)return this.showReceipt(result,{...key,form})
    this.setData({hint:'暂未查到这次收件。草稿已保留，可核对后重新提交。'})
   })
 },
 submit(){
   return this.work('正在提交申报',async()=>{
    const {local,event:s,form,record:r,consent}=this.data
    M.check(consent,'请先核对资料并确认授权')
    M.formFields(form,s,0,Date.now())
    if(s.schemaVersion>=3&&!this.submitKey){
     const V=require('../../lib/v2')
     this.submitKey='qcc_'+V.id()+V.id()
    }
    this.writeDraft()
    const key={code:s.code,id:r?r.id:'',...(this.submitKey?{submitKey:this.submitKey}:{})}
    let val
    try{val=await this.request('submit',{form,consent,settingRev:s.settingRev,version:r?r.version:0,...key})}
    catch(err){
     if(!this.submitKey||this.disposed)throw err
     this.setData({receiptPending:true,busyText:'正在核对收件'})
     let result
     try{result=await this.request('receipt',key)}catch{
      M.fail('没有收到确认，草稿已保留。连接恢复后请先点「核对收件」，无需重复填写。')
     }
     if(result.confirmed)return this.showReceipt(result,{...key,form})
     this.setData({receiptPending:false})
     throw err
    }
    if(val.confirmed)return this.showReceipt(val,{...key,form})
    this.submitKey=''
    let hint=local?'已提交演示申报，可切换到活动收件审核':'提交成功，可在「我的申报」查看审核进展'
    try{A.saveDraft(this.scope(),{code:s.code,id:r?r.id:''},true)}catch(e){hint+='。本机草稿未清除，请勿重复提交'}
    this.showRecord(val,hint)
   })
 }
})
