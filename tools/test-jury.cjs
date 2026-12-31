const assert=require('node:assert/strict')
const D=require('../miniprogram/lib/apply-demo'),J=require('../miniprogram/lib/jury-service'),X=require('../miniprogram/lib/xlsx')
const {run}=require('../cloudfunctions/zhqApply/apply-service')
const db=D.memory()
let t=Date.now(),queue=Promise.resolve()
const call=(who,e)=>{const p=queue.then(()=>run(db,who,e,()=>++t,D.makeId));queue=p.catch(()=>{});return p}
;(async()=>{
 const event=await D.seedData(db)
 const all=(await call('teacher',{code:event,op:'manage'})).rows
 const row=all.find(x=>x.state==='approved')
 const opts={action:'create',name:'模拟评委现场',event,rubric:3,weight:40,trim:true,judges:3,entries:[{ref:row.id,material:90}]}
 let code
 const use=(uid,action,rest={})=>call(uid,{op:'jury',code,action,...rest})
 const host=(action,rest)=>use('teacher',action,rest)
 await assert.rejects(host('create',{...opts,entries:[{ref:all.find(x=>x.state==='pending').id,material:80}]}))
 await assert.rejects(use('other','create',opts))
 await assert.rejects(host('create',{...opts,track:'不匹配'}))
 await assert.rejects(host('create',{...opts,judges:2}))
 await assert.rejects(host('create',{...opts,weight:100}))
 let h=await host('create',opts)
 code=h.code
 assert(!JSON.stringify(h).includes(row.leader))
 await assert.rejects(use('guest','read'))
 const names=['甲','乙','丙']
 for(const uid of names){
  const a=await use(uid,'join',{name:uid+'评委'})
  assert.ok(a.waiting&&!a.entries&&!a.panel)
  await assert.rejects(use(uid,'mark',{values:[1]}))
  h=await host('read')
  const seat=h.waitingList[0].id
  await assert.rejects(use(uid,'admit',{seat,revision:h.revision}))
  h=await host('admit',{seat,revision:h.revision})
  assert.equal((await use(uid,'join',{name:'重复'})).myName,uid+'评委')
 }
 await assert.rejects(use('丁','join',{name:'丁评委'}))
 await assert.rejects(host('publish',{revision:h.revision}))
 const vote={index:0,values:[20,25,10,16,8,8],note:'仅甲可见'}
 await assert.rejects(use('甲','mark',{...vote,values:[99,25,10,16,8,8]}))
 await assert.rejects(use('甲','mark',{...vote,values:['',25,10,16,8,8]}))
 const attempts=await Promise.allSettled([use('甲','mark',vote),use('甲','mark',vote)])
 assert.equal(attempts.filter(x=>x.status==='fulfilled').length,1)
 const peer=await use('乙','read')
 assert(!JSON.stringify(peer).includes('仅甲可见')&&!peer.panel&&!peer.entries[0].material)
 const interim=await host('read')
 assert(!JSON.stringify(interim).includes('仅甲可见')&&!interim.complete)
 await use('乙','mark',{index:0,values:[10,20,5,10,5,5]})
 await use('丙','mark',{index:0,values:[20,30,10,20,10,10]})
 h=await host('read')
 assert.equal(h.ranks[0].total,'88.20')
 assert.equal(h.ranks[0].dropped.length,2)
 assert.deepEqual((await use('甲','read')).ranks,[])
 const stale=h.revision
 const seat=h.panel[0].id
 h=await host('reopen',{revision:h.revision,seat,index:0,note:'请复核材料数据'})
 assert(!h.complete)
 assert(!JSON.stringify(await use('乙','read')).includes('请复核材料数据'))
 const me=await use('甲','read')
 await assert.rejects(use('甲','mark',vote))
 await use('甲','mark',{...vote,reopened:me.returned[0].at,values:[20,26,10,16,8,8]})
 await assert.rejects(host('publish',{revision:stale}))
 h=await host('read')
 const link={op:'project',id:row.id,code:event,action:'grade',jury:code,version:row.version}
 await assert.rejects(call('teacher',link))
 h=await host('publish',{revision:h.revision})
 const score=(await use('丙','read')).ranks[0]
 assert.equal(score.total,'88.80');assert(!score.scores&&!score.dropText)
 assert.ok(X.workbook(J.sheets(h)).byteLength>2000)
 await assert.rejects(host('reopen',{revision:h.revision,seat,index:0,note:'不允许'}))
 await assert.rejects(call('sample1',link))
 const scored=(await call('teacher',link)).record
 assert.equal(scored.flow.grade.total,'88.80')
 await assert.rejects(call('teacher',{...link,version:scored.version}))
 const norm=J.policy({name:'复核',judges:1,trim:false,weight:0,rubric:1})
 assert.equal(J.grade(norm,{values:[15,30,20,20,10]},Date.now()).total,'100.00')
 assert.equal(J.grade(norm,{values:[0,0,0,0,0]},Date.now()).total,'0.00')
 console.log('PASS real-time jury authorization, seat binding, private marks, normalization, weighting, trimming, stale defense, revision and published grade registration')
})().catch(e=>{console.error(e);process.exitCode=1})
