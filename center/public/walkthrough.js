'use strict'
;(()=>{
 const {Lesson,X,M}=ZHQ
 const iconData={
  restart:'M3 4v6h6 M3 10a9 9 0 1 1 2 8',
  arrow:'M4 12h16 m-7-7 7 7-7 7',
  check:'m5 12 4 4 10-10',
  phone:'M7 2h10q2 0 2 2v16q0 2-2 2H7q-2 0-2-2V4q0-2 2-2m4 17h2',
  desk:'M3 4h18v13H3ZM8 21h8m-4-4v4',
  down:'M12 3v12 M7 10l5 5 5-5 M4 15v5h16v-5',
  clock:'M12 3a9 9 0 1 1-.1 0M12 7v5l3 2',
  pen:'M5 15 16 4l4 4L9 19l-5 1Zm8-8 4 4',
  tip:'M9 17v-1a7 7 0 1 1 6 0v1M9 20h6M11 23h2',
  file:'M5 3h10l4 4v14H5ZM14 3v5h5M9 12h6M9 16h6'
 }
 const icon=k=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+iconData[k]+'"/></svg>'
 const $=q=>document.querySelector(q)
 const h=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
 const badge=(t,tone='')=>'<span class="badge '+tone+'">'+h(t)+'</span>'
 const line=(label,content)=>'<div class="line"><small>'+h(label)+'</small><div>'+h(content)+'</div></div>'
 const title=(i,t)=>'<div class="heading">'+icon(i)+'<h3>'+h(t)+'</h3></div>'
 const cta=(id,text)=>'<button type="button" class="cta" id="'+id+'" data-op="'+id+'">'+h(text)+icon('arrow')+'</button>'
 const choice=(id,text)=>'<button type="button" data-op="'+id+'" class="text pick">'+icon('pen')+h(text)+'</button>'
 const field=(label,text,max=500)=>'<label class="edit">'+h(label)+'<textarea id="edit" rows="3" maxlength="'+max+'">'+h(text)+'</textarea></label>'
 const {labels,tips,original,evidence,backNote,follow,downloads}=Lesson
 const exercise=Lesson.create()
 let step=0,event,doc=null,flow=null,sending=false,errorTimer,sample
 const show=data=>{({event,doc,flow,step,sample}=data);draw()}
 const trail=()=>doc.trail[doc.trail.length-1]
 function progress(){
  const n=Math.min(step,4)
  $('#steps').innerHTML=labels.map((v,i)=>'<div class="step '+(i<n||step===6?'done':i===n?'here':'')+'" '+(i===n?'aria-current="step"':'')+'><b>'+(i<n||step===6?icon('check'):i+1)+'</b><span>'+v+'</span></div>').join('')
  const [role,t,body]=tips[step]
  $('#tip').innerHTML='<div class="direction '+(step===6?'success':'')+'"><div class="who">'+icon(step===6?'check':'tip')+h(role)+'</div><div><b>'+h(t)+'</b><span>'+h(body)+'</span></div></div>'
 }
 function heading(kind,who,app,active){
  return '<div class="pane-top"><div class="app">'+icon(kind)+'<strong>'+who+'</strong><span>'+app+'</span></div>'+(active?badge('当前操作','active'):badge(step===6?'已完成':'同步查看','idle'))+'</div>'
 }
 function team(){
  const active=[0,2,4].includes(step)
  let bits='<div class="paper"><div class="spread"><small>问题解决型　·　班组长</small>'+badge(doc?M.STATES[doc.state]:'草稿',step===2?'amber':step>=4?'green':'')+'</div><h2>'+h(sample.title)+'</h2><p>'+h(sample.dept)+'　/　'+sample.team+'　/　3 人</p></div>'
  if(step===0){
   bits+=line('组长',sample.leader)+line('成员','方同学、叶同学')+
    '<div class="box">'+title('file','选题理由')+'<p>'+original+'</p></div>'+cta('submit','提交申报')
  }else if(step===1){
   bits+='<div class="receipt">'+icon('check')+'<div><strong>提交成功</strong><p>第 1 版　·　等待讲师审核</p></div></div>'+
    '<div class="box">'+title('file','选题理由')+'<p>'+h(doc.form.reason)+'</p></div>'
  }else if(step===2){
   bits+='<div class="box warm">'+title('pen','讲师退回意见')+'<p>'+h(trail().note)+'</p></div>'+
    '<div class="spread"><strong>选题理由</strong>'+choice('fill','填入示例数据')+'</div>'+
    '<textarea aria-label="补正后的选题理由" id="edit" rows="4" maxlength="800">'+h(doc.form.reason)+'</textarea>'+cta('revise','重新提交')
  }else if(step===3){
   bits+='<div class="receipt">'+icon('check')+'<div><strong>已补正重交</strong><p>第 '+doc.round+' 版　·　沿用原申报</p></div></div><div class="box">'+title('file','已补充选题依据')+'<p>'+h(doc.form.reason)+'</p></div>'
  }else{
   bits+=line('立项编号',doc.serial)+'<div class="phase"><div class="spread"><strong>'+h(flow.current.title)+'</strong><small>'+flow.index+' / '+flow.count+' 步</small></div><progress max="100" value="'+flow.pct+'"></progress></div>'
   if(step===4)bits+=field('本步证据',doc.form.reason,1200)+cta('hand','提交本步证据')
   if(step===5)bits+='<div class="receipt">'+icon('clock')+'<div><strong>证据已提交</strong><p>等待讲师复核</p></div></div>'
   if(step===6)bits+='<div class="box mint">'+title('check','讲师已通过')+'<p>'+h(flow.log[0].text)+'</p></div>'+line('下次复核',flow.due)
  }
  return '<section id="student" class="pane '+(active?'current':'')+'">'+heading('phone','组长','我的申报',active)+'<div class="body">'+bits+'</div></section>'
 }
 function teacher(){
  const active=[1,3,5].includes(step)
  let bits='<div class="spread"><h2>'+h(event.name)+'</h2>'+badge('演练活动','idle')+'</div>'
  bits+='<div class="stats">'+[['已收件',event.stats.total],['待审核',event.stats.pending],['待修改',event.stats.returned],['已立项',event.stats.approved]].map(([k,v])=>'<div><small>'+k+'</small><b class="'+(v?'filled':'')+'">'+v+'</b></div>').join('')+'</div>'
  if(!doc)bits+='<div class="waiting"><div class="preview"><div class="sheet s2"></div><div class="sheet s1"></div><div class="sheet s0"><i></i><i></i><i></i><i></i></div><span>'+icon('clock')+'</span></div><h3>等待小组提交</h3><p>组长一提交，这里就会收到申报表。</p></div>'
  else{
   const diff=doc.changes.find(c=>c.key==='reason')
   const head='<div class="spread"><div><small>'+h(doc.team)+'　·　第 '+doc.round+' 版</small><h3 class="label-title">'+h(doc.title)+'</h3></div>'+badge(step<4?M.STATES[doc.state]:doc.serial,step===2?'amber':step>=4?'green':'')+'</div>'
   bits+=head
   if(step===1)bits+='<div class="box">'+title('file','选题理由')+'<p>'+h(doc.form.reason)+'</p></div>'+field('退回意见，可修改',backNote)+cta('return','退回小组补正')
   if(step===2)bits+='<div class="box warm">'+title('clock','已退回，等待小组补充')+'<p>'+h(trail().note)+'</p></div><p>补正截止日　'+event.fixEnd+'</p>'
   if(step===3)bits+='<div class="compare"><div><small>原选题理由</small><p>'+h(diff.from)+'</p></div><div class="mint"><small>补正后</small><p>'+h(diff.to)+'</p></div></div>'+
    '<div class="last-opinion"><b>上次意见</b>　'+h(doc.trail[doc.trail.length-2].note)+'</div>'+cta('approve','通过立项')
   if(step===4)bits+='<div class="box mint">'+title('check','已立项，保留两版记录')+'<p>原申报已进入项目辅导。小组将按问题解决型的 10 个步骤提交证据。</p></div>'
   if(step===5)bits+='<div class="box">'+title('file','第 1 步 · 选择课题')+'<p>'+h(flow.log[0].text)+'</p></div>'+field('辅导意见，可修改',follow,600)+cta('pass','通过本步，7 天后复核')
   if(step===6)bits+='<div class="box mint">'+title('check','首步通过，现状调查进行中')+'<p>下次复核日为 '+flow.due+'，责任人为'+h(sample.leader)+'。</p></div>'
   if(step===4||step===6)bits+='<div class="history">'+doc.trail.map(t=>'<div>'+icon('check')+h(t.action)+'</div>').join('')+'</div>'
  }
  return '<section id="teacher" class="pane '+(active?'current':'')+'">'+heading('desk','讲师','申报管理',active)+'<div class="body">'+bits+'</div></section>'
 }
 function draw(){
  progress()
  $('#surfaces').innerHTML=team()+teacher()
  $('#outcome').hidden=step!==6
  if(step===6)$('#outcome').innerHTML='<div><h3>把本次演练带走</h3><p>Excel 文件只含这份练习资料。</p></div><div class="downloads">'+downloads.map((t,i)=>'<button type="button" data-op="download" data-i="'+i+'">'+icon('down')+t+'</button>').join('')+'</div>'
  $('#error').hidden=true
 }
 async function begin(){show(await exercise.begin())}
 function workbook(index){
  const {title,sheets}=exercise.file(index)
  const bytes=X.workbook(sheets),url=URL.createObjectURL(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}))
  const a=document.createElement('a')
  a.href=url;a.download=title+'.xlsx'
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),15000)
 }
 async function move(button){
  const op=button.dataset.op
  if(op==='download'&&step===6)return workbook(+button.dataset.i)
  if(op==='fill'&&step===2){
   $('#edit').value=evidence
   $('#revise').focus({preventScroll:true})
   $('#error').hidden=true
   return
  }
  if(op!==['submit','return','revise','approve','hand','pass'][step])return
  const text=$('#edit')?$('#edit').value.trim():''
  show(await exercise.move(op,text))
  if(window.innerWidth<=740||window.scrollY>90)$('#tip').scrollIntoView({block:'start'})
 }
 function error(e){
  $('#error').textContent=e.explain||e.message||'请检查内容，或重新开始。'
  $('#error').hidden=false
  clearTimeout(errorTimer);errorTimer=setTimeout(()=>{$('#error').hidden=true},3800)
 }
 $('#restart span').innerHTML=icon('restart')
 $('#restart').onclick=()=>{if(!step||step===6||confirm('重新开始将清空这次演练的进度。已下载的文件不受影响。'))location.reload()}
 document.addEventListener('click',async e=>{
  const b=e.target.closest('button[data-op]')
  if(!b||sending)return
  sending=true
  try{await move(b)}catch(err){error(err)}finally{sending=false}
 })
 begin().catch(error)
})()
