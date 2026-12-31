// One approved application is the project. The original entry ID and serial never change.
const M=require('./apply-model')
const {check,clean}=M
const common=[
 ['效果检查','用同一口径比较改善前、目标和实际结果，注明投入与节约额。','样本、周期和单位能否对应？'],
 ['巩固措施','记录标准文件、培训岗位、复查日期及反弹处理办法。','谁在何时检查，异常如何处置？'],
 ['总结与下一步','提交成果报告、局限和下一轮计划。','哪些条件满足后才可以推广？']
]
const classic=[
 ['选择课题','说明现场、主指标、选择理由和小组可控范围。','题名能否看出改善对象和指标？'],
 ['现状调查','记录样本来源、统计周期、分层数据与主要症结。','是否说明分母、总体和主要症结的占比？'],
 ['设定目标','写出现状值、目标值、单位和测算依据。','目标与基线的统计口径是否一致？'],
 ['原因分析','从主要症结展开原因，逐条追溯到可以验证的末端原因。','分析对象是否对应症结？'],
 ['确定主要原因','逐项填写验证标准、方法、样本、实测结果和判断。','主要原因有多大影响，如何排除其他因素？'],
 ['制定对策','将每个要因对应到措施、目标、责任人、地点和期限。','是否有针对每项要因的可检查目标？'],
 ['对策实施','逐项记录现场改变、时间和实施效果。','实施结果能否对照对策目标？'],
 ...common
]
const innovative=[
 ['选择课题','说明需求提出人、现场限制、已有方法与借鉴思路。','现有手段为何无法满足需求？'],
 ['设定目标与可行性','给出量化验收条件和试验、仿真或测算依据。','边界条件和试验口径是否合理？'],
 ['提出方案并确定最佳方案','分层列出备选方案、对比数据和取舍理由。','在相同条件下，哪些证据支持选定方案？'],
 ['制定对策','将优选方案分解到可检查的步骤、指标和岗位。','每一步是否有完成标准？'],
 ['对策实施','记录试制参数、实施结果、偏差和调整过程。','关键参数与最终实现是否一致？'],
 common[0],
 ['标准化','归档图纸、工艺标准、验收方法和复查计划。','其他人能否按文件复现结果？'],
 common[2]
]
const labels={doing:'小组准备',submitted:'待辅导',revise:'待修改',ready:'待结题',closed:'已结题'}
const steps=type=>(type==='创新型'?innovative:classic).map(([title,guide,question],i)=>({title,guide,question,i}))
const empty=()=>({index:0,status:'doing',due:'',lead:'',log:[],caseAllowed:false,cloudAllowed:false})
function counts(rows){
 const out={submitted:0,ready:0,closed:0,revise:0,doing:0}
 for(const r of rows)if(r.state==='approved')out[r.flowState||'doing']++
 return out
}
function overview(r){
 if(r.state!=='approved')return {}
 const p=r.flow||empty(),list=steps(r.form.type)
 return {phase:p.index,phaseTitle:p.index===list.length?'成果评审':list[p.index].title,
   flowState:p.status,due:p.due||'',followBy:p.lead||'',stepCount:list.length}
}
function display(r,today=M.day()){
 if(r.state!=='approved')return null
 const p=r.flow||empty(),all=steps(r.form.type),current=all[p.index]||null
 const past=p.log.map(row=>({...row,time:M.dateTime(row.at)}))
 const stepsView=all.map(x=>{
  const hit=p.log.find(z=>z.i===x.i&&z.action==='本步通过')
  const plan=(p.plan||[])[x.i]||'',actual=hit?M.day(0,hit.at):''
  return {...x,done:x.i<p.index,active:x.i===p.index,plan,actual,late:!!plan&&(actual||today)>plan}
 })
 return {...p,steps:stepsView,current,label:labels[p.status],log:past.reverse(),pct:Math.round(p.index*100/all.length),
  overdue:!!p.due&&p.status!=='closed'&&p.due<today,count:all.length}
}
function due(value,day){
 if(!value)return ''
 check(typeof value==='string'&&M.validDate(value)&&value>=day,'跟进日期请选今天或之后')
 return value
}
function advance(r,input,admin,mine,now){
 check(r.state==='approved'&&(admin||mine),'仅立项课题的组长和发起人可以操作')
 const p=r.flow||(r.flow=empty()),list=steps(r.form.type),phase=list[p.index],today=M.day(0,now)
 const a=input.action
 const item={at:now,i:p.index,title:phase?phase.title:'成果评审',actor:admin?'讲师':'小组',action:'',text:''}
 if(a==='permission'){
  check(mine&&typeof input.allow==='boolean','案例授权须由申报组长操作')
  check(p.caseAllowed!==input.allow,'授权状态未变化')
  p.caseAllowed=input.allow
  if(!input.allow)p.cloudAllowed=false
  item.actor='小组';item.action=input.allow?'同意整理为脱敏案例':'撤销案例授权'
 }else if(a==='cloudPermission'){
  check(mine&&typeof input.allow==='boolean','云端授权须由申报组长操作')
  check(!!p.cloudAllowed!==input.allow,'授权状态未变化')
  p.cloudAllowed=input.allow
  p.cloudGrant=input.allow?r.version+1:0
  item.actor='小组';item.action=input.allow?'同意云端保存及导出脱敏案例':'撤销云端授权并删除云端案例'
 }else{
  check(p.status!=='closed','课题已结题')
  if(a==='plan'){
   check(admin&&Array.isArray(input.dates)&&input.dates.length===list.length,'请按步骤填写计划日期')
   let last=''
   p.plan=input.dates.map(d=>{
    check(d===''||typeof d==='string'&&M.validDate(d)&&d>=last,'请按时间顺序填写计划日期')
    if(d)last=d
    return d
   })
   check(last,'请至少安排一个步骤的日期')
   p.due=p.plan[p.index]||p.due
   item.action='更新进度计划';item.text=list.map((x,i)=>p.plan[i]?x.title+' '+p.plan[i]:'').filter(Boolean).join('，')
  }else if(a==='schedule'){
   check(admin,'仅讲师可以安排复核')
   p.due=due(input.due,today);p.lead=clean(input.lead,'责任人',30,true)
   item.action='安排跟进';item.text=clean(input.text,'跟进要求',400,false,true)
  }else if(a==='hand'){
   check(phase&&['doing','revise'].includes(p.status),'当前步骤无需提交')
   check(mine||admin&&input.onBehalf===true,'请确认代录本轮材料')
   item.actor=mine?'小组':'讲师代录';item.action=p.status==='revise'?'重交证据':'提交证据'
   item.text=clean(input.text,'本步证据',1200,true,true)
   const ids=input.files||[]
   check(Array.isArray(ids)&&ids.length<=6&&ids.every(id=>(r.files||[]).some(f=>f.id===id&&f.ready)),'材料尚未就绪')
   item.files=[...new Set(ids)]
   p.status='submitted'
  }else if(a==='pass'||a==='revise'){
   check(admin&&phase&&p.status==='submitted','请等待学员交件后再辅导')
   item.text=clean(input.text,'辅导意见',600,true,true)
   p.lead=clean(input.lead||p.lead||r.form.leader,'责任人',30,true)
   p.due=due(input.due,today)
   if(a==='revise'){
    check(p.due,'退回修改时请指定复查日期')
    p.status='revise';item.action='退回本步'
   }else{
    item.action='本步通过';p.index++;if(!p.due&&p.plan)p.due=p.plan[p.index]||'';p.status=p.index===list.length?'ready':'doing'
   }
  }else if(a==='close'){
   check(admin&&p.status==='ready','所有步骤通过后，讲师才能确认结题')
   item.action='确认结题';item.text=clean(input.text,'结题结论',600,true,true)
   p.status='closed';p.closedAt=now;p.due=''
   p.summary=item.text
  }else M.fail('不支持的课题操作')
 }
 // Reaching the planning limit must not strand a team midway through a project.
 // After it is reached, only forward transitions, the first consent and a withdrawal remain.
 const permission=a==='cloudPermission'&&(!input.allow||!p.log.some(x=>x.action==='同意云端保存及导出脱敏案例'))||a==='permission'&&(!input.allow||!p.log.some(x=>x.action==='同意整理为脱敏案例'))
 check(p.log.length<120||permission||['hand','pass','close'].includes(a),'已达 120 条辅导记录，仍可交件、通过或结题。请先导出归档。')
 item.lead=p.lead;item.due=p.due
 p.log.push(item)
 return item
}
function compare(before,after){
 const changes=[]
 for(const k of Object.keys(M.labels)){
  if(before[k]===after[k])continue
  // Do not keep another copy of phone numbers, employee IDs, or full rosters.
  const fmt=v=>k==='members'?M.people(v).length+' 人（姓名、工号与分工不另存）':['phone','staffNo'].includes(k)?(v[k]?'已填写，内容隐藏':'未填写'):v[k]||'未填写'
  changes.push({key:k,name:M.labels[k],from:fmt(before),to:fmt(after)})
 }
 return changes
}
function listSheets(rows){
 const main=[['编号','圈组','课题','部门','赛道','当前环节','进度','状态','责任人','复核日','最终成绩','名次','结题结论']]
 const dates=[['编号','圈组','课题','步骤','计划日期','完成日期','结果']]
 const trace=[['编号','课题','时间','环节','操作者','操作','证据或评语','责任人','复核日','关联材料']]
 for(const r of rows.filter(x=>x.state==='approved')){
  const p=display(r),rank=p.grade||{},f=r.form
  main.push([r.serial,f.team,f.title,f.dept,f.track,p.current?p.current.title:'成果评审',p.index+'/'+p.count,p.label,p.lead,p.due,rank.total==null?'':rank.total,rank.place||'',p.summary||''])
  for(const x of p.steps)dates.push([r.serial,f.team,f.title,x.title,x.plan,x.actual,x.done?(x.late?'延期完成':'已完成'):x.late?'逾期':x.active?'进行中':'待开展'])
  for(const x of p.log.slice().reverse())trace.push([r.serial,f.title,x.time,x.title,x.actor,x.action,x.text,x.lead,x.due,(x.files||[]).map(id=>((r.files||[]).find(f=>f.id===id)||{}).name||'已移除').join('、')])
 }
 return [{name:'项目进度',rows:main},{name:'全程辅导',rows:trace},{name:'计划与实际',rows:dates}]
}
module.exports={counts,labels,steps,empty,overview,display,advance,compare,listSheets}
