const A=require('../../lib/coach'),P=require('../../lib/deck'),F=require('../../lib/firm'),V=require('../../lib/v2'),X=require('../../lib/xlsx')
const limits={aiTopic:800,aiAdvice:1200,aiReport:24000,aiChat:160,aiSpeech:6000,aiDebate:140}
const examples={
 aiTopic:'A 线包装工位近 4 周漏贴标签率为 3.2%，目标降到 1%。',
 aiAdvice:'换型后第一批次出现漏贴标签，集中在相似规格切换时。',
 aiChat:'如何确认要因？',
 aiSpeech:'缩短装配线换型时间\n现状　近四周换型平均耗时 28 分钟\n原因　现场记录发现大部分等待来自临时寻找工具\n对策　按规格配置备料车\n效果　同口径复测平均 19 分钟\n巩固　班长每周复核工具清单',
 aiDebate:'缩短装配线换型时间',aiReport:'选题理由　A 线换型耗时过长\n---\n现状调查　抽样 20 次，平均 28 分钟\n---\n对策实施　配备专用工具车\n---\n效果检查　平均 19 分钟'
}
Page({
 data:{id:'',meta:[],s:'',kind:0,kinds:['问题解决型','创新型'],paces:[160,200,240],pace:200,minutes:'8',history:[],answer:'',turns:[],ask:'',elapsed:'00:00',started:false,output:'',error:'',busy:'',file:'',preview:false,limit:800},
 onLoad({id}){
  this.setData({id,meta:A.meta[id],history:V.get('coach-'+id,[]),limit:limits[id]})
  wx.setNavigationBarTitle({title:A.meta[id][0]})
 },
 onHide(){clearInterval(this.clock)},
 onShow(){if(this.data.started)this.timer()},
 onUnload(){clearInterval(this.clock);this.dead=true},
 input(e){const k=V.field(e).k;this.setData({[k]:e.detail.value,...(k==='answer'?{}:{output:'',preview:false,error:''})})},
 pick(e){this.setData({[V.field(e).k]:Number(V.field(e).v),output:''})},
 example(){this.slides=null;this.setData({s:examples[this.data.id],file:'',preview:true,error:'',output:''})},
 visit:V.visit,
 reset(){clearInterval(this.clock);this.slides=null;this.setData({started:false,answer:'',turns:[],output:'',error:'',busy:'',s:'',file:'',preview:false,elapsed:'00:00'});V.scroll()},
 read(){
  const choose=wx.pickLocalPptx||wx.chooseMessageFile
  if(!choose)return V.toast('请使用微信选择文件')
  choose({count:1,type:'file',extension:['pptx','PPTX'],success:async r=>{
   let reader
   this.setData({busy:'正在读取本机文件',error:''})
   try{
    const f=r.tempFiles[0];reader=wx.pickLocalPptx?f:P.nativeReader(f)
    const pages=await P.readDeck(reader,(i,n)=>{if(this.dead)return false;this.setData({busy:'正在提取第 '+i+' / '+n+' 页'});return true})
    if(!this.dead){this.slides=pages;this.setData({file:f.name,s:'',output:'',preview:false});this.run()}
   }catch(e){if(!this.dead)this.setData({error:e.hint||'请确认是标准 PPTX 文件'})}
   finally{if(reader&&reader.close)reader.close();if(!this.dead)this.setData({busy:''})}
  }})
 },
 run(){
  const {id,s,minutes,pace,kind}=this.data
  try{
   if(id==='aiDebate'){
    if(!s.trim())throw Error('请先填写课题名')
    this.setData({started:true,ask:A.firstQuestion,turns:[],answer:'',output:'',error:'',elapsed:'00:00'})
    this.begin=Date.now();this.timer();V.scroll();return
   }
   if(id==='aiSpeech'&&(!Number.isInteger(+minutes)||+minutes<1||+minutes>60))throw Error('请设置 1 至 60 分钟的发表时长')
   const output=this.slides?A.review(this.slides,kind):A.generate(id,s,{minutes:Number(minutes),pace,kind,cases:id==='aiChat'?F.read().caseManage:[]})
   this.setData({output,error:''})
  }catch(e){this.setData({error:e.message,output:''})}
 },
 timer(){clearInterval(this.clock);this.clock=setInterval(()=>{
  const n=Math.floor((Date.now()-this.begin)/1000);this.setData({elapsed:String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')})
 },1000)},
 reply(){
  const {answer,turns,ask,elapsed}=this.data
  if(!answer.trim())return V.toast('先写下你的回答')
  const p=A.probe(answer,turns.length)
  this.setData({answer:'',turns:[...turns,{ask,answer,elapsed,note:p.note}],ask:p.next})
  if(turns.length>=10)this.finish()
 },
 finish(){
  clearInterval(this.clock)
  const {turns,elapsed,s}=this.data
  this.setData({started:false,output:['模拟答辩　'+s+'　用时 '+elapsed,...turns.map((x,i)=>[i+1+'．'+x.ask,x.answer,'点评　'+x.note].join('\n'))].join('\n\n')})
 },
 save(){
  const {id,history,s,file,output,preview}=this.data
  if(output.length>65000)return V.toast('报告过长，请导出留存')
  const row={id:V.id(),title:(preview?'示例 · ':'')+(file||s).slice(0,50),date:V.time(),output}
  const next=[row,...history].slice(0,6)
  if(V.put('coach-'+id,next)){this.setData({history:next});V.toast('结果已保存在本机')}
 },
 async remove(e){if(!await V.confirm('删除记录','将从本机移除这条结果。'))return
  const next=this.data.history.filter(x=>x.id!==V.field(e).id);if(V.put('coach-'+this.data.id,next))this.setData({history:next})
 },
 open(e){const row=this.data.history.find(x=>x.id===V.field(e).id);this.reset();this.setData({s:row.title.slice(0,this.data.limit),output:row.output})},
 copy(){V.copy(this.data.output)},
 excel(){X.download(this.data.meta[0],[{name:'离线记录',rows:[[this.data.meta[0]],...this.data.output.split('\n').map(x=>[x])]}])}
})
