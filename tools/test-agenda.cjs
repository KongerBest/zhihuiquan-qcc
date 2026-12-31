'use strict'
const assert=require('node:assert/strict'),{run}=require('../cloudfunctions/zhqRoom/room-service')
const M=require('../miniprogram/lib/apply-model'),H=require('../miniprogram/lib/agenda'),R=require('../miniprogram/lib/room')
const D=require('../miniprogram/lib/apply-demo')
;(async()=>{
 let t=Date.parse('2027-02-21T15:50:00Z'),code
 const db=D.memory(),send=(who,op,input={})=>run(db,who,{op,code,...input},()=>t,()=>D.makeId('event').slice(0,10))
 const host=(...a)=>send('t',...a),usr=(...a)=>send('p',...a)
 code=(await host('create',{name:'测试作业'})).code
 await usr('join',{name:'甲'})
 await send('b','join',{name:'乙'})
 for(const due of ['2027-02-20','2027-02-30','2027-0x-01','非日期'])await assert.rejects(host('task',{due,text:'提交分析'}))
 const due=M.day(0,t)
 const task=(await host('task',{due,text:'提交分析'})).task
 assert.equal(task.due,'2027-02-21')
 const student=await usr('read')
 assert.equal(H.classroom(student,false).find(x=>x.type==='作业').due,due)
 const mine=await usr('hand',{round:task.id,text:'第一份分析'})
 assert.equal(mine.me.work.late,false)
 await host('mark',{id:mine.me.id,time:mine.me.work.time,text:'请补充',pass:false})
 t+=11*60000
 const later=await usr('hand',{round:task.id,text:'补充后的分析'})
 assert.equal(later.me.work.n,2)
 assert.equal(later.me.work.late,false)
 const delayed=await send('b','hand',{round:task.id,text:'乙的迟交报告'})
 assert.equal(delayed.me.work.late,true)
 const output=R.sheets(await host('read')).find(s=>s.name==='作业与批改')
 assert.deepEqual(output.rows.slice(1).map(x=>x.at(-1)),['否','是'])
 const now=new Date('2027-02-19T10:01:02Z')
 const tasks=[{title:'保密任务，不能出现',type:'复查',desc:'学生姓名',due:'2027-02-21',url:'/a/b?secret=ABC123'},{title:'未定日期',type:'跟进',due:''}]
 const plain=H.calendar(tasks,false,now)
 assert(!/保密任务|学生姓名|未定日期|VALARM|secret|ABC123/.test(plain))
 for(const [v,alarm] of [[1,'20270221T010000Z'],[2,'20270220T100000Z']]){
  const body=H.calendar(tasks,false,now,v)
  assert(body.includes('TRIGGER;VALUE=DATE-TIME:'+alarm))
  assert(body.includes('DTEND;VALUE=DATE:20270222'))
  assert(!/保密任务|学生姓名|未定日期|secret|ABC123/.test(body))
 }
 assert(!H.calendar(tasks,true,new Date('2027-02-22T00:00Z'),2).includes('VALARM'))
 assert.throws(()=>H.calendar(tasks.slice(1),false,now))
 const list=H.sorted(['2027-02-20','2027-02-21','2027-02-28','','2027-03-01'].map(due=>({due})),due)
 assert.deepEqual(list.map(t=>t.filter),[1,2,4,3,5])
 console.log('PASS UTC+8 midnight, late first hand-in, punctual revision, agenda windows and private iCalendar notifications, no past alarms')
})().catch(e=>{console.error(e.stack);process.exitCode=1})
