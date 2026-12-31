// Each replacement writes an immutable snapshot and advances the active round atomically.
const typeName={sign:'签到',poll:'投票',exam:'考试',task:'作业',buzz:'抢答'}
const key=(c,id)=>'log_'+c.code+'_'+id
const workKey=(c,task,m,n)=>'rev_'+c.code+'_'+task.id+'_'+m.id+'_'+n
function valid(x,reason){if(!x)throw Object.assign(Error(reason),{explain:reason})}
const date=n=>n?new Date(n+28800000).toISOString().slice(0,16).replace('T',' '):'—'
async function capture(db,c,kind,now,newId,confirmed=false){
 if(!c[kind]&&kind!=='sign')return
 const h=c.history||(c.history=[])
 valid(h.length<400,'本班已有 400 轮记录，请另建新班')
 const round=kind==='sign'?{id:newId(),title:'第 '+(h.filter(x=>x.kind==='sign').length+1)+' 次考勤'}:c[kind]
 const info={kind,id:round.id,at:now,title:round.title||'限时考试 · '+round.items.length+' 题'}
 if(kind==='task')valid(c.members.every(x=>!x.work||x.work.state==='已通过')||confirmed,'还有作业未完成批改，请确认归档后再发新作业')
 const rows=c.members.map(m=>{
  const head={id:m.id,name:m.name,team:m.team}
  if(kind==='sign')return {...head,time:m.signed,manual:!!m.manual}
  if(kind==='exam')return {...head,result:m.result||null}
  if(kind==='task')return {...head,work:m.work||null}
  if(kind==='poll')return {...head,vote:m.vote==null?-1:m.vote}
  return head
 })
 const snap={code:c.code,kind,round,rows}
 if(kind==='poll')snap.counts=round.options.map((_,i)=>rows.filter(r=>r.vote===i).length)
 await db.put(key(c,info.id),snap)
 // The full title stays in the immutable snapshot. The class only needs a short index.
 h.unshift({...info,title:info.title.slice(0,70)})
}
async function snapshot(db,c,id){
 const item=(c.history||[]).find(x=>x.id===id)
 valid(item,'记录不存在')
 const copy=await db.get(key(c,item.id))
 valid(copy&&copy.code===c.code,'记录暂不可用')
 return {...copy,item}
}
async function see(db,c,e,host,me){
 valid(host||me,'请先加入课堂')
 const entries=c.history||[]
 if(e.op==='history')return {history:entries.map(x=>({...x,title:x.title.slice(0,70),name:typeName[x.kind],date:date(x.at)}))}
 if(e.op==='revisions'){
  let task=c.task,rows=c.members
  if(e.round&&(!task||task.id!==e.round)){
   const old=await snapshot(db,c,e.round)
   valid(old.kind==='task','无效作业')
   rows=old.rows;task=old.round
  }
  const m=rows.find(v=>v.id===e.id)
  valid(m&&m.work&&task&&(host||m.id===me.id),'没有权限查看这份作业')
  const end=e.before==null?m.work.n:e.before
  valid(Number.isInteger(end)&&end>0&&end<=m.work.n,'请核对版本')
  const out=[]
  let missing=false
  for(let i=end;i>=Math.max(1,end-7);i--){
   const d=i===m.work.n?m.work:await db.get(workKey(c,task,m,i))
   if(!d)missing=true
   if(d)out.push({n:i,text:d.text,note:d.note,state:d.state,date:date(d.time)})
  }
  return {name:m.name,title:task.title,missing,rows:out,before:Math.max(0,end-8)}
 }
 const s=await snapshot(db,c,e.id)
 const members=s.rows.filter(m=>host||m.id===me.id)
 const data={title:s.round.title||s.item.title,kind:s.kind,at:date(s.item.at),detail:[],list:[]}
 const build=(head,mapper)=>{
  data.headers=['姓名','圈组',...head]
  data.list=members.map(m=>{const v=mapper(m);return {id:m.id,name:m.name,team:m.team,values:[m.name,m.team,...v],versions:m.work?m.work.n:0}})
 }
 if(s.kind==='exam'){
  build(['得分','正确数','交卷时间'],m=>m.result?[m.result.score,m.result.n,date(m.result.time)]:['未提交','—','—'])
  data.detail=s.round.items.map((q,i)=>q.title+(host?'　答对 '+members.filter(m=>m.result&&m.result.answers[i]===q.answer).length+' 人':members[0]&&members[0].result?'　我的选择 '+q.options[members[0].result.answers[i]]:'')+(host||members[0]&&members[0].result?'　正确答案 '+q.options[q.answer]:''))
 }else if(s.kind==='task'){
  if(s.round.due)data.detail=['建议提交日　'+s.round.due+' · 以首次交件计算是否迟交']
  build(['版本','报告','评语','状态','初次提交'],m=>m.work?[m.work.n,m.work.text,m.work.note||'—',m.work.state,date(m.work.firstTime||m.work.time)+(m.work.late?' · 迟交':'')]:['—','—','—','未交','—'])
 }else if(s.kind==='poll'){
  data.detail=s.round.options.map((v,i)=>v+'　'+s.counts[i]+' 票')
  if(!host&&members[0])data.detail.push(members[0].vote===-1?'我未投票':'我的选择　'+s.round.options[members[0].vote])
 }else if(s.kind==='sign'){
  build(['签到','时间'],m=>[m.time?m.manual?'补签':'到场':'缺席',date(m.time)])
 }else if(s.kind==='buzz'){
  const win=s.round.winner
  data.detail=[win?[win.team,win.name,win.ms+' 毫秒'].join(' '):'无人抢答']
 }
 return data
}
function view(s){
 // One copy for the wire and worksheet, one formatted copy only inside the phone view.
 const list=s.list.map(({id,name,team,values,versions})=>({id,name,team,versions,
  info:values.slice(2).map((v,i)=>s.headers[i+2]+' '+v).join('　')}))
 return {...s,list}
}
function sheets(s){
 return [{name:typeName[s.kind]+'存档',rows:[[s.title],[s.at],...s.detail.map(x=>[x]),...(s.headers?[s.headers,...s.list.map(x=>x.values)]:[])]}]
}
const group=m=>m.team||'未分组'
function board(c){
 const teams=[...new Set(c.members.map(group))]
 return teams.map(team=>{
  const members=c.members.filter(m=>group(m)===team)
  const old=(c.points||[]).find(p=>p.team===team)
  return {team,present:members.filter(m=>m.signed).length,count:members.length,value:old?old.value:0}
 }).sort((a,b)=>b.value-a.value||a.team.localeCompare(b.team))
}
function operate(c,e,t,newId){
 if(e.op==='clock'){
  valid(Number.isInteger(e.seconds)&&e.seconds>=0&&e.seconds<=7200,'倒计时最长 120 分钟')
  c.clock=e.seconds?{start:t,end:t+1000*e.seconds,seconds:e.seconds}:null
 }else if(e.op==='lot'){
  const present=c.members.filter(m=>m.signed)
  valid(present.length,'需要先有学员签到')
  const pool=e.group?[...new Set(present.map(group))].map(v=>({id:v,name:v,team:v})):present
  let used=e.group?c.usedTeams||[]:c.usedNames||[]
  let pool2=pool.filter(x=>!used.includes(x.id))
  if(!pool2.length){pool2=pool;used=[]}
  const seed=newId().split('').reduce((n,s)=>(n*131+s.charCodeAt(0))%2147483647,0)
  const who=pool2[seed%pool2.length]
  if(e.group)c.usedTeams=used.concat(who.id)
  else c.usedNames=used.concat(who.id)
  c.lot={at:t,name:who.name,group:!!e.group,team:group(who)}
 }else{
  valid(typeof e.team==='string'&&c.members.some(m=>group(m)===e.team),'该组暂无学员')
  valid(Number.isInteger(e.delta)&&e.delta!==0&&Math.abs(e.delta)<=100,'单次可调整 1 至 100 分')
  const points=c.points||(c.points=[]),log=c.pointLog||(c.pointLog=[])
  const row=points.find(x=>x.team===e.team)
  if(row)row.value+=e.delta
  else points.push({team:e.team,value:e.delta})
  log.unshift({at:t,team:e.team,delta:e.delta})
  if(log.length>200)log.length=200
 }
}
function panel(c,host){
 const lot=c.lot?{...c.lot}:null
 if(lot&&!host&&!lot.group)lot.name=lot.name.slice(0,1)+'同学'
 return {v3:true,historyCount:(c.history||[]).length,board:board(c),lot,clock:c.clock||null,pointLog:host?c.pointLog||[]:[]}
}
function screen(r){
 // Only these fields may leave the host page for display.
 const mask=s=>s?s.slice(0,1)+'同学':'学员'
 const win=r.buzz&&r.buzz.winner
 return {name:r.name,present:r.present,count:r.count,sign:r.sign,locked:r.locked,now:r.now,clock:r.clock||null,
  poll:r.poll?{title:r.poll.title,options:r.poll.options,counts:r.poll.counts,total:r.poll.total,open:r.poll.open}:null,
  exam:r.exam?{end:r.exam.end,open:r.exam.open,submitted:r.exam.submitted,n:r.exam.n}:null,
  board:r.board||[],lot:r.lot?{name:r.lot.group?r.lot.team:mask(r.lot.name),team:r.lot.team,group:r.lot.group}:null,
  buzz:r.buzz?{title:r.buzz.title,end:r.buzz.end,winner:win?{name:mask(win.name),team:win.team,ms:win.ms}:null}:null}
}
module.exports={workKey,capture,see,view,sheets,operate,panel,screen,typeName}
