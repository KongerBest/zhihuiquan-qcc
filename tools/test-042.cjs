'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const appid=require('../project.config.json').appid
const records=new Map()
let identity={OPENID:'host',APPID:appid}
const col={
 doc:id=>({get:async()=>({data:records.get(id)}),set:async({data})=>records.set(id,data)}),
 add:async({data})=>{if(records.has(data._id))throw Error('duplicate');records.set(data._id,data)},
 where:()=>({remove:async()=>{}})
}
const db={collection:()=>col,command:{in(){},lt(){}},runTransaction:fn=>fn(db)}
const sdk={init(){},database:()=>db,getWXContext:()=>identity}
const api={}
vm.runInNewContext(fs.readFileSync('cloudfunctions/zhqPhone/index.js','utf8'),{exports:api,require:n=>{assert.equal(n,'wx-server-sdk');return sdk}})
const make=(n,ttl=110000)=>(Date.now()+ttl)+'-'+String(n).padStart(40,'0')
const call=(action,id,extra)=>api.main({action,id,...extra})
async function run(){
 const id=make(1),other=make(2)
 assert.equal((await call('inspect',id)).value.pin,'0001')
 assert.equal(records.size,0)
 assert(!(await call('approve',id,{httpMethod:'POST'})).ok)
 identity.OPENID=''
 assert(!(await call('approve',id)).ok)
 identity.OPENID='host'
 assert(!(await call('approve',make(3,-1000))).ok)
 assert((await call('deny',other)).ok)
 assert(!(await call('approve',other)).ok)
 assert.equal(records.get('q_'+other).type,'ended')
 const approvals=await Promise.all([call('approve',id),call('approve',id)])
 assert.equal(approvals.filter(x=>x.ok).length,1)
 const row=records.get('q_'+id)
 assert.equal(row.user,'host')
 assert.equal(row.expires-row.since,8*3600000)
 assert(!(await call('inspect',id)).ok)
 identity.OPENID='other'
 assert(!(await call('revoke',id)).ok)
 identity.OPENID='host'
 assert((await call('revoke',id)).ok)
 assert(!(await call('approve',id)).ok)
 assert.equal(records.get('q_'+id).type,'ended')
 assert(!fs.existsSync('cloudfunctions/zhqPhone/invite.json'))
 for(const f of ['miniprogram/pages/connect/index.js','miniprogram/pages/connect/index.wxml','miniprogram/pages/guide/index.wxml','web/auth.js','cloudfunctions/zhqPhone/index.js']){
  assert.doesNotMatch(fs.readFileSync(f,'utf8'),/内测码|inviteInput|invite-key|input\.invite/)
 }
 console.log('PASS no invite, WeChat identity, PIN, expiry, cancellation, concurrent approval, owner-only logout, replay refused')
}
run().catch(e=>{console.error(e);process.exitCode=1})
