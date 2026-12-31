const V=require('../../lib/v2'),A=require('../../lib/voice')
Page({
 data:{title:'',note:'',path:'',duration:0,elapsed:0,playing:'',recording:false,starting:false,entries:[],labels:[],ids:[],index:0,error:'',local:false,key:''},
 onLoad(){this.setData({entries:V.get('notes',[]),local:!!wx.downloadLocal})},
 onShow(){
  this.visible=true
  try{const drafts=A.drafts();this.setData({ids:drafts.map(x=>x.id),labels:drafts.map(x=>x.team+' · '+x.title)})}catch(e){this.setData({error:'无法读取评审草稿，可单独保存评语'})}
 },
 onHide(){this.visible=false;if(this.data.recording)this.stop();this.pause()},
 onUnload(){this.onHide();this.dead=true;clearInterval(this.timer);if(this.audio)this.audio.destroy()},
 input(e){this.setData({[V.field(e).k]:e.detail.value})},
 async start(){
  if(this.data.recording||this.data.starting)return
  if(!await V.confirm('开始本机录音','请先取得现场人员同意。录音仅用于本机评语整理，最长 2 分钟。','开始录音'))return
  this.pause();this.setData({starting:true,error:''})
  try{A.begin({
   start:()=>{
    if(!this.visible||this.dead){A.stop();return}
    this.setData({starting:false,recording:true,elapsed:0})
    const began=Date.now()
    this.timer=setInterval(()=>this.setData({elapsed:Math.floor((Date.now()-began)/1000)}),1000)
   },
   stop:r=>{
    clearInterval(this.timer)
    if(this.dead)return
    this.setData({starting:false,recording:false})
    if(!r.tempFilePath||r.duration<500)return this.setData({error:'录音过短，请重试'})
    this.setData({path:r.tempFilePath,duration:Math.max(1,Math.round(r.duration/1000))})
   },
   error:()=>{clearInterval(this.timer);if(!this.dead)this.setData({error:'录音失败，请检查微信麦克风权限。也可直接输入文字。',recording:false,starting:false})}
  })}catch(e){this.setData({error:e.message||'无法启动录音',starting:false})}
 },
 stop(){A.stop()},
 pause(){if(this.audio)this.audio.stop();if(!this.dead)this.setData({playing:''})},
 play(e){
  const path=V.field(e).path
  if(!path||this.data.recording)return
  if(this.data.playing===path)return this.pause()
  this.pause()
  try{
   if(!this.audio){
    this.audio=wx.createInnerAudioContext()
    this.audio.onEnded(()=>{if(!this.dead)this.setData({playing:''})})
    this.audio.onError(()=>{if(!this.dead)this.setData({playing:'',error:'无法播放，请确认本机文件仍可用'})})
   }
   this.setData({playing:path,error:''});this.audio.src=path;this.audio.play()
  }catch(e){this.setData({error:'当前设备不支持回放',playing:''})}
 },
 reset(){this.pause();this.setData({title:'',note:'',path:'',duration:0,key:'',elapsed:0,error:''})},
 open(e){
  if(this.data.recording||this.data.starting)return
  const x=this.data.entries.find(y=>y.id===V.field(e).id)
  this.pause();this.setData({key:x.id,title:x.title,note:x.note,path:x.path,duration:x.duration,error:''});V.scroll()
 },
 save(){
  const {title,note,entries,key,path,duration}=this.data
  if(!note.trim()&&!path)return V.toast('请先录音或输入评语')
  const old=entries.find(x=>x.id===key),id=key||V.id()
  let dest=''
  try{
   dest=old&&old.path===path?path:A.savePath(path,V.id())
   const entry={id,title:title.trim()||'现场评语',note:note.trim(),date:V.time(),path:dest,duration}
   const next=[entry,...entries.filter(x=>x.id!==id)]
   if(!V.put('notes',next)){if(!old||old.path!==dest)A.removePath(dest);return}
   this.reset();this.setData({entries:next})
   if(old&&old.path!==dest)A.removePath(old.path)
   V.toast('已保存在本机')
  }catch(e){this.setData({error:'保存失败，请检查可用空间后重试'})}
 },
 async remove(e){
  const {entries,key}=this.data,id=V.field(e).id
  if(!await V.confirm('删除评语','将删除本机保存的评语和关联音频。','删除'))return
  const rest=entries.filter(x=>x.id!==id)
  if(V.put('notes',rest)){
   this.pause();A.removePath(entries.find(x=>x.id===id).path)
   this.setData({entries:rest});if(key===id)this.reset()
  }
 },
 copy(){V.copy(this.data.note)},
 async attach(e){
  const i=Number(e.detail.value)
  if(!await V.confirm('追加文字评语',this.data.labels[i]+'，保留草稿中的原评语。'))return
  try{A.attach(this.data.ids[i],this.data.note);this.setData({error:''});V.toast('已追加到评审草稿')}catch(err){this.setData({error:err.message})}
 }
})
