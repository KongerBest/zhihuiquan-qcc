// The host authorizes judges by identity. Before publication every judge only sees their own marks.
const M=require('./apply-model'),C=require('./contest'),S=require('./scores')
const {check,clean}=M
const isCode=c=>typeof c==='string'&&/^[A-Z2-9]{12}$/.test(c)
function policy(e){
 const name=clean(e.name,'场次名称',52,true),judges=e.judges,trim=e.trim===true,weight=e.weight
 check(Number.isInteger(judges)&&judges>=1&&judges<=12,'每场 1 至 12 位评委')
 check(Number.isInteger(weight)&&weight>=0&&weight<=99,'材料权重须为 0 至 99 的整数')
 const err=C.checkRules({name,judges,trim,weight})
 check(!err,err)
 const rubric=Number.isInteger(e.rubric)?S.rubrics[e.rubric]:e.rubric
 check(rubric&&Array.isArray(rubric.items)&&rubric.items.length>=1&&rubric.items.length<=12,'请选择评分表')
 const items=rubric.items.map(x=>{
  check(x&&Number.isInteger(x.max)&&x.max>0&&x.max<=100,'请检查各项配分')
  return {title:clean(x.title,'评分项',35,true),max:x.max,hint:clean(x.hint,'评分提示',140,false,true)}
 })
 check(new Set(items.map(x=>x.title)).size===items.length,'评分项不能重名')
 const limit=items.reduce((s,x)=>s+x.max,0)
 check(limit<=200,'评分表总分上限 200 分')
 return {name,judges,trim,weight,rubric:{name:clean(rubric.name,'模板名称',55,true),items,limit}}
}
function tally(s){
 const rows=s.entries.map((e,i)=>({...e,scores:s.panel.map(j=>j.marks[i]&&j.marks[i].total||'')}))
 const marked=rows.map(x=>x.scores.filter(Boolean).length),n=marked.reduce((a,b)=>a+b,0)
 const complete=n===s.judges*rows.length
 return {complete,n,marked,rank:complete?C.ranked({...s,entries:rows}):[]}
}
function view(s,uid){
 const host=s.owner===uid,j=s.panel.find(x=>x.uid===uid),wait=s.wait.find(x=>x.uid===uid)
 check(host||j||wait,'请先申请加入本场评审')
 const {name,judges,trim,weight,code,revision,rubric,published,created,track}=s
 const base={code,name,judges,trim,weight,revision,rubric,created,track,published,host}
 if(wait)return {...base,waiting:true,myName:wait.name}
 const {complete,n,marked,rank}=tally(s)
 const entries=s.entries.map(({team,title,serial},index)=>({team,title,serial,index,...(host?{material:s.entries[index].material,marked:marked[index]}:{})}))
 const ranks=host||published?rank.map(({team,title,total,live,place,index,serial,dropped,dropText,material,scores,ref})=>({
  team,title,total,place,index,serial,...(host?{live,material,dropped,dropText,scores,ref}:{}),
 })):[]
 if(!host)return {...base,entries,ranks,myName:j.name,marks:j.marks,returned:j.returned}
 const panel=s.panel.map(x=>({name:x.name,id:x.id,n:x.marks.filter(Boolean).length,marks:x.marks.map(m=>m&&(complete||published?m:{at:m.at}))}))
 return {...base,entries,ranks,n,complete,event:s.event,panel,waitingList:s.wait.map(({id,name})=>({id,name})),audit:s.audit.map(({at,action,judge,index,note,previous})=>({at,action,judge,index,note,previous:complete&&previous?previous.total:''}))}
}
function resolveEntries(e,s,event){
 const rows=e.entries
 check(Array.isArray(rows)&&rows.length>0&&rows.length<=30,'每场可评 1 至 30 个课题')
 const unique=new Set()
 return rows.map(x=>{
  check(x&&typeof x==='object','请检查参赛课题')
  const r=event&&event.registry.find(row=>row.id===x.ref&&row.state==='approved')
  check(!event||r&&(!s.track||r.track===s.track),'请确认课题已立项且属于本赛道')
  const team=r?r.team:clean(x.team,'圈组',40,true),title=r?r.title:clean(x.title,'课题',120,true)
  const key=r?r.id:M.nameKey(team)+'|'+M.nameKey(title)
  check(!unique.has(key),'参赛课题重复')
  unique.add(key)
  const material=s.weight?String(x.material==null?'':x.material).trim():''
  check(!s.weight||/^\d{1,3}(\.\d{1,2})?$/.test(material)&&+material<=100,'请逐项填写 0 至 100 的材料分')
  return {team,title,serial:r?r.serial:'',ref:r?r.id:'',material}
 })
}
function grade(s,e,t){
 const list=s.rubric.items
 check(Array.isArray(e.values)&&e.values.length===list.length,'请完成每个评分项')
 const values=e.values.map((v,i)=>{
  const a=String(v).trim()
  check(/^\d{1,3}(\.\d{1,2})?$/.test(a)&&Number(a)<=list[i].max,'请核对「'+list[i].title+'」，最高 '+list[i].max+' 分')
  return Math.round(+a*100)
 })
 const raw=values.reduce((a,b)=>a+b,0)
 const total=(Math.round(raw*100/s.rubric.limit)/100).toFixed(2)
 return {values:values.map(v=>v/100),raw:raw/100,total,note:clean(e.note,'评语',280,false,true),at:t}
}
function verify(s,code){
 check(s&&s.docType==='jury'&&s.schema===1&&s.code===code&&!s._openid&&!s._uid,'未找到评审场次，请检查评审码')
}
async function publishedGrade(db,code,uid,r){
 check(isCode(code),'请填写有效的评审码')
 const s=await db.get('j_'+code)
 verify(s,code)
 check(s.owner===uid&&s.event===r.code&&s.published,'请确认本场关联当前申报活动，并已公布成绩')
 const result=tally(s).rank.find(a=>a.ref===r.id)
 check(result,'本场没有这份课题')
 return {name:s.name,code,total:result.total,live:result.live,place:result.place,at:s.published}
}
async function run(store,uid,e,clock,id){
 const action=e.action
 if(action==='owned'){
  const page=e.page||0
  check(Number.isInteger(page)&&page>=0&&page<500,'页码无效')
  const found=await store.owned(uid,'jury',page*15,16)
  return {rows:found.slice(0,15).filter(s=>s.owner===uid&&s.docType==='jury'&&s.schema===1).map(({code,created,published,name,track})=>({code,created,published,name,track,host:true})),more:found.length===16}
 }
 if(action==='create'){
  const s=policy(e)
  const event=e.event?await store.get('e_'+M.code(e.event)):null
  if(e.event)check(event&&event.docType==='event'&&event.owner===uid&&event.schema===1,'仅发起人可选择本场立项课题')
  s.track=clean(e.track,'赛道',30)
  s.entries=resolveEntries(e,s,event)
  const code=id('event')
  Object.assign(s,{code,schema:1,docType:'jury',owner:uid,panel:[],wait:[],audit:[],published:0,revision:1,event:event?event.code:'',created:clock()})
  await store.add('j_'+code,s)
  return view(s,uid)
 }
 const code=M.code(e.code)
 check(isCode(code),'请输入 12 位评审码')
 const key='j_'+code
 if(action==='read'){
  const s=await store.get(key)
  verify(s,code);return view(s,uid)
 }
 return store.atomic(async db=>{
  const s=await db.get(key),t=clock()
  verify(s,code)
  const host=s.owner===uid,judge=s.panel.find(j=>j.uid===uid)
  const pick=()=>{check(Number.isInteger(e.index)&&s.entries[e.index],'课题不存在');return e.index}
  if(action==='join'&&(host||judge||s.wait.some(x=>x.uid===uid)))return view(s,uid)
  check(!s.published,'已公布的评审不可修改')
  if(action==='join'){
   check(s.wait.length<24&&s.panel.length<s.judges,'席位或申请已满')
   const name=clean(e.name,'评委姓名',20,true)
   check(!s.panel.concat(s.wait).some(x=>M.nameKey(x.name)===M.nameKey(name)),'评委姓名重复，请增加区分信息')
   s.wait.push({id:id('entry'),uid,name})
  }else if(action==='mark'){
   check(judge,'仅已获准的评委可提交打分')
   const i=pick()
   check(!judge.marks[i],'已提交过该课题')
   check((judge.returned[i]&&judge.returned[i].at||0)===(e.reopened||0),'复核要求已变化，请刷新')
   judge.marks[i]=grade(s,e,t)
   judge.returned[i]=null
  }else{
   check(host,'仅场次发起人可操作')
   check(s.revision===e.revision,'有新的评审进度，请刷新后再操作')
   check(action==='publish'||s.audit.length<150,'本场已达调整上限，可继续提交评分并公布')
   if(action==='admit'||action==='deny'){
    const x=s.wait.find(v=>v.id===e.seat)
    check(x,'该申请已处理')
    s.wait=s.wait.filter(a=>a.id!==x.id)
    if(action==='admit'){
     check(s.panel.length<s.judges,'评委席位已满')
     s.panel.push({...x,marks:s.entries.map(()=>null),returned:s.entries.map(()=>null)})
    }
    s.audit.push({at:t,judge:x.name,action:action==='admit'?'同意入席':'拒绝申请'})
   }else if(action==='unseat'){
    const x=s.panel.find(j=>j.id===e.seat)
    check(x&&x.marks.every(v=>!v)&&x.returned.every(v=>!v),'仅可移除尚未打分的评委')
    s.panel=s.panel.filter(j=>j.id!==e.seat)
    s.audit.push({at:t,action:'移除空席',judge:x.name})
   }else if(action==='reopen'){
    const x=s.panel.find(j=>j.id===e.seat),index=pick()
    check(x&&x.marks[index],'该项尚未评分')
    const note=clean(e.note,'复核原因',150,true,true)
    const mark=x.marks[index]
    s.audit.push({at:t,action:'退回重评',judge:x.name,index,note,previous:mark})
    x.returned[index]={at:t,note}
    x.marks[index]=null
   }else if(action==='publish'){
    check(tally(s).complete,'还有评分未提交')
    s.published=t
    s.audit.push({at:t,action:'公布成绩'})
   }else M.fail('未知评审操作')
  }
  s.revision++
  await db.put(key,s)
  return view(s,uid)
 })
}
function sheets(r){
 check(r.host&&r.complete,'请完成全部评分后导出')
 const top=[['名次','赛道','编号','圈组','课题','材料分','评委均分','综合得分','去除分数'],...r.ranks.map(x=>[x.place,r.track,x.serial,x.team,x.title,r.weight?+x.material:'',+x.live,+x.total,x.dropText])]
 const raw=[['评委','编号','圈组','课题',...r.rubric.items.map(x=>x.title+' / '+x.max),'原分','百分制','评语','提交时间']]
 for(const j of r.panel)j.marks.forEach((m,i)=>{const a=r.entries[i];raw.push([j.name,a.serial,a.team,a.title,...m.values,m.raw,+m.total,m.note,M.dateTime(m.at)])})
 const log=[['时间','操作','评委','课题','说明','重评前折合分'],...r.audit.map(l=>[M.dateTime(l.at),l.action,l.judge||'',l.index==null?'':r.entries[l.index].title,l.note||'',l.previous||''])]
 return [{name:r.published?'正式成绩':'内部复核',rows:top},{name:'评分明细',rows:raw},{name:'复核记录',rows:log},{name:'计分规则',rows:[['场次','评分表','规则','换算'],[r.name,r.rubric.name,C.policy(r),'分项合计除以满分，折算为百分制并保留两位小数。同分并列。']]}]
}
module.exports={run,view,tally,publishedGrade,sheets,policy,grade}
