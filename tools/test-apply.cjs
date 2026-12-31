'use strict'
// No network access. Same service logic and identity boundary as the deployed function.
const assert=require('node:assert/strict')
const {run}=require('../cloudfunctions/zhqApply/apply-service')
const {memory,sampleSettings,sampleForm,seedData,makeId}=require('../miniprogram/lib/apply-demo')
const M=require('../miniprogram/lib/apply-model')
async function main(){
 const store=memory()
 let now=Date.now(),code=await seedData(store)
 const call=(as,op,args={})=>run(store,as,{op,code,...args},()=>now,makeId)
 const boss=(op,args)=>call('teacher',op,args),user=(op,args)=>call('group',op,args)
 const {rows,event}=await boss('manage')
 assert.equal(rows.length,4)
 assert.deepEqual(event.stats,{total:4,pending:2,returned:1,approved:1,withdrawn:0,persons:12,goal:7,short:3})
 assert.equal(JSON.stringify(rows).includes('owner'),false)
 const joined=await user('join',{code:M.humanCode(code.toLowerCase())})
 assert(!joined.rows&&!joined.event.stats&&!joined.event.targets[0].goal)
 const id=rows.find(x=>x.state==='returned').id
 const other=rows.find(x=>x.state==='pending').id
 const own=(await user('mine')).rows
 assert.equal(own.length,1)
 assert.equal(own[0].id,id)
 for(const [op,args] of [['manage',{}],['approve',{id:other,version:1}],['detail',{id:other}],['export',{ids:[id],revision:event.revision}],['return',{id:other,version:1}],['settings',{}],['pause',{}],['withdraw',{id:other,version:1}]]){
   await assert.rejects(user(op,{...args,owner:'teacher',principal:'teacher',role:'admin'}),/没有权限/)
 }
 await assert.rejects(call('','manage'),/请在微信/)
 await assert.rejects(user('detail',{id:'e_'+code}),/没有权限/)
 const d=(await user('detail',{id})).record
 assert.equal(d.state,'returned')
 const post={id,version:d.version,consent:true,settingRev:1,form:d.form}
 await assert.rejects(user('submit',post),/修改后/)
 post.form.reason='过去四周，共检验 300 件，复检 18 件，复检率 6%。'
 const r=(await user('submit',post)).record
 assert.equal(r.round,2)
 assert.deepEqual(r.trail.at(-1).changed,['选题理由'])
 await assert.rejects(user('submit',post),/已更新/)
 await assert.rejects(boss('return',{id,version:r.version,note:'  '}),/请填写审核意见/)
 const pass=await boss('approve',{id,version:r.version})
 assert.equal(pass.record.serial,'QC-01-002')
 assert.equal(pass.record.trail.length,4)
 assert.equal(pass.record.state,'approved')
 await assert.rejects(boss('return',{id,version:r.version,note:'过时的反馈'}),/已更新/)
 await assert.rejects(user('withdraw',{id,version:pass.record.version}),/已更新/)
 await assert.rejects(boss('export',{ids:[id],revision:event.revision}),/新变动/)
 const exportable=await boss('export',{ids:[id],revision:pass.event.revision})
 assert.equal(exportable.rows[0].form.reason,post.form.reason)
 assert(!('owner' in exportable.rows[0]))
 const A=require('../miniprogram/lib/apply')
 const {bridge}=require('../miniprogram/lib/apply-class')
 assert.equal(A.parseInvite(A.invite(pass.event)),code)
 const first=bridge({classes:[],active:''},pass.event,exportable.rows)
 const c=first.next.classes[0]
 assert.equal(first.added,1)
 assert.equal(c.teams[0].people.length,3)
 assert.equal(c.teams[0].projectNo,'QC-01-002')
 assert.equal(c.teams[0].people[0].here,false)
 c.teams[0].points=20
 c.teams[0].log.push({note:'已辅导'})
 const again=bridge(first.next,pass.event,exportable.rows)
 assert.equal(again.added,0)
 assert.equal(again.next.classes[0].teams[0].points,20)
 assert.equal(again.next.classes[0].teams[0].log[0].note,'已辅导')
 const bulk=Array.from({length:32},(_,n)=>({...exportable.rows[0],id:'p'+n,serial:'B'+n,form:{...exportable.rows[0].form,phone:'9900-0888',staffNo:'M014'}}))
 const batches=bridge({classes:[]},pass.event,bulk)
 assert.equal(batches.newClasses,2)
 assert(!JSON.stringify(batches.next).includes('9900-0888'))
 assert(!JSON.stringify(batches.next).includes('M014'))
 const create={consent:true,settingRev:1,form:{...sampleForm(0),team:' 晨风圈 ',title:' 缩短备料时间 '}}
 await assert.rejects(user('submit',{...create,consent:false}),/小组同意/)
 for(const [k,v] of [['dept','不存在部门'],['title',''],['team','  '],['leader',''],['founded','2025-02-29'],['members','王一\n王一'],['phone','invalid'],['track','未列赛道']]){
   await assert.rejects(user('submit',{...create,form:{...create.form,[k]:v}}))
 }
 const fresh=(await user('submit',create)).record
 assert.equal(fresh.form.team,'晨风圈')
 await assert.rejects(user('submit',create),/相同小组/)
 const canceled=(await user('withdraw',{id:fresh.id,version:1})).record
 await assert.rejects(boss('detail',{id:canceled.id}),/没有权限/)
 assert.equal((await boss('manage')).rows.length,4)
 const sub=await user('submit',{...create,id:fresh.id,version:2})
 assert.equal(sub.record.round,2)
 const {event:next}=await boss('pause',{settingRev:1,paused:true})
 await assert.rejects(boss('pause',{settingRev:1,paused:false}),/已更新/)
 await assert.rejects(user('submit',{...create,settingRev:next.settingRev}),/暂停/)
 await boss('pause',{settingRev:2,paused:false})
 await assert.rejects(boss('settings',{settingRev:3,settings:{...sampleSettings(),targets:'制造二部 2'}}),/保留/)
 await boss('settings',{settingRev:3,settings:{...sampleSettings(),end:M.day(),fixEnd:M.day(1)}})
 const back=await boss('return',{id:fresh.id,version:sub.record.version,note:'请补充平均用时'})
 now+=86400000
 assert.equal((await user('join')).event.status,'仅补正')
 await assert.rejects(user('submit',{...create,settingRev:4}),/截止/)
 const corrected=await user('submit',{...create,id:fresh.id,version:back.record.version,settingRev:4,form:{...fresh.form,reason:'平均用时 30 分钟'}})
 await boss('return',{id:fresh.id,version:corrected.record.version,note:'数据来源？'})
 now+=86400000
 assert.equal((await user('join')).event.status,'已截止')
 await assert.rejects(user('submit',{...create,id:fresh.id,version:corrected.record.version+1,settingRev:4}),/截止/)
 const s2=await call('third','create',{settings:{...sampleSettings(),end:M.day(5),fixEnd:M.day(6)}})
 await assert.rejects(call('third','detail',{code:s2.event.code,id}),/没有权限/)
 const third=s2.event.code
 await assert.rejects(call('third','discard',{code:third,revision:1,confirmName:s2.event.name}),/暂停/)
 const self=await call('third','submit',{...create,code:third})
 const paused=await call('third','pause',{code:third,settingRev:1,paused:true})
 const req={code:third,revision:paused.event.revision,confirmName:s2.event.name}
 await assert.rejects(call('group','discard',req),/没有权限/)
 await assert.rejects(call('third','discard',{...req,confirmName:'错误'}),/核对/)
 assert.equal((await call('third','discard',req)).removed,1)
 assert(!store.dump()[self.record.id]&&!store.dump()['e_'+third])
 const real=await call('third','create',{settings:{...sampleSettings(),end:M.day(5),fixEnd:M.day(6)}})
 const another=real.event.code
 const stranger=await call('group','submit',{...create,code:another})
 await call('group','withdraw',{code:another,id:stranger.record.id,version:1})
 const locked=await call('third','pause',{code:another,settingRev:1,paused:true})
 await assert.rejects(call('third','discard',{code:another,confirmName:real.event.name,revision:locked.event.revision}),/其他小组/)
 assert(store.dump()[stranger.record.id])
 const bogus=store.dump();bogus['e_'+code]._openid='untrusted'
 await assert.rejects(run(memory(bogus),'teacher',{op:'manage',code},Date.now,makeId),/无效/)
 assert.equal(M.day(0,Date.parse('2026-12-31T16:00:00Z')),'2027-01-01')
 console.log('PASS registration: teacher, applicant, bystander, isolation, revision conflicts, serials, deadlines, withdrawal, conditional exports')
}
main().catch(e=>{console.error(e);process.exitCode=1})
