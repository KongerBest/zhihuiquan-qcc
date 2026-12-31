'use strict'
// A case never copies the application itself. Both clients supply reviewed text.
module.exports=async function caseRecord(db,uid,data,write){
 function check(ok,explain){if(!ok)throw {explain}}
 const id=data.id
 check(typeof id==='string'&&/^r_[a-f0-9]{24}$/.test(id),'无效课题')
 const execute=async tx=>{
  const apply=tx.collection('zhq_apply_v1')
  const entry=(await apply.doc(id).get()).data
  const message='请核对课题权限、结题状态及案例授权'
  check(entry?.docType==='entry'&&entry.flow?.status==='closed'&&entry.flow.cloudAllowed===true&&entry.flow.cloudGrant>0,message)
  const event=(await apply.doc('e_'+entry.code).get()).data
  check(event?.docType==='event'&&event.owner===uid,message)
  const ref=tx.collection('zhq_desk_v1').doc('c_'+id)
  const row=(await ref.get()).data
  check(!row||row.owner===uid&&row.docType==='case',message)
  if(!write)return row?{grant:entry.flow.cloudGrant,title:row.title,tags:row.tags,body:row.body,created:row.created}:null
  check(data.grant===entry.flow.cloudGrant,'授权已更新，请重新打开课题')
  check(data.checked===true,'请先核对脱敏内容')
  check((row?.created||0)===Number(data.version||0),'其他设备已经修改案例，请刷新后核对')
  const clean=(s,n)=>{check(typeof s==='string'&&s.trim()&&s.length<=n,'请填写完整，检查字数');return s.trim()}
  const value={title:clean(data.title,80),tags:clean(data.tags,100),body:clean(data.body,2000),created:Math.max(Date.now(),(row?.created||0)+1)}
  await ref.set({data:{...value,docType:'case',ref:id,owner:uid}})
  return value
 }
 return write?db.runTransaction(execute):execute(db)
}
