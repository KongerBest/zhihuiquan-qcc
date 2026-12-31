'use strict'
;(()=>{
const {R,L,M,F}=ZHQ
const {state:s,$,all,h,icon,btn,link,bare,nav,status,cap,help,empty,header,panel,row,metric,table,field,select,options,form,tabs,bar,pct,render,actions,forms,pages,toast,fail,modal,close,xlsx,base64,decode}=UI
const labelList=[['sign','签到与结业'],['live','抽签与积分'],['buzz','抢答'],['poll','投票'],['exam','考试'],['task','作业批改'],['notes','通知与课件'],['feedback','评价'],['past','往期记录']]
const symbols={sign:'ClipboardCheck',task:'BookOpen',live:'Users',buzz:'Zap',poll:'ChartColumnIncreasing',exam:'FileText',feedback:'MessageSquare',notes:'Bell',past:'Archive'}
const room=(op,body={},quiet=false)=>UI.act('room',{op,code:s.code,...body},quiet)
const invite=code=>btn('invite','邀请学员','QrCode','primary',{kind:'room',code})
const screen=code=>btn('screen','投屏展示','MonitorUp','',{kind:'room',code})
const date=n=>n?M.dateTime(n):'—'
const timer=ts=>{const n=Math.max(0,Math.ceil((ts-Date.now())/1000));return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')}
const countdown=t=>'<span data-count="'+Number(t)+'">'+timer(t)+'</span>'
const badge=(n,label)=>'<span class="score-chip">'+h(n)+'</span> '+cap(label)
const nWorks=r=>r.members.filter(x=>x.work&&x.work.state==='待批改').length
const raw=(title,html,ops='',sub='')=>panel(title,html,ops,sub,true)
const switchTab=(k,title,css='compact')=>btn('room-tab',title,symbols[k],css,{value:k})
let r,history=[],past=null,revisionKey='',timerId,pollId,runNo=0
pages.rooms=()=>{
 const rooms=s.info.rooms
 const cards=rooms.map(t=>'<section class="panel pad stack tile"><div class="bar"><span class="metric-icon">'+icon('Presentation',21)+'</span>'+status(t.locked?'已关闭入班':t.sign?'签到中':'可加入',t.sign?'green':'neutral')+'</div>'+
 '<div><h2 class="wrap">'+h(t.name)+'</h2>'+help('创建于 '+date(t.created))+'</div>'+
 '<div class="spread">'+badge(t.present+' / '+t.count,'人已到')+cap('待批改 '+t.review+' 份')+'</div>'+bar(pct(t.present,t.count),'green')+
 '<div class="actions">'+nav('room','进入课堂',t.code,'ArrowRight','primary compact')+btn('screen','投屏','MonitorUp','compact',{kind:'room',code:t.code})+bare('invite','QrCode','邀请学员',{kind:'room',code:t.code})+'</div></section>').join('')
 render(header('互动课堂','课前开放签到，课堂中抽签、投票和答题，课后按轮次复盘。',btn('new-room','创建课堂','Plus','primary'))+
  (cards?'<div class="triple">'+cards+'</div>':empty('还没有课堂','每班最多 80 名学员。',btn('new-room','创建第一堂课','Plus','soft'),'Presentation')))
}
const setup=editing=>modal(editing?'编辑课程':'创建课堂',form(editing?'edit-room':'create-room',field('name','课程名称',editing?r.name:'',{max:40,required:true,ph:'例如 质量改善基础与现场发表'})+field('plan','时间、地点与教学安排',editing?r.plan:'',{type:'textarea',max:500,ph:'学员加入后可见'})+help('每班可容纳 80 名学员。请提醒学员用可辨认的昵称，避免在课堂公开真实姓名。'),editing?'更新安排':'创建课堂'))
actions['new-room']=()=>setup(false)
actions['edit-room']=()=>setup(true)
forms['create-room']=async v=>{const out=await UI.act('room',{op:'create',...v});await UI.jump('room',out.code);toast('已创建课堂')}
forms['edit-room']=v=>send('edit',v)
function frame(){
 const cards=metric('课堂签到',r.present+'/'+r.count,'人',r.sign?'正在签到':'签到关闭','ClipboardCheck','blue','room-tab',{value:'sign'})+
  metric('课堂积分',r.board.length,'组',r.lot?'最近抽中 '+r.lot.name:'按签到名单抽签','Users','green','room-tab',{value:'live'})+
  metric('交卷进度',r.exam?r.exam.submitted:0,'份',r.exam?r.exam.open?'考试中':'考试结束':'暂未开考','FileText','violet','room-tab',{value:'exam'})+
  metric('待批改',nWorks(r),'份',r.task?'本轮共交 '+r.members.filter(m=>m.work).length+' 份':'暂未布置作业','BookOpen','orange','room-tab',{value:'task'})
 render('<div class="stack"><div class="bar">'+link('go','‹ 所有课堂',{key:'rooms'})+'<div class="actions">'+status(r.locked?'已关闭入班':'允许加入',r.locked?'neutral':'green')+'<span class="caption" id="sync-label">已同步</span></div></div><div>'+
  header(r.name,r.plan||'尚未填写课程安排',bare('edit-room','SquarePen','编辑课程')+btn('course-xlsx','导出课堂记录','FileSpreadsheet')+screen(r.code)+invite(r.code))+
  '<div id="room-metrics" class="quadrant">'+cards+'</div></div>'+tabs(labelList,s.tab,'room-tab')+'<div id="class-panel"></div></div>')
 section()
}
const updateTime=()=>{for(const el of all('[data-count]'))el.textContent=timer(+el.dataset.count)}
function stop(){clearInterval(timerId);clearInterval(pollId);runNo++}
function begin(){
 stop()
 const token=runNo
 UI.dispose=stop
 timerId=setInterval(updateTime,500)
 let busy=false
 pollId=setInterval(async()=>{
  if(document.hidden||$('#dialog').open||s.uploading||s.active||busy||!UI.task('room')||s.tab==='past')return
  const tab=s.tab
  busy=true
  try{
   const next=await room('read',{},true)
   if(token!==runNo||!UI.task('room')||s.tab!==tab||s.active||$('#dialog').open)return
   const diff=JSON.stringify({...r,now:0})!==JSON.stringify({...next,now:0})
   if(diff){
    const data={}
    for(const el of all('#class-panel input:not([type=file]),#class-panel textarea,#class-panel select'))if(el.name)data[el.name]=el.value
    const focus=document.activeElement?.name,pos=document.activeElement?.selectionStart
    if(!$('#class-panel input[type=file]')?.files?.length){
     r=next;frame()
     for(const el of all('#class-panel input:not([type=file]),#class-panel textarea,#class-panel select'))if(Object.hasOwn(data,el.name)){
      el.value=data[el.name]
      if(el.name===focus){el.focus({preventScroll:true});if(pos!=null)el.setSelectionRange(pos,pos)}
     }
    }
   }
   if($('#sync-label'))$('#sync-label').textContent='已同步 '+new Date().toLocaleTimeString('zh-CN',{hour12:false})
  }catch(e){if($('#sync-label'))$('#sync-label').textContent='同步暂停，点右上角刷新'}
  finally{busy=false}
 },s.tab==='buzz'?1500:4500)
}
pages.room=async(code,tab)=>{
 const value=await room('read')
 if(!UI.task('room',code))return
 r=value;past=null;history=[]
 s.tab=labelList.some(([id])=>tab===id)?tab:'sign'
 if(s.tab==='past')history=(await room('history')).history
 frame();begin()
}
actions['room-tab']=async({value})=>{
 if(s.tab===value)return
 stop()
 s.tab=value;past=null
 if(value==='past')history=(await room('history')).history
 frame();begin()
}
async function send(op,params={}){
 const code=r.code
 if(['task','exam','poll','buzz'].includes(op)){
  params.previous=r[op]?.id||''
  if(r[op]){
   const pending=op==='task'&&r.members.some(m=>m.work&&m.work.state!=='已通过')
   if(!confirm('上一轮'+L.typeName[op]+'将转入往期记录。'+(pending?'仍有作业待批改或修改，归档后不可再修改。':'')+'继续开启下一轮？'))return
   if(pending)params.confirmArchive=true
  }
 }
 const out=await room(op,params)
 if(!UI.task('room',code))return
 r=out;close();frame();begin();toast('课堂已更新')
}
const opBtn=(op,title,sym,css='compact',data={})=>btn('room-op',title,sym,css,{op,...data})
function signTab(){
 const body=r.count?table(['学员','圈组','签到时间','方式','考试分数','结业凭证'],r.members.map(m=>[
  h(m.name),h(m.team||'未分组'),date(m.signed),
  m.signed?status(m.manual?'补签':'自签',m.manual?'blue':'green'):opBtn('makeup','补签','','compact',{id:m.id}),
  m.result?m.result.score+' 分':'—',
  m.cert?link('certificate','导出证书',{id:m.id},'tiny','Download'):m.signed?opBtn('cert','确认结业','Award','compact',{id:m.id}):'待签到'
 ])):empty('等待学员加入','邀请学员后，可在此查看签到时间、手动补签或发放结业凭证。',invite(r.code),'Users')
 return raw('到课名单',body,opBtn('lock',r.locked?'允许入班':'关闭新学员加入','LockKeyhole')+
  (r.present&&!r.sign?opBtn('nextSign','下一轮签到','Archive'):'')+opBtn('sign',r.sign?'结束签到':'开放签到','Check','primary compact'),'共 '+r.count+' 位学员　·　已到 '+r.present+' 人　·　未到 '+(r.count-r.present)+' 人')
}
function liveTab(){
 const time=panel('课堂倒计时','<div class="mini-stack"><div class="timer-num">'+countdown(r.clock?.end||0)+'</div>'+
  '<form data-form="clock" class="actions"><input type="number" class="short-field" name="minutes" min="1" max="120" value="5" required> 分钟 <button type="submit" class="btn compact primary">开始</button>'+opBtn('clock','停止','CircleStop')+'</form></div>')
 const lot=panel('签到抽签','<div class="stack">'+(r.lot?'<div class="score-chip wrap">'+h(r.lot.name)+'</div>':help('仅从已签到名单中选择，一轮不重复。'))+'<div class="actions">'+opBtn('lot','抽学员','UserRound','compact primary')+opBtn('lot','抽圈组','Users','compact',{group:1})+'</div></div>')
 const board=table(['名次','圈组','已到 / 总人数','当前积分','调整积分'],r.board.map((x,i)=>[
  i+1,h(x.team),x.present+' / '+x.count,'<strong class="blue">'+x.value+'</strong>',
  '<div class="actions">'+[-1,1,5,10].map(n=>opBtn('points',(n>0?'+':'')+n,'','compact '+(n>0?'soft':''),{team:x.team,delta:n})).join('')+'</div>'
 ]))
 const edits=table(['调整时间','圈组','变动分值'],r.pointLog.slice(0,18).map(x=>[date(x.at),h(x.team),x.delta]))
 return '<div class="stack"><div class="cols">'+time+lot+'</div>'+raw('圈组积分榜',r.board.length?board:empty('暂未分组','学员加入时填写圈组即可计分。'),screen(r.code))+(r.pointLog.length?raw('近期积分调整',edits):'')+'</div>'
}
function pollTab(){
 const poll=r.poll
 const choice=poll?'<div class="mini-stack"><h3 class="wrap">'+h(poll.title)+'</h3>'+poll.options.map((v,i)=>'<div class="mt8"><div class="spread"><div class="grow wrap">'+h(v)+'</div><strong>'+poll.counts[i]+' 票</strong></div><div class="mt8">'+bar(pct(poll.counts[i],poll.total),i%2?'green':'')+'</div></div>').join('')+'<div class="bar space">'+cap('已投 '+poll.total+' / '+r.count+' 人')+(poll.open?opBtn('closePoll','结束本轮投票','Check'):'')+'</div></div>':empty('还未发起投票')
 return '<div class="cols">'+panel('投票进度',choice,poll?status(poll.open?'投票中':'已结束',poll.open?'green':'neutral'):'')+panel('发起投票',poll?.open?help('结束当前投票后，可发起新一轮。'):form('poll',field('title','投票主题','',{required:true,max:100})+field('options','每行一个选项，共 2 至 6 个','',{type:'textarea',required:true,max:520}),'开始投票'))+'</div>'
}
function buzzTab(){
 const b=r.buzz,win=b?.winner
 const content=b?'<div class="stack"><h3 class="wrap">'+h(b.title)+'</h3><div class="timer-num">'+(win?'已抢到':countdown(b.end))+'</div>'+(win?'<div class="ok">'+h([win.team,win.name,win.ms+' 毫秒'].join('　'))+'</div>':'')+'</div>':empty('暂未发起抢答')
 return '<div class="cols">'+panel('本轮抢答',content,screen(r.code))+panel('发起抢答',form('buzz',field('title','题目','',{required:true,max:100})+select('seconds','抢答时间',[10,20,30,60].map(x=>[x,x+' 秒']),20)+help('以服务收到的第一份有效提交为准。请提醒学员切换到抢答页。'),'开始抢答'))+'</div>'
}
function examTab(){
 const e=r.exam
 const bank=panel('单选题库',form('bank',field('bank','题干 | 选项 1 | 选项 2 | 正确字母',r.bank,{type:'textarea',max:9000,required:true,hint:'每行一题，2 至 6 个选项，最多 30 题。保存后仅用于下一轮考试。'}),'保存题库','',btn('sample-bank','填入练习题','BookOpen','soft')))
 const controls=e?.open?'<div class="stack"><div class="timer-num">'+countdown(e.end)+'</div>'+opBtn('closeExam','提前收卷','CircleStop','')+'</div>':r.bank?form('exam',field('minutes','考试时长（分钟）','15',{type:'number',min:1,max:180,required:true}),'按已保存题库开考'):help('请先准备并保存单选题库。')
 const info=panel('课堂考试',controls,e?status(e.open?'考试中':'已收卷',e.open?'green':'neutral'):'',e?'已交卷 '+e.submitted+' / '+r.count+' 人 · 共 '+e.n+' 题':'')
 const results=e?raw('交卷明细',table(['姓名','圈组','作答状态','得分','答对题数','提交时间'],r.members.map(m=>[h(m.name),h(m.team),m.result?status('已交','green'):status('未交'),m.result?.score??'—',m.result?m.result.n+' / '+e.n:'—',date(m.result?.time)])))+
  raw('按题复盘',table(['题目','正确答案','答对 / 已交','正确率'],e.items.map((q,i)=>{
   const n=r.members.filter(m=>m.result?.answers[i]===q.answer).length
   return ['<div class="cell-text">'+h((i+1)+'　'+q.title)+'</div>',h(q.options[q.answer]),n+' / '+e.submitted,bar(pct(n,e.submitted),'green')+cap(pct(n,e.submitted)+'%')]
  }))):''
 return '<div class="stack"><div class="cols">'+bank+info+'</div>'+results+'</div>'
}
function taskTab(){
 const body=r.task?table(['学员 / 圈组','当前状态','提交时间','版次','操作'],r.members.slice().sort((a,b)=>+(b.work?.state==='待批改')-+(a.work?.state==='待批改')).map(m=>[
  '<strong>'+h(m.name)+'</strong><small>'+h(m.team)+'</small>',status(m.work?.state||'未提交',m.work?.state==='待修改'?'orange':m.work?.state==='已通过'?'green':'blue'),date(m.work?.time)+(m.work?.late?'<small>首次迟交</small>':''),m.work?.n||'—',
  m.work?'<div class="actions">'+link('review-work',m.work.state==='待批改'?'去批改':'查看',{id:m.id})+link('versions','历次版本',{id:m.id,round:r.task.id},'tiny')+'</div>':'—'
 ])):empty('还未布置作业')
 return raw('本轮作业','<div class="panel-body"><p class="note pre">'+h(r.task?.title||'可布置阶段报告、课后练习或数据复查。')+'</p>'+(r.task?.due?help('建议提交日 '+r.task.due+' · 北京时间 · 超过后仍可补交，按首次提交时间统计迟交。'):'')+'</div>'+body,btn('new-task','布置新作业','Plus','primary compact'))
}
function notesTab(){
 const notes=panel('班级通知',form('notice',field('text','消息内容','',{type:'textarea',required:true,max:300,ph:'学员可在课堂消息页查看'}),'发布通知')+'<div class="space">'+r.notices.map(n=>row('<p class="pre">'+h(n.text)+'</p>'+cap(date(n.time)))).join('')+'</div>')
 const files=panel('课件与短视频',form('course-file',field('file','仅上传获准向全班提供的资料','',{type:'file',required:true,accept:'.pdf,.xlsx,.docx,.pptx,.mp4',hint:'PDF、PPTX、XLSX、DOCX 或 MP4，单份 6 MB，最多 6 份。'})+'<span id="course-progress" class="help"></span>','上传文件')+r.files.map(f=>row('<strong>'+h(f.name)+'</strong>'+help(Math.ceil(f.size/1024)+' KB　'+(f.ready?'已就绪':'上传未完成')),'<div class="actions">'+(f.ready?bare('download-course','Download','下载',{id:f.id}):'')+bare('room-op','Trash2','移除',{op:'dropFile',id:f.id})+'</div>')).join(''))
 return '<div class="cols">'+notes+files+'</div>'
}
function feedbackTab(){
 return panel('班级评价',r.reviews.length?r.reviews.map(x=>row('<strong>'+x.rating+' / 5 分</strong><p class="pre">'+h(x.comment||'未填写建议')+'</p>')).join(''):empty('还未收到评价'),status('均分 '+r.avg+' · '+r.reviews.length+' 份','green'),'课堂反馈按分数汇总，省略姓名。')
}
function pastTab(){
 if(past){
  const out=past.out
  const detail=out.detail.map(x=>'<div class="note">'+h(x)+'</div>').join('')
  const list=out.headers?table([...out.headers,...(out.kind==='task'?['记录']:[])],out.list.map(x=>[...x.values.map((v,i)=>i>1?'<span class="wrap">'+h(v)+'</span>':h(v)),...(out.kind==='task'?[x.versions?link('versions','全部版本',{round:past.id,id:x.id}):'—']:[])])):''
  return raw(out.title,(detail?'<div class="panel-body mini-stack">'+detail+'</div>':'')+list,btn('past-close','返回记录','ChevronLeft','compact')+btn('past-xlsx','导出本轮','Download','compact'),out.at+' 归档')
 }
 return raw('往期记录',history.length?table(['类型','内容','归档时间',''],history.map(x=>[status(x.name),'<div class="cell-text">'+h(x.title)+'</div>',x.date,link('past-view','查看',{id:x.id})])):empty('还没有往期记录','开启新一轮时，上一轮签到、考试、作业、投票或抢答会自动保留。','','Archive'))
}
function section(){
 $('#class-panel').innerHTML=({sign:signTab,live:liveTab,buzz:buzzTab,poll:pollTab,exam:examTab,task:taskTab,notes:notesTab,feedback:feedbackTab,past:pastTab})[s.tab]()
}
actions['room-op']=async({op,id,team,delta,group})=>{
 const body={}
 if(id)body.id=id
 if(op==='sign')body.value=!r.sign
 if(op==='lock')body.value=!r.locked
 if(op==='points'){body.team=team;body.delta=Number(delta)}
 if(op==='lot')body.group=!!group
 if(op==='clock')body.seconds=0
 if(op==='closeExam')body.round=r.exam.id
 if(op==='closePoll')body.round=r.poll.id
 const warn={nextSign:'确认归档当前考勤并开放下一轮签到？',cert:'请确认已满足本课程结业要求，发放班级学习凭证。',dropFile:'确认从所有学员的课堂中移除这份课件？',closeExam:'确认提前收卷？未交卷的学员将无法继续提交。',closePoll:'确认结束本轮投票？',makeup:'确认已核实学员到场并进行补签？'}
 if(warn[op]&&!confirm(warn[op]))return
 return send(op,body)
}
actions['sample-bank']=()=>{
 const f=$('[name=bank]')
 if(!f.value||confirm('将替换编辑框中的内容，点击保存题库后生效。'))f.value=R.bank
}
actions['new-task']=()=>modal('布置新作业',form('task',field('text','作业要求','',{type:'textarea',max:500,required:true})+field('due','建议提交日（选填）','',{type:'date',min:s.info.date,hint:'北京时间。超过后仍可补交，按首次交件核对迟交情况。'}),'确认发布'))
actions['review-work']=({id})=>{
 const member=r.members.find(x=>x.id===id)
 const work=member.work,editable=work.state==='待批改'
 revisionKey={id,time:work.time}
 const edit=editable?form('review-work',field('text','评语','',{max:500,required:true,type:'textarea',ph:'请说明本次判断依据、需要补充的证据和复核要求。'})+
 '<div class="actions end"><button class="btn" type="submit" value="revise">退回修改</button><button type="submit" value="pass" class="btn primary">确认通过</button></div>',''):'<div class="note pre">'+h(work.note)+'</div>'
 modal('批阅作业 · '+member.name,'<div class="stack">'+help(r.task.title)+'<p class="pre split-note">'+h(work.text)+'</p>'+edit+'</div>',{sub:member.team+' · 第 '+work.n+' 版 · '+date(work.time)})
}
actions.versions=async({id,round,before})=>{
 const out=await room('revisions',{id,round,...(before?{before:+before}:{})})
 modal(out.name+' · 作业版本',(out.missing?help('部分早期版本没有存档，仅展示可读取的内容。'):'')+'<div class="timeline">'+out.rows.map(x=>'<article><div class="bar"><strong>第 '+x.n+' 版 · '+h(x.state)+'</strong>'+cap(x.date)+'</div><p class="pre">'+h(x.text)+'</p>'+(x.note?'<p class="note pre">批改　'+h(x.note)+'</p>':'')+'</article>').join('')+'</div>',{sub:out.title,foot:out.before?btn('versions','更早版本','ChevronLeft','',{id,round,before:out.before}):''})
}
actions['past-view']=async({id})=>{past={id,out:await room('past',{id})};section()}
actions['past-close']=()=>{past=null;section()}
actions['past-xlsx']=()=>xlsx('往期-'+L.typeName[past.out.kind]+'-'+past.id,L.sheets(past.out))
actions['course-xlsx']=()=>xlsx('课堂记录-'+r.name,R.sheets(r))
actions.certificate=({id})=>R.issue(r.members.find(x=>x.id===id),s.info.org.demo,xlsx)
forms['review-work']=(v,f,submit)=>send('mark',{...revisionKey,text:v.text,pass:submit.value==='pass'})
forms.notice=v=>send('notice',v)
forms.task=v=>send('task',v)
forms.poll=v=>send('poll',v)
forms.buzz=v=>send('buzz',{title:v.title,seconds:+v.seconds})
forms.clock=v=>send('clock',{seconds:Number(v.minutes)*60})
forms.exam=v=>send('exam',{minutes:+v.minutes})
forms.bank=v=>send('bank',{text:v.bank})
forms['course-file']=async({file})=>{
 if(!file||!file.size||file.size>6*1024*1024)fail('请选择 6 MB 以内的文件')
 const code=r.code
 s.uploading=true
 try{
  const out=await room('file',{name:file.name,size:file.size})
  const meta=out.files[0]
  for(let index=0;index<meta.parts;index++){
   const b=await file.slice(index*F.partSize,(index+1)*F.partSize).arrayBuffer()
   const label=$('#course-progress')
   if(label)label.textContent='正在上传 '+(index+1)+' / '+meta.parts
   await UI.act('room',{code,op:'chunk',id:meta.id,index,content:base64(new Uint8Array(b))})
  }
 }finally{s.uploading=false}
 if(UI.task('room',code))await UI.jump('room',code,'notes',true)
 toast('已上传课件')
}
actions['download-course']=async({id})=>{
 const f=r.files.find(x=>x.id===id),bytes=new Uint8Array(f.size)
 for(let index=0;index<f.parts;index++){
  const data=decode((await room('getFile',{id,index})).data)
  if(data.length!==Math.min(F.partSize,f.size-index*F.partSize))fail('文件内容不完整，请重新上传')
  bytes.set(data,index*F.partSize)
 }
 UI.download(f.name,bytes)
}
})()
