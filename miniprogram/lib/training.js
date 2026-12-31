const key='zhq-studio-v1'
const pad=n=>String(n).padStart(2,'0')
function day(offset=0){
 const d=new Date()
 d.setDate(d.getDate()+offset)
 return [d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-')
}
function stamp(){
 const d=new Date()
 return day()+' '+pad(d.getHours())+':'+pad(d.getMinutes())
}
const id=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8)
const rounds=[
 ['选题与基线',15,'给每组同样的纸牌，约定分类规则与合格条件。先做一次，记录从开始到全部正确的用时。','课题名称、范围、起止点和首次用时。','如果速度提高了，但分错的牌变多了，算改善吗？'],
 ['现状调查',15,'把流程分成取牌、辨认、归类、复核等动作。各测几轮，按相同规则统计。','分段时长、错误数和耗时占比最大的动作。','慢在某个步骤，还是某一轮有偶然干扰？'],
 ['分析原因',15,'围绕耗时最多的动作，从人员、方法、摆放和环境等角度逐层追问。','能通过观察或试验验证的末端原因。','你们观察到了什么？还有哪些只是猜测？'],
 ['验证主因',30,'每次只改变一个条件，保持牌数、规则和人员一致。交替试验，注意熟练度也会改变用时。','每个候选原因的验证方法、原始数据和结论。','怎样排除第二轮操作更熟练的影响？'],
 ['制定对策',15,'对已验证的原因各提出改法，比较成本、预期效果和可操作性，分配实施任务。','逐项写出原因、措施、目标、负责人和期限。','哪一项措施直接改变了主因？'],
 ['复测与发表',20,'按原规则复测，检查分错数。请各组展示前后对比，确认能长期执行的做法。','复测数据、改善幅度、标准做法和下一步计划。','换一组人按同样的方法操作，还会有效吗？']
].map(([title,minutes,task,output,question],i)=>({title,minutes,task,output,question,number:pad(i+1)}))
const stages=[
 ['立题与目标','目标与现状是否使用同一指标？','选题理由、分层现状、目标测算','请明确统计周期、分母与目标值的计算依据。'],
 ['要因确认','能否说明每个末端原因的影响程度？','逐项验证记录和对照数据','请补充各末端原因的验证样本、方法及判断依据。'],
 ['对策实施','主因是否分别有对应措施？','措施、责任人、期限与实测结果','请逐项说明措施如何影响主因，并记录执行结果。'],
 ['效果与巩固','改善前后口径是否一致？','目标对比、投入与收益、标准和跟踪','请统一前后统计口径，注明效益扣减项及标准更新记录。'],
 ['成果发表','关键结论能否定位到原始证据？','报告版本、限时试讲与追问记录','请标出支撑结论的页码和数据来源，并演练答辩。']
]
const innovate=[
 ['需求与目标','创新需求来自谁，如何量化？','顾客需求、借鉴记录、可行性测算','请用相关数据把需求、借鉴思路和目标可行性联系起来。'],
 ['方案优选','备选方案是否真正可比？','分级方案、实测数据、取舍理由','请补充相同条件的方案比较结果，说明每一级的选择依据。'],
 ['方案实施','确定的方案是否逐一落实？','实施步骤、责任人、计划与验证','请逐项核对选定方案的实施记录和实测结果。'],
 ...stages.slice(3)
]
const phases=kind=>(kind?innovate:stages).map(([title,question,evidence,tip])=>({title,question,evidence,tip}))
function group(name,people=[]){
 return {id:id(),name,people:people.map(n=>({name:n,here:false})),title:'',kind:0,points:0,phase:0,log:[],before:'',after:'',errorsBefore:'',errorsAfter:''}
}
function createClass(name,input,number,random=Math.random){
 name=name.trim()
 if(!name)throw Error('请填写班级名称')
 const people=input.split(/[\n,，、;；\t]+/).map(s=>s.trim()).filter(Boolean)
 const n=Number(number)
 if(!Number.isInteger(n)||n<1||n>30)throw Error('可建立 1 至 30 个圈组')
 if(people.length&&n>people.length)throw Error('组数不能超过学员数')
 if(people.length>400)throw Error('每班最多 400 人')
 for(let i=people.length-1;i>0;i--){
  const j=Math.floor(random()*(i+1));[people[i],people[j]]=[people[j],people[i]]
 }
 const teams=Array.from({length:n},(_,i)=>group('第 '+(i+1)+' 组',people.filter((_,j)=>j%n===i)))
 return {id:id(),name,teams,created:day(),round:0,complete:[],clock:null,demo:false}
}
function example(){
 const teams=['星火圈','远帆圈','新芽圈'].map((name,i)=>{
   const g=group(name,[1,2,3,4].map(n=>'学员 '+(i*4+n)))
   g.people.forEach(s=>{s.here=true})
   g.points=[3,2,4][i];g.kind=Number(i===2)
   g.title=['降低装配工位漏装率','缩短包装线换型时间','开发可调式定位夹具'][i]
   g.id='team'+i
   return g
 })
 teams[0].phase=1
 teams[0].log=[
   {phase:0,stage:'立题与目标',when:day(-5),state:'通过',proof:'已明确工位、指标和合格判定。',note:'转入要因确认。',due:'',owner:''},
   {phase:1,stage:'要因确认',when:day(-3),state:'待修改',proof:'第 12 页只有原因清单。',note:'请补充各班次的现场验证记录和判断依据。',due:day(),owner:'组长'}
 ]
 return {id:'demo',name:'分牌实战体验班',teams,created:day(),demo:true,round:0,complete:[],clock:null}
}
function read(){
 const state=wx.getStorageSync(key)||{classes:[example()],active:'demo'}
 if(!Array.isArray(state.classes)||!state.classes.some(k=>k.id===state.active))throw Error('班级记录读取失败')
 return state
}
function current(state){return state.classes.find(c=>c.id===state.active)}
function status(g,today=day()){
 const last=g.log[g.log.length-1]
 const revise=last&&last.state==='待修改'
 const finished=g.phase>=stages.length
 const due=revise?last.due:''
 return {stage:finished?'已结案':phases(g.kind)[g.phase].title,finished,
   status:finished?'已完成':revise?'待修改':g.phase||g.projectNo?'待辅导':'待立题',
   due:due||'',dueNow:!!due&&due<=today,revision:!!revise,
   present:g.people.filter(p=>p.here).length}
}
function summary(c){
 const today=day(),teams=c.teams.map(g=>({...g,...status(g,today)}))
 return {teams,attendance:teams.reduce((s,g)=>s+g.present,0),enrolled:teams.reduce((s,g)=>s+g.people.length,0),
  closed:teams.filter(g=>g.finished).length,corrections:teams.filter(g=>g.revision).length,
  due:teams.filter(g=>g.dueNow).length,reviews:teams.reduce((n,g)=>n+g.log.length,0)}
}
function register(g,entry){
 const stage=phases(g.kind)[g.phase]
 if(!stage)throw Error('课题已完成')
 if(!g.title.trim())throw Error('请先填写课题')
 if(!entry.proof.trim())throw Error('请记录本轮看到的材料或证据')
 if(!entry.pass&&!entry.note.trim())throw Error('请写清需要补充的内容')
 if(!entry.pass&&(!entry.due||entry.due<day()))throw Error('请选择今天或之后的复查日')
 const log={phase:g.phase,stage:stage.title,when:stamp(),state:entry.pass?'通过':'待修改',proof:entry.proof.trim(),
   note:entry.note.trim(),due:entry.pass?'':entry.due,owner:entry.owner.trim()}
 g.log.push(log)
 if(entry.pass)g.phase++
 return log
}
function change(g){
 if(!g.before||!g.after||Number(g.before)<=0||Number(g.after)<=0)return ''
 const delta=(Number(g.before)-Number(g.after))/Number(g.before)
 return (delta*100).toFixed(1)+'%'
}
function report(c){
 const s=summary(c)
 return [(c.demo?'【模拟课堂】':'')+c.name,'出勤 '+s.attendance+'/'+s.enrolled+' 人 · '+s.teams.length+' 组 · 已完成 '+c.complete.length+'/'+rounds.length+' 个练习',
  '辅导 '+s.reviews+' 次 · 待修改 '+s.corrections+' 组 · 结案 '+s.closed+' 组',
  ...s.teams.map(g=>[g.name+'｜'+(g.title||'待选题'),g.stage+' · '+g.status+(g.due?' · '+g.due+' 复查':'')+' · '+g.points+' 积分',
   change(g)?'用时改善率 '+change(g):''].filter(Boolean).join('\n'))].join('\n')
}
function message(g,log){
 return [g.name+'｜'+g.title,log.when+' · '+log.stage+' · '+log.state,'本轮材料　'+log.proof,
      log.note?'辅导意见　'+log.note:'',log.owner?'跟进人　'+log.owner:'',log.due?'下次复查　'+log.due:''].filter(Boolean).join('\n')
}
function sheets(c){
 const a=[['班级','圈组','课题','类型','学员数','出勤','积分','当前阶段','状态','复查日期','辅导次数']]
 const b=[['圈组','课题','辅导时间','环节','本轮材料','结论','辅导意见','跟进人','复查日期']]
 const m=[['圈组','首轮秒数','复测秒数','用时改善率（%）','首轮错误数','复测错误数']]
 const num=v=>v===''?'':Number(v)
 for(const g of summary(c).teams){
   a.push([c.name,g.name,g.title,g.kind?'创新型':'问题解决型',g.people.length,g.present,g.points,g.stage,g.status,g.due,g.log.length])
   for(const l of g.log)b.push([g.name,g.title,l.when,l.stage,l.proof,l.state,l.note,l.owner,l.due])
   m.push([g.name,num(g.before),num(g.after),change(g)?parseFloat(change(g)):'',num(g.errorsBefore),num(g.errorsAfter)])
 }
 return [{name:'班级进度',rows:a},{name:'辅导记录',rows:b},{name:'分牌复测',rows:m}]
}
module.exports={day,stamp,key,id,group,createClass,read,current,summary,register,report,message,sheets,change,rounds,phases,status}
