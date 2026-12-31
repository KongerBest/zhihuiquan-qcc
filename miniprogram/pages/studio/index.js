const T=require('../../lib/training')
const clock=require('../../lib/timer')
const {download}=require('../../lib/xlsx')
const {go}=require('../../lib/catalog')
const clone=x=>JSON.parse(JSON.stringify(x))
const rosterText=g=>g.people.map(p=>p.name).join('\n')
const displayTeam=g=>({...g,...T.status(g),improvement:T.change(g)})
Page({
 newTool:require('../../lib/v2').visit,
 ...clock.actions,
 data:{
  mode:'main',tab:0,tabs:['带课','分组','辅导','复盘'],blocked:false,ready:false,trial:false,
  names:[],selected:0,minutes:clock.minutes,rounds:T.rounds,clockLabel:'练习',timer:null,lesson:null,
  teams:[],team:null,drawn:'',className:'',roster:'',number:'4',lessonNames:T.rounds.map(r=>r.number+'　'+r.title),
  kinds:['问题解决型','创新型'],stage:null,stages:[],onlyDue:false,proof:'',note:'',owner:'',due:'',today:T.day(),
  history:[],filter:0,filters:['全部','待修改','到期','已完成'],results:[],recorded:0,groupNames:[],unitIndex:0,
  samples:[{field:'before',name:'首次用时（秒）'},{field:'after',name:'复测用时（秒）'},{field:'errorsBefore',name:'首次分错（张）'},{field:'errorsAfter',name:'复测分错（张）'}]
 },
 onLoad(options={}){
   try{
    this.trial=options.trial==='1'
    this.state=this.trial?require('../../lib/handoff').take():T.read()
    if(this.trial)this.setData({trial:true})
    this.setData({tab:Number(options.tab)||0})
    this.loadClass()
    if(options.create)this.create()
    if(options.focus)this.setFilter(2)
   }catch(e){this.setData({blocked:true})}
 },
 onShow(){
   if(!this.state||this.data.blocked)return
   if(this.data.mode==='main')this.refresh()
   this.syncClock()
 },
 onHide(){clock.stop(this)},
 onUnload(){clock.stop(this)},
 warn(title){wx.showToast({title,icon:'none'})},
 store(next){
   try{
    if(!this.trial)wx.setStorageSync(T.key,next)
    this.state=next
    return true
   }catch(e){this.warn('保存失败，请检查本机存储');return false}
 },
 update(change){
   const next=clone(this.state)
   try{change(T.current(next))}
   catch(e){this.warn(e.message||'请检查输入');return false}
   if(!this.store(next))return false
   this.refresh()
   return true
 },
 refresh(){
   const c=T.current(this.state),s=T.summary(c)
   const teams=s.teams.map(g=>{const team=displayTeam(g);delete team.log;return team})
   const {filter}=this.data
   const visible=teams.filter(g=>[true,g.revision,g.dueNow,g.finished][filter])
   const board=[...teams].sort((a,b)=>b.points-a.points)
   const round=c.round
   const all=this.state.classes
   this.setData({classTitle:c.name,demo:c.demo,selected:all.indexOf(c),
      names:all.map(cl=>cl.name+(cl.demo?' · 模拟':'')),teams,board,visible,today:T.day(),
      enrolled:s.enrolled,attendance:s.attendance,closed:s.closed,corrections:s.corrections,
      dueCount:s.due,reviews:s.reviews,groupNames:teams.map(g=>g.name),
      round,lesson:T.rounds[round],doneCount:c.complete.length,doneRound:c.complete.includes(round),
      milestones:T.rounds.map((r,i)=>c.complete.includes(i)),
      recorded:teams.filter(g=>g.improvement).length,ready:true})
 },
 syncClock(){
   if(this.data.tab===0&&this.data.mode==='main')clock.watch(this)
   else clock.stop(this)
 },
 clockUpdated(){
   if(!this.update(c=>{c.clock={...this.clock}}))this.resetFromClass()
 },
 resetFromClass(){
   const c=T.current(this.state)
   clock.setTimer(this,T.rounds[c.round].minutes,c.clock?{...c.clock}:null)
   this.syncClock()
 },
 loadClass(){
   this.setData({mode:'main',filter:0,drawn:'',unitIndex:0})
   this.refresh();this.resetFromClass()
 },
 mode(mode,attrs={}){
   this.setData({mode,...attrs})
   this.syncClock()
   wx.pageScrollTo({scrollTop:0,duration:0})
 },
 nav(e){
   const tab=Number(e.currentTarget.dataset.i)
   this.setData({tab})
   this.syncClock()
 },
 back(){this.mode('main')},
 changeClass(e){
   const next={...this.state,active:this.state.classes[Number(e.detail.value)].id}
   if(this.store(next))this.loadClass()
 },
 create(){this.mode('create',{className:'',roster:'',number:'4'})},
 input(e){this.setData({[e.currentTarget.dataset.k]:e.detail.value})},
 saveClass(){
   try{
    const d=this.data,c=T.createClass(d.className,d.roster,d.number)
    if(this.state.classes.some(k=>k.name===c.name))return this.warn('请换一个班级名称')
    const next={classes:[c,...this.state.classes],active:c.id}
    if(!this.store(next))return
    this.setData({tab:1});this.loadClass()
    this.warn('已建立 '+c.teams.length+' 个圈组')
   }catch(e){this.warn(e.message)}
 },
 deleteClass(){
   const c=T.current(this.state)
   if(c.demo)return
   wx.showModal({title:'删除本机班级？',content:'将一并删除「'+c.name+'」的名单、积分和辅导记录。建议先导出，删除无法恢复。',confirmText:'删除',confirmColor:'#bd352b',success:r=>{
     if(!r.confirm)return
     const classes=this.state.classes.filter(item=>item.id!==c.id)
     if(this.store({classes,active:classes[0].id}))this.loadClass()
   }})
 },
 changeRound(e){
   const value=Number(e.detail.value)
   if(value===this.data.round)return
   const action=()=>{if(this.update(c=>{c.round=value;c.clock=null}))this.resetFromClass()}
   if(this.clock.start||this.clock.used)wx.showModal({title:'切换练习？',content:'当前计时将重置，已完成的环节不受影响。',success:r=>{if(r.confirm)action();else this.setData({round:this.data.round})}})
   else action()
 },
 complete(){
   const c=T.current(this.state)
   const last=c.round===T.rounds.length-1
   wx.showModal({title:'完成「'+this.data.lesson.title+'」？',content:last?'将停止计时并打开课堂复盘。':'停止当前计时，进入下一项。下一项由你手动开始。',success:r=>{
    if(!r.confirm)return
    if(this.update(row=>{
      if(!row.complete.includes(row.round))row.complete.push(row.round)
      if(!last)row.round++
      row.clock=null
    })){
      this.setData({tab:last?3:0});this.resetFromClass()
    }
   }})
 },
 draw(e){
   const pickPerson=e.currentTarget.dataset.k==='person'
   const options=[]
   for(const g of this.data.teams){
    if(pickPerson){
      for(const p of g.people)if(p.here)options.push(g.name+' · '+p.name)
    }else options.push(g.name)
   }
   if(!options.length)return this.warn('请先在分组中勾选出勤学员')
   this.setData({drawn:options[Math.floor(Math.random()*options.length)]})
 },
 mark(e){
   const {id,i}=e.currentTarget.dataset
   this.update(c=>{
     const group=c.teams.find(g=>g.id===id)
     if(i==='all'){
       const here=!group.people.every(p=>p.here)
       group.people.forEach(p=>{p.here=here})
     }else group.people[i].here=!group.people[i].here
   })
 },
 points(e){
   const {id,step}=e.currentTarget.dataset
   this.update(c=>{const group=c.teams.find(g=>g.id===id);group.points=Math.max(0,group.points+Number(step))})
 },
 openGroup(e){
   const team=T.current(this.state).teams.find(g=>g.id===e.currentTarget.dataset.id)
   if(!team&&this.data.teams.length>=30)return this.warn('每班最多 30 个圈组')
   this.mode('group',{team:team||T.group(''),roster:team?rosterText(team):'',newGroup:!team,returnTo:this.data.mode})
 },
 groupInput(e){
   const team={...this.data.team,[e.currentTarget.dataset.k]:e.detail.value}
   this.setData({team})
 },
 kind(e){this.setData({team:{...this.data.team,kind:Number(e.detail.value)}})},
 saveGroup(){
   const {team,roster}=this.data,name=team.name.trim()
   if(!name)return this.warn('请填写圈名')
   const names=roster.split(/[\n、,，;；\t]+/).map(s=>s.trim()).filter(Boolean)
   const old=team.people.slice()
   const people=names.map(name=>{
     const n=old.findIndex(p=>p.name===name)
     return n===-1?{name,here:false}:old.splice(n,1)[0]
   })
   if(this.data.enrolled-team.people.length+people.length>400)return this.warn('每班最多 400 人')
   if(this.update(c=>{
    if(c.teams.some(g=>g.name===name&&g.id!==team.id))throw Error('本班已有同名圈组')
    const index=c.teams.findIndex(g=>g.id===team.id)
    const result={...team,name,title:team.title.trim(),people}
    if(index===-1)c.teams.push(result);else c.teams[index]=result
   }))this.cancelGroup()
 },
 cancelGroup(){
   if(this.data.returnTo==='coach')this.showCoach(this.data.team.id)
   else this.back()
 },
 setFilter(n){this.setData({filter:n});this.refresh()},
 filter(e){this.setFilter(Number(e.currentTarget.dataset.i))},
 coach(e){this.showCoach(e.currentTarget.dataset.id)},
 showCoach(id){
   const raw=T.current(this.state).teams.find(g=>g.id===id)
   const team=displayTeam(raw),stages=T.phases(raw.kind),history=team.log.slice().reverse()
   this.mode('coach',{team,stages,stage:stages[team.phase]||null,history,proof:'',note:'',due:T.day(7),owner:history.length?history[0].owner:'',fastTitle:team.title})
 },
 addTip(){const {note,stage}=this.data;if(!note.includes(stage.tip))this.setData({note:(note?note+'\n':'')+stage.tip})},
 date(e){this.setData({due:e.detail.value})},
 log(e){
   const {team,proof,note,due,owner,fastTitle}=this.data,pass=e.currentTarget.dataset.k==='pass'
   const update=c=>{
     const g=c.teams.find(a=>a.id===team.id)
     g.title=fastTitle.trim()
     T.register(g,{proof,note,due,owner,pass})
   }
   try{update(clone(T.current(this.state)))}catch(error){return this.warn(error.message)}
   wx.showModal({title:pass?'确认本环节通过？':'保存修改意见？',content:pass?'辅导记录将保留，进度会更新。':'本组会留在本环节，复查日为 '+due+'。',success:r=>{
    if(r.confirm&&this.update(update)){
      this.showCoach(team.id)
      this.warn(pass?'已更新课题进度':'已加入待修改列表')
    }
   }})
 },
 reopen(){
   const id=this.data.team.id
   wx.showModal({title:'重开上一环节？',content:'旧记录会保留，重新辅导后再决定是否通过。',success:r=>{
    if(r.confirm&&this.update(c=>{
      const g=c.teams.find(x=>x.id===id)
      if(!g.phase)return
      g.phase--
      g.log.push({phase:g.phase,stage:T.phases(g.kind)[g.phase].title,when:T.stamp(),state:'重开',proof:'重新核查',note:'',owner:'',due:''})
    }))this.showCoach(id)
   }})
 },
 copyOne(e){
   const l=this.data.history[e.currentTarget.dataset.i]
   wx.setClipboardData({data:(this.data.demo?'【模拟课堂】\n':'')+T.message(this.data.team,l)})
 },
 review(){
   const c=T.current(this.state),g=this.data.team
   if(c.demo)return this.warn('请用自己的班级新建正式评审')
   if(!g.title)return this.warn('先编辑圈组并保存课题名称')
   wx.navigateTo({url:'/pages/review/index?create=1&classId='+c.id+'&teamId='+g.id})
 },
 result(e){
   const g=T.current(this.state).teams.find(a=>a.id===e.currentTarget.dataset.id)
   this.mode('measure',{team:g,measures:{before:g.before,after:g.after,errorsBefore:g.errorsBefore,errorsAfter:g.errorsAfter}})
 },
 measure(e){
   this.setData({measures:{...this.data.measures,[e.currentTarget.dataset.k]:e.detail.value}})
 },
 saveMeasures(){
   const {measures,team}=this.data
   for(const key of Object.keys(measures)){
    const v=measures[key]
    if(!v)continue
    if(key.startsWith('errors')?!/^\d+$/.test(v):(!/^\d+(\.\d+)?$/.test(v)||Number(v)<=0))return this.warn('用时应为正数，错误张数应为非负整数')
   }
   if(this.update(c=>Object.assign(c.teams.find(g=>g.id===team.id),measures)))this.back()
 },
 toQuiz(){go('quiz')},
 copyReport(){wx.setClipboardData({data:T.report(T.current(this.state))})},
 exportClass(){download(this.data.demo?'模拟课堂':'课堂与辅导',T.sheets(T.current(this.state)))}
})
