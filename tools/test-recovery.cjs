'use strict'
const assert=require('node:assert/strict'),{createCenter}=require('../center/core.cjs')
const D=require('../miniprogram/lib/apply-demo')
async function main(){
 let clock=Date.now()
 const c=createCenter({filename:':memory:',clock:()=>clock,linkBase:()=>({admin:'http://127.0.0.1:54321',phone:'http://127.0.0.1:54321'})})
 try{
 const a=(await c.call('demo',{},'','center')).session
 const b=(await c.call('create',{name:'其他单位',password:'test-only-123'},'','center')).session
 const host=(route,data={},as=a)=>c.call(route,data,as,'center')
 const state=await host('state')
 const list=async id=>host('recover',{id,op:'list'})
 for(const kind of ['room','apply','jury']){
  const code=state[({room:'rooms',apply:'events',jury:'juries'})[kind]][0].code
  const share=()=>host('share',{kind,code,purpose:'phone'})
  let link=await share()
  const connect=(token='',payload={})=>c.call('connect',{invite:link.url.split('#')[1],...payload},token,'phone')
  const act=(token,extra)=>c.call('act',{kind,input:{code,...extra}},token,'phone')
  const first=(await connect()).session
  const load=token=>act(token,kind==='room'?{op:'read'}:kind==='jury'?{action:'read'}:{op:'mine'})
  if(kind==='room'){
   await act(first,{op:'join',team:'换机圈',name:'记录回归'})
   await act(first,{op:'attend'})
  }else if(kind==='jury')await act(first,{action:'join',name:'记录回归'})
  else{
   const f={...D.sampleForm(1),team:'记录回归',title:'仅用作转移验证的虚构课题'}
   await act(first,{op:'submit',form:f,consent:true,settingRev:1})
  }
  await assert.rejects(connect(first,{recovery:true}),/已有身份/)
  const second=await connect('',{recovery:true})
  assert.match(second.pairing.pin,/^\d{8}$/)
  await assert.rejects(connect(second.session,{confirmed:true}),/暂未完成/)
  const record=(await list(link.id)).find(x=>x.label.includes('记录回归'))
  assert(record&&!record.uid)
  const move=(pin,as=a,bits={})=>host('recover',{id:link.id,record:record.id,label:record.label,checked:true,pin,op:'confirm',...bits},as)
  await assert.rejects(move(second.pairing.pin,b),/邀请已关闭/)
  await assert.rejects(move(second.pairing.pin,a,{checked:false}),/核对/)
  await assert.rejects(move(second.pairing.pin,a,{label:'错误'}),/已变化/)
  clock+=301000
  await assert.rejects(move(second.pairing.pin),/失效/)
  const replacement=await connect(second.session,{recovery:true})
  await move(replacement.pairing.pin)
  await assert.rejects(move(replacement.pairing.pin),/失效/)
  await assert.rejects(load(first),/关闭/)
  const ok=await connect(second.session,{confirmed:true})
  assert.equal(ok.session,second.session)
  const result=await load(ok.session)
  if(kind==='room')assert(result.me.signed)
  if(kind==='jury')assert(result.waiting)
  if(kind==='apply')assert.equal(result.rows[0].team,'记录回归')
  await host('revoke',{id:link.id})
  await assert.rejects(load(ok.session))
  link=await share()
  const again=await connect('',{recovery:true})
  await move(again.pairing.pin)
  assert((await load(again.session)))
 }
 console.log('PASS in-person reassignment of room member, project owner and juror. Expiry, one use, invite renewal, wrong workspace, original session revoked')
 }finally{await c.close()}
}
main().catch(e=>{console.error(e.stack);process.exitCode=1})
