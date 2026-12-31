'use strict'
const assert=require('node:assert/strict')
const {run}=require('../miniprogram/lib/apply-service')
const {memory,seedData,makeId}=require('../miniprogram/lib/apply-demo')
const E=require('../miniprogram/lib/exchange'),A=require('../miniprogram/lib/apply')
async function sheets(contacts=true){
 const db=memory(),code=await seedData(db)
 const call=(op,args)=>run(db,'teacher',{op,code,...args},Date.now,makeId)
 const {event,rows}=await call('manage')
 const out=await call('export',{revision:event.revision,ids:rows.map(x=>x.id)})
 return {event,rows,book:A.sheets(event,out.rows,contacts),call}
}
async function main(){
 for(const contacts of [false,true]){
 const {event,rows,book,call}=await sheets(contacts)
 const reg=book[0].rows,d=book[1].rows
 const live=E.snapshot(reg,d)
 const old=E.snapshot(reg.map(row=>row.slice(0,-2)),d)
 assert.equal(live.modern,true);assert.equal(old.modern,false)
 assert.equal(live.name,event.name)
 assert.deepEqual(old.stat,event.stats)
 assert(!live.rows.some(r=>('phone' in r)||('staffNo' in r)))
 const picks=live.rows.filter(r=>r.state==='pending')
 assert.equal(picks.length,2)
 const raw=E.proposal(picks,false,'请注明取数周期')
 assert(!raw.includes(picks[0].team))
 assert.equal(E.validate(raw,rows).rows.length,2)
 assert.throws(()=>E.validate(raw,[]),/未在本场/)
 assert.throws(()=>E.validate(raw,rows.map(r=>({...r,version:r.version+1}))),/已更新/)
 assert.throws(()=>E.validate(raw,rows.map(r=>({...r,state:'approved'}))),/已更新/)
 assert.throws(()=>E.validate('{xx',rows),/无法解析/)
 assert.throws(()=>E.validate(raw.replace('false','1'),rows),/核对建议/)
 assert.throws(()=>E.proposal(live.rows,true,''),/只能/)
 assert.throws(()=>E.proposal(picks,false,''),/审核意见/)
 assert.throws(()=>E.proposal([picks[0],picks[0]],false,'意见'),/不同/)
 assert.throws(()=>E.proposal(old.rows.filter(r=>r.state==='pending'),true,''),/不同/)
 assert.throws(()=>E.snapshot(reg.slice(0,3),d),/不一致/)
 assert.throws(()=>E.snapshot([...reg,reg[1]],d),/重复/)
 assert.throws(()=>E.snapshot(reg.map((line,i)=>i!==1?line:line.map((v,n)=>n===reg[0].indexOf('申报活动')?'另一场':v)),d),/同一场/)
 const {entries,approve,note}=E.validate(raw,rows)
 await call('batchReview',{entries,approve,note})
 assert.equal((await call('manage')).rows.filter(r=>r.state==='returned').length,3)
 await assert.rejects(call('batchReview',{entries,approve,note}))
 }
 console.log('PASS legacy & current snapshot, opt-in contacts excluded, machine hints, stale/mixed/duplicate/partial rejection & service revalidation')
}
module.exports={sheets}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1})
