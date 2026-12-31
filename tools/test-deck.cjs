const assert=require('node:assert/strict')
const path=require('node:path')
const fs=require('node:fs')
const JSZip=require('jszip')
const {readDeck,nativeReader}=require('../miniprogram/lib/deck')
const E=require('../miniprogram/lib/evidence')
function demo(total=4){
 const z=new JSZip(),slides=[],refs=[]
 const order=[2,3,1,4]
 const titles=['目标值为 18 分钟','现状调查 &amp; 样本','原因分析与要因确认','']
 for(let n=1;n<=total;n++){
  const index=order[n-1]||n
  slides.push('<p:sldId id="'+n+'" r:id="r'+index+'"/>')
  refs.push('<Relationship Id="r'+n+'" Type="urn:ppt/slide" Target="slides/slide'+n+'.xml"/>')
  z.file('ppt/slides/slide'+n+'.xml','<p:sld '+(n===3?'show="0"':'')+' xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><p:cSld><p:spTree>'+(n===4?'<p:pic/>':'<p:sp><p:txBody><a:p><a:r><a:t>'+(titles[n-1]||'正文')+'</a:t></a:r><a:r><a:t> &#x3002;</a:t></a:r></a:p></p:txBody></p:sp>')+'</p:spTree></p:cSld></p:sld>')
 }
 z.file('ppt/presentation.xml','<p:presentation xmlns:p="urn:test" xmlns:r="urn:r"><p:sldIdLst>'+slides.join('')+'</p:sldIdLst></p:presentation>')
 z.file('ppt/_rels/presentation.xml.rels','<Relationships>'+refs.join('')+'<Relationship TargetMode="External" Id="other" Type="urn:ppt/slide" Target="https://invalid.example/"/></Relationships>')
 return z
}
const pack=(z,compression='DEFLATE')=>z.generateAsync({type:'nodebuffer',compression,comment:'test'})
const reader=b=>({size:b.length,read:(at,n)=>b.subarray(at,at+n)})
async function main(){
 for(const method of ['STORE','DEFLATE']){
  const bytes=await pack(demo(),method)
  const deck=await readDeck(reader(bytes))
  assert.equal(deck.length,4);assert.equal(deck[0].text,'现状调查 & 样本 。')
  assert.equal(deck[1].hidden,true);assert.equal(deck[2].text,'目标值为 18 分钟 。')
  assert(deck[3].pictures&&!deck[3].text)
  const items=E.locate(E.prepare(deck),0)
  assert.deepEqual(items[1].found,[1])
  assert.deepEqual(items[2].found,[3])
  assert.deepEqual(items[4].found,[2])
  const notes=items[1]
  notes.chosen=true;notes.page='1'
  const out=E.feedback(items,'')
  assert(out.includes('第 1 页')&&!out.includes('现状调查 &'))
  if(method==='DEFLATE')fs.writeFileSync(path.join(require('node:os').tmpdir(),'zhq-test-structure.pptx'),bytes)
  if(method==='STORE'){
   const copy=Buffer.from(bytes)
   copy[copy.indexOf('目标值')]=0
   await assert.rejects(readDeck(reader(copy)),/损坏/)
  }
  await assert.rejects(readDeck(reader(bytes),()=>false),/停止/)
  await assert.rejects(readDeck(reader(bytes.subarray(0,-10))),/PPTX/)
  let closed=false
  global.wx={getFileSystemManager:()=>({openSync:()=>'file',
    readSync:({arrayBuffer,position,length})=>{new Uint8Array(arrayBuffer).set(bytes.subarray(position,position+length));return {arrayBuffer,bytesRead:length}},
    closeSync:()=>{closed=true}})}
  const r=nativeReader({name:'fake.pptx',size:bytes.length,path:'sample'})
  assert.equal((await readDeck(r)).length,4)
  r.close();assert(closed)
 }
 await assert.rejects(readDeck(reader(await pack(demo(301)))),/300/)
 const z=demo();z.file('ppt/slides/slide1.xml',' '.repeat(8388609))
 await assert.rejects(readDeck(reader(await pack(z))),/太大/)
 console.log('PASS PPTX order, hidden slides, store + deflate, explicit feedback, CRC, cancellation, truncation, size and slide limits, native reader mock')
}
main().catch(e=>{console.error(e);process.exitCode=1})
