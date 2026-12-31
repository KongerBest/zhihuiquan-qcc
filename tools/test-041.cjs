'use strict'
const assert=require('node:assert/strict'),D=require('../miniprogram/lib/apply-demo'),P=require('../miniprogram/lib/pathway')
const {run}=require('../cloudfunctions/zhqApply/apply-service'),cases=require('../cloudfunctions/zhqPhone/case')
async function main(){
 const base=D.memory(),code=await D.seedData(base),docs=base.dump()
 const r=Object.values(docs).find(x=>x.state==='approved')
 const id=r.id
 r.flow={...P.empty(),status:'closed',caseAllowed:true}
 const store=D.memory(docs),atomic=store.atomic
 const saved=new Map()
 const db={runTransaction:fn=>fn(db),collection:name=>({doc:key=>({get:async()=>({data:name==='zhq_desk_v1'?saved.get(key):store.get(key)}),set:async x=>saved.set(key,x.data)})})}
 store.atomic=fn=>atomic(tx=>fn({...tx,clearCase:key=>saved.delete('c_'+key)}))
 const access=(who,allow,version=store.get(id).version)=>run(store,who,{op:'project',action:'cloudPermission',allow,version,id,code},Date.now,D.makeId)
 const v={id,checked:true,title:'虚构案例',tags:'演示',body:'内容',version:0}
 const save=()=>cases(db,'teacher',v,true)
 await assert.rejects(save());await assert.rejects(access('teacher',true))
 await assert.rejects(access('stranger',true))
 const granted=await access(r.owner,true)
 v.grant=granted.record.flow.cloudGrant
 await assert.rejects(cases(db,r.owner,v,true));await save()
 await assert.rejects(save())
 await access(r.owner,false)
 assert.equal(saved.size,0);assert.equal(store.get(id).flow.caseAllowed,true)
 await assert.rejects(cases(db,'teacher',v,false))
 await access(r.owner,true);await assert.rejects(save())
 console.log('PASS local-only grant, role restrictions, cloud consent, revoke, deletion, stale client after renewed consent')
 global.wx={getAccountInfoSync:()=>({miniProgram:{envVersion:'release'}}),setNavigationBarTitle(){},pageScrollTo(){}}
 const desk=require('../miniprogram/lib/desk')
 assert.equal(desk.internal(),false)
 wx.getAccountInfoSync=()=>({miniProgram:{envVersion:'trial'}})
 assert.equal(desk.internal(),true)
 let page;global.Page=x=>{page=x}
 require('../miniprogram/pages/apply/index.js')
 page.setData=x=>Object.assign(page.data,x)
 Object.assign(page.data,{event:{code},mode:'manage',list:[r],record:r})
 page.request=async()=>{throw Error('offline')}
 await page.syncCloud()
 assert(page.data.syncLost&&page.data.mode==='manage')
 page.nextSync=0
 page.request=async op=>{if(op==='owned')return {rows:[]};throw {unavailable:true}}
 await page.syncCloud()
 assert.equal(page.data.mode,'landing');assert(!page.data.record&&!page.data.syncLost&&!page.data.list.length)
 console.log('PASS trial/release gating, offline retention, deleted event cleanup')
 const R=require('../miniprogram/lib/room')
 let n=0
 wx.cloud={callFunction:async()=>({result:++n===1?{ok:false,retryable:true}:{ok:true,value:7}})}
 assert.equal(await R.call({op:'submit'}),7);assert.equal(n,2)
 wx.cloud.callFunction=async()=>{n++;throw Error('timeout')}
 await assert.rejects(R.call({op:'submit'}),/刷新核对/);assert.equal(n,3)
 console.log('PASS conflict retry and no duplicate write on unknown outcome')
}
main().catch(e=>{console.error(e);process.exitCode=1})
