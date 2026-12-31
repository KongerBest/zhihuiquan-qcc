'use strict'
// Exercise the real Page controllers with a bounded setData transport and fake device storage.
const assert=require('node:assert/strict')
const M=require('../miniprogram/lib/apply-model'),D=require('../miniprogram/lib/apply-demo'),P=require('../miniprogram/lib/pathway')
const cache=new Map(),bytes=v=>Buffer.byteLength(JSON.stringify(v))
global.wx={getStorageSync:k=>structuredClone(cache.get(k)),setStorageSync:(k,v)=>cache.set(k,structuredClone(v)),removeStorageSync:k=>cache.delete(k),setNavigationBarTitle(){},pageScrollTo(){},showToast(){}}
function create(key){
 let page={}
 global.Page=definition=>{page=definition}
 const src=require.resolve('../miniprogram/pages/'+key+'/index.js')
 delete require.cache[src];require(src)
 page.peak=0
 page.setData=function(v){this.peak=Math.max(this.peak,bytes(v));assert(this.peak<650*1024,key+' view packet too large');Object.assign(this.data,v)}
 return page
}
const touch=d=>({currentTarget:{dataset:d}})
const a=create('apply')
const event={...M.settings(D.sampleSettings(),M.day()),code:'SAMPLEDEMO22',schemaVersion:3,revision:1}
const rows=Array.from({length:1000},(_,i)=>{
 const state=i<500?'pending':'approved',team='模拟小组'+i,title='模拟课题'+i,form={...D.sampleForm(i%4),team,title}
 return {team,title,code:event.code,id:'r_'+String(i).padStart(24,'0'),type:form.type,state,leader:form.leader,track:form.track,dept:form.dept,created:Date.now(),updated:Date.now(),serial:'QC-'+i,version:1,round:1,size:3,...P.overview({form,state})}
})
a.showManage({event,rows},false)
assert.equal(a.data.list.length,12);assert.equal(a.data.totalPages,84)
a.toggleBatch()
a.openRow(touch({id:rows[0].id}));a.select(touch({k:'more'}))
a.openRow(touch({id:rows[12].id}));a.select(touch({k:'previous'}))
assert.equal(a.data.list[0].checked,true);assert.equal(a.data.picks.length,2)
a.select(touch({k:'tab',v:2}))
assert.equal(a.data.totalPages,42);assert.equal(a.data.projects.length,12)
for(let i=1;i<42;i++)a.select(touch({k:'more'}))
assert.equal(a.data.pageNumber,42);assert.equal(a.data.projects.length,8)
a.field({currentTarget:{dataset:{k:'query'}},detail:{value:'模拟课题999'}})
assert.equal(a.data.pageNumber,1);assert.equal(a.data.projects.length,1)
assert.equal(a.data.projects[0].id,rows.at(-1).id)
assert.equal(a.allRows.length,1000)
const flow=P.empty(),record={...rows.at(-1),form:D.sampleForm(3),flow,files:[],trail:[],version:1}
const start=Date.now()-200000
for(let i=0;i<60;i++){
 P.advance(record,{action:'hand',text:'证'.repeat(1200)},false,true,start+2*i)
 P.advance(record,{action:'revise',due:M.day(3),text:'改'.repeat(600)},true,false,start+2*i+1)
}
assert.equal(record.flow.log.length,120)
const show=()=>({record:structuredClone(record),event,admin:false,mine:true})
const pathPage=create('path')
pathPage.show(show(),'',true)
assert(!pathPage.data.p.log&&!pathPage.data.r.flow)
assert.equal(pathPage.data.logPages,10);assert.equal(pathPage.data.log.length,12)
for(let i=0;i<9;i++)pathPage.logStep(touch({n:'1'}))
assert.equal(pathPage.data.log[11].at,start)
pathPage.setData({text:'待改证据'});pathPage.stash()
const again=create('path');again.show(show(),'',true)
assert.equal(again.data.text,'待改证据')
again.setData({text:''});again.stash()
const noStale=create('path');noStale.show(show(),'',true)
assert.equal(noStale.data.text,'')
const changed=show();changed.record.flow.log.at(-1).at=Date.now()
pathPage.setData({text:'旧的意见'});pathPage.stash()
const newRound=create('path');newRound.show(changed,'',true)
assert.equal(newRound.data.text,'')
for(let i=0;i<P.steps(record.form.type).length;i++){
 P.advance(record,{action:'hand',text:'已补齐资料'},false,true,Date.now())
 P.advance(record,{action:'pass',text:'逐项核对通过'},true,false,Date.now())
}
P.advance(record,{action:'close',text:'结论已确认'},true,false,Date.now())
assert.equal(flow.status,'closed')
assert.equal(P.listSheets([record]).find(x=>x.name==='全程辅导').rows.length,1+flow.log.length)
P.advance(record,{action:'permission',allow:true},false,true,Date.now())
P.advance(record,{action:'permission',allow:false},false,true,Date.now())
assert(!flow.caseAllowed)
console.log('PASS mobile 1000-row paging, picks across pages, 120 long coaching notes, reopened drafts, exports & closure; peak view packets '+a.peak+' and '+pathPage.peak+' bytes')
const draft=require('../miniprogram/lib/class-drafts'),now=Date.now()
const me={code:'COURSE2026',now,me:{id:'userA'},task:{id:'round1'},exam:{id:'exam1',items:[{options:['A','B']}],end:now+1000,open:true}}
assert(draft.save(me,'task','pc','草稿'))
assert(draft.save(me,'exam','pc',[1]))
assert.equal(draft.load(me,'task','pc'),'草稿')
assert.equal(draft.load({...me,me:{id:'userB'}},'task','pc'),null)
assert.equal(draft.load(me,'task','wechat'),null)
assert.equal(draft.load({...me,teacher:true},'exam','pc'),null)
assert.equal(draft.load({...me,task:{id:'round2'}},'task','pc'),null)
assert.equal(draft.load(me,'task','pc'),null)
const original=Date.now
try{Date.now=()=>now+2000;assert.equal(draft.load(me,'exam','pc'),null)}finally{Date.now=original}
assert(!draft.save(me,'exam','pc',[1],now+2000))
assert(!cache.has('zhq-v3-class-drafts'))
console.log('PASS device draft expiry and isolation by student, storage domain and assignment')
