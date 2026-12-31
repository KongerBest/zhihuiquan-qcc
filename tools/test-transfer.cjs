'use strict'
const assert=require('node:assert/strict')
const DB=require('../center/db.cjs'),F=require('../miniprogram/lib/entry-files')
const D=require('../miniprogram/lib/apply-demo'),S=require('../cloudfunctions/zhqApply/apply-service')
async function main(){
 const db=DB.getDB(':memory:')
 try{
 db.prepare('INSERT INTO org VALUES(?,?,?,?,?)').run('test','测试',Buffer.alloc(1),Buffer.alloc(1),Date.now())
 const storage=DB.store(db,'test','apply')
 const code=await D.seedData(storage),actor='group'
 const run=(who,op,opt={})=>DB.transact(db,()=>S.run(storage,who,{op,code,...opt},Date.now,D.makeId))
 const group=(op,data)=>run(actor,op,data),host=(op,data)=>run('teacher',op,data)
 const id=(await group('mine')).rows[0].id
 const detail=async()=>(await group('detail',{id})).record
 let row=await detail(),version=row.version
 assert.equal(row.state,'returned')
 const reapply=()=>group('submit',{id,form:row.form,consent:true,settingRev:1,version})
 await assert.rejects(reapply(),/修改/)
 const f=async(action,args)=>{
  const out=await group('file',{id,version,action,...args})
  version=out.version||version
  return out
 }
 const x=Buffer.alloc(12*1024*1024,42)
 x.write('%PDF-1.7\n',0)
 const file={name:'虚构材料测试.pdf',size:x.length}
 const encoded=i=>x.subarray(i*F.partSize,(i+1)*F.partSize).toString('base64')
 const send=async(action,data)=>{
  if(action==='append'&&data.index===3)throw Error('模拟中断')
  return f(action,data)
 }
 await assert.rejects(F.transfer(send,file,encoded,()=>{}),/模拟中断/)
 const meta=(await detail()).files[0]
 assert.equal(meta.done,3);assert(!meta.ready)
 await assert.rejects(reapply(),/未传完/)
 await assert.rejects(host('file',{id,action:'read',fileId:meta.id,index:0}))
 await assert.rejects(F.transfer(f,file,i=>i===5?'a':encoded(i),()=>{},meta),/变化/)
 const wrong=encoded(3).replace(/^./,'A')
 await assert.rejects(f('append',{fileId:meta.id,index:3,data:wrong}),/校验失败/)
 const seen=[]
 await F.transfer((a,b)=>{seen.push(b.index);return f(a,b)},file,encoded,()=>{},meta)
 assert.deepEqual(seen,Array.from({length:meta.parts-3},(_,i)=>i+3))
 assert((await detail()).files[0].ready)
 const reports=await reapply();row=reports.record;version=row.version
 assert.equal(row.changes[0].name,'申报材料')
 assert.equal(row.state,'pending')
 const half=await f('begin',{size:14,name:'未完成.pdf'})
 const approve=()=>host('approve',{id,version,note:'已核对材料'})
 await assert.rejects(approve(),/未传完/)
 await f('drop',{fileId:half.file.id})
 const done=await approve()
 version=done.record.version
 assert(done.record.files[0].sealed)
 await assert.rejects(f('drop',{fileId:meta.id}),/保留原件/)
 const chunks=[]
 for(let i=0;i<meta.parts;i++){
  const reply=await host('file',{action:'read',fileId:meta.id,index:i,id})
  chunks.push(Buffer.from(reply.data,'base64'))
 }
 assert.deepEqual(Buffer.concat(chunks),x)
 console.log('PASS 12 MiB, '+meta.parts+' segments, disconnect, changed source, correct resume, files-only resubmission, incomplete review blocked, archived material retained and byte readback')
 }finally{db.close()}
}
main().catch(e=>{console.error(e.stack);process.exitCode=1})
