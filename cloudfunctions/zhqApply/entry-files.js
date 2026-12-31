// Private file parts use the same authorization boundary as the parent entry.
// No permanent public download URL is generated.
const M=require('./apply-model')
const partSize=180*1024
const part=(file,i)=>'part_'+file.id+'_'+i
const limit=12*1024*1024
const types=['xlsx','docx','pptx','pdf']
function ext(name){return (name||'').split('.').pop().toLowerCase()}
function checkFile(name,size){
 M.check(typeof name==='string'&&/^[^<>:"\/\\|?*\x00-\x1F]{1,92}\.[a-z0-9]{3,4}$/i.test(name)&&types.includes(ext(name)),'文件名请保留扩展名，支持 PDF、PPTX、DOCX 和 XLSX')
 M.check(Number.isInteger(size)&&size>0&&size<=limit,'请使用 12 MB 以内的文件')
}
// CRC-32 detects accidental replacement/corruption during a resume. Access to the
// underlying record and its version is still checked by the server on every write.
const crcTable=Array.from({length:256},(_,n)=>{
 let c=n
 for(let b=0;b<8;b++)c=c&1?0xedb88320^(c>>>1):c>>>1
 return c>>>0
})
function fingerprint(data){
 let c=0xffffffff
 for(let i=0;i<data.length;i++)c=crcTable[(c^data.charCodeAt(i))&255]^(c>>>8)
 return ((c^0xffffffff)>>>0).toString(16).padStart(8,'0')
}
function verify(f,index,data){
 if(f.checks)M.check(f.checks.slice(index*8,index*8+8)===fingerprint(data),'材料校验失败，请重新选择原文件')
}
function checkType(name,first){
 M.check(ext(name)==='pdf'?/^JVBERi[0-3]/.test(first):first.startsWith('UEsDB'),'文件内容与扩展名不符')
}
async function transfer(fn,file,read,progress,resume){
 checkFile(file.name,file.size)
 const parts=Math.ceil(file.size/partSize)
 if(resume)M.check(!resume.ready&&!resume.removing&&resume.checks&&resume.size===file.size&&resume.name===file.name&&resume.parts===parts,'请重新选择上传时使用的原文件')
 let checks='',first=''
 for(let i=0;i<parts;i++){
  if(i%5===0)progress('校验原文件 '+(i+1)+' / '+parts)
  const data=await read(i)
  if(!i){checkType(file.name,data);first=data}
  checks+=fingerprint(data)
 }
 if(resume)M.check(checks===resume.checks,'原文件的内容已变化，请选择原件或移除旧记录后重新上传')
 const meta=resume||(await fn('begin',{name:file.name,size:file.size,checks})).file
 for(let index=meta.done;index<meta.parts;index++){
  progress((resume?'续传 ':'上传 ')+(index+1)+' / '+meta.parts)
  const data=index?await read(index):first
  verify(meta,index,data)
  await fn('append',{fileId:meta.id,index,data})
 }
 return meta.id
}
async function run(db,r,e,admin,mine,now,newId){
 const write=e.action!=='read'
 M.check((admin&&r.state!=='withdrawn'||mine)&&(!write||mine||admin&&r.state==='approved'),'没有权限操作该文件')
 const files=r.files||(r.files=[]),a=e.action
 const f=files.find(t=>t.id===e.fileId)
 if(a==='read'){
  M.check(f&&f.ready&&Number.isInteger(e.index)&&e.index>=0&&e.index<f.parts,'课题材料不可用')
  const doc=await db.get(part(f,e.index))
  M.check(doc&&doc.entry===r.id,'文件分段缺失，请重新上传')
  verify(f,e.index,doc.data)
  return {data:doc.data}
 }
 M.check(!(r.flow&&r.flow.status==='closed'),'课题已结题，材料不可变更')
 M.check(r.version===e.version,'课题已更新，请刷新后重试')
 if(a==='begin'){
  checkFile(e.name,e.size)
  M.check(r.state!=='withdrawn','请先恢复申报')
  M.check(files.length<6,'每个课题最多 6 份材料')
  const id=newId('entry'),file={id,name:e.name,size:e.size,parts:Math.ceil(e.size/partSize),done:0,ready:false,at:now,source:mine?'小组':'讲师'}
  if(e.checks!==undefined){
   M.check(typeof e.checks==='string'&&e.checks.length===file.parts*8&&/^[0-9a-f]+$/.test(e.checks),'材料校验信息无效')
   file.checks=e.checks
  }
  files.push(file)
  return {file}
 }
 M.check(f,'文件不存在')
 M.check((mine?f.source==='小组':admin&&f.source==='讲师')||admin&&a==='drop'&&!f.ready,'仅上传者可修改此文件')
 if(a==='append'){
  const s=e.data,i=e.index
  M.check(!f.removing&&!f.ready&&i===f.done&&i<f.parts&&typeof s==='string'&&s.length===4*Math.ceil(Math.min(f.size-i*partSize,partSize)/3)&&/^[A-Za-z0-9+/]+={0,2}$/.test(s),'分段错误，请刷新后移除未完成的文件')
  const bytes=Math.min(f.size-i*partSize,partSize)
  M.check((s.endsWith('==')?2:s.endsWith('=')?1:0)===(3-bytes%3)%3,'文件分段长度不符')
  if(!i)checkType(f.name,s)
  verify(f,i,s)
  await db.put(part(f,i),{entry:r.id,data:s})
  f.done++;f.ready=f.done===f.parts
  return {file:f}
 }
 if(a==='drop'){
  M.check(!f.sealed,'已用于申报立项，请保留原件')
  M.check(!r.flow||!r.flow.log.some(l=>l.files&&l.files.includes(f.id)),'已作为步骤证据引用，需保留原件')
  // Bounded deletes keep the transaction small even for a long file.
  f.ready=false;f.removing=true
  for(let i=0;i<8&&f.done;i++){f.done--;await db.remove(part(f,f.done))}
  if(!f.done)r.files=files.filter(x=>x!==f)
  return {remaining:f.done}
 }
 M.fail('不支持的材料操作')
}
module.exports={run,checkFile,ext,types,limit,partSize,transfer,verify,fingerprint}
