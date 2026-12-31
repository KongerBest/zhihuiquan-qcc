const T=require('./training'),V=require('./v2')
const stages=['待立题','立题与目标','要因确认','需求与目标','方案优选','方案实施','对策实施','效果与巩固','成果发表','已结案']
const specs={
 staff:[['title','姓名'],['dept','部门'],['number','工号（选填）'],['job','岗位（选填）']],
 track:[['title','改善课题'],['team','圈组'],['dept','部门'],['lead','跟进人'],['stage','当前阶段','stage'],['due','跟进日期','date'],['memo','下次复核内容（选填）','long']],
 caseManage:[['title','案例名称'],['tags','检索词或标签'],['source','授权来源或可用范围'],['body','现场问题、分析依据、措施和结果','long']],
 benefits:[['income','本期已实现节约额（元）','amount'],['cost','本期投入与新增成本（元）','amount'],['from','统计开始','date'],['to','统计结束','date'],['basis','测算依据与确认人','long']]
}
const read=()=>V.get('firm',{staff:[],track:[],caseManage:[],benefits:[]})
const write=db=>V.put('firm',db)
const rate=(n,m)=>m?(n*100/m).toFixed(1)+'%':'—'
const sum=(list,key)=>list.reduce((s,p)=>s+(Number(p[key])||0),0)
const money=v=>Math.round(v*100)/100
function classes(){
 return T.read().classes.filter(c=>!c.demo&&!c.fromTrial).map(c=>({...c,...T.summary(c)}))
}
function projects(db,groups=classes()){
 const links=[]
 for(const c of groups)for(const g of c.teams)if(g.title){
  const latest=g.log[g.log.length-1]||{}
  links.push({id:'g-'+g.id,source:c.name,title:g.title,team:g.name,dept:g.unit||c.name,lead:latest.owner||'',stage:g.stage,due:g.due||'',memo:latest.note||'',log:g.log})
 }
 const out=db.track.filter(v=>!v.source)
 for(const x of links)out.push({...x,...db.track.find(p=>p.id===x.id),log:x.log})
 for(const x of db.track)if(x.source&&!links.some(p=>p.id===x.id))out.push(x)
 return out.map(x=>({...x,overdue:!!x.due&&x.due<T.day()&&x.stage!=='已结案'}))
}
function validate(id,form,db){
 const row={id:form.id||V.id()}
 for(const [k,n,t] of specs[id]){
  const v=String(form[k]==null?'':form[k]).trim()
  if(!n.includes('选填')&&!v)throw Error('请填写'+n)
  if(v.length>(t==='long'?1200:80))throw Error(n+'过长')
  if(t==='amount'&&!/^\d{1,10}(\.\d{1,2})?$/.test(v))throw Error('金额须为非负数，最多两位小数')
  if(t==='date'&&(!/^\d{4}-\d\d-\d\d$/.test(v)||!Number.isFinite(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v))throw Error('请检查日期')
  row[k]=t==='amount'?Number(v):v
 }
 if(id==='staff'&&db.staff.some(x=>x.id!==row.id&&(row.number?x.number===row.number:!x.number&&x.title===row.title&&x.dept===row.dept)))throw Error('名单中有重复工号或同部门同名人员，请区分工号')
 if(id==='track'){
  if(!stages.includes(row.stage))throw Error('请选择阶段')
  if(form.source)row.source=form.source
  row.history=[{when:V.time(),stage:row.stage,lead:row.lead,due:row.due,memo:row.memo},...(form.history||[])].slice(0,25)
 }
 if(id==='benefits'){
  if(!form.project)throw Error('请选择关联课题')
  if(row.from>row.to)throw Error('结束日期早于开始日期')
  if(db.benefits.some(x=>x.id!==row.id&&x.project===form.project&&x.from<=row.to&&row.from<=x.to))throw Error('该项目统计周期重叠，请编辑原记录')
  row.project=form.project;row.net=money(row.income-row.cost)
  row.title=form.title;row.dept=form.dept;row.team=form.team
 }
 if(id==='caseManage')row.allow=!!form.allow
 return row
}
function append(db,id,form){
 const row=validate(id,form,db)
 db[id]=[row,...db[id].filter(v=>v.id!==row.id)]
 return row
}
function addBatch(db,input){
 const rows=input.split(/\r?\n/).filter(v=>v.trim())
 if(!rows.length||rows.length>400)throw Error('每次可录入 1 至 400 人')
 const next={...db,staff:db.staff.slice()}
 rows.forEach((line,i)=>{
  const cells=line.trim().split(/[\t,，|]/)
  if(cells.length>4)throw Error('第 '+(i+1)+' 行超过 4 列')
  const [title,dept,number,job]=cells
  try{append(next,'staff',{title,dept,number,job})}catch(e){throw Error('第 '+(i+1)+' 行 · '+e.message)}
 })
 return next
}
function classroomStats(r){
 if(!r.teacher||!Array.isArray(r.members))throw Error('请使用讲师账号')
 const exams=r.members.filter(m=>m.result).map(m=>m.result.score)
 return {name:'云课堂 · '+r.name,code:r.code,enrolled:r.count,attendance:r.present,reviews:r.members.filter(m=>m.work&&m.work.note).length,
  closed:'—',at:V.time(),tests:exams.length,mean:exams.length?money(exams.reduce((n,x)=>n+x,0)/exams.length):'—',repeat:'—',gain:'—'}
}
function localStats(c){
 const measured=c.teams.filter(g=>Number(g.before)>0&&Number(g.after)>0)
 const prior=sum(measured,'before'),after=sum(measured,'after')
 return {name:c.name,enrolled:c.enrolled,attendance:c.attendance,rate:rate(c.attendance,c.enrolled),reviews:c.reviews,closed:c.closed,
  tests:'—',mean:'—',repeat:measured.length,gain:rate(prior-after,prior)}
}
function dashboard(db,q='',cohorts=classes(),snapshots=V.get('courseStats',[])){
 const match=x=>!q||[x.title,x.dept,x.team,x.number,x.name,x.job,x.lead,x.stage,x.tags,x.body,x.basis,x.source].join(' ').toLowerCase().includes(q.toLowerCase().trim())
 const all=projects(db,cohorts)
 const staff=db.staff.filter(match),track=all.filter(match),cases=db.caseManage.filter(match)
 const benefits=db.benefits.map(b=>{const p=all.find(t=>t.id===b.project);return p?{...b,team:p.team,title:p.title,dept:p.dept}:b}).filter(match).sort((a,b)=>b.to.localeCompare(a.to))
 const rank=[]
 for(const b of benefits){
  let row=rank.find(r=>r.project===b.project)
  if(!row){row={project:b.project,title:b.title,team:b.team,dept:b.dept,net:0};rank.push(row)}
  row.net=money(row.net+b.net)
 }
 rank.sort((a,b)=>b.net-a.net)
 const training=cohorts.filter(match).map(localStats).concat(snapshots.filter(match).map(s=>({...s,rate:rate(s.attendance,s.enrolled)})))
 const depts=[...new Set(staff.concat(track,benefits).map(r=>r.dept))].map(dept=>{
  const belongs=x=>x.dept===dept,pr=track.filter(belongs)
  return {dept,n:staff.filter(belongs).length,projects:pr.length,closed:pr.filter(x=>x.stage==='已结案').length,net:money(sum(benefits.filter(belongs),'net'))}
 })
 const stats={employees:staff.length,attendance:sum(training,'attendance'),enrolled:sum(training,'enrolled'),projects:track.length,
  overdue:track.filter(x=>x.overdue).length,closed:track.filter(x=>x.stage==='已结案').length,net:money(sum(benefits,'net'))}
 stats.rate=rate(stats.attendance,stats.enrolled)
 return {staff,track,benefits,caseManage:cases,rank,training,depts,stats}
}
function sheets(d,id){
 const table=(name,headers,keys,rows)=>({name,rows:[headers.split(' '),...rows.map(x=>keys.split(' ').map(k=>x[k]==null?'':x[k]))]})
 const all={
  staff:[table('员工名册','姓名 部门 工号 岗位','title dept number job',d.staff)],
  track:[table('项目进度','课题 圈组 部门 责任人 阶段 复核日 说明','title team dept lead stage due memo',d.track)],
  caseManage:[table('案例','标题 标签 来源 内容','title tags source body',d.caseManage)],
  benefits:[table('成果排行','项目 圈组 部门 净效益','title team dept net',d.rank),table('效益明细','课题 开始 结束 节约 成本 净额 依据','title from to income cost net basis',d.benefits)]
 }
 if(id!=='reports')return all[id]
 return [table('部门汇总','部门 人数 项目 结案 净效益','dept n projects closed net',d.depts),table('培训情况','班级 报名人次 出勤人次 出勤率 辅导次数 结案数 交卷人数 考试均分 复测组数 总用时改善率','name enrolled attendance rate reviews closed tests mean repeat gain',d.training),...all.track,...all.benefits]
}
module.exports={classroomStats,localStats,read,write,classes,projects,specs,stages,append,addBatch,dashboard,sheets}
