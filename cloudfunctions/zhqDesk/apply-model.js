// Shared validation and display helpers. The cloud function validates every submitted field again.
const STATES={pending:'待审核',returned:'待修改',approved:'已立项',withdrawn:'已撤回'}
const TYPES=['问题解决型','创新型']
const KINDS=['企业内部','供应商']
const TRACKS=['不分赛道','班组长','工程师','其他']
const labels={team:'小组名称',dept:'一级部门',branch:'二级部门',founded:'成立日期',leader:'组长姓名',phone:'联系方式',staffNo:'组长工号',coach:'辅导员',manager:'部门负责人',slogan:'口号',title:'课题名称',reason:'选题理由',type:'课题类型',track:'赛道',members:'成员分工',position:'组长职务',trained:'QC 培训情况'}
function fail(msg){const err=new Error(msg);err.explain=msg;throw err}
function check(ok,msg){if(!ok)fail(msg)}
function txt(v){return typeof v==='string'?v.trim():''}
function nameKey(v){return txt(v).replace(/\s/g,'').toLowerCase()}
function code(v){return txt(v).replace(/[\s-]/g,'').toUpperCase()}
function humanCode(v){return code(v).replace(/(.{4})(?=.)/g,'$1 ')}
function clean(v,name,limit,required=false,multiline=false){
 const s=txt(v)
 check(!required||s,'请填写'+name)
 check(s.length<=limit,name+'最多 '+limit+' 字')
 check(!/[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(s)&&(multiline||!/[\r\n]/.test(s)),name+'中有无效字符')
 return s
}
function dateTime(ms){return new Date(ms+28800000).toISOString().slice(0,16).replace('T',' ')}
function day(offset=0,now=Date.now()){return dateTime(now+offset*86400000).slice(0,10)}
function validDate(x){const ms=Date.parse(x+'T00:00:00Z');return /^\d{4}-\d\d-\d\d$/.test(x)&&Number.isFinite(ms)&&day(0,ms)===x}
function parseTargets(raw){
 const lines=txt(raw).split('\n').map(txt).filter(Boolean)
 check(lines.length<=100,'最多设置 100 个部门')
 const rows=[]
 lines.forEach((line,i)=>{
  const pair=line.match(/^(.+?)[,，:：\s]+(\d{1,4})$/)
  check(pair&&Number(pair[2])>0,'第 '+(i+1)+' 行请写“部门名称 数量”')
  const dept=clean(pair[1],'部门名称',40,true)
  check(!rows.some(row=>nameKey(row.dept)===nameKey(dept)),'部门重复：'+dept)
  rows.push({dept,goal:Number(pair[2])})
 })
 return rows
}
function settings(v,today,old){
 const name=clean(v.name,'活动名称',54,true),kind=v.kind
 check(KINDS.includes(kind),'请选择申报场景')
 const prefix=clean(v.prefix,'编号前缀',18,true)
 check(/^[a-zA-Z0-9一-龥_-]+$/.test(prefix),'编号前缀只用中文、字母、数字、横线或下划线')
 const end=txt(v.end),fixEnd=txt(v.fixEnd)||end
 check(validDate(end)&&(end>=today||old&&end===old.end),'请选择有效的申报截止日')
 check(validDate(fixEnd)&&fixEnd>=end,'补正截止日不能早于申报截止日')
 const targets=parseTargets(v.targets)
 const memo=clean(v.memo,'填报说明',450,false,true)
 if(old&&old.total){
   check(old.kind===kind,'已有申报，不能更换申报场景')
   check(old.prefix===prefix,'已有申报，不能更换编号前缀')
 }
 return {name,kind,prefix,end,fixEnd,targets,memo}
}
function blankForm(){
 const f={}
 Object.keys(labels).forEach(k=>{f[k]=''})
 return Object.assign(f,{founded:day(),type:TYPES[0],track:TRACKS[0]})
}
function formFields(x,s,part,now){
 const form={},ext=s.kind===KINDS[1]
 if(!part||part===1){
   form.dept=clean(x.dept,ext?'公司名称':'一级部门',40,true)
   if(s.targets.length)check(s.targets.some(t=>t.dept===form.dept),'请选择本次活动中的'+(ext?'公司':'部门'))
   form.branch=clean(x.branch,ext?'部门':'二级部门',40)
   form.team=clean(x.team,'小组名称',32,true)
   form.founded=txt(x.founded)
   check(validDate(form.founded)&&form.founded<=day(0,now),'成立日期不能晚于今天')
   form.title=clean(x.title,'课题名称',90,true)
   check(TYPES.includes(x.type)&&TRACKS.includes(x.track),'请选择课题类型和赛道')
   form.type=x.type;form.track=x.track
   form.reason=clean(x.reason,'选题理由',800,true,true)
 }
 if(!part||part===2){
   for(const k of ['leader','staffNo','coach','manager','position','slogan','trained']){
     form[k]=clean(x[k],labels[k],k==='slogan'?64:30,k==='leader')
   }
   form.phone=clean(x.phone,'联系电话或分机',30)
   check(!form.phone||(/^[0-9０-９+()（）#\s-]{3,30}$/.test(form.phone)&&/[0-9０-９]/.test(form.phone)),'请核对电话或分机格式')
   form.members=clean(x.members,'成员名单',1800,false,true).split('\n').map(txt).filter(Boolean).join('\n')
   const members=people(form)
   check(members.length<=50,'每组限 50 名成员，含组长')
   const seen=[]
   for(const r of members){
     check(r.name&&r.name.length<=30&&r.role.length<=40&&r.staff.length<=30,'请按“姓名，分工，工号”每人一行')
     const key=r.staff?'#'+nameKey(r.staff):nameKey(r.name)
     check(!seen.includes(key),'成员重复：'+r.name)
     seen.push(key)
   }
 }
 return form
}
function people(f){
 const items=[{name:f.leader,role:'组长',staff:f.staffNo||''}]
 for(const line of txt(f.members).split('\n').map(txt).filter(Boolean)){
   const v=line.split(/[,，、\t|]/).map(txt)
   check(v.length<=3,'每行一位组员，最多填姓名、分工、工号三项')
   items.push({name:v[0],role:v[1]||'组员',staff:v[2]||''})
 }
 return items
}
function windowInfo(s,today){
 const open=!s.paused&&today<=s.end,fix=!s.paused&&today<=s.fixEnd
 return {open,fix,status:s.paused?'已暂停':open?'申报中':fix?'仅补正':'已截止'}
}
function summary(s,rows){
 const units=s.targets.map(t=>Object.assign({},t,{count:0,approved:0,pending:0,returned:0}))
 const stat={total:0,pending:0,returned:0,approved:0,withdrawn:0,persons:0,goal:0,short:0}
 for(const r of rows){
  stat[r.state]++
  if(r.state==='withdrawn')continue
  stat.total++;stat.persons+=r.size
  let unit=units.find(u=>u.dept===r.dept)
  if(!unit){unit={dept:r.dept,goal:0,count:0,approved:0,pending:0,returned:0};units.push(unit)}
  unit.count++;unit[r.state]++
 }
 units.forEach(u=>{
  u.short=Math.max(u.goal-u.count,0)
  u.rate=u.goal?Math.min(Math.round(u.count/u.goal*100),100):0
  stat.goal+=u.goal;stat.short+=u.short
 })
 return {stat,units:units.sort((a,b)=>b.short-a.short||b.count-a.count)}
}
module.exports={validDate,STATES,TYPES,KINDS,TRACKS,labels,fail,check,txt,nameKey,code,humanCode,clean,dateTime,day,parseTargets,settings,blankForm,formFields,people,windowInfo,summary}
