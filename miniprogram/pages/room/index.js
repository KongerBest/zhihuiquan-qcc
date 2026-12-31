const V=require('../../lib/v2'),R=require('../../lib/room'),X=require('../../lib/xlsx'),C=require('../../lib/catalog')
const L=require('../../lib/class-log'),Draft=require('../../lib/class-drafts')
const field=V.field
const labels={live:'课堂互动',archive:'往期记录'}
function titleOf(id){return labels[id]||C.catalog[id].name}
const ZERO='00:00'
const fmt=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')
const defaults={draftTask:'',draftExam:'',timeLabel:ZERO,clockMinutes:'5',archive:[],round:null,versionView:null,roundId:'',logList:[],name:'',plan:'',invite:'',nick:'',team:'',title:'',seconds:20,options:'',text:'',minutes:'15',bank:'',rating:0,reply:'',review:'',report:'',prompt:'',taskDue:'',today:'',answers:[],video:'',qr:'',busy:false,progress:'',error:'',left:0,until:'',roster:[],notes:[],expired:false}
Page({
 data:{...defaults,link:'',r:null,active:'join',tool:'',roles:['讲师','学员甲','学员乙'],role:'',stars:[1,2,3,4,5],lengths:[10,20,30,60],letters:'ABCDEF'.split(''),tabs:R.tabs,history:[],offline:false,createMode:false},
 onLoad(o){
  const id=o.id||'join',link=o.link||''
  this.setData({link,active:id,tool:titleOf(id),offline:!link&&!!wx.downloadLocal,history:link?[]:V.get('rooms',[]),createMode:id==='courses'||id==='bank'})
  wx.setNavigationBarTitle({title:titleOf(id)})
  if(o.code)this.setData({invite:o.code,createMode:false})
  if(o.demo==='1')this.demo(o.who==='one'?'one':'trainer')
  else if(o.code&&o.resume==='1')this.run({currentTarget:{dataset:{op:'read',code:o.code}}})
 },
 request(args,role){return R.call(args,role,this.data.link)},
 onShow(){this.visible=true;this.start();this.watchList()},
 watchList(){
  clearInterval(this.listTimer)
  if(this.data.link||this.data.offline)return
  const update=async()=>{
   const ok=()=>this.visible&&!this.dead&&!this.data.role&&!this.data.r&&!this.working
   if(this.listing||!ok())return
   this.listing=true
   try{
    const rows=await require('../../lib/desk').call('rooms')
    if(ok()){
     const local=V.get('rooms',[]).filter(r=>!r.teacher&&!rows.some(x=>x.code===r.code))
     this.setData({history:rows.concat(local)})
    }
   }catch{}finally{this.listing=false}
  }
  update();this.listTimer=setInterval(update,6000)
 },
 onUnload(){this.stop();this.dead=true;this.clearVideo()},
 onHide(){this.stop()},
 stop(){clearInterval(this.listTimer);this.flushReport();this.visible=false;clearInterval(this.clock);clearInterval(this.poll)},
 start(){
  clearInterval(this.clock);clearInterval(this.poll)
  const {r,active}=this.data
  if(!this.visible||!r)return
  if(active==='buzzer'||active==='exam'||active==='live'){
   this.tick();this.clock=setInterval(()=>this.tick(),1000)
  }
  if(!this.data.role&&active!=='archive'){
   const stop=this.data.link?Date.now()+180000:Infinity
   this.poll=setInterval(()=>{
    if(Date.now()>stop){clearInterval(this.poll);this.setData({expired:true});return}
    if(!this.working)this.refresh(true)
   },(active==='buzzer'?1800:5000)+Math.floor(Math.random()*450))
  }
 },
 tick(){
  const {r,active,left}=this.data
  if(!r)return
  if(active==='live'){
   const label=r.clock?fmt(Math.max(0,Math.ceil((r.clock.end-Date.now()-this.offset)/1000))):ZERO
   if(label!==this.data.timeLabel)this.setData({timeLabel:label})
   return
  }
  const timed=active==='exam'?r.exam:r.buzz
  const next=timed&&!timed.closed&&!timed.winner?Math.max(0,Math.ceil((timed.end-Date.now()-this.offset)/1000)):0
  if(next!==left){this.setData({left:next});if(!next&&!this.working)this.refresh(true)}
 },
 clearDue(){this.setData({taskDue:''})},
 edit(e){
  const k=field(e).k
  this.setData({[k]:e.detail.value})
  if(k==='report'){
   clearTimeout(this.reportTimer)
   this.reportTimer=setTimeout(()=>this.flushReport(),380)
  }
 },
 draftScope(role=this.data.role){return role?'demo':this.data.link?'pc':'wechat'},
 flushReport(){
  if(!this.reportTimer)return
  clearTimeout(this.reportTimer);this.reportTimer=null
  const r=this.room,report=this.data.report
  if(!Draft.slot(r,'task',this.draftScope()))return
  const ok=Draft.save(r,'task',this.draftScope(),report)
  const draftTask=ok?(report.trim()?'已暂存到本机，尚未提交':''):'本机保存失败，请复制内容留存'
  if(!this.dead&&this.visible&&draftTask!==this.data.draftTask)this.setData({draftTask})
 },
 restoreStudent(r,prev,role,first,patch){
  if(r.teacher)return
  const scope=this.draftScope(role),old=prev&&prev.me,me=r.me
  if(first||!old||old.id!==me.id||(prev.task||{}).id!==(r.task||{}).id||(old.work||{}).n!==(me.work||{}).n||(old.work||{}).state!==(me.work||{}).state){
   const saved=Draft.load(r,'task',scope)
   patch.report=saved||''
   patch.draftTask=saved?'已恢复本机草稿，尚未提交':''
  }
  if(first||!old||old.id!==me.id||(prev.exam||{}).id!==(r.exam||{}).id||(prev.exam||{}).open!==(r.exam||{}).open||!!old.result!==!!me.result){
   const saved=Draft.load(r,'exam',scope)
   if(saved)patch.answers=saved
   else if(!me.result&&(!r.exam||!r.exam.open))patch.answers=r.exam?r.exam.items.map(()=>-1):[]
   patch.draftExam=saved?'已恢复本机答案，尚未交卷':''
  }
 },
 async clearDraft(e){
  const exam=field(e).k==='exam',kind=exam?'exam':'task',r=this.room
  if(this.working||!r||r.teacher||!await V.confirm('清空本机草稿',exam?'将清空本轮未提交的选项，需重新答题。':'将清空本机未提交的摘要，已提交的内容不受影响。','清空'))return
  if(!this.room||r.code!==this.room.code||!this.room.me||r.me.id!==this.room.me.id||!this.room[kind]||this.room[kind].id!==r[kind].id||!Draft.slot(this.room,kind,this.draftScope()))return
  if(!exam){clearTimeout(this.reportTimer);this.reportTimer=null}
  if(!Draft.clear(r,kind,this.draftScope()))return V.toast('清空失败，请检查存储空间')
  this.setData(exam?{draftExam:'',answers:r.exam.items.map(()=>-1)}:{draftTask:'',report:''})
 },
 select(e){const {k,v}=field(e);this.setData({[k]:Number(v)})},
 toggle(){this.setData({createMode:!this.data.createMode,error:''})},
 async act(fn){
  if(this.working||this.dead)return
  this.seq=(this.seq||0)+1;this.working=true;this.setData({busy:true,error:''})
  try{await fn()}catch(err){if(!this.dead)this.setData({error:err.explain||err.message||'连接失败，请检查网络并刷新'})}
  finally{this.working=false;if(!this.dead)this.setData({busy:false,progress:''})}
 },
 fill(r,role,reset=false){
  if(this.dead)return
  const prev=this.data.r,first=reset||!prev||prev.code!==r.code||this.data.role!==role
  if(first||this.room&&this.room.task&&(!r.task||this.room.task.id!==r.task.id))this.flushReport()
  if(this.room!==r)this.offset=r.now-Date.now()
  const notes=r.notices.map(n=>({...n,date:V.time(n.time)}))
  const roster=(r.members||[]).map(m=>({...m,here:m.signed?V.time(m.signed).slice(5)+(m.manual?' 补签':''):'未签到'}))
  const patch={r,role,roster,notes,until:r.exam?V.time(r.exam.end):'',tabs:R.tabs.filter(t=>r.teacher||t.id!=='bank')}
  if(first){
   this.pastRound=null
   Object.assign(patch,{...defaults,name:r.name,plan:r.plan,qr:!role&&r.teacher?R.image(r.code):'',bank:r.bank||'',busy:true,roster,notes,until:r.exam?V.time(r.exam.end):''})
   if(!r.teacher&&this.data.active==='bank')patch.active='exam'
   V.scroll()
  }
  if(!first&&r.teacher){
   for(const k of ['name','plan','bank'])if(this.data[k]===prev[k])patch[k]=r[k]||''
  }
  patch.today=V.time(r.now).slice(0,10)
  if(first||r.task&&(!prev.task||r.task.id!==prev.task.id))patch.taskDue=''
  if(first||!prev.exam||!r.exam||prev.exam.id!==r.exam.id)patch.answers=r.exam?r.exam.items.map(()=>-1):[]
  if(r.me&&r.me.result)patch.answers=r.me.result.answers
  if(!this.data.link&&!role&&(first||prev.name!==r.name)){
   const history=[{code:r.code,name:r.name,teacher:r.teacher},...V.get('rooms',[]).filter(a=>a.code!==r.code)].slice(0,30)
   V.put('rooms',history);patch.history=history
  }
  // Keep the raw roster out of the view layer. A large class can have long abstracts.
  this.room=r
  if(r.teacher){
   const {members,...summary}=r
   patch.r=summary
   patch.roster=roster.map(m=>({...m,work:m.work&&this.data.active==='assignment'?m.work:null}))
  }
  if(this.data.active==='live')patch.logList=(r.pointLog||[]).slice(0,15).map(x=>({...x,time:V.time(x.at)}))
  if(!first&&prev.task&&r.task&&prev.task.id!==r.task.id)Object.assign(patch,{review:'',reply:''})
  this.restoreStudent(r,prev,role,first,patch)
  this.setData(patch)
  if(this.data.active==='archive'&&first)this.loadArchive()
  if(first){wx.setNavigationBarTitle({title:titleOf(patch.active||this.data.active)});this.start()}
  else if(this.data.active==='buzzer'||this.data.active==='exam'||this.data.active==='live')this.tick()
 },
 async demo(person){const role=person==='one'?'one':'trainer';return this.act(async()=>{const code=await R.demo();this.fill(await this.request({op:'read',code},role),role,true)})},
 async resetDemo(){
  if(!this.data.role||this.working)return
  if(!await V.confirm('恢复演练课堂','将清空本机模拟班的答题、签到和作业，云课堂不受影响。','恢复'))return
  if(V.put('sandbox',{}))this.demo()
 },
 role(e){const role=['trainer','one','two'][field(e).i];if(role===this.data.role)return
  this.act(async()=>this.fill(await this.request({op:'read',code:this.data.r.code},role),role,true))
 },
 change(e){
  if(this.working)return
  const {id}=field(e)
  if(id!=='video'&&this.data.video){this.clearVideo();this.setData({video:''})}
  this.pastRound=null
  this.setData({active:id,versionView:null,round:null,roundId:'',error:'',expired:false,review:'',reply:'',title:'',text:''});this.start();V.scroll()
  wx.setNavigationBarTitle({title:titleOf(id)})
  if(this.room)this.fill(this.room,this.data.role)
  if(id==='archive')return this.loadArchive()
  this.refresh(true)
 },
 async loadArchive(){
  const who=this.data.role,r=this.data.r
  if(!r)return
  try{
   const {history}=await this.request({code:r.code,op:'history'},who)
   if(!this.dead&&this.data.r&&this.data.r.code===r.code&&this.data.role===who)this.setData({archive:history})
  }catch(e){if(!this.dead)this.setData({error:e.explain||e.message})}
 },
 past(e){
  const {id}=field(e)
  if(!id){this.pastRound=null;this.setData({round:null,roundId:'',versionView:null});return}
  return this.act(async()=>{
   const r=await this.request({op:'past',code:this.data.r.code,id},this.data.role)
   this.pastRound=r
   this.setData({round:L.view(r),roundId:id,versionView:null});V.scroll()
  })
 },
 versions(e){
  const {r,role,roundId,versionView}=this.data
  const {id,more}=field(e)
  if(!id&&!more){this.setData({versionView:null});return}
  return this.act(async()=>{
   const request=more?{...versionView.req,before:versionView.before}:{op:'revisions',code:r.code,id,round:roundId||r.task.id}
   const v=await this.request(request,role)
   this.setData({versionView:{...v,req:request}})
   V.scroll()
  })
 },
 pastExport(){
  const {role}=this.data,round=this.pastRound
  if(!round||!this.data.round)return
  X.download((role?'演练-':'')+'课堂存档-'+L.typeName[round.kind]+'-'+round.at.slice(0,10),L.sheets(round))
 },
 scan(){
  if(!wx.scanCode)return V.toast('请在手机微信中扫码')
  wx.scanCode({success:({result})=>{
   if(!/^ZHQ2:[A-Z2-9]{10}$/.test(result))return V.toast('请扫描讲师的课堂邀请二维码')
   this.setData({invite:result.slice(5),createMode:false})
   if(this.data.nick.trim())this.run({currentTarget:{dataset:{op:'join'}}})
  },fail:()=>V.toast('可手动输入课堂码')})
 },
 copy(){V.copy(this.data.r.code)},
 clearVideo(){if(this.data.video&&wx.getFileSystemManager)try{wx.getFileSystemManager().unlinkSync(this.data.video)}catch(e){}},
 exit(){
  if(this.working)return
  if(this.data.link)return V.toast('请返回后重新扫码进入其他课堂')
  this.seq=(this.seq||0)+1
  this.flushReport();this.clearVideo();clearInterval(this.clock);clearInterval(this.poll)
  this.room=null;this.pastRound=null
  wx.setNavigationBarTitle({title:this.data.tool})
  this.setData({...defaults,role:'',r:null,history:V.get('rooms',[])})
  V.scroll()
 },
 refresh(quiet){
  const {r,role}=this.data;if(!r)return
  if(quiet!==true&&this.data.active==='archive')return this.loadArchive()
  if(quiet!==true){this.retryRead=0;this.failures=0;this.setData({expired:false});this.start()}
  if(quiet===true){
   if(this.working||this.reading&&this.reading===this.seq||Date.now()<this.retryRead)return
   const n=(this.seq||0)+1;this.seq=n;this.reading=n
   this.request({op:'read',code:r.code},role).then(x=>{if(!this.dead&&this.visible&&!this.working&&this.seq===n&&this.data.r&&this.data.r.code===r.code&&role===this.data.role){
     this.retryRead=0;this.failures=0
     if(this.data.error==='网络不稳定，已保留上次结果，正在重试。可点刷新立即核对。')this.setData({error:''})
     this.fill(x,role)
    }
   }).catch(()=>{if(!this.dead&&this.visible&&this.seq===n&&this.data.r){
      this.failures=(this.failures||0)+1
      this.retryRead=Date.now()+Math.min(30000,1500*2**(this.failures-1))
      if(!this.data.error)this.setData({error:'网络不稳定，已保留上次结果，正在重试。可点刷新立即核对。'})
    }})
    .finally(()=>{if(this.reading===n)this.reading=0})
  }else this.act(async()=>this.fill(await this.request({op:'read',code:r.code},role),role))
 },
 preset(){this.setData({bank:R.bank})},
 choose(e){if(this.data.r.teacher||this.data.r.me.result||!this.data.r.exam.open)return;const {q,i}=field(e),a=this.data.answers.slice();a[Number(q)]=Number(i)
  const saved=Draft.save(this.room,'exam',this.draftScope(),a,Date.now()+this.offset)
  this.setData({answers:a,draftExam:saved?'已暂存到本机，尚未交卷':'暂存失败，离开可能丢失选项'})},
 review(e){this.setData({review:field(e).id,reply:''})},
 async run(e){
  const {op,id,value,i,code}=field(e),d=this.data,r=d.r||{},role=d.role
  if(this.working)return
  const args={op,code:code||r.code||d.invite.trim().toUpperCase()}
  if(op==='create'||op==='edit')Object.assign(args,{name:d.name,plan:d.plan})
  if(op==='join')Object.assign(args,{name:d.nick,team:d.team})
  if(op==='lock'||op==='sign')args.value=String(value)==='true'
  if(op==='makeup'||op==='cert'||op==='dropFile')args.id=id
  if(op==='buzz')Object.assign(args,{title:d.title,seconds:d.seconds})
  if(op==='hit')args.round=r.buzz.id
  if(op==='poll')Object.assign(args,{title:d.title,options:d.options})
  if(op==='closePoll'||op==='vote')Object.assign(args,{round:r.poll.id,choice:Number(i)||0})
  if(op==='bank')args.text=d.bank
  if(op==='exam')args.minutes=Number(d.minutes)
  if(op==='closeExam'||op==='submit')Object.assign(args,{round:r.exam.id,answers:d.answers})
  if(op==='submit'&&d.answers.includes(-1))return V.toast('请完成全部试题')
  if(op==='notice'||op==='rate')Object.assign(args,{text:d.text,rating:d.rating})
  if(op==='task'){args.text=d.prompt;if(r.v3)args.due=d.taskDue}
  if(op==='hand'){this.flushReport();Object.assign(args,{round:r.task.id,text:d.report})}
  if(op==='mark')Object.assign(args,{id,time:this.room.members.find(m=>m.id===id).work.time,text:d.reply,pass:value==='yes'})
  const warn={create:'将用当前微信身份创建云端课堂。请只填获准共享的课程信息。',join:'姓名和圈组将提交给讲师。抢答成功时会向同班学员展示。',cert:'确认该学员达到结业要求并发证？',discard:'将永久删除此空班。',dropFile:'将从课堂中删除该文件。',submit:'每场只能交卷一次，交卷后无法修改。',exam:r.exam?'新考试将覆盖原成绩，请先导出记录。':'将按已保存的题库开考。',task:r.task?'新作业将覆盖已有作业与批改，请先导出记录。':'',poll:r.poll?'本轮投票将替换上一轮结果，请确认已留存。':'',hand:'提交后仅在讲师退回时可修改。',rate:'每人只可提交一次评价，给讲师的汇总不显示姓名。'}
  if(r.v3&&['task','poll','buzz','exam'].includes(op)){
   args.previous=r[op]?r[op].id:''
   if(r[op]){
    warn[op]='上一轮'+L.typeName[op]+'将自动保存到「往期记录」，可随时回看。'
    if(op==='task'){
     args.confirmArchive=true
     if(this.room.members.some(m=>m.work&&m.work.state!=='已通过'))warn.task+='仍有作业待批改或修改，归档后无法继续批改。'
    }
   }
  }
  if(op==='points')Object.assign(args,{team:field(e).team,delta:Number(value)})
  if(op==='clock')args.seconds=value==='stop'?0:Number(d.clockMinutes)*60
  if(op==='lot')args.group=value==='group'
  if(op==='nextSign')warn.nextSign='将归档本轮出勤并重新开放签到。此前考勤可在往期记录中查看。'
  if(op==='join'&&d.link)warn.join='姓名和圈组将提交给所连电脑。抢答成功会向同班学员显示。'
  if(warn[op]&&!await V.confirm('确认操作',warn[op]))return
  this.seq=(this.seq||0)+1
  return this.act(async()=>{
   const next=await this.request(args,role)
   if(next.removed){
    const history=d.history.filter(x=>x.code!==args.code);V.put('rooms',history)
    this.setData({r:null,...defaults,history});this.start();return
   }
   this.fill(next,role)
   if(op==='join'&&d.active==='sign'&&!next.teacher&&next.sign&&!next.me.signed){
    this.fill(await this.request({code:next.code,op:'attend'},role),role);V.toast('已加入并签到')
   }
   if(['notice','task','mark','hand','poll','rate','buzz'].includes(op))this.setData({text:'',review:'',reply:'',prompt:'',title:'',options:''})
   if(['bank','edit','mark','notice','task','hand'].includes(op))V.toast('已保存')
  })
 },
 snapshot(){
  const r=this.room
  if(!r.teacher||this.data.role)return
  const row=require('../../lib/firm').classroomStats(r)
  if(V.put('courseStats',[row,...V.get('courseStats',[]).filter(x=>x.code!==r.code)]))V.toast('已更新本机企业报表')
 },
 exportList(){X.download((this.data.role?'模拟-':'')+this.data.r.name.replace(/[\\/:*?"<>|]/g,'-'),R.sheets(this.room))},
 certificate(e){const r=this.room;R.issue(r.teacher?r.members.find(m=>m.id===field(e).id):r.me,this.data.role)},
 async upload(){
  if(!wx.chooseMessageFile)return V.toast('请在手机微信操作')
  if(!await V.confirm('上传班级资料','仅上传有权分享的材料。所有加入本班的学员都可查看和保存。'))return
  const code=this.data.r.code
  wx.chooseMessageFile({count:1,type:'all',success:res=>this.act(async()=>{
   await R.upload(res.tempFiles[0],code,progress=>this.setData({progress}))
   this.fill(await this.request({op:'read',code}),'')
  })})
 },
 open(e){
  const r=this.data.r
  this.act(async()=>{
   this.clearVideo();this.setData({video:''})
   const video=await R.open(r.files.find(x=>x.id===field(e).id),r.code,progress=>this.setData({progress}),this.data.link)
   this.setData({video})
  })
 }
})
