const V=require('../../lib/v2'),M=require('../../lib/apply-model'),X=require('../../lib/xlsx')
const Lesson=require('../../lib/rehearsal')
Page({
 data:{ready:false,busy:false,error:'',labels:Lesson.labels,downloads:Lesson.downloads},
 onLoad(){this.start()},
 onUnload(){this.gone=true;this.lesson=null},
 async start(){
  this.lesson=Lesson.create()
  try{this.present(await this.lesson.begin())}catch(e){this.failure(e)}
 },
 present({step,doc,event,flow,sample,tip,value,op,btn}){
  if(this.gone)return
  const last=doc&&doc.trail[doc.trail.length-1],diff=doc&&doc.changes.find(x=>x.key==='reason')
  const stats=event.stats,teacher=[1,3,5].includes(step)
  this.setData({step,op,btn,sample,tip,teacher,value,phase:Math.min(step,4),
   metrics:[['已收件',stats.total],['待审核',stats.pending],['待修改',stats.returned],['已立项',stats.approved]],
   serial:doc&&doc.serial||'',round:doc&&doc.round||0,state:doc?M.STATES[doc.state]:'草稿',
   reason:doc?doc.form.reason:sample.reason,old:diff?diff.from:'',lastNote:last?last.note:'',
   comment:step===3?doc.trail[doc.trail.length-2].note:'',proof:flow&&flow.log[0]?flow.log[0].text:'',
   due:flow?flow.due:'',error:'',ready:true})
  if(step===6)V.put('walked',true)
  V.scroll()
 },
 failure(e){if(!this.gone){const error=e.explain||e.message||'请重新打开演练';this.setData({error});V.toast(error)}},
 async next(){
  if(!this.lesson||this.data.busy||!this.data.ready||!this.data.op)return
  this.setData({busy:true,error:''})
  try{this.present(await this.lesson.move(this.data.op,this.data.value))}
  catch(e){this.failure(e)}
  finally{if(!this.gone)this.setData({busy:false})}
 },
 edit(e){this.setData({value:e.detail.value,error:''})},
 fill(){this.setData({value:Lesson.evidence,error:''})},
 async reset(){
  if(this.data.busy)return
  if(!this.data.step||this.data.step===6||await V.confirm('重新演练','本次练习会清空，不影响真实记录。','重新开始'))this.start()
 },
 download(e){
  if(!this.lesson||this.data.step!==6)return
  const file=this.lesson.file(+V.field(e).i)
  X.download(file.title,file.sheets)
 },
 finish(){wx.navigateBack({delta:1})}
})
