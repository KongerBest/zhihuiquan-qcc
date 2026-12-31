'use strict'
// Run both real local entry points against an in-memory stand-in with no Tencent client loaded.
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path'),vm=require('node:vm')
const fixture=require('./fixtures/synthetic-v2.json')
const {appid}=require('../project.config.json')
const D=require('../miniprogram/lib/apply-demo')
const copy=v=>JSON.parse(JSON.stringify(v))
function endpoint(name,seed){
 let records=copy(seed),ctx={}
 const collection=name==='zhqApply'?'zhq_apply_v1':'zhq_room_v2'
 const model=(db,id)=>{
  assert.equal(id,collection)
  return {
   doc:id=>({
    get:()=>({data:db[id]?{...copy(db[id]),_id:id}:null}),
    set:({data})=>{assert(!data._id);db[id]=copy(data)},
    remove:()=>delete db[id]
   }),
   add({data:{_id,...row}}){assert(_id&&!db[_id]);db[_id]=copy(row)},
   where(filter){
    const rows=Object.entries(db).filter(([id,row])=>Object.entries(filter).every(([k,v])=>k==='_id'?v.ids.includes(id):row[k]===v))
    let skip=0,n=100,omit={}
    return {
     field(v){omit=v;return this},orderBy(){return this},skip(v){skip=v;return this},limit(v){n=v;return this},
     get(){return {data:rows.slice(skip,skip+n).map(([id,row])=>{
      const result={_id:id,...copy(row)}
      for(const k in omit){assert.equal(omit[k],false);assert(!k.includes('.'));delete result[k]}
      return result
     })}}
    }
   }
  }
 }
 const db={collection:id=>model(records,id),command:{in:ids=>({ids})},
  async runTransaction(fn){
   const draft=copy(records),result=await fn({collection:id=>model(draft,id)})
   for(const k of Object.keys(records))delete records[k]
   Object.assign(records,draft)
   return result
  }}
 const cloud={DYNAMIC_CURRENT_ENV:'offline',init:v=>assert.equal(v.env,'offline'),getWXContext:()=>ctx,database:()=>db}
 const dir=path.resolve('cloudfunctions',name)
 const service={}
 vm.runInNewContext(fs.readFileSync(path.join(dir,'index.js'),'utf8'),{
  exports:service,process:{env:{}},console,require:mod=>{
   if(mod==='wx-server-sdk')return cloud
   if(mod==='crypto')return require('node:crypto')
   assert(mod.startsWith('./'));return require(path.join(dir,mod))
  }
 },{timeout:1500,filename:name+'/index.js'})
 const call=async(who,data,from=appid)=>{
  ctx={APPID:from,OPENID:who}
  const result=await service.main(data)
  if(!result.ok)throw Error(result.message)
  return copy(result.value)
 }
 return {call,get:()=>copy(records)}
}
;(async()=>{
 const {event,rows:[accepted,returned,pending],course,member}=fixture
 const A=endpoint('zhqApply',fixture.apply),R=endpoint('zhqRoom',fixture.room)
 const a=(who,op,input={})=>A.call(who,{op,code:event,...input})
 const c=(who,op,input={})=>R.call(who,{op,code:course,...input})
 for(const api of [A,R]){
  await assert.rejects(api.call('',{op:'read'}),/微信身份/)
  await assert.rejects(api.call('host',{op:'read'},'other'),/微信身份/)
 }
 await assert.rejects(a('outside','manage',{owner:'host',admin:true}),/权限/)
 const list=await a('host','manage')
 assert.equal(list.event.schemaVersion,3);assert.equal(list.rows.length,3)
 const old=list.rows.find(x=>x.id===accepted)
 assert.equal(old.serial,'QC-01-001')
 assert.equal(old.phaseTitle,'选择课题');assert.equal(old.stepCount,10);assert.equal(old.flowState,'doing')
 assert.equal((await a('team0','mine')).rows[0].serial,old.serial)
 assert.deepEqual(fixture.apply,A.get())
 const r=await a('team1','detail',{id:returned})
 assert.equal(r.record.trail.at(-1).note,'请说明取数范围')
 const form={...r.record.form,reason:'已按设备划分范围'}
 const payload={id:returned,version:r.record.version,consent:true,form,settingRev:1,submitKey:'synthetic_request_123456'}
 const p=await a('team1','submit',payload)
 assert.equal(p.record.round,2);assert.equal(p.record.changes[0].key,'reason')
 assert.equal((await a('team1','submit',payload)).record.version,p.record.version)
 assert.equal((await a('team1','receipt',payload)).record.version,p.record.version)
 assert.deepEqual(await a('team0','receipt',payload),{confirmed:false})
 const prior=A.get()
 await assert.rejects(a('host','batchReview',{entries:[{id:pending,version:1},{id:returned,version:1}],approve:true,note:''}))
 assert.deepEqual(A.get(),prior)
 const pass=await a('host','approve',{id:pending,version:1,note:''})
 assert.equal(pass.record.serial,'QC-01-002')
 const scheduled=await a('host','project',{action:'schedule',id:accepted,version:old.version,lead:'测试组',due:'2090-06-15',text:'数据口径'})
 const hand=await a('team0','project',{action:'hand',id:accepted,version:scheduled.record.version,text:'抽样验证'})
 const my=await a('team0','mine')
 assert.equal(my.rows[0].flowState,'submitted')
 assert.equal(my.rows[0].due,'2090-06-15');assert(!my.rows[0].form&&!my.rows[0].flow)
 assert.equal((await a('host','owned')).rows[0].progress.submitted,1)
 const full=await a('host','export',{revision:(await a('host','manage')).event.revision,ids:[accepted],full:true})
 assert.equal(full.rows[0].flow.log.at(-1).text,'抽样验证')
 assert.equal((await a('host','detail',{id:accepted})).record.version,hand.record.version)
 const created=await a('host','create',{settings:D.sampleSettings()})
 const v2=await a('old-client','submit',{code:created.event.code,form:D.sampleForm(),settingRev:1,consent:true})
 assert.equal(v2.record.round,1);assert.equal(v2.record.state,'pending')
 assert(!v2.notice)
 console.log('PASS local zhqApply entry, synthetic 0.2 migration, read-only upgrades, projected fields, receipts, transaction rollback, post-upgrade serials, old client writes')
 const live=await c('host','read'),task=live.task
 assert(live.v3);assert.equal(live.present,1);assert.equal(live.members[0].work.n,2)
 assert.deepEqual(R.get(),fixture.room)
 const prev=await c('learner','revisions',{id:member,round:task.id})
 assert(prev.missing);assert.equal(prev.rows.length,1)
 await assert.rejects(c('outside','revisions',{id:member,round:task.id}))
 await c('host','mark',{id:member,time:live.members[0].work.time,text:'通过',pass:true})
 await c('host','task',{text:'下一轮作业',previous:task.id})
 const archive=await c('learner','past',{id:task.id})
 assert.equal(archive.list[0].values[3],'旧版最后一份已交作业')
 await c('host','sign',{value:false})
 const next=await c('host','nextSign')
 assert.equal(next.present,0);assert.equal(next.historyCount,2)
 assert.equal((await c('host','history')).history.length,2)
 await c('learner','attend')
 assert.equal((await c('host','read')).present,1)
 console.log('PASS local zhqRoom entry, old class attendance, incomplete archived versions flagged, round preservation and attendance restart')
})().catch(e=>{console.error(e.stack.slice(0,650));process.exitCode=1})
