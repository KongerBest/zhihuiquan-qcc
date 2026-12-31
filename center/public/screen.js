'use strict'
;(()=>{
 const $=id=>document.getElementById(id)
 const h=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
 const key=location.hash.slice(1)
 const kindNames={jury:'联席评审',room:'互动课堂',apply:'课题申报'}
 const percent=(n,d)=>d?Math.min(100,Math.round(n*100/d)):0
 const track=(n,d)=>'<div class="track"><i style="width:'+percent(n,d)+'%"></i></div>'
 const pair=(k,v)=>'<div class="meta"><span>'+h(k)+'</span><strong>'+h(v)+'</strong></div>'
 const sub=t=>'<div class="sub">'+h(t)+'</div>'
 const table=(rows,extra='')=>'<div class="result '+(rows.length>4?'many ':'')+extra+'">'+rows.join('')+'</div>'
 const big=(n,d,unit)=>'<div class="metric"><strong>'+h(n)+'</strong><em>/ '+h(d)+'</em>'+h(unit)+'</div>'+track(n,d)
 const attendance=r=>'<div class="box">'+sub(r.sign?'正在签到':'课堂出勤')+'<div class="number">'+r.present+'<span> / '+r.count+' 人</span></div>'+track(r.present,r.count)+'</div>'
 const result=(label,n,d)=>'<div class="box join"><div class="ring" style="--p:'+percent(n,d)+'%"><strong>'+percent(n,d)+'%</strong></div><h2>'+h(label)+'</h2></div>'
 const heading=(k,t,body)=>'<div class="content"><div class="kicker">'+h(k)+'</div><h1>'+h(t)+'</h1>'+body+'</div>'
 const item=(no,label,n,detail='')=>'<div class="rank"><b>'+h(no)+'</b><span class="label">'+h(label)+'</span>'+sub(detail)+'<strong>'+h(n)+'</strong></div>'
 const option=(label,n,d,unit)=>'<div class="option"><div class="result-top"><div class="label">'+h(label)+'</div><span class="summary">'+h(n)+' '+h(unit)+'</span></div>'+track(n,d)+'</div>'
 let latest=null,last='',lastScene='',offset=0,revoked=false,switchIndex=0,qr='',qrUrl='',pollId=0
 function countdown(t){return '<div class="metric large"><strong data-end="'+Number(t)+'"></strong></div>'}
 function tick(){
  const now=new Date(Date.now()+offset)
  $('now').textContent=now.toLocaleTimeString('zh-CN',{hour12:false})
  for(const el of document.querySelectorAll('[data-end]')){
   const n=Math.max(0,Math.ceil((Number(el.dataset.end)-now.getTime())/1000))
   el.textContent=String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')
   el.className=n<15?'warn':''
  }
 }
 function invite(r){
  if(!r.phone)return ''
  if(r.phone!==qrUrl){
   const code=ZHQ.qr(0,'M');code.addData(r.phone);code.make()
   qr=code.createDataURL(10,40);qrUrl=r.phone
  }
  const title=r.lan?({apply:'扫码提交申报',jury:'扫码申请入席',room:'扫码加入课堂'})[r.kind]:'仅本机参与'
  return '<aside class="join box"><img alt="参与二维码" class="qr" src="'+qr+'"><h2>'+title+'</h2>'+sub(r.lan?'请连接讲师指定的内部网络':'局域网模式尚未开启')+'</aside>'
 }
 function content(x,y){return x+'<div class="side">'+y+'</div>'}
 function chunk(xs,fn){
  const last=Math.ceil(xs.length/6)
  const page=last?switchIndex%last:0
  $('cycle').hidden=last<2
  $('cycle').textContent='换页　'+(page+1)+' / '+last
  return table(xs.slice(page*6,page*6+6).map((x,i)=>fn(x,i+page*6)),'compact')
 }
 function scene(r){
  if(r.scene!=='auto')return r.scene
  if(r.buzz&&(r.now<=r.buzz.end||r.buzz.winner&&r.now-r.buzz.end<15000))return 'buzz'
  if(r.exam?.open)return 'exam'
  if(r.clock&&r.clock.end>r.now)return 'clock'
  if(r.poll?.open)return 'poll'
  return r.sign?'sign':'board'
 }
 function classroom(r){
  const pick=scene(r)
  const board=r.board||[],q=invite(r)
  const side=attendance(r)+(q||'<div class="box"><h2>圈组积分</h2>'+board.slice(0,4).map(x=>pair(x.team,x.value+' 分')).join('')+(!board.length?sub('等待学员加入'):'')+'</div>')
  if(pick==='poll'&&r.poll){
   const p=r.poll
   return content(heading('课堂投票　/　'+(p.open?'投票中':'已结束')+'　·　'+p.total+' 人已投',p.title,table(p.options.map((label,i)=>option(label,p.counts[i],p.total,'票')),'compact')),side)
  }
  if(pick==='clock'&&r.clock)return content(heading('讨论与汇报','课堂倒计时',countdown(r.clock.end)+sub('请各组在规定时间内完成讨论。')),side)
  if(pick==='buzz'&&r.buzz){
   const win=r.buzz.winner
   const body=win?'<div class="metric"><strong class="win">'+h(win.team)+'　'+h(win.name)+'</strong></div>'+sub('抢答用时 '+win.ms+' 毫秒'):countdown(r.buzz.end)
   return content(heading('现场抢答　/　'+(win?'抢答成功':r.buzz.end>r.now?'抢答中':'本轮已结束'),r.buzz.title,body),side)
  }
  if(pick==='exam'&&r.exam){
   const e=r.exam
   return content(heading('课堂考试　/　'+e.n+' 题',e.open?'交卷倒计时':'考试已结束',countdown(e.open?e.end:0)+sub('已交卷 '+e.submitted+' / '+r.count+' 人')+track(e.submitted,r.count)),side)
  }
  if(pick==='lot'&&r.lot)return content(heading('签到抽签',r.lot.group?'本轮圈组':'本轮学员','<div class="metric"><strong class="win">'+h(r.lot.name)+'</strong></div>'+sub(r.lot.group?'请本组派代表发言':r.lot.team)),side)
  if(pick==='board')return content(heading('圈组积分　/　'+board.length+' 组','课堂积分榜',board.length?chunk(board,(x,i)=>item(i+1,x.team,x.value+' 分','签到 '+x.present+' / '+x.count)):sub('等待学员加入后分组计分。')),attendance(r)+(q||result('签到率',r.present,r.count)))
  if(pick!=='sign')return content(heading('互动课堂',({clock:'等待讲师开始计时',buzz:'等待讲师发布抢答题',exam:'等待讲师开考',lot:'等待讲师抽签',poll:'等待发起投票'})[pick]||r.name,sub(r.name)),side)
  return content(heading('课堂签到　/　'+(r.sign?'开放中':'暂未开放'),r.name,big(r.present,r.count,'人已到')+sub(r.sign?'请在课堂中确认到场。':'如需补签，请联系讲师。')),result('签到率',r.present,r.count)+(q||'<div class="box"><h2>圈组分布</h2>'+pair('圈组数',board.length+' 组')+pair('待签到',r.count-r.present+' 人')+'</div>'))
 }

 function jury(r){
  const q=invite(r),sum=r.judges*r.items
  const score=r.published?chunk(r.ranks,x=>item(x.place,x.team,x.total+' 分')):big(r.n,sum,'份评分已交')+sub('评委独立评分，结果由主持人复核后公布。')
  const side='<div class="box">'+sub('评委已入席')+'<div class="number">'+r.entered+'<span> / '+r.judges+' 位</span></div>'+pair('参评课题',r.items+' 份')+'</div>'
  return content(heading('联席评审　/　'+(r.published?'成绩公布':'收分进度'),r.name,score),side+(!r.published&&q||result('交分进度',r.n,sum)))
 }
 function activity(r){
  const a=r.stats
  const progress=r.units.length?chunk(r.units,u=>option(u.dept,u.count,u.goal||u.count,u.goal?'/ '+u.goal+' 组':'组')):sub('等待小组提交')
  const side='<div class="box">'+sub('已提交申报')+'<div class="number">'+a.total+'<span> 组</span></div>'+pair('已立项',a.approved+' 组')+pair('待审核',a.pending+' 组')+pair('待修改',a.returned+' 组')+'</div>'
  return content(heading('单位申报进度　/　截止 '+r.end,r.name,progress),side+(invite(r)||result('按单位目标统计',a.goal-a.short,a.goal)))
 }
 function draw(r){
  const n=r.kind==='room'?scene(r):r.kind
  if(lastScene!==n)switchIndex=0
  lastScene=n
  $('cycle').hidden=true
  $('section').textContent=kindNames[r.kind]
  $('context').textContent=(r.kind==='jury'?r.policy:r.name)
  $('demo').hidden=!r.demo
  $('stage').innerHTML=({room:classroom,jury,apply:activity})[r.kind](r)
  tick()
 }
 function shutdown(message){
  $('sync').textContent='已停止'
  $('stage').innerHTML='<div class="solo">'+h(message)+'</div>'
  $('context').textContent=''
  $('cycle').hidden=true
  latest=null;last=''
 }
 async function poll(){
  try{
   const response=await fetch('/api/screen',{method:'POST',credentials:'omit',cache:'no-store',headers:{'content-type':'application/json','x-zhq-client':'screen',Authorization:'Bearer '+key},body:'{}'})
   const body=await response.json()
   if(!body.ok){revoked=true;shutdown('本次投屏已结束');return}
   const r=body.value
   offset=r.now-Date.now()
   const next=JSON.stringify({...r,now:0,active:r.kind==='room'?scene(r):''})
   latest=r
   if(last!==next){draw(r);last=next}
   $('sync').textContent='实时同步'
  }catch(e){shutdown('连接中断，正在重连…')}
  finally{
   if(!revoked)pollId=setTimeout(poll,latest?.kind==='room'&&scene(latest)==='buzz'?650:1800)
  }
 }
 const cycle=()=>{if(latest&&!$('cycle').hidden){switchIndex++;draw(latest)}}
 const fullscreen=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch(e){$('fullscreen').textContent='请按 F11'}}
 $('fullscreen').onclick=fullscreen
 $('cycle').onclick=cycle
 document.addEventListener('fullscreenchange',()=>{$('fullscreen').textContent=document.fullscreenElement?'退出全屏':'全屏 · F'})
 document.addEventListener('keydown',e=>{if(e.key.toLowerCase()==='f')fullscreen();if(e.key==='ArrowRight')cycle()})
 setInterval(tick,500);setInterval(cycle,10000)
 if(/^[a-zA-Z0-9_-]{43}$/.test(key))poll()
 else shutdown('请从工作台开启投屏')
})()
