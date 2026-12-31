'use strict'
;(()=>{
const {M,P,A,D,X,I,F,H,registration}=ZHQ
const {state:s,$,all,h,icon,btn,link,bare,nav,act,api,actions,forms,pages,status,bar,pct,cap,help,empty,header,panel,table,definition,field,options,select,check,form,props,tabs,metric,render,toast,fail,modal,close,xlsx,base64,decode,copy}=UI
const app=(op,input={})=>act('apply',{op,...input})
let activity,doc,project,filter,chosen=new Map(),intake,viewPage=0
const safe=t=>h(t||'—')
const chip=e=>status(e.status,e.open?'green':e.fix?'orange':'neutral')
const mark=r=>status(M.STATES[r.state],r.state)
const helpCell=(t,b)=>'<div class="cell-text"><strong>'+h(t)+'</strong><small>'+h(b)+'</small></div>'
const labelFlow=r=>status(P.labels[r.flowState]||'小组准备',r.flowState||'')
const late=r=>!!r.due&&r.due<M.day()&&r.flowState!=='closed'
const projectLink=(r,label='跟进')=>link('go',label,{key:'project',code:r.code,tab:r.id},'tiny','ChevronRight')
const rawTitle=(row,key,act,params)=>'<div class="cell-text">'+link(act,row[key],params,'normal')+'<small>'+h([row.dept,row.team].filter(Boolean).join(' · '))+'</small></div>'
function eventButtons(code){
 return btn('screen','投屏','MonitorUp','',{kind:'apply',code})+btn('invite','邀请填报','QrCode','primary',{kind:'apply',code})
}
function metrics(a,click=false){
 return '<div class="quadrant">'+[['实报组数',a.total,'目标 '+(a.goal||'未设置'),'ClipboardList','blue','all'],['待审核',a.pending,'含本轮补正重交','Clock3','orange','pending'],['待修改',a.returned,'等待小组补正','FileText','violet','returned'],['已立项',a.approved,'参与 '+a.persons+' 人次','CircleCheck','green','approved']].map(([title,n,sub,ic,tone,id])=>metric(title,n,'组',sub,ic,tone,click?'reg-filter':'',{value:id})).join('')+'</div>'
}
function allEvents(){
 const list=s.info.events
 const total={total:0,pending:0,returned:0,approved:0,persons:0,goal:0}
 for(const e of list)for(const k of Object.keys(total))total[k]+=e.stats[k]
 const tableData=table(['活动名称','申报截止','实报 / 应报','待审核','已立项','当前状态','操作'],list.map(e=>[
  '<div class="cell-text">'+link('go',e.name,{key:'event',code:e.code},'normal')+'<small>'+h(e.kind+' · '+e.prefix)+'</small></div>',e.end+'<small>补正 '+e.fixEnd+'</small>',e.stats.total+' / '+(e.stats.goal||'—'),e.stats.pending,e.stats.approved,chip(e),
  '<div class="actions">'+link('go','管理',{key:'event',code:e.code})+bare('invite','QrCode','邀请填报',{kind:'apply',code:e.code})+bare('reuse-event','Copy','沿用本场设置',{code:e.code})+'</div>'
 ]))
 render(header('申报管理','按企业部门或供应商征集课题。审核通过后生成唯一的场内编号。',btn('ledger','查看微信台账','FileSpreadsheet')+btn('new-event','新建申报活动','Plus','primary'))+
 '<div class="stack">'+metrics(total)+panel('申报活动',list.length?tableData:empty('暂无申报活动','设置申报与补正期限后，即可邀请小组填报。',btn('new-event','新建申报','Plus','soft')),status(list.length+' 场'),'',true)+'</div>')
}
pages.events=allEvents
function setup(e=null,clone=false){
 const existing=!!(e&&!clone)
 const defaults=D.defaultSettings()
 const row=e?{...e,...(clone?{prefix:defaults.prefix,end:defaults.end,fixEnd:defaults.fixEnd}:{}),targets:e.targets.map(x=>x.dept+' '+x.goal).join('\n')}:defaults
 const yes={required:true}
 const html='<div class="grid">'+field('name','活动名称',row.name,{...yes,max:54,ph:'例如 春季班组改善课题征集',wide:true})+select('kind','申报场景',M.KINDS,row.kind)+
  field('prefix','编号前缀',row.prefix,{...yes,max:18})+field('end','申报截止日',row.end,{type:'date',...yes})+field('fixEnd','补正截止日',row.fixEnd,{type:'date',...yes})+
  field('targets','各部门或供应商应报数',row.targets,{type:'textarea',max:4900,wide:true,ph:'装配一部 3\n品质部 2',hint:'可直接粘贴 Excel 两列。每行一个单位，留空时由组长填写单位。'})+
  field('memo','填报说明',row.memo,{type:'textarea',max:450,wide:true,ph:'说明征集范围、取数口径或联系安排'})+'</div>'
 modal(existing?'编辑申报活动':clone?'沿用本场设置':'新建申报活动',form(existing?'edit-event':'create-event',html,existing?'保存设置':'创建活动'),{sub:'截止时间按北京时间当日 23:59 计算。已收件后不能更换场景和编号前缀。'})
 const end=$('#dialog [name=end]'),fix=$('#dialog [name=fixEnd]')
 end.onchange=()=>{if(end.value>fix.value)fix.value=end.value}
}
actions['new-event']=()=>setup()
actions['edit-event']=()=>setup(activity.event)
actions['reuse-event']=async({code})=>setup((await app('manage',{code})).event,true)
forms['create-event']=async settings=>{
 const {event}=await app('create',{settings})
 await UI.jump('event',event.code);toast('活动已创建')
}
forms['edit-event']=async settings=>{
 const {code,settingRev}=activity.event
 await app('settings',{code,settingRev,settings})
 await refreshEvent('已更新活动设置')
}
actions['pause-event']=async()=>{
 const {code,settingRev,paused}=activity.event
 if(!confirm(paused?'按原截止日期恢复收件？':'暂停后小组不能新报或补正，已交申报仍可审核。'))return
 await app('pause',{code,settingRev,paused:!paused})
 await refreshEvent('已更新收件状态')
}
const refreshEvent=async msg=>{await UI.jump('event',s.code,s.tab,true);if(msg)toast(msg)}
const eventTabs=[['list','申报列表'],['units','部门进度'],['approved-projects','项目进度']]
let signal
function showSignal(){
 const node=$('#event-watch')
 if(!node)return
 const e=activity.event
 let label='收件监测中',tone='neutral'
 if(signal===false){label='连接中断 · 重试';tone='orange'}
 else if(signal&&signal.revision!==e.revision){
  const more=signal.total-e.stats.total,pending=signal.pending-e.stats.pending
  label=more>0?'新收 '+more+' 组 · 更新':pending>0?'待审 +'+pending+' · 更新':'活动有变化 · 更新'
  tone='blue'
 }
 if(node.lastElementChild.textContent!==label){
  node.className='tag '+tone
  node.lastElementChild.textContent=label
 }
}
// Only change the hint while a reviewer is reading. A background check never renews the session.
function watchEvent(code){
 const token=s.task
 let stopped=false,checking=false
 const current=()=>!stopped&&s.task===token&&UI.task('event',code)
 async function read(){
  if(!current()||checking||document.hidden||s.active||s.uploading||$('#dialog').open)return
  checking=true
  const base=activity
  try{
   const value=await api('pulse',{code},true)
   if(current()&&base===activity){signal=value;showSignal()}
  }catch(e){
   if(current()&&base===activity&&e.unavailable){
    activity=null;doc=null;project=null;chosen.clear()
    render(empty('活动已移除或无权访问','正在返回申报列表',nav('events','返回列表')))
    try{await UI.jump('events');toast('活动已移除或无权访问')}catch{toast('暂时无法更新列表，请刷新')}
   }else if(current()&&base===activity){signal=false;showSignal()}
  }finally{checking=false}
 }
 const timer=setInterval(read,4000)
 document.addEventListener('visibilitychange',read)
 UI.dispose=()=>{stopped=true;clearInterval(timer);document.removeEventListener('visibilitychange',read)}
}
actions['event-update']=async()=>{
 const {task,code}=s
 if(s.active||!UI.task('event',code))return
 const [info,result]=await Promise.all([api('state'),app('manage',{code})])
 if(s.task!==task||!UI.task('event',code)||$('#dialog').open)return
 const top=window.scrollY,prior=chosen.size,latest=new Map(result.rows.map(r=>[r.id,r]))
 // Retain selection order for serial assignment. Never transfer consent to a newer submission.
 for(const [id,old] of chosen){
  const row=latest.get(id)
  if(row&&row.state==='pending'&&row.version===old.version)chosen.set(id,row)
  else chosen.delete(id)
 }
 const dropped=prior-chosen.size
 if(filter.dept&&!result.rows.some(r=>r.dept===filter.dept))filter.dept=''
 s.info=info;activity=result;signal=null
 UI.shell();drawActivity();window.scrollTo(0,top)
 $('#event-watch').focus({preventScroll:true})
 toast(dropped?dropped+' 组已变更或撤回，已取消勾选，请复核':'收件列表已更新'+(chosen.size?'，保留 '+chosen.size+' 组勾选':''),!!dropped)
}
pages.event=async(code,tab,keep)=>{
 const r=await app('manage',{code})
 if(!UI.task('event',code))return
 activity=r;signal=null
 if(!keep||!filter||filter.code!==code){
  filter={code,q:'',status:M.STATES[tab]?tab:'all',dept:'',track:''}
  viewPage=0
 }
 chosen.clear()
 s.tab=eventTabs.some(([k])=>k===tab)?tab:'list'
 drawActivity()
 watchEvent(code)
}
function drawActivity(){
 const e=activity.event,a=e.stats
 const watch='<button type="button" id="event-watch" data-action="event-update" title="检查本场收件并刷新列表，保留未变更的勾选" aria-live="polite" aria-atomic="true"><span class="dot"></span><span></span></button>'
 const heading='<div class="bar"><div class="actions">'+link('go','‹ 全部活动',{key:'events'},'tiny')+watch+'</div><div class="actions">'+chip(e)+cap('申报 '+e.end+'　·　补正 '+e.fixEnd)+'</div></div>'
 const ops=btn('edit-event','活动设置','Settings2','compact')+btn('pause-event',e.paused?'恢复收件':'暂停收件',e.paused?'CirclePlay':'Pause','compact')+btn('intake','Excel 代录','Upload','compact')+btn('export-event','导出台账','FileSpreadsheet','compact')
 render('<div class="stack">'+heading+'<div>'+header(e.name,e.kind+'　·　编号前缀 '+e.prefix,eventButtons(e.code))+metrics(a,true)+'</div><div class="bar">'+tabs(eventTabs,s.tab,'activity-tab')+'<div class="actions">'+ops+'</div></div><div id="reg-area"></div></div>')
 showSignal()
 if(s.tab==='units')return drawUnits()
 if(s.tab==='approved-projects')return drawLinked()
 const tools='<div class="toolbar"><div class="search">'+icon('Search')+'<input type="search" id="reg-query" value="'+h(filter.q)+'" placeholder="搜索课题、小组、组长、部门或编号"></div><div class="actions">'+
  '<select id="reg-status" class="compact-input" aria-label="申报状态">'+options([['all','全部状态'],...Object.entries(M.STATES).filter(x=>x[0]!=='withdrawn')],filter.status)+'</select>'+
  '<select id="reg-dept" class="compact-input" aria-label="单位">'+options([['','全部单位'],...new Set(activity.rows.map(x=>x.dept))],filter.dept)+'</select>'+
  '<select id="reg-track" class="compact-input" aria-label="赛道">'+options([['','全部赛道'],...M.TRACKS],filter.track)+'</select></div></div>'
 $('#reg-area').innerHTML='<section class="panel">'+tools+'<div id="selected"></div><div id="reg-rows"></div></section>'
 for(const k of ['status','dept','track'])$('#reg-'+k).onchange=e=>{filter[k]=e.target.value;viewPage=0;chosen.clear();drawRows()}
 $('#reg-query').oninput=e=>{filter.q=e.target.value;viewPage=0;chosen.clear();drawRows()}
 drawRows()
}
function selectToolbar(){
 $('#selected').innerHTML=chosen.size?'<div class="toolbar info"><strong>已勾选 '+chosen.size+' / 10 组</strong><div class="actions">'+btn('batch','批量退回','','compact',{decision:'no'})+btn('batch','批量通过','CheckCheck','primary compact',{decision:'yes'})+link('clear-select','取消勾选')+'</div></div>':''
}
function drawRows(){
 const q=M.nameKey(filter.q)
 const match=activity.rows.filter(r=>(filter.status==='all'||r.state===filter.status)&&(!filter.dept||filter.dept===r.dept)&&(!filter.track||filter.track===r.track)&&(!q||M.nameKey([r.team,r.title,r.dept,r.serial,r.leader,r.track].join(' ')).includes(q)))
 const next=match.slice(viewPage*25,viewPage*25+25)
 if(viewPage&&next.length===0){viewPage=0;return drawRows()}
 const body=table(['选择','课题 / 小组','组长','版本 / 赛道','提交或更新','状态','操作'],next.map(r=>[
  r.state==='pending'?'<input aria-label="选择 '+h(r.team)+'" type="checkbox" class="reg-check" value="'+r.id+'" '+(chosen.has(r.id)?'checked':'')+'>':'—',rawTitle(r,'title','detail',{id:r.id}),
  h(r.leader)+'<small>'+r.size+' 人</small>','第 '+r.round+' 版<small>'+h(r.track)+'</small>',h(M.dateTime(r.updated))+'<small>'+h(r.serial)+'</small>',mark(r),
  '<div class="actions">'+link('detail',r.state==='pending'?'审核':'查看',{id:r.id})+(r.state==='approved'?projectLink(r):'')+'</div>'
 ]))
 $('#reg-rows').innerHTML=next.length?body+'<div class="footer-note bar"><span>共 '+match.length+' 组　·　仅待审核项可勾选，每次最多 10 组</span><div class="actions">'+(viewPage?link('reg-page','上一页',{inc:-1}):'')+cap((viewPage+1)+' / '+Math.ceil(match.length/25))+(match.length>(viewPage+1)*25?link('reg-page','下一页',{inc:1}):'')+'</div></div>':empty('暂时没有符合条件的申报',activity.rows.length?'请调整筛选条件。':'请生成参与链接，或用 Excel 代录已有资料。')
 all('.reg-check:checked').forEach(box=>box.closest('tr').classList.add('selected'))
 all('.reg-check').forEach(box=>box.onchange=()=>{
  const r=next.find(x=>x.id===box.value)
  if(box.checked&&chosen.size>=10){box.checked=false;toast('每次最多勾选 10 组',true);return}
  if(box.checked)chosen.set(r.id,r);else chosen.delete(r.id)
  box.closest('tr').classList.toggle('selected',box.checked);selectToolbar()
 })
 selectToolbar()
}
actions['reg-page']=({inc})=>{viewPage+=Number(inc);drawRows()}
actions['clear-select']=()=>{chosen.clear();drawRows()}
actions['activity-tab']=({value})=>{s.tab=value;chosen.clear();drawActivity()}
actions['reg-filter']=({value})=>{filter.status=value;filter.q='';filter.dept='';viewPage=0;chosen.clear();s.tab='list';drawActivity()}
function drawUnits(){
 const {event:e,rows}=activity,{units,stat}=M.summary(e,rows)
 const content=table([e.kind==='供应商'?'供应商':'部门','覆盖进度','应报','实报','待审核','待修改','已立项','缺口',''],units.map(u=>[
  '<span class="cell-text strong">'+h(u.dept)+'</span>',u.goal?bar(u.rate,u.short?'':'green')+cap(u.rate+'%'):'—',u.goal||'—',u.count,u.pending,u.returned,u.approved,u.goal?status(u.short||'已达标',u.short?'orange':'green'):'—',
  link('unit-list','看申报',{unit:u.dept},'tiny')
 ]))
 $('#reg-area').innerHTML=panel('各单位提报情况',units.length?content:empty('还未设置单位','在活动设置里粘贴目标单位和应报数量。'),(stat.short?btn('remind','复制催报清单','Copy','soft compact'):'')+btn('unit-export','导出进度','Download','compact'),'超额组数不冲抵其他单位的缺口。合计还差 '+stat.short+' 组。',true)
}
actions.remind=()=>{
 const e=activity.event
 const link=s.info.shares.find(i=>i.code===e.code&&i.purpose==='phone'&&i.kind==='apply'&&i.expires>Date.now())
 const lines=A.follow(e,M.summary(e,activity.rows).units).split('\n')
 lines.pop()
 lines.push('请于 '+e.end+' 前进入讲师电脑开放的申报入口填报。')
 if(link&&s.info.lan)lines.push('请在同一网络打开 '+link.url)
 return copy(lines.join('\n'))
}
actions['unit-export']=()=>xlsx('部门进度-'+M.day(),[A.sheets(activity.event,[],false)[1]].map(sheet=>{
 const {units,stat}=M.summary(activity.event,activity.rows)
 return {...sheet,rows:[sheet.rows[0],...units.map(x=>[x.dept,x.goal||'未设',x.count,x.pending,x.returned,x.approved,x.goal?x.short:'—']),['合计',stat.goal,stat.total,stat.pending,stat.returned,stat.approved,stat.short]]}
}))
actions['unit-list']=({unit})=>{filter={...filter,dept:unit,status:'all',q:'',track:''};viewPage=0;s.tab='list';drawActivity()}
function drawLinked(){
 const rows=activity.rows.filter(r=>r.state==='approved')
 $('#reg-area').innerHTML=panel('已立项课题',rows.length?projectTable(rows):empty('暂无已立项课题','审核通过的申报会在这里自动生成进度记录。'),rows.length?btn('export-projects','导出项目表','FileSpreadsheet','compact')+btn('new-jury','组织评审','Scale','primary compact',{code:s.code}):'','按原立项编号串联计划、辅导记录、附件和成绩。',true)
}
actions.intake=()=>{
 intake=null
 modal('Excel 批量代录','<div class="stack"><div class="bar">'+help('先下载空表，填写后连同表头一起粘贴，每次最多 100 组。')+btn('intake-template','下载模板','FileDown','compact')+'</div>'+
 '<div class="note">仅代录获准提交的资料。代录后由本工作区负责补正，学员无法直接接管。需要学员在线补正时，请使用邀请链接。</div>'+
 field('paste','粘贴表格','',{type:'textarea',max:150000,ph:'一级部门　小组名称　成立日期　组长　课题名称　课题类型　选题理由'})+
 '<div id="import-preview"></div>'+check('consent','我已核对表格并取得相关成员同意。')+'</div>',{cls:'wide',foot:btn('intake-check','检查并预览','Search')+btn('intake-go','导入待审列表','Check','primary')})
}
actions['intake-template']=()=>xlsx('小组代录模板',I.template(activity.event.kind===M.KINDS[1]))
actions['intake-check']=()=>{
 const text=$('#dialog [name=paste]').value
 const out=I.checkRows(text,activity.event,activity.rows)
 intake={...out,text}
 $('#import-preview').innerHTML='<div class="'+(out.errors?'warn':'ok')+'">共 '+out.rows.length+' 组，'+out.errors+' 行需修改。'+(out.unknown.length?'未导入列　'+h(out.unknown.join('、')):'')+'</div><div class="mt8" style="max-height:32vh;overflow:auto">'+table(['行','组名','课题','检查结果'],out.rows.map(r=>[r.row,h(r.form.team),'<div class="cell-text">'+h(r.form.title)+'</div>',r.error?'<span class="cell-text red">'+h(r.error)+'</span>':status('通过','green')]))+'</div>'
}
actions['intake-go']=async()=>{
 if(!intake||intake.text!==$('#dialog [name=paste]').value)fail('请先检查并预览当前表格')
 if(intake.errors)fail('请先修正有问题的行，再检查并预览')
 if(!$('#dialog [name=consent]').checked)fail('请核对资料和授权')
 const {settingRev,code}=activity.event
 const r=await app('registrar',{code,text:intake.text,settingRev,consent:true})
 intake=null;filter.q='';filter.status='all';filter.dept='';filter.track=''
 await refreshEvent('已代录 '+r.count+' 组，等待审核')
}
const reviewText=v=>field('note',v?'审核意见（退回时必填）':'统一审核意见（退回时必填）','',{type:'textarea',max:500,ph:'请指出需要补充的数据、周期、范围或证据。'})
const reasons=['补充现状数据、统计周期和取数来源。','请说明改善对象和小组可控范围。','请核对课题类型及赛道。','请核对成员名单和分工。']
const reasonsUI=()=>'<div class="actions">'+['现状数据','课题范围','类型与赛道','成员分工'].map((t,i)=>btn('add-reason',t,'','compact soft',{i})).join('')+'</div>'
actions['add-reason']=({i})=>{
 const f=$('#dialog [name=note]'),text=reasons[+i]
 if(!f.value.includes(text))f.value+= (f.value?'\n':'')+text
}
actions.batch=({decision})=>{
 const rows=[...chosen.values()],approve=decision==='yes'
 if(!rows.length)return
 modal(approve?'批量通过立项':'批量退回修改','<div class="stack"><div class="note">'+(approve?'按选择顺序依次分配编号，已立项的申报将锁定。':'请确认这份意见适用于每一组。')+'任一记录变动则整批取消。</div>'+
 table(['小组','课题','版本'],rows.map(r=>[h(r.team),'<div class="cell-text">'+h(r.title)+'</div>',r.round]))+reviewText(false)+reasonsUI()+'</div>',{sub:'本次共 '+rows.length+' 组',foot:btn('close','取消')+btn('batch-go',approve?'确认立项':'确认退回','Check',approve?'primary':'danger',{decision})})
}
actions['batch-go']=async({decision})=>{
 const entries=[...chosen.values()].map(({id,version})=>({id,version}))
 await app('batchReview',{code:s.code,entries,approve:decision==='yes',note:$('#dialog [name=note]').value})
 await refreshEvent('已处理 '+entries.length+' 份申报')
}
const section=t=>'<div class="section-rule">'+h(t)+'</div>'
const opinion=r=>r.trail.slice().reverse().map(x=>'<article><div class="bar"><strong>'+h(x.action)+'</strong>'+cap(M.dateTime(x.at))+'</div>'+(x.note?'<p class="pre">'+h(x.note)+'</p>':'')+(x.changed?.length?help('已改　'+x.changed.join('、')):'')+'</article>').join('')
async function detail(id){
 const result=await app('detail',{code:s.code,id}),r=result.record
 doc=result
 const f=r.form,isPending=r.state==='pending'
 const delta=r.changes.length?section('第 '+r.round+' 版修改对照')+table(['字段','原内容','修改后'],r.changes.map(x=>[h(x.name),'<div class="cell-text">'+h(x.from)+'</div>','<div class="cell-text green">'+h(x.to)+'</div>'])):''
 const participant=M.people(f)
 const list=table(['成员','分工'],participant.map(x=>[h(x.name),h(x.role)]))
 const contact=f.phone||participant.some(x=>x.staff)?'<details class="keyline"><summary>联系信息与工号</summary>'+UI.definition([['联系电话',f.phone],...participant.filter(x=>x.staff).map(x=>[x.name,x.staff])])+'</details>':''
 let decisions=''
 if(isPending)decisions=section('审核意见')+reviewText(true)+reasonsUI()+(result.event.fix?'':'<div class="warn">当前暂停收件或已过补正期限，退回前请先核对设置。</div>')
 const body='<div class="stack"><div class="bar"><div class="actions">'+mark(r)+status(f.type)+status(f.track)+'</div>'+cap('第 '+r.round+' 版 · '+M.dateTime(r.updated))+'</div>'+delta+
 definition([['所属单位',[f.dept,f.branch].filter(Boolean).join(' / ')],['组名',f.team],['成立日期',f.founded],['组长',f.leader],['辅导员',f.coach],['部门负责人',f.manager],['选题理由',f.reason]])+
 section('小组成员 · '+participant.length+' 人')+list+contact+(r.files.length?section('申报材料')+fileRows(r,false):'')+
 section('流转记录')+'<div class="timeline">'+opinion(r)+'</div>'+decisions+'</div>'
 const foot=btn('form-print','导出登记表','FileSpreadsheet')+(isPending?btn('review-entry','退回修改','Undo2','danger',{op:'return'})+btn('review-entry','通过立项','Check','primary',{op:'approve'}):r.state==='approved'?nav('project','打开项目',r.code,'ArrowRight','primary',r.id):result.mine&&r.state==='returned'?btn('local-fix','代办补正','SquarePen','primary'):'')
 modal(f.title,body,{sub:r.serial||result.event.name,cls:'side',foot})
}
actions.detail=({id})=>detail(id)
actions['review-entry']=async({op})=>{
 const {id,version,team,code}=doc.record
 const note=$('#dialog [name=note]').value
 if(!note.trim()&&op==='return')fail('请填写退回原因')
 if(!confirm('确认'+(op==='approve'?'通过立项':'退回修改')+'「'+team+'」？'))return
 const out=await app(op,{id,version,code,note})
 await refreshEvent(op==='approve'?'已立项 · '+out.record.serial:'已退回补正')
}
actions['form-print']=()=>xlsx('登记表-'+doc.record.team,registration.registration(doc.event,doc.record,false,s.info.org.demo))
actions['local-fix']=()=>{
 const r=doc.record
 const inputs=Object.entries(M.labels).map(([k,n])=>{
  if(k==='track'||k==='type')return select(k,n,k==='track'?M.TRACKS:M.TYPES,r.form[k])
  return field(k,n,r.form[k],{type:k==='founded'?'date':['members','reason'].includes(k)?'textarea':'text',max:1800})
 }).join('')
 modal('代录补正',form('fix-entry','<div class="grid">'+inputs+'</div>'+check('consent','已获小组同意，确认重交。'),'确认重交'),{cls:'wide'})
}
forms['fix-entry']=async v=>{
 const {id,version,code}=doc.record
 await app('submit',{id,version,code,settingRev:doc.event.settingRev,form:v,consent:!!v.consent})
 await refreshEvent('已重新提交')
}
async function exportRecords(actData,full,include){
 const e=actData.event,list=actData.rows.filter(r=>!full||r.state==='approved')
 if(!list.length)fail('当前没有可导出的记录')
 const n=full?1:20,rows=[]
 for(let i=0;i<list.length;i+=n){
  const value=await app('export',{code:e.code,revision:e.revision,ids:list.slice(i,i+n).map(r=>r.id),full})
  rows.push(...value.rows)
 }
 if((await app('manage',{code:e.code})).event.revision!==e.revision)fail('导出期间活动有更新，请刷新后重试')
 xlsx((full?'项目进度-':'申报台账-')+e.prefix+(include?'-含联系方式':''),full?P.listSheets(rows):A.sheets(e,rows,include))
}
actions['export-event']=()=>{
 modal('导出本场申报台账',form('export-event',help('包括本场 '+activity.rows.length+' 份申报、成员分工、部门进度和审核记录。导出文件请妥善保管。')+check('include','同时导出电话和工号（默认不含）'),'生成 Excel'))
}
forms['export-event']=async v=>{
 if(v.include&&!confirm('将导出组长联系电话和成员工号，请确认具有处理权限。'))return
 await exportRecords(activity,false,!!v.include)
 close();toast('已生成申报台账')
}
actions['export-projects']=()=>exportRecords(activity,true,false)
function projectTable(rows){
 return table(['编号 / 课题','当前步骤','进度','责任人','复核日','状态',''],rows.map(r=>{
  const nr=r.stepCount||P.steps(r.type).length
  return ['<div class="cell-text">'+link('go',r.title,{key:'project',code:r.code,tab:r.id},'normal')+'<small>'+h(r.serial+' · '+r.team)+'</small></div>',
  '<span class="wrap">'+h(r.phaseTitle||'选择课题')+'</span>',bar(pct(r.phase||0,nr),'green')+cap((r.phase||0)+' / '+nr),h(r.followBy||r.leader),late(r)?'<span class="red">'+h(r.due)+'</span>':safe(r.due),labelFlow(r),projectLink(r)]
 }))
}
let projFilter={}
pages.projects=(_code,tab,keep)=>{
 if(!keep){projFilter={q:'',state:tab||'',event:''}}
 const a=s.info
 const selectors='<div class="toolbar"><div class="search">'+icon('Search')+'<input id="project-q" aria-label="搜索项目" type="search" placeholder="搜索课题、圈组、部门或责任人" value="'+h(projFilter.q)+'"></div>'+
 '<div class="actions"><select id="project-e" class="reg-select" aria-label="选择活动">'+options([['','全部活动'],...a.events.map(x=>[x.code,x.name])],projFilter.event)+'</select>'+
 '<select id="project-s" class="compact-input" aria-label="项目状态">'+options([['','全部状态'],['late','逾期复查'],...Object.entries(P.labels)],projFilter.state)+'</select></div></div>'
 render(header('项目辅导','按原立项编号跟踪每个步骤，比较计划与实际日期。',btn('projects-summary','导出当前清单','FileSpreadsheet')+nav('events','查看申报活动','','ClipboardList','primary'))+
 '<section class="panel">'+selectors+'<div id="project-list"></div></section>')
 for(const [k,id] of [['q','q'],['state','s'],['event','e']])$('#project-'+id).oninput=e=>{projFilter[k]=e.target.value;drawProjects()}
 drawProjects()
}
function drawProjects(){
 const {state,event,q}=projFilter
 const rows=s.info.projects.filter(x=>(!event||x.code===event)&&(!state||state==='late'&&late(x)||state===x.flowState)&&(!q||M.nameKey([x.dept,x.title,x.serial,x.team,x.followBy,x.leader].join(' ')).includes(M.nameKey(q))))
 .sort((a,b)=>+late(b)-+late(a)||+(b.flowState==='submitted')-+(a.flowState==='submitted')||(a.due||'9999').localeCompare(b.due||'9999'))
 projFilter.rows=rows
 $('#project-list').innerHTML=rows.length?projectTable(rows)+'<div class="footer-note">'+rows.length+' 个项目　·　逾期和待辅导项目优先显示</div>':empty('当前没有符合条件的项目','申报立项后会生成课题计划与分步辅导记录。')
}
actions['projects-summary']=()=>{
 if(!projFilter.rows.length)fail('请先选择有数据的范围')
 xlsx('项目清单-'+M.day(),[{name:'项目清单',rows:[['活动','编号','课题','部门','小组','当前步骤','完成数','总步骤','状态','责任人','复核日'],...projFilter.rows.map(r=>[r.eventName,r.serial,r.title,r.dept,r.team,r.phaseTitle,r.phase,r.stepCount,P.labels[r.flowState],r.followBy||r.leader,r.due])]}])
}
function fileRows(r,write){
 if(!r.files.length)return help('还没有项目材料。')
 const locks=new Set((r.flow?.log||[]).flatMap(x=>x.files||[]))
 return r.files.map(f=>'<div class="row-line"><span class="metric-icon gray">'+icon('FileText')+'</span><div class="grow wrap"><strong>'+h(f.name)+'</strong>'+help(Math.ceil(f.size/1024)+' KB　·　'+f.source+'　'+(f.sealed?'立项材料已留档':locks.has(f.id)?'已用作证据':f.ready?'可查看':f.removing?'待完成移除':'已传 '+f.done+' / '+f.parts+' 段'))+'</div>'+
 (f.ready?bare('file-open','Download','下载材料',{id:f.id}):'')+
 (write&&f.checks&&!f.ready&&!f.removing&&(doc.mine?f.source==='小组':f.source==='讲师')?link('upload-file','续传',{id:f.id}):'')+
 (write&&!locks.has(f.id)&&!f.sealed&&(!f.ready||(doc.mine?f.source==='小组':f.source==='讲师'))?bare('file-delete','Trash2','移除材料',{id:f.id}):'')+'</div>').join('')
}
function fileApi(r){
 let version=r.version
 return async(action,args={})=>{
  const result=await app('file',{action,code:r.code,id:r.id,version,...args})
  if(result.version)version=result.version
  return result
 }
}
actions['file-open']=async({id})=>{
 const r=doc.record,f=r.files.find(x=>x.id===id),read=fileApi(r)
 if(!f||!f.ready)fail('附件尚未就绪')
 F.checkFile(f.name,f.size)
 const bytes=new Uint8Array(f.size)
 for(let i=0;i<f.parts;i++){
  const value=await read('read',{fileId:f.id,index:i})
  F.verify(f,i,value.data)
  const data=decode(value.data)
  if(data.length!==Math.min(F.partSize,f.size-i*F.partSize))fail('文件不完整，请重试')
  bytes.set(data,i*F.partSize)
 }
 UI.download(f.name,bytes)
}
actions['file-delete']=async({id})=>{
 const r=doc.record,request=fileApi(r)
 if(!confirm('确定移除该材料？操作无法撤销。'))return
 let value
 do{value=await request('drop',{fileId:id})}while(value.remaining)
 await refreshProject('材料已移除')
}
forms['file-add']=async (v,formEl)=>{
 const r=doc.record,file=v.file,request=fileApi(r)
 if(!file||!file.size)fail('请选择待上传的材料')
 F.checkFile(file.name,file.size)
 const part=async i=>base64(new Uint8Array(await file.slice(i*F.partSize,(i+1)*F.partSize).arrayBuffer()))
 const resume=r.files.find(f=>f.id===formEl.dataset.id)
 s.uploading=true
 try{
  await F.transfer(request,file,part,t=>{$('#file-progress').textContent=t},resume)
 }catch(e){
  s.uploading=false
  if(!e.explain||e.message.includes('更新')){
   await refreshProject()
   fail((e.message||'上传中断')+'。请核对材料进度，选择原文件可续传。')
  }
  throw e
 }finally{s.uploading=false}
 await refreshProject('已上传材料')
}
actions['upload-file']=({id})=>{
 const name=doc.record.files.find(f=>f.id===id)?.name
 modal(name?'继续上传 · '+name:'上传项目材料',form('file-add','<div class="note">支持 12 MB 以内的 PDF、PPTX、DOCX 和 XLSX。仅供老师和本组申报人查看。请勿上传保密材料。</div>'+field('file','选择本机文件','',{required:true,type:'file',accept:'.pdf,.docx,.xlsx,.pptx'})+'<div class="help" id="file-progress"></div>',name?'选择原文件续传':'上传'))
 if(name)$('[data-form=file-add]').dataset.id=id
}
const refreshProject=async msg=>{await UI.jump('project',s.code,s.tab,true);if(msg)toast(msg)}
function logView(r,p){
 return p.log.length?'<div class="timeline">'+p.log.map(l=>'<article><div class="bar"><strong>'+h(l.title+' · '+l.action)+'</strong>'+cap(l.time)+'</div>'+help(l.actor+(l.due?'　复核 '+l.due:''))+
  (l.text?'<p class="pre">'+h(l.text)+'</p>':'')+(l.files||[]).map(id=>link('file-open',r.files.find(f=>f.id===id)?.name||'材料',{id},'tiny','Download')).join('　')+'</article>').join('')+'</div>':help('安排复核、提交证据和辅导意见都会记在这里。')
}

function currentPanel(r,p){
 const now=p.current
 let intro=now?'<div class="note"><strong>'+h(now.guide)+'</strong><div class="mt8">复核要点　'+h(now.question)+'</div></div>':''
 const evidence=p.log.find(x=>['提交证据','重交证据'].includes(x.action)&&x.i===p.index)
 if(evidence)intro+='<div class="split-note mini-stack">'+cap(evidence.actor+' · '+evidence.action+' · '+evidence.time)+'<p class="pre">'+h(evidence.text)+'</p><div class="actions">'+evidence.files.map(id=>link('file-open',r.files.find(x=>x.id===id)?.name||'材料',{id},'tiny','Download')).join('')+'</div></div>'
 let change=''
 if(p.status==='submitted'){
  change=form('step-review',field('text','辅导意见','',{type:'textarea',required:true,max:600,ph:'写明依据、判断和下一步建议'})+
   '<div class="grid">'+field('lead','责任人',p.lead||r.leader,{required:true,max:30})+field('due','下次复核日，退回时必填','',{type:'date',min:M.day()})+'</div>'+
   '<div class="actions end"><button class="btn danger" type="submit" value="revise">退回本步</button><button class="btn primary" type="submit" value="pass">通过本步</button></div>','')
 }else if(p.status==='ready'){
  change=form('step-close',field('text','结题结论','',{type:'textarea',required:true,max:600,ph:'请填写实际效果、巩固情况和后续推广建议'}),'确认结题')
 }else if(p.status==='closed'){
  change='<div class="ok pre">'+h(p.summary)+'</div>'+help(p.caseAllowed?'组长已授权，整理时仍需去除敏感信息。':'本组暂未授权整理教学案例。')+
   (p.caseAllowed?'<div>'+btn('case-edit','整理脱敏案例','BookOpen','primary',{id:r.id,grant:p.cloudGrant||0})+'</div>':'')
 }else{
  const options=r.files.filter(f=>f.ready).map(f=>check('evidence',f.name).replace('name="evidence"','name="evidence" value="'+f.id+'"')).join('')
  const notice=p.status==='revise'?'<div class="warn pre">上次退回意见　'+h(p.log.find(x=>x.action==='退回本步')?.text)+'</div>':''
  change=notice+form('step-submit',field('text','代录本步证据','',{type:'textarea',max:1200,required:true,ph:'线下辅导时，可代录小组的证据、统计口径和结论。'})+(options?'<div class="mini-stack">'+cap('关联材料，提交后保留原件')+options+'</div>':'')+
   '<div class="bar">'+help('也可以等待原申报人在参与端自行提交。')+'<button type="submit" class="btn primary">提交本步证据</button></div>','')
 }
 return panel(now?(p.index+1)+'　'+now.title:'成果评审','<div class="stack">'+intro+change+'</div>',labelFlow(r))
}
pages.project=async(code,id)=>{
 const obj=await app('detail',{code,id})
 if(!UI.task('project',code)||s.tab!==id)return
 doc=obj
 const r=obj.record,p=P.display(r)
 if(!p)fail('课题尚未立项')
 project=p
 const closed=p.status==='closed'
 const main=panel('项目进度','<div class="stack">'+
  '<div class="bar"><span>'+p.index+' / '+p.count+' 步已完成</span><strong class="blue">'+p.pct+'%</strong></div>'+bar(p.pct,'green')+
  definition([['责任人',p.lead||r.leader],['复核日',p.due],['课题类型',r.form.type],['申报活动',obj.event.name],['赛道',r.track]])+
  '<div class="actions">'+btn('plan','计划与实际','CalendarDays','compact')+(closed?'':btn('schedule','安排复核','Clock3','compact'))+btn('form-print','登记表','FileText','compact')+'</div></div>',p.overdue?status('已逾期','red'):'')
 const files=panel('材料库 · '+r.files.length+' / 6',fileRows(r,!closed),closed?'':btn('upload-file','上传材料','FileUp','soft compact'))
 const grade=panel('联席评审',p.grade?'<span class="score-chip">'+h(p.grade.total)+'</span> 分　·　第 '+p.grade.place+' 名'+help(p.grade.name):help('可登记本活动中已公布的评审结果。'),closed?'':btn('enter-grade',p.grade?'更新成绩':'登记成绩','Scale','compact'))
 render('<div class="stack"><div class="bar">'+link('go','‹ 项目列表',{key:'projects'})+link('go','所属申报活动',{key:'event',code,tab:'approved-projects'},'tiny','ChevronRight')+'</div>'+
  '<div>'+header(r.title,r.serial+'　·　'+r.dept+'　·　'+r.team,btn('proof-copy','复制跟进信息','Copy')+btn('one-project','导出项目档案','Download','primary'))+
  '<div class="main-col"><div class="stack">'+currentPanel(r,p)+panel('辅导与流转记录',logView(r,p),status(p.log.length+' 条'))+'</div><div class="stack">'+main+files+grade+'</div></div></div></div>')
}
actions['proof-copy']=()=>copy([doc.record.team+' · '+doc.record.title,project.label,project.current?.title,project.lead&&'责任人 '+project.lead,project.due&&'复核日 '+project.due,project.log[0]?.text].filter(Boolean).join('\n'))
actions['one-project']=()=>xlsx('项目档案-'+doc.record.serial,P.listSheets([doc.record]))
actions.plan=()=>{
 const closed=project.status==='closed'
 const rows=project.steps.map(x=>[x.i+1,h(x.title),closed?safe(x.plan):'<input type="date" class="date-plan" name="date'+x.i+'" value="'+h(x.plan)+'">',safe(x.actual),status(x.done?(x.late?'延期完成':'完成'):x.late?'已逾期':x.active?'进行中':'未开始',x.late?'orange':x.done?'green':'neutral')])
 const draft=closed?'':'<div class="actions">后续每步间隔 <input class="short-field" type="number" min="1" max="365" value="7" id="plan-days"> 天 '+btn('auto-plan','排剩余步骤','CalendarDays','soft')+'</div>'
 modal('计划与实际',form('save-plan',draft+table(['序号','步骤','计划日期','实际日期','状态'],rows),closed?'':'保存计划'),{cls:'wide',sub:'实际日期按讲师通过本步的时间计算。'})
}
actions['auto-plan']=()=>{
 const n=+$('#plan-days').value
 if(!Number.isInteger(n)||n<1||n>365)fail('间隔天数请填 1 到 365 的整数')
 all('.date-plan').forEach((el,i)=>{if(i>=project.index)el.value=M.day(n*(i-project.index+1))})
}
actions.schedule=()=>modal('安排复核',form('schedule',field('lead','责任人',project.lead||doc.record.leader,{required:true,max:30})+field('due','复核日',project.due>=M.day()?project.due:'',{type:'date',min:M.day(),hint:'留空会取消复核日。'})+field('text','跟进要求','',{type:'textarea',max:400}),'保存安排'))
actions['enter-grade']=()=>{
 const eligible=s.info.juries.filter(c=>c.published)
 if(!eligible.length)return modal('暂无已公布成绩','<div class="stack">'+help('可先通过本活动的立项名单创建一场联席评审。')+btn('new-jury','组织联席评审','Scale','primary',{code:s.code})+'</div>')
 modal('核对并登记成绩',form('grade',select('jury','已公布的关联场次',eligible.map(x=>[x.code,x.name+' · '+x.code]))+help('系统将核对申报活动和课题编号，只能登记已公布的本组成绩。'),'确认登记'))
}
async function changeStep(action,v){
 const {id,code,version}=doc.record
 await app('project',{...v,action,id,code,version})
 await refreshProject('项目已更新')
}
forms['save-plan']=v=>changeStep('plan',{dates:project.steps.map(x=>v['date'+x.i])})
forms.schedule=v=>changeStep('schedule',v)
forms['step-review']=(v,f,submit)=>{
 if(submit.value==='revise'&&!v.due)fail('退回时请填写复核日')
 if(confirm(submit.value==='pass'?'确认通过并进入下一步？':'确认退回本步？小组可在项目内查看意见。'))return changeStep(submit.value,v)
}
forms['step-submit']=(v,f)=>{
 if(confirm('确认登记本轮证据？所选材料将作为证据保留。'))return changeStep('hand',{text:v.text,onBehalf:true,files:new FormData(f).getAll('evidence')})
}
forms['step-close']=v=>{if(confirm((project.grade?'':'当前没有登记评审成绩。')+'结题后过程资料与成绩锁定，确认结题？'))return changeStep('close',v)}
forms.grade=v=>{if(!project.grade||confirm('确认替换原登记成绩？历史记录仍然保留。'))return changeStep('grade',{...v,replace:project.grade?.code})}
})()
