// Share the same transitions between the offline rehearsal and the trusted server.
// Identity, clock, database and random IDs are supplied by the runtime, never the request.
'use strict'
const L=require('./class-log')
const day=t=>new Date(t+28800000).toISOString().slice(0,10)
function taskDue(value,t){
 if(value===undefined||value==='')return ''
 check(typeof value==='string'&&/^\d{4}-\d\d-\d\d$/.test(value)&&Number.isFinite(Date.parse(value))&&day(Date.parse(value))===value&&value>=day(t),'作业建议提交日应是今天或以后的有效日期')
 return value
}
const chunkSize=180*1024
function check(value,message){if(!value){const e=Error(message);e.explain=message;throw e}}
function str(value,limit,label,optional=false){
 const s=typeof value==='string'?value.trim():''
 check((s||optional)&&s.length<=limit,'请检查'+label+'（最多 '+limit+' 字）')
 return s
}
function choices(s){
 const a=str(s,520,'选项').split(/\r?\n/).map(v=>v.trim()).filter(Boolean)
 check(a.length>=2&&a.length<=6&&a.every(v=>v.length<=80)&&new Set(a).size===a.length,'请分行填写 2 至 6 个不同选项，每项最多 80 字')
 return a
}
function questions(s){
 const rows=str(s,9000,'试题').split(/\r?\n/).filter(v=>v.trim())
 check(rows.length<=30,'每次最多 30 题')
 return rows.map((v,i)=>{
  const p=v.split(/[|｜]/).map(a=>a.trim()),answer=p.pop().toUpperCase(),title=str(p.shift(),140,'题干')
  check(/^[A-F]$/.test(answer)&&answer.charCodeAt(0)-65<p.length,'请检查第 '+(i+1)+' 题的答案字母')
  return {title,options:choices(p.join('\n')),answer:answer.charCodeAt(0)-65}
 })
}
function output(c,uid,now){
 const teacher=c.host===uid,all=c.members,me=all.find(m=>m.uid===uid)
 check(teacher||me,'请先加入课堂或检查课堂码')
 const r={teacher,code:c.code,name:c.name,plan:c.plan,sign:c.sign,locked:c.locked,now,
  count:all.length,present:all.filter(m=>m.signed).length,notices:c.notices,task:c.task,files:c.files.filter(f=>teacher||f.ready),buzz:c.buzz}
 const safe=m=>{const {uid,rating,comment,...rest}=m;return rest}
 if(teacher){
  r.members=all.map(safe)
  r.bank=c.bank
  const fb=all.filter(m=>m.rating)
  r.reviews=fb.map(m=>({rating:m.rating,comment:m.comment})).sort((a,b)=>a.rating-b.rating||a.comment.localeCompare(b.comment))
  r.avg=fb.length?(fb.reduce((s,v)=>s+v.rating,0)/fb.length).toFixed(1):'—'
 }else r.me={...safe(me),rated:!!me.rating}
 if(c.poll){
  r.poll={...c.poll,total:all.filter(m=>m.vote!=null).length}
  if(teacher||me.vote!=null||!c.poll.open)r.poll.counts=c.poll.options.map((_,i)=>all.filter(m=>m.vote===i).length)
 }
 if(c.exam){
  const {items,...exam}=c.exam
  const open=now<exam.end&&!exam.closed
  r.exam={...exam,open,n:items.length,submitted:all.filter(m=>m.result).length,
   items:items.map(({answer,...q})=>teacher||!open&&me.result?{...q,answer}:q)}
 }
 return Object.assign(r,L.panel(c,teacher))
}
async function run(store,uid,e,nowFn,newId){
 check(uid&&e&&typeof e.op==='string','缺少课堂身份或操作')
 const op=e.op
 if(op==='create'){
  const code=newId(),t=nowFn()
  const c={host:uid,code,name:str(e.name,40,'课程名称'),plan:str(e.plan,500,'课程安排',true),created:t,locked:false,sign:false,
   notices:[],members:[],bank:'',files:[],task:null,poll:null,exam:null,buzz:null}
  await store.add(code,c)
  return output(c,uid,t)
 }
 const code=str(e.code,10,'课堂码').toUpperCase()
 check(/^[A-Z2-9]{10}$/.test(code),'请输入 10 位课堂码')
 const work=async db=>{
  const c=await db.get(code),t=nowFn()
  check(c&&c.host,'课堂不存在，请核对课堂码')
  const host=c.host===uid
  const all=c.members,me=all.find(m=>m.uid===uid)
  const teacher=()=>check(host,'仅开课讲师可操作')
  const member=()=>check(me,'请使用已加入的学员账号')
  const tell=text=>{c.notices.unshift({text,time:t});c.notices.length=Math.min(c.notices.length,40)}
  const target=()=>{const m=all.find(m=>m.id===e.id);check(m,'找不到该学员');return m}
  const file=()=>{const f=c.files.find(f=>f.id===e.id);check(f,'文件不存在');return f}
  const part=(f,n)=>'m'+code+f.id+'_'+n
  if(['history','past','revisions'].includes(op))return L.see(db,c,e,host,me)
  const archive=async kind=>{
   if(c[kind]&&e.previous!==undefined)check(e.previous===c[kind].id,'本轮已更新，请刷新后再操作')
   await L.capture(db,c,kind,t,newId,e.confirmArchive===true)
  }
  if(op==='read'||op==='join'&&(me||host))return output(c,uid,t)
  if(op==='join'){
   check(!c.locked,'讲师已关闭新成员加入')
   check(all.length<80,'每班限 80 人')
   all.push({uid,id:newId(),name:str(e.name,20,'姓名'),team:str(e.team,20,'圈组',true),signed:0})
  }else if(op==='getFile'||op==='chunk'){
   check(host||me,'请先加入课堂')
   const f=file(),i=e.index
   check(Number.isInteger(i)&&i>=0&&i<f.parts,'无效分段')
   if(op==='getFile'){
    check(f.ready,'文件尚在上传')
    const doc=await db.get(part(f,i))
    check(doc,'文件不完整')
    return {data:doc.content}
   }
   teacher()
   const s=e.content
   check(!f.ready&&f.done===i&&typeof s==='string'&&s.length===4*Math.ceil(Math.min(f.size-i*chunkSize,chunkSize)/3)&&/^[A-Za-z0-9+/]+={0,2}$/.test(s),'请删除未完成的文件后重传')
   await db.put(part(f,i),{content:s})
   f.done++
   if(f.done===f.parts){f.ready=true;tell('新增课件 · '+f.name)}
  }else if(['attend','vote','hit','rate','hand','submit'].includes(op)){
   member()
   if(op==='attend'){
    check(c.sign,'签到未开放');check(!me.signed,'已经签到');me.signed=t
   }else if(op==='vote'){
    check(c.poll&&c.poll.id===e.round&&c.poll.open,'本轮投票已结束或切换')
    check(me.vote==null,'本轮已投票')
    check(Number.isInteger(e.choice)&&c.poll.options[e.choice],'无效选项');me.vote=e.choice
   }else if(op==='hit'){
    const b=c.buzz
    check(b&&b.id===e.round&&t<b.end&&!b.winner,'抢答已结束，请刷新')
    b.winner={name:me.name,team:me.team,ms:Math.max(0,t-b.start)}
   }else if(op==='rate'){
    check(!me.rating,'已提交评价');check(Number.isInteger(e.rating)&&e.rating>0&&e.rating<=5,'请选择星级')
    me.rating=e.rating;me.comment=str(e.text,300,'反馈',true)
   }else if(op==='hand'){
    check(c.task&&c.task.id===e.round,'作业已变更，请刷新')
    check(!me.work||me.work.state==='待修改','请等讲师退回后再修改')
    if(me.work)await db.put(L.workKey(c,c.task,me,me.work.n),me.work)
    const firstTime=me.work?me.work.firstTime||me.work.time:t
    me.work={text:str(e.text,1500,'报告'),time:t,firstTime,late:!!c.task.due&&day(firstTime)>c.task.due,n:me.work?me.work.n+1:1,state:'待批改',note:''}
   }else{
    const a=c.exam
    check(a&&a.id===e.round&&!a.closed&&t<a.end,'考试已结束或变更')
    check(!me.result,'已交卷')
    check(Array.isArray(e.answers)&&e.answers.length===a.items.length&&a.items.every((q,i)=>Number.isInteger(e.answers[i])&&q.options[e.answers[i]]),'请完成全部试题')
    const n=a.items.filter((q,i)=>e.answers[i]===q.answer).length
    me.result={score:Math.round(n*100/a.items.length),time:t,n,answers:e.answers}
   }
  }else{
   teacher()
   switch(op){
    case 'edit':c.name=str(e.name,40,'课程名称');c.plan=str(e.plan,500,'课程安排',true);tell('课程安排已更新');break
    case 'lock':c.locked=!!e.value;break
    case 'notice':tell(str(e.text,300,'通知'));break
    case 'points':
    case 'clock':
    case 'lot':L.operate(c,e,t,newId);break
    case 'nextSign':
     check(!c.sign&&all.some(m=>m.signed),'请先结束已有签到')
     await archive('sign')
     all.forEach(m=>{m.signed=0;delete m.manual})
     c.sign=true;c.usedTeams=[];c.usedNames=[];c.lot=null;tell('新一轮签到已开放');break
    case 'sign':c.sign=!!e.value;tell(c.sign?'签到已开放':'签到已结束');break
    case 'makeup':{const m=target();check(!m.signed,'该学员已签到');m.signed=t;m.manual=true;break}
    case 'poll':
     check(!c.poll||!c.poll.open,'请先结束上一轮投票')
     await archive('poll')
     c.poll={id:newId(),title:str(e.title,100,'投票主题'),options:choices(e.options),open:true}
     all.forEach(m=>{delete m.vote});tell('投票 · '+c.poll.title);break
    case 'closePoll':check(c.poll&&c.poll.id===e.round,'请刷新投票');c.poll.open=false;break
    case 'buzz':
     check([10,20,30,60].includes(e.seconds),'请设置抢答时长')
     check(!c.buzz||c.buzz.end<=t||c.buzz.winner,'本轮抢答还在进行')
     await archive('buzz')
     c.buzz={id:newId(),title:str(e.title,100,'抢答题目'),start:t,end:t+e.seconds*1000};break
    case 'task':await archive('task');c.task={id:newId(),title:str(e.text,500,'作业要求'),due:taskDue(e.due,t)};all.forEach(m=>{delete m.work});tell('布置作业 · '+c.task.title+(c.task.due?' · 建议 '+c.task.due+' 前提交':''));break
    case 'mark':{
     const m=target()
     check(m.work&&m.work.time===e.time&&m.work.state==='待批改','作业已变更，请刷新')
     m.work.note=str(e.text,500,'评语');m.work.state=e.pass?'已通过':'待修改';break
    }
    case 'bank':questions(e.text);c.bank=e.text.trim();break
    case 'exam':{
     check(!c.exam||c.exam.closed||t>=c.exam.end,'请先结束上一场考试')
     check(Number.isInteger(e.minutes)&&e.minutes>=1&&e.minutes<=180,'限时 1 至 180 分钟')
     await archive('exam')
     c.exam={id:newId(),items:questions(c.bank),end:t+60000*e.minutes,closed:false}
     all.forEach(m=>{delete m.result});tell('考试开始 · 限时 '+e.minutes+' 分钟');break
    }
    case 'closeExam':check(c.exam&&c.exam.id===e.round,'请刷新考试');c.exam.closed=true;break
    case 'cert':{
     const m=target();check(m.signed,'请先核实学员出勤')
     if(!m.cert)m.cert={number:newId(),time:t,course:c.name}
     break
    }
    case 'file':{
     const name=str(e.name,80,'文件名')
     check(/\.(pdf|pptx|docx|xlsx|mp4)$/i.test(name)&&!/[\/\\]/.test(name),'仅支持 MP4、PDF、PPTX、DOCX、XLSX')
     check(c.files.length<6&&Number.isInteger(e.size)&&e.size>0&&e.size<=6*1024*1024,'每份最大 6 MB，每班 6 份')
     c.files.unshift({id:newId(),name,size:e.size,ready:false,done:0,parts:Math.ceil(e.size/chunkSize)});break
    }
    case 'dropFile':{
     const f=file()
     for(let i=0;i<f.done;i++)await db.remove(part(f,i))
     c.files=c.files.filter(x=>x.id!==f.id);break
    }
    case 'discard':check(!all.length&&!c.files.length&&!(c.history||[]).length,'仅能删除没有学员和课件的空班');await db.remove(code);return {removed:true}
    default:check(false,'无效操作')
   }
  }
  await db.put(code,c)
  if(op==='chunk')return {done:true}
  return output(c,uid,t)
 }
 return ['read','getFile','history','past','revisions'].includes(op)?work(store):store.atomic(work)
}
module.exports={run,output,questions,chunkSize}
