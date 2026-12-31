const {rubrics,key,customKey,getRule,describe,readScores,noteOptions,validate,feedback,exportRows}=require('../../lib/scores')
const {download}=require('../../lib/xlsx')
const clock=require('../../lib/timer')
const blankLine=()=>({title:'',max:'',hint:''})
const uniqueId=()=>Date.now()+'-'+Math.random().toString(36).slice(2,8)
const scratchKey='zhq-interrupted-review-v1'
Page({
 ...clock.actions,
 data:{
   tab:0,mode:'list',names:[],rules:[],rows:[],shown:[],done:0,real:false,edit:null,fields:[],
   before:'',goal:'',after:'',result:'',query:'',filter:0,filters:['全部','待评审','草稿','已复核'],
   minutes:clock.minutes,timer:null,clockLabel:'发表',ruleIndex:0,tips:[],savedEdit:null,
   editingTemplate:false,templateName:'',parts:[],partsTotal:0,existing:false,blocked:false,
   events:['全部场次'],eventIndex:0,showEvents:false,exportable:[],fieldError:''
 },
 onLoad(options={}){
   try{
     this.saved=readScores()
     this.customs=wx.getStorageSync(customKey)||[]
     this.setData({savedEdit:wx.getStorageSync(scratchKey)||null})
     this.loadTemplates()
     this.refresh(options.real==='1'||(options.real!=='0'&&this.saved.real.length>0))
   }catch(e){
     this.setData({blocked:true})
     this.warn('记录未能读取，已停止写入')
     return
   }
   this.setData({tab:Number(options.tab)||0})
   this.applyFilter()
   if(options.id&&this.data.rows.some(p=>p.id===options.id))this.open({currentTarget:{dataset:{id:options.id}}})
   if(options.create)this.newReview(options)
   if(options.custom)this.newTemplate()
 },
 onHide(){clock.stop(this);this.backupEdit()},
 onShow(){if(this.data.mode==='edit')clock.watch(this)},
 onUnload(){this.onHide()},
 warn(title){wx.showToast({title,icon:'none'})},
 loadTemplates(){
   const rules=rubrics.concat(this.customs)
   this.setData({names:rules.map(t=>t.name),customs:this.customs,rules})
 },
 newTemplate(){
   this.setData({editingTemplate:true,templateName:'',parts:[blankLine(),blankLine(),blankLine()],partsTotal:0})
   wx.pageScrollTo({scrollTop:0,duration:0})
 },
 closeTemplate(){this.setData({editingTemplate:false})},
 templateInput(e){
   const {i,k}=e.currentTarget.dataset
   if(k==='name')return this.setData({templateName:e.detail.value})
   const parts=this.data.parts.map(p=>({...p}))
   parts[i][k]=e.detail.value
   this.setData({parts,partsTotal:parts.reduce((s,p)=>s+(Number(p.max)||0),0)})
 },
 addPart(){
   if(this.data.parts.length<12)this.setData({parts:this.data.parts.concat(blankLine())})
 },
 removePart(e){
   const parts=this.data.parts.filter((p,i)=>i!==Number(e.currentTarget.dataset.i))
   this.setData({parts,partsTotal:parts.reduce((s,p)=>s+(Number(p.max)||0),0)})
 },
 saveTemplate(){
   const {templateName,parts,partsTotal}=this.data
   const name=templateName.trim()
   if(!name)return this.warn('请填写评分表名称')
   if(parts.some(p=>!p.title.trim()||!/^([1-9]\d?|100)$/.test(p.max)))return this.warn('每项需有名称和 1 至 100 的整数配分')
   if(new Set(parts.map(p=>p.title.trim())).size!==parts.length)return this.warn('分项名称请勿重复')
   const rule={name:name+' · '+partsTotal+' 分',items:parts.map(p=>({max:Number(p.max),title:p.title.trim(),hint:'按本场约定评分'})),kind:'自定义'}
   if(this.data.names.includes(rule.name))return this.warn('已有同名评分表')
   const next=this.customs.concat(rule)
   try{wx.setStorageSync(customKey,next)}catch(e){return this.warn('保存失败，请检查存储空间')}
   this.customs=next;this.loadTemplates()
   this.closeTemplate()
   if(this.data.mode==='edit')this.rule({detail:{value:this.data.names.length-1}})
   else this.newReview({custom:rule})
   this.warn('已保存，可在新课题中选择')
 },
 refresh(real){
   const rows=this.saved[real?'real':'demo'].map(describe)
   const names=Array.from(new Set(rows.map(p=>p.event||'未分场')))
   this.setData({real,rows,mode:'list',edit:null,events:['全部场次'].concat(names),showEvents:names.length>1||!!rows.find(p=>p.event),eventIndex:0,query:'',filter:0})
   this.applyFilter()
 },
 applyFilter(){
   const {query,rows,filter,filters,events,eventIndex,tab}=this.data
   const s=query.trim().toLowerCase()
   const filtered=rows.filter(p=>(!eventIndex||(p.event||'未分场')===events[eventIndex])&&[p.title,p.team,p.note,p.event,p.rule].join(' ').toLowerCase().includes(s))
   const reviewed=filtered.filter(p=>p.done)
   const shown=tab===1?reviewed:filtered.filter(p=>!filter||p.status===filters[filter])
   this.setData({shown,done:reviewed.length,total:filtered.length,exportable:reviewed})
 },
 filterStatus(e){this.setData({filter:Number(e.currentTarget.dataset.i)});this.applyFilter()},
 search(e){this.setData({query:e.detail.value});this.applyFilter()},
 clear(){this.setData({query:'',filter:0,eventIndex:0});this.applyFilter()},
 eventFilter(e){this.setData({eventIndex:Number(e.detail.value)});this.applyFilter()},
 switchList(){if(!this.data.blocked)this.refresh(!this.data.real)},
 nav(e){this.setData({tab:Number(e.currentTarget.dataset.i),filter:0});this.applyFilter()},
 newReview(options={}){
   if(options.fromApply)options=require('../../lib/handoff').take()||{}
   if(options.classId&&options.teamId){
     const T=require('../../lib/training')
     const c=T.read().classes.find(c=>c.id===options.classId&&!c.demo)
     const g=c&&c.teams.find(g=>g.id===options.teamId)
     if(!g)return this.warn('没有找到对应班级或圈组')
     options={event:c.name,title:g.title,team:g.name}
   }
   const {eventIndex,events,real}=this.data
   const event=options.event||(real&&eventIndex?events[eventIndex]:'')
   const r=options.reviewType==='material'?4:3
   const p={id:uniqueId(),event,team:options.team||'',title:options.title||'',r,note:'',done:false,demo:false}
   if(options.custom&&typeof options.custom==='object')p.custom=options.custom
   p.scores=getRule(p).items.map(()=>'')
   this.editScore(p,false)
 },
 open(e){
   const id=e.currentTarget.dataset.id
   if(!id)return this.newReview()
   const p=this.data.rows.find(a=>a.id===id)
   if(p)this.editScore(p,true)
 },
 editScore(p,existing){
   this.dirty=false
   const t=getRule(p),ruleIndex=this.data.names.indexOf(t.name)
   this.setData({mode:'edit',edit:describe(p),existing,fields:t.items,ruleIndex:Math.max(0,ruleIndex),tips:noteOptions(p),fieldError:''})
   clock.setTimer(this,12)
   wx.pageScrollTo({scrollTop:0,duration:0})
 },
 backupEdit(){
   if(!this.dirty||!this.data.edit)return
   try{wx.setStorageSync(scratchKey,{record:this.data.edit,existing:this.data.existing})}catch(e){this.warn('未能备份，请手动保存草稿')}
 },
 restore(){
   const s=this.data.savedEdit
   if(!s)return
   this.editScore(s.record,s.existing)
   this.dirty=true
 },
 forget(){
   try{wx.removeStorageSync(scratchKey)}catch(e){return}
   this.setData({savedEdit:null})
 },
 finish(){
   if(this.data.savedEdit&&this.data.savedEdit.record.id===this.data.edit.id)this.forget()
   else {
     try{const last=wx.getStorageSync(scratchKey);if(last&&last.record.id===this.data.edit.id)this.forget()}catch(e){}
   }
   this.dirty=false
   clock.stop(this);this.clock=null
   wx.pageScrollTo({scrollTop:0,duration:0})
 },
 change(p){this.dirty=true;this.setData({edit:describe(p),fieldError:''})},
 input(e){
   const {k,i}=e.currentTarget.dataset,v=e.detail.value
   const p={...this.data.edit}
   if(k==='score'){
     if(v!==''&&(!/^\d+(\.\d?)?$/.test(v)||Number(v)>this.data.fields[i].max)){
       this.setData({fieldError:'「'+this.data.fields[i].title+'」最多 '+this.data.fields[i].max+' 分，保留一位小数'})
       return p.scores[i]
     }
     p.scores=p.scores.slice();p.scores[i]=v
   }else p[k]=v
   this.change(p)
 },
 addNote(e){
   const p={...this.data.edit},sentence=this.data.tips[e.currentTarget.dataset.i][1]
   if(p.note.includes(sentence))return this.warn('这条意见已添加')
   const note=(p.note?p.note+'\n':'')+sentence
   if(note.length>1200)return this.warn('评语已达上限')
   this.change({...p,note})
 },
 rule(e){
   const p=this.data.edit,index=Number(e.detail.value),t=this.data.rules[index]
   if(t.name===p.rule)return
   const apply=()=>{
     const next={...p,scores:t.items.map(()=>'')}
     if(index<rubrics.length){next.r=index;delete next.custom}
     else{next.custom=t;next.r=3}
     if(t.kind!=='发表'&&t.kind!=='自定义'&&this.clock&&this.clock.start)this.toggleTimer()
     this.setData({fields:t.items,ruleIndex:index,tips:noteOptions(next)})
     this.change(next)
   }
   if(!p.count)apply()
   else wx.showModal({title:'更换评分表？',content:'清空本次编辑的分数，保留评语。保存后才会更新原记录。',success:a=>{if(a.confirm)apply();else this.setData({ruleIndex:this.data.ruleIndex})}})
 },
 back(){
   const leave=()=>{this.finish();this.setData({mode:'list',edit:null})}
   if(!this.dirty)leave()
   else wx.showModal({title:'放弃未保存的修改？',content:'如需保留，请取消后点保存草稿。',success:a=>{if(a.confirm)leave()}})
 },
 persist(rows,real){
   const next={...this.saved,[real?'real':'demo']:rows}
   try{wx.setStorageSync(key,next)}catch(e){this.warn('保存失败，请检查存储空间');return false}
   this.finish();this.saved=next
   this.setData({tab:0});this.refresh(real)
   return true
 },
 save(e){
   const p=this.data.edit,done=Number(e.currentTarget.dataset.i)===1
   const error=validate(p,done)
   if(error)return this.warn(error)
   const real=!p.demo,rows=this.saved[real?'real':'demo'].slice()
   const row={id:p.id,demo:!!p.demo,event:(p.event||'').trim(),team:p.team.trim(),title:p.title.trim(),scores:p.scores.map(v=>v===''?'':String(Number(v))),note:p.note.trim(),r:p.r,done,updated:Date.now()}
   if(p.custom)row.custom=p.custom
   const i=rows.findIndex(a=>a.id===p.id)
   if(i<0)rows.unshift(row);else rows[i]=row
   const apply=()=>{if(this.persist(rows,real))this.warn(done?'已复核':'草稿已保存')}
   if(p.done&&!done)wx.showModal({title:'撤回复核？',content:'本条课题将退出成绩汇总，保留为草稿。',success:a=>{if(a.confirm)apply()}})
   else apply()
 },
 remove(){
   const p=this.data.edit,real=!p.demo
   wx.showModal({title:'删除该课题和评分？',content:'删除后无法恢复。',success:a=>{if(a.confirm)this.persist(this.saved[real?'real':'demo'].filter(x=>x.id!==p.id),real)}})
 },
 copy(){
   const list=this.data.exportable
   if(!list.length)return this.warn('暂无已复核课题')
   wx.setClipboardData({data:(this.data.real?'':'【模拟评审】\n')+list.map(p=>(p.event?p.event+'\n':'')+feedback(p)).join('\n\n')})
 },
 excel(){
   if(!this.data.exportable.length)return this.warn('暂无已复核课题')
   download(this.data.real?'评审汇总':'模拟评审',exportRows(this.data.exportable))
 },
 board(){wx.navigateTo({url:'/pages/board/index'})},
 calculate(e){
   const d=Object.assign({},this.data),k=e.currentTarget.dataset.k
   d[k]=e.detail.value
   const a=[d.before,d.goal,d.after], [b,g,y]=a.map(Number)
   let result=''
   if(a.every(v=>v!=='')){
     if(!a.every(v=>/^\d+(\.\d*)?$/.test(v)&&Number.isFinite(Number(v))))result='请填写非负数'
     else if(b===g)result='目标值与现状值相同，达成率无定义'
     else result='目标达成率 '+((y-b)/(g-b)*100).toFixed(1)+'%　'+(b?'改善率 '+((y-b)*Math.sign(g-b)/b*100).toFixed(1)+'%':'现状为零，改善率无定义')
   }
   this.setData({[k]:d[k],result})
 }
})

