// Single-pass, bounded reader for ordinary OOXML slide text. No extraction to disk.
const {Inflate,decode}=require('./inflate')
const {checksum}=require('./xlsx')
const MB=1024*1024
function check(ok,message){
 if(!ok){const e=new Error(message||'文件不完整或已损坏，请在 PowerPoint 另存为 PPTX 后重试');e.hint=e.message;throw e}
}
function view(u){return new DataView(u.buffer,u.byteOffset,u.byteLength)}
function unpack(src,file){
 let plain=src
 if(file.method===8){
   plain=new Uint8Array(file.size)
   let n=0
   const stream=new Inflate({raw:true,chunkSize:32768})
   stream.onData=part=>{
     check(n+part.length<=file.size)
     plain.set(part,n)
     n+=part.length
   }
   check(stream.push(src,true)&&stream.err===0&&stream.ended&&n===file.size)
 }
 check(plain.length===file.size&&checksum(plain)===file.crc)
 return decode(plain)
}
function unescapeXML(s){
 return s.replace(/&(#x[0-9a-fA-F]{1,6}|#[0-9]{1,7}|amp|lt|gt|quot|apos);/g,(_,x)=>{
   if(x[0]!=='#')return {amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"}[x]
   const value=x[1]==='x'?parseInt(x.slice(2),16):Number(x.slice(1))
   return value<=0x10ffff&&value>0?String.fromCodePoint(value):' '
 })
}
function attributes(tag){
 const values=Object.create(null)
 const re=/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g
 let found
 while((found=re.exec(tag)))values[found[1]]=unescapeXML(found[2]===undefined?found[3]:found[2])
 return values
}
function order(xml,rels){
 const paths=Object.create(null)
 for(const tag of rels.match(/<(?:\w+:)?Relationship\b[^>]*>/g)||[]){
   const a=attributes(tag)
   if(a.TargetMode==='External'||!(a.Type||'').endsWith('/slide'))continue
   const part=(a.Target||'').replace(/^\/?ppt\//,'').replace(/^\.\//,'')
   if(/^slides\/slide\d+\.xml$/.test(part))paths[a.Id]='ppt/'+part
 }
 const result=[]
 for(const tag of xml.match(/<(?:\w+:)?sldId\b[^>]*>/g)||[]){
   const a=attributes(tag)
   const r=Object.keys(a).find(k=>k.endsWith(':id'))
   check(r&&paths[a[r]],'无法确认幻灯片顺序，请先另存为标准 PPTX')
   result.push(paths[a[r]])
 }
 check(result.length,'未找到幻灯片，请确认文件格式为 PPTX')
 check(result.length<=300,'本机一次最多核对 300 页，请拆成几份后再试')
 check(new Set(result).size===result.length)
 return result
}
function slide(xml,page){
 const root=xml.match(/<(?:\w+:)?sld\b[^>]*>/)
 check(root,'未找到第 '+page+' 页的幻灯片内容')
 const hidden=/^(false|0|off)$/i.test(attributes(root[0]).show||'')
 const pictures=/<(?:\w+:)?(?:pic|chart|oleObj|videoFile|relIds)\b/.test(xml)
 const lines=[]
 let line='',used=0,found,truncated=false
 const re=/<(?:\w+:)?t(?:\s[^>]*)?>([^<]*)<\/(?:\w+:)?t>|<\/(?:\w+:)?p>|<(?:\w+:)?br\b[^>]*>/g
 while((found=re.exec(xml))){
   if(found[1]===undefined){
     if(line.trim())lines.push(line.trim())
     line=''
   }else{
     const t=unescapeXML(found[1])
     used+=t.length
     if(used>18000){truncated=true;break}
     line+=t
   }
 }
 if(line.trim())lines.push(line.trim())
 return {page,hidden,pictures,truncated,text:lines.join('\n').replace(/[ \t]+/g,' ')}
}
async function readParts(reader,match){
 const size=reader.size
 check(Number.isSafeInteger(size)&&size>=22&&size<0xffffffff,'请选择未加密的 .pptx 文件，旧版 .ppt 请先另存')
 async function read(at,n){
  check(Number.isSafeInteger(at)&&Number.isSafeInteger(n)&&at>=0&&n>=0&&n<=9*MB&&at+n<=size)
  const part=await reader.read(at,n)
  check(part instanceof Uint8Array&&part.length===n)
  return part
 }
 const tail=await read(Math.max(0,size-65557),Math.min(65557,size))
 const z=view(tail)
 let end=tail.length-22
 while(end>=0&&(z.getUint32(end,true)!==0x06054b50||end+22+z.getUint16(end+20,true)!==tail.length))end--
 check(end>=0,'无法读取，旧版 PPT 或加密文件请先另存为未加密 PPTX')
 const count=z.getUint16(end+10,true),length=z.getUint32(end+12,true),at=z.getUint32(end+16,true)
 check(z.getUint32(end+4,true)===0&&count<=12000&&length<=4*MB&&length>=46&&at+length<=size-tail.length+end,'文件结构过大，请精简后再试')
 const center=await read(at,length),v=view(center),files=Object.create(null)
 let pos=0
 for(let i=0;i<count;i++){
  check(pos+46<=length&&v.getUint32(pos,true)===0x02014b50)
  const n=v.getUint16(pos+28,true),next=pos+46+n+v.getUint16(pos+30,true)+v.getUint16(pos+32,true)
  check(next<=length)
  const path=decode(center.subarray(pos+46,pos+46+n))
  if(match.test(path)){
   check(!files[path])
   files[path]={flags:v.getUint16(pos+8,true),method:v.getUint16(pos+10,true),crc:v.getUint32(pos+16,true),
    packed:v.getUint32(pos+20,true),size:v.getUint32(pos+24,true),offset:v.getUint32(pos+42,true)}
  }
  pos=next
 }
 let bytes=0
 async function part(path){
  const f=files[path]
  check(f,'文件缺少演示文稿内容，请选标准 PPTX')
  check(!(f.flags&1)&&[0,8].includes(f.method),'暂不支持加密或特殊压缩格式，请另存为标准 PPTX')
  bytes+=f.size
  check(f.size<=8*MB&&f.packed<=9*MB&&bytes<=48*MB,'幻灯片文本或图形结构太大，请拆分后核对')
  const head=view(await read(f.offset,30))
  check(head.getUint32(0,true)===0x04034b50&&head.getUint16(8,true)===f.method&&!(head.getUint16(6,true)&1))
  const start=f.offset+30+head.getUint16(26,true)+head.getUint16(28,true)
  check(start+f.packed<=at)
  const raw=await read(start,f.packed)
  return unpack(raw,f)
 }
 return {part,files}
}
async function readDeck(reader,progress=()=>true){
 const {part}=await readParts(reader,/^ppt\/(?:presentation\.xml|_rels\/presentation\.xml\.rels|slides\/slide\d+\.xml)$/)
 const pages=order(await part('ppt/presentation.xml'),await part('ppt/_rels/presentation.xml.rels'))
 const result=[]
 let textSize=0
 for(const path of pages){
   if(result.length%5===0){
     check(progress(result.length,pages.length)!==false,'已经停止读取')
     await new Promise(resolve=>setTimeout(resolve,0))
   }
   const record=slide(await part(path),result.length+1)
   textSize+=record.text.length
   check(textSize<=1200000,'文字较多，请拆分成多份课件后重试')
   result.push(record)
 }
 return result
}
function nativeReader(file){
 check(file&&/\.pptx$/i.test(file.name),'仅支持 .pptx 文件，旧版 .ppt 请先另存')
 const fs=wx.getFileSystemManager()
 check(fs.openSync&&fs.readSync&&fs.closeSync,'当前微信不支持分段读取，请升级微信后重试')
 const fd=fs.openSync({filePath:file.path,flag:'r'})
 return {
   size:file.size,
   read(position,length){
    const arrayBuffer=new ArrayBuffer(length)
    const result=fs.readSync({fd,arrayBuffer,offset:0,position,length})
    return new Uint8Array(result.arrayBuffer||arrayBuffer,0,result.bytesRead)
   },
   close(){fs.closeSync({fd})}
 }
}
module.exports={readDeck,nativeReader,readParts}
