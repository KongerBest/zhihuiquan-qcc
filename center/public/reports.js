'use strict'
;(()=>{
 const {Reports:R,M,P}=ZHQ
 const {state:s,$,all,h,api,actions,pages,header,btn,link,icon,status,cap,help,empty,metric,panel,table,select,tabs,bar,pct,render,copy,download,fail,toast}=UI
 let data=null,tableTab='units',part=0,query=''
 const ratio=(a,b)=>b?R.rate(a,b)+'%':'—'
 const colors=['#2462dd','#ffad4c','#836dcc','#159e87','#82aada','#9aaabe']
 const series=d=>[
  ['待审核',d.all.pending,'#da852c'],['待补正',d.all.returned,'#a77aeb'],['已立项',d.all.approved,'#1e65cd']
 ]
 function sectionBar(slices,n){
  const parts=slices.filter(x=>x[1]>0)
  return '<div class="rep-bar">'+(n?parts.map(([label,v,c])=>'<i title="'+h(label+' '+v+' 组')+'" style="background:'+c+';width:'+(100*v/n)+'%"></i>').join(''):'')+'</div>'+
  '<div class="rep-legend">'+slices.map(([label,v,c])=>'<span><i style="background:'+c+'"></i>'+h(label)+' <b>'+v+'</b></span>').join('')+'</div>'
 }
 function distribution(rows){
  if(!rows.length)return help('收到第一份有效申报后显示分布。')
  const list=rows.slice(0,5)
  if(rows.length>5)list.push({label:'其他赛道',total:rows.slice(5).reduce((a,v)=>a+v.total,0)})
  const n=rows.reduce((a,v)=>a+v.total,0)
  let from=0
  const stops=list.map((r,i)=>{const prev=from;from+=r.total/n*100;return colors[i]+' '+prev+'% '+from+'%'}).join(',')
  return '<div class="rep-dist"><div class="rep-donut" style="background:conic-gradient('+stops+')"><div><b>'+rows.length+'</b>'+cap('赛道')+'</div></div><div class="rep-break">'+list.map((r,i)=>
   '<div><i style="background:'+colors[i]+'"></i><span class="cut" title="'+h(r.label)+'">'+h(r.label)+'</span><b>'+r.total+'</b>'+cap(ratio(r.total,n))+'</div>').join('')+'</div></div>'
 }
 function trend(d){
  const max=Math.max(1,...d.periods.map(x=>x.n))
  return '<div class="rep-trend" aria-label="近十四天仍有效的首次提交数量">'+d.periods.map((v,i)=>'<div class="rep-col" title="'+v.day+'　'+v.n+' 组"><div class="rep-stick"><b>'+v.n+'</b><i style="height:'+Math.max(2,v.n/max*90)+'%"></i></div><span>'+(i===13?'今天':v.day.slice(5).replace('-','/'))+'</span></div>').join('')+'</div>'
 }
 const labelMap={events:'申报活动',units:'部门与供应商',types:'课题类型',tracks:'赛道'}
 function breakdown(d){
  const lookup=M.nameKey(query),rows=d[tableTab].filter(r=>!lookup||M.nameKey(r.label).includes(lookup))
  const plan=['units','events'].includes(tableTab),n=12
  const tableHead=[labelMap[tableTab],...(plan?['实报 / 目标','按目标达成','缺口']:['实报']), '待审','待改','立项','待辅导','逾期','结题']
  const lines=rows.slice(part*n,(part+1)*n).map(r=>[
   '<div class="cell-text"><strong>'+h(r.label)+'</strong>'+(r.end?'<small>申报至 '+h(r.end)+'</small>':'')+'</div>',
   ...(plan?[r.total+' / '+(r.goal||'—'),r.goal?'<div class="rep-progress"><span>'+ratio(r.met,r.goal)+'</span>'+bar(pct(r.met,r.goal),r.short?'':'green')+'</div>':'未设',
    r.short?status('差 '+r.short,'orange'):r.goal?status('达标','green'):'—']:[r.total]),
   r.pending,r.returned,r.approved,r.submitted,r.late?status(r.late+' 组','orange'):'0',r.closed])
  const footer='<div class="spread pad">'+help('共 '+rows.length+' 行'+(rows.length>n?' · 第 '+(part+1)+' / '+Math.ceil(rows.length/n)+' 页':''))+'<div class="actions">'+(part?btn('rep-page','上一页','ChevronLeft','compact',{value:part-1}):'')+(rows.length>(part+1)*n?btn('rep-page','下一页','ChevronRight','compact',{value:part+1}):'')+'</div></div>'
  return '<div class="rep-tools">'+tabs(Object.entries(labelMap),tableTab,'rep-tab','pills')+'<input id="rep-find" placeholder="查找'+labelMap[tableTab]+'" maxlength="90" aria-label="查找'+labelMap[tableTab]+'" value="'+h(query)+'"></div><div id="rep-table">'+(lines.length?table(tableHead,lines):empty('没有符合条件的记录'))+footer+'</div>'
 }
 function filter(){
  $('#breakdown').innerHTML=breakdown(data)
  $('#rep-find').oninput=e=>{
   query=e.target.value;part=0
   const container=document.createElement('div')
   container.innerHTML=breakdown(data)
   $('#rep-table').innerHTML=$('#rep-table',container).innerHTML
  }
 }
 actions['rep-page']=d=>{part=Number(d.value);filter()}
 actions['rep-tab']=d=>{part=0;query='';tableTab=d.value;filter()}
 function show(d){
  const t=d.all,per=ratio(t.met,t.goal)
  let head=header('统计报表','按当前有效申报统计，撤回的记录不计入。',btn('rep-brief','复制汇报','Copy')+btn('rep-print','打印简报','Printer')+btn('rep-export','导出报表','FileSpreadsheet','primary'))
  if(!d.events.length)return render(head+panel('',empty('暂时没有申报活动','新建一场活动或打开微信导出的台账。',btn('ledger','查看微信台账','FileSpreadsheet')+btn('new-event','新建活动','Plus','primary'))))
  const pick='<div class="spread rep-scope">'+select('scope','统计范围',[['','整个工作区 · '+s.info.events.length+' 场'],...s.info.events.map(e=>[e.code,e.name+' · '+e.prefix])],s.code)+'<div>'+cap('统计日　'+d.today+'　·　含重交 '+t.revised+' 组')+'</div></div>'
  const kpis='<div class="quadrant">'+[
   ['实报组数',t.total,'组','参与 '+t.persons+' 人次','ClipboardList','blue'],
   ['按目标达成',per,'',t.goal?'目标 '+t.goal+' 组 · 差 '+t.short+' 组':'未设置应报目标','Target','green'],
   ['立项组数',t.approved,'组','待审核 '+t.pending+' · 待补正 '+t.returned,'FolderKanban','violet'],
   ['已结题',t.closed,'组','待结题 '+t.ready+' · 逾期 '+t.late,'CircleCheck','orange']
  ].map(k=>metric(...k)).join('')+'</div>'
  const total=d.periods.reduce((n,x)=>n+x.n,0)
  const charts='<div class="rep-charts">'+panel('近 14 天首次提交',trend(d),status('新增 '+total+' 组'),'按首次提交日期统计，重交不重复计数。')+
   panel('赛道分布',distribution(d.tracks),cap('按实报组数'))+'</div>'
  const stages=[['准备中',t.doing,colors[0]],['待辅导',t.submitted,colors[1]],['退回修改',t.revise,colors[2]],['待结题',t.ready,colors[4]],['已结题',t.closed,colors[3]]]
  const flow=panel('项目进度',sectionBar(stages,t.approved),status('近 7 天需复核 '+t.next+' 组','green'),'只统计已立项项目。今天至 7 天后计入待复核，逾期另计。')
  render(head+'<div class="stack">'+pick+kpis+charts+flow+panel('明细对照','<div id="breakdown"></div>',cap('单位按未报缺口排序'),'',true)+
   help('每场活动按部门或供应商分别核算目标。超报及未设目标的记录计入实报，不抵扣其他单位的缺口。重交次数只按组计，同组重交多次仍算一组。')+'</div>')
  $('[name=scope]').onchange=e=>UI.jump('reports',e.target.value)
  filter()
 }
 pages.reports=async code=>{
  data=null;part=0;query='';tableTab='units'
  const task=s.task
  const d=await api('report',{code})
  if(s.task===task){data=d;show(d)}
 }
 function office(d){
  const label=d.snapshot?'微信台账快照':s.info.org.demo?'演练数据':'工作区统计'
  const a=d.all,top=d.units.slice(0,7),notes=R.highlights(d)
  const title=d.events.length===1?d.events[0].label:'QCC 申报与项目进度'
  const facts=[['实报',a.total+' 组'],['目标达成',ratio(a.met,a.goal)],['已立项',a.approved+' 组'],d.snapshot?['待补正',a.returned+' 组']:['已结题',a.closed+' 组']]
  const unit=top.length?table(['部门或供应商','实报','目标','缺口','待审','待改','已立项',...(d.snapshot?[]:['逾期'])],top.map(u=>['<div class="cut">'+h(u.label)+'</div>',u.total,u.goal||'—',u.goal?u.short:'—',u.pending,u.returned,u.approved,...(d.snapshot?[]:[u.late])])):help('尚未收到有效申报。')
  return '<div class="paper-brand"><span>质慧圈　/　QCC 进度简报</span><span>'+label+'　·　'+(d.snapshot?'制表日 ':'统计日 ')+d.today+'</span></div>'+
   '<h1>'+h(title)+'</h1><div class="paper-meta cut">'+(d.snapshot?'按原文件统计':h(s.info.org.name))+'　 ·　'+d.events.length+' 场活动　 ·　'+a.persons+' 人次　 ·　'+a.revised+' 组有重交记录</div>'+
   '<div class="paper-kpi">'+facts.map(([k,v])=>'<div>'+k+'<b>'+v+'</b></div>').join('')+'</div>'+
   '<h2>申报进度</h2>'+sectionBar(series(d),a.total)+
   '<h2>单位进度　<small>按缺口排序 · 前 '+top.length+' / '+d.units.length+' 个单位</small></h2>'+unit+
   '<h2>本次跟进重点</h2><div class="paper-follow">'+(notes.length?notes.map(n=>'<p>'+h(n)+'</p>').join(''):'目前没有待处理的申报或到期任务。')+'</div>'+
   '<p class="paper-base">有效申报不含撤回。各场活动分别核算目标，超报不抵扣其他缺口。'+(d.snapshot?'文件为静态快照，当前状态请以微信端为准。':'本报表仅汇总当前工作区。')+'<br>完整单位、类型及赛道统计可导出 Excel 查看。</p>'
 }
 function print(d){
  const doc=document.createElement('section')
  doc.id='report-paper'
  doc.innerHTML=office(d)
  document.body.append(doc)
  document.body.classList.add('print-report')
  const previous=document.title
  try{document.title='质慧圈-'+(d.snapshot?'微信快照-':s.info.org.demo?'演练-':'')+'进度简报-'+d.today;window.print()}
  finally{document.title=previous;document.body.classList.remove('print-report');doc.remove()}
 }
 function available(){
  if(!data?.events?.length||s.page!=='reports')fail('请先选择有申报活动的工作区')
  return data
 }
 actions['rep-print']=()=>print(available())
 actions['rep-brief']=()=>copy((s.info.org.demo?'【演练】\n':'')+R.brief(available()))
 function exportReport(d){
  const suffix=d.snapshot?'微信快照-':s.info.org.demo?'演练-':''
  download('质慧圈-'+suffix+'统计报表-'+d.today+'.xlsx',ZHQ.X.workbook(R.sheets(d)),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
 }
 actions['rep-export']=()=>exportReport(available())
 UI.reportSnapshot=(doc,mode)=>{
  const targets=doc.units.map(({dept,goal})=>({dept,goal}))
  const d=R.summary([{event:{name:doc.name,unit:doc.unit,targets},rows:doc.rows}],M.day(),true)
  if(mode==='xlsx')return exportReport(d)
  if(mode==='brief')return copy(R.brief(d))
  print(d)
 }
})()
