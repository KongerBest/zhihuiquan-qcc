const F=require('./entry-files')
const V=require('./v2')
const {check}=require('./apply-model')
const size=n=>n<1024?n+' B':n<1048576?Math.ceil(n/1024)+' KB':(n/1048576).toFixed(1)+' MB'
function pick(){
 return new Promise((resolve,reject)=>{
  const fn=wx.pickMaterial||wx.chooseMessageFile
  if(!fn)return reject(Error('请在手机微信中选择文件'))
  fn({count:1,type:'file',extension:F.types,success:r=>resolve(r.tempFiles[0]),fail:()=>resolve(null)})
 })
}
function read(file,at,len){
 if(file.read)return file.read(at,len)
 return new Promise((resolve,reject)=>wx.getFileSystemManager().readFile({filePath:file.path,position:at,length:len,success:r=>resolve(new Uint8Array(r.data)),fail:()=>reject(Error('原文件读取失败，请确认微信中仍可打开'))}))
}
async function upload(fn,file,progress,resume){
 F.checkFile(file.name,file.size)
 const encode=wx.browserBase64||wx.arrayBufferToBase64
 check(encode,'当前设备不支持读取附件')
 const part=async i=>{
  const start=i*F.partSize
  const bytes=await read(file,start,Math.min(file.size-start,F.partSize))
  const data=encode(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength))
  return data
 }
 return F.transfer(fn,file,part,progress,resume)
}
async function drop(fn,fileId,progress){
 let result
 do{
  result=await fn('drop',{fileId})
  progress('正在移除 · 剩余 '+result.remaining+' 段')
 }while(result.remaining)
}
async function open(fn,file,progress){
 F.checkFile(file.name,file.size)
 const decode=wx.browserDecode||wx.base64ToArrayBuffer
 check(decode,'当前设备不支持读取附件')
 const buf=new Uint8Array(file.size)
 for(let index=0;index<file.parts;index++){
  progress('读取 '+(index+1)+' / '+file.parts)
  const {data}=await fn('read',{fileId:file.id,index})
  F.verify(file,index,data)
  const bytes=new Uint8Array(decode(data))
  check(bytes.byteLength===Math.min(F.partSize,file.size-index*F.partSize),'材料不完整，请重新打开')
  buf.set(bytes,index*F.partSize)
 }
 if(wx.downloadLocal)return wx.downloadLocal(file.name,buf)
 V.exportFile(file.name.replace(/\.[^.]+$/,''),buf,F.ext(file.name))
}
module.exports={pick,size,upload,drop,open}
