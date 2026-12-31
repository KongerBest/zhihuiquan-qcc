const V=require('./v2'),S=require('./scores')
let recorder,active
function manager(){
 if(recorder)return recorder
 if(!wx.getRecorderManager)throw Error('当前环境不支持录音，请在手机微信中使用')
 recorder=wx.getRecorderManager()
 recorder.onStart(()=>{if(active)active.start()})
 recorder.onStop(r=>{const task=active;active=null;if(task)task.stop(r)})
 recorder.onError(e=>{const task=active;active=null;if(task)task.error(e)})
 return recorder
}
function begin(task){
 if(active)throw Error('上一段录音正在结束，请稍后')
 const rec=manager();active=task
 try{rec.start({duration:120000,sampleRate:16000,numberOfChannels:1,encodeBitRate:48000,format:'mp3'})}catch(e){active=null;throw e}
}
function stop(){if(active)recorder.stop()}
function drafts(){
 return S.readScores().real.filter(p=>!p.demo&&!p.done)
}
function attach(id,note){
 const data=S.readScores()
 const row=data.real.find(x=>x.id===id&&!x.demo&&!x.done)
 if(!row)throw Error('仅能追加到未复核的正式草稿')
 if(!note.trim())throw Error('请先整理文字评语')
 const s=[row.note,note.trim()].filter(Boolean).join('\n')
 if(s.length>1200)throw Error('合并后评语超过 1200 字，请精简')
 if(row.note&&row.note.includes(note.trim()))throw Error('该评语已添加')
 row.note=s;row.updated=Date.now()
 wx.setStorageSync(S.key,data)
}
function savePath(path,id){
 if(!path||wx.downloadLocal)return path||''
 const saved=wx.env.USER_DATA_PATH+'/zhq-note-'+id+'.mp3'
 wx.getFileSystemManager().copyFileSync(path,saved)
 return saved
}
function removePath(path){
 if(!path||wx.downloadLocal)return
 if(!path.startsWith(wx.env.USER_DATA_PATH+'/zhq-note-'))return
 try{wx.getFileSystemManager().unlinkSync(path)}catch(e){}
}
module.exports={begin,stop,drafts,attach,savePath,removePath}
