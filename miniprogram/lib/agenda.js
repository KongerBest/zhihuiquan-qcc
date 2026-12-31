// Work is derived from the authoritative records. No copy of an application form is stored here.
const M=require('./apply-model'),P=require('./pathway')
const roles=['讲师','小组','评委']
const tag=['全部','已逾期','今天','未来7天','未定日期','更晚']
function stamp(date){return date.replace(/-/g,'')}
function dueText(d,today){
 if(!d)return '待处理'
 if(d===today)return '今天'
 if(d<today)return '逾期 '+Math.round((Date.parse(today)-Date.parse(d))/86400000)+' 天'
 return d.slice(5).replace('-',' 月 ')+' 日'
}
function sorted(tasks,today=M.day()){
 const end=M.day(7,Date.parse(today))
 return tasks.map((t,i)=>({...t,i,hot:!!t.due&&t.due<=today,dueText:dueText(t.due,today),filter:!t.due?4:t.due<today?1:t.due===today?2:t.due<=end?3:5}))
 .sort((a,b)=>Number(b.hot)-Number(a.hot)||Number(!!a.due)-Number(!!b.due)||(a.due||'9999').localeCompare(b.due||'9999')||a.order-b.order||a.i-b.i)
}
const url=(path,o)=>'/pages/'+path+'/index?'+Object.keys(o).filter(k=>o[k]).map(k=>k+'='+encodeURIComponent(o[k])).join('&')
function application(event,rows,local,today=M.day()){
 const out=[],demo=local?'1':'',code=event.code
 if(event.stats.pending)out.push({type:'审核',title:event.name,desc:'有 '+event.stats.pending+' 份申报待审核',order:1,due:'',url:url('apply',{event:code,view:'pending',demo})})
 if(event.open&&event.stats.short>0)out.push({type:'催报',title:event.name,desc:'按单位统计，还差 '+event.stats.short+' 组',order:2,due:event.end,url:url('apply',{event:code,view:'units',demo})})
 if(event.fix&&event.stats.returned)out.push({type:'补正跟进',title:event.name,desc:event.stats.returned+' 组还未重交',order:3,due:event.fixEnd,url:url('apply',{event:code,view:'returned',demo})})
 for(const r of rows){
  if(r.state!=='approved'||!r.flowState||r.flowState==='closed')continue
  if(r.flowState==='doing'&&!r.due)continue
  const type=r.flowState==='submitted'?'辅导':r.flowState==='ready'?'结题':r.flowState==='revise'?'复查':'跟进'
  out.push({type,title:r.title,desc:r.team+' · '+r.phaseTitle+' · '+(r.followBy||r.leader),due:r.due,order:type==='辅导'?0:2,url:url('path',{code,id:r.id,admin:'1',demo})})
 }
 return out
}
function personal(r,event,local){
 const demo=local?'1':''
 if(r.state==='returned')return [{type:'补正',title:r.title,desc:r.team+' · '+(event&&!event.fix?'请联系讲师确认补正时间':'查看退回意见后重交'),order:0,due:event?event.fixEnd:'',url:url('apply',{event:r.code,id:r.id,role:'team',demo})}]
 if(r.state==='approved'&&['doing','revise'].includes(r.flowState))return [{type:P.labels[r.flowState],title:r.title,desc:r.team+' · '+r.phaseTitle,order:1,due:r.due,url:url('path',{id:r.id,code:r.code,demo})}]
 return []
}
function classroom(r,local){
 const out=[],room=id=>url('room',{code:r.code,id,who:local&&!r.teacher?'one':'',resume:'1',demo:local?'1':''})
 const add=(type,desc,id,due='',order=3)=>out.push({title:r.name,type,desc,order,due,url:room(id)})
 if(r.teacher){
  const n=r.members.filter(m=>m.work&&m.work.state==='待批改').length
  const unsubmitted=r.members.filter(m=>!m.work||m.work.state==='待修改').length
  if(r.task&&r.task.due&&unsubmitted)add('作业跟进',unsubmitted+' 人待提交或补交','assignment',r.task.due)
  if(n)add('批改',n+' 份作业待批改','assignment','',0)
  if(r.sign)add('签到',r.present+' / '+r.count+' 人已到场','sign',M.day())
  if(r.exam&&r.exam.open)add('监考',r.exam.submitted+' 人已交卷','exam',M.day(0,r.exam.end))
 }else{
  if(r.sign&&!r.me.signed)add('签到','课堂正在签到','sign',M.day())
  if(r.task&&(!r.me.work||r.me.work.state==='待修改'))add('作业',r.me.work?'按评语修改后重交':r.task.title,'assignment',r.task.due||'')
  if(r.exam&&r.exam.open&&!r.me.result)add('考试','限时考试进行中','exam',M.day(0,r.exam.end))
  if(r.poll&&r.poll.open&&r.me.vote==null)add('投票',r.poll.title,'poll')
 }
 return out
}
function jury(r,local,actor){
 const path=url('jury',{role:r.host?'host':'judge',code:r.code,demo:local?'1':'',actor:local?String(actor):''})
 if(r.published)return []
 const add=(type,desc)=>[{title:r.name,type,desc,order:1,due:'',url:path}]
 if(r.host){
  if(r.waitingList.length)return add('入席',r.waitingList.length+' 位评委正在等待确认')
  return r.complete?add('复核','已交齐，可复核并公布结果'):add('监评','收分 '+r.n+' / '+r.judges*r.entries.length+' 份')
 }
 if(r.waiting)return add('候席','等待主持人核对身份')
 const n=r.marks.filter(x=>!x).length
 return n?add(r.returned.some(Boolean)?'重评':'评分',n+' 个课题尚未打分'):[]
}
// RFC 5545 all-day VEVENTs. Fold by UTF-8 octets, without splitting a code point.
function fold(line){
 const lines=[]
 let n=0,part=''
 for(const c of line){
  const x=c.codePointAt(0),z=x<128?1:x<2048?2:x<65536?3:4
  if(n+z>74){lines.push(part);part=' ';n=1}
  part+=c;n+=z
 }
 return [...lines,part].join('\r\n')
}
const alarms=['不添加提醒','当天 09:00','前一天 18:00']
function calendar(tasks,showTitles=false,now=new Date(),alarm=0){
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//ZHQ//QCC//ZH','CALSCALE:GREGORIAN']
 const esc=s=>String(s).replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/([,;])/g,'\\$1')
 const dt=now.toISOString().replace(/[:-]/g,'').split('.')[0]+'Z'
 let n=0
 for(const t of tasks){
  if(!t.due)continue
  const id=Array.from(t.type+'|'+t.url+'|'+t.title).reduce((v,c)=>(Math.imul(31,v)+c.charCodeAt(0))>>>0,9)
  const title='质慧圈 · '+t.type+(showTitles?' · '+t.title:'')
  lines.push('BEGIN:VEVENT','UID:task-'+id+'@zhq.local','DTSTAMP:'+dt,'DTSTART;VALUE=DATE:'+stamp(t.due),'DTEND;VALUE=DATE:'+stamp(M.day(1,Date.parse(t.due))),'SUMMARY:'+esc(title),'CLASS:PRIVATE','TRANSP:TRANSPARENT')
  if(alarm===1||alarm===2){
   const at=new Date(Date.parse(t.due)+(alarm===1?1:-14)*3600000)
   if(at>now)lines.push('BEGIN:VALARM','TRIGGER;VALUE=DATE-TIME:'+at.toISOString().replace(/[:-]/g,'').split('.')[0]+'Z','ACTION:DISPLAY','DESCRIPTION:'+esc('质慧圈 · '+t.type),'END:VALARM')
  }
  lines.push('END:VEVENT')
  n++
 }
 M.check(n,'当前筛选下没有设定日期的任务')
 lines.push('END:VCALENDAR','')
 return lines.map(fold).join('\r\n')
}
function desktop(a){
 const rows=[]
 const add=(type,title,desc,key,code,tab='',due='',order=2)=>{
  rows.push({type,title,desc,key,code,tab,due,order,url:[a.org.id,key,code,tab].join('/')})
 }
 for(const e of a.events){
  if(e.stats.pending)add('审核',e.name,e.stats.pending+' 份申报待审核','event',e.code,'pending','',0)
  if(e.open&&e.stats.short)add('催报',e.name,'按单位还差 '+e.stats.short+' 组','event',e.code,'units',e.end)
  if(e.stats.returned)add('补正跟进',e.name,e.stats.returned+' 组待补正'+(e.fix?'':' · 请核对收件期限'),'event',e.code,'returned',e.fixEnd)
 }
 for(const r of a.projects){
  if(r.flowState==='closed'||r.flowState==='doing'&&!r.due)continue
  const type=({submitted:'辅导',ready:'结题',revise:'复查'})[r.flowState]||'跟进'
  add(type,r.title,r.team+' · '+r.phaseTitle+' · '+r.eventName,'project',r.code,r.id,r.due||'',type==='辅导'?0:2)
 }
 for(const r of a.rooms){
  if(r.review)add('批改',r.name,r.review+' 份作业待批改','room',r.code,'task','',1)
  if(r.sign)add('签到',r.name,'已到场 '+r.present+' / '+r.count+' 人','room',r.code,'sign',a.date)
  if(r.taskDue&&r.missing)add('作业跟进',r.name,r.missing+' 人待提交或补交','room',r.code,'task',r.taskDue)
  if(r.examEnd)add('监考',r.name,r.examCount+' 人已交卷','room',r.code,'exam',M.day(0,r.examEnd))
 }
 for(const r of a.juries){
  if(r.published)continue
  const goal=r.items*r.judges
  if(r.waiting)add('入席',r.name,r.waiting+' 位评委等待确认','jury',r.code,'','',0)
  else if(r.n===goal)add('复核',r.name,'已收齐，待复核公布','jury',r.code,'','',1)
  else add('监评',r.name,'已交 '+r.n+' / '+goal+' 份','jury',r.code)
 }
 return sorted(rows,a.date)
}
module.exports={url,roles,tag,sorted,application,personal,classroom,jury,calendar,fold,alarms,desktop}
