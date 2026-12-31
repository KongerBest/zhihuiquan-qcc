// Measure against wall time so suspending the app never adds time to a presentation.
const minutes=Array.from({length:120},(_,i)=>(i+1)+' 分钟')
function snapshot(timer,now=Date.now()){
 const elapsed=timer.used+(timer.start?Math.max(0,now-timer.start):0)
 const left=Math.ceil((timer.minutes*60000-elapsed)/1000)
 const sec=Math.abs(left)
 const mm=String(Math.floor(sec/60)).padStart(2,'0')
 const ss=String(sec%60).padStart(2,'0')
 return {text:mm+':'+ss,running:!!timer.start,paused:!timer.start&&!!timer.used,
   remaining:left,near:left>0&&left<=60,over:left<=0,index:timer.minutes-1,minutes:timer.minutes}
}
function stop(page){
 clearInterval(page.clockInterval)
 page.clockInterval=null
}
function tick(page){
 if(!page.clock)return
 const value=snapshot(page.clock)
 const old=page.data.timer
 if(old&&old.running&&value.running&&old.remaining>0&&value.over&&wx.vibrateShort)wx.vibrateShort({type:'medium',fail:()=>{}})
 if(!old||value.remaining!==old.remaining||value.running!==old.running||value.minutes!==old.minutes||value.paused!==old.paused)page.setData({timer:value})
}
function watch(page){
 stop(page)
 if(!page.clock)return
 tick(page)
 if(page.clock.start)page.clockInterval=setInterval(()=>tick(page),400)
}
function setTimer(page,mins,saved){
 page.clock=saved||{minutes:mins,used:0,start:0}
 watch(page)
}
function changeTime(page,n){
 const apply=()=>{
   setTimer(page,n)
   if(page.clockUpdated)page.clockUpdated()
 }
 if(page.clock.start||page.clock.used){
   wx.showModal({title:'重新计时？',content:'本次计时会归零。',success:r=>{if(r.confirm)apply();else page.setData({timer:snapshot(page.clock)})}})
 }else apply()
}
const actions={
 toggleTimer(){
   const t=this.clock,now=Date.now()
   if(t.start){t.used+=Math.max(0,now-t.start);t.start=0}
   else t.start=now
   watch(this)
   if(this.clockUpdated)this.clockUpdated()
 },
 resetTimer(){changeTime(this,this.clock.minutes)},
 timeChoice(e){changeTime(this,Number(e.detail.value)+1)}
}
module.exports={minutes,snapshot,stop,watch,setTimer,actions}
