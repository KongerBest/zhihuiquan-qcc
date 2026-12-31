'use strict'
;(()=>{
 const {H}=ZHQ
 const {state:s,$,h,actions,forms,pages,header,btn,link,icon,status,cap,help,empty,nav,table,select,tabs,check,form,panel,metric,modal,render,download,xlsx,toast,close,fail}=UI
 let all,rows=[],offset=0,tab=0,category=''
 const categoryName={event:'申报',project:'辅导',room:'课堂',jury:'评审'}
 function display(){
  const visible=all.filter(x=>!category||category===x.key)
  const filters=H.tag.map((t,i)=>[String(i),t+' '+visible.filter(x=>!i||x.filter===i).length])
  rows=visible.filter(x=>!tab||x.filter===tab)
  const size=16
  const list=table(['日期','待办事项','类别','截止 / 复核日','操作'],rows.slice(offset,offset+size).map(t=>[
   status(t.dueText,t.filter===1?'red':t.filter===2?'orange':t.filter===3?'green':'neutral'),
   '<div class="cell-text"><strong>'+h(t.title)+'</strong><small>'+h(t.desc)+'</small></div>',h(t.type),h(t.due||'—'),link('go','处理',{key:t.key,code:t.code,tab:t.tab},'tiny','ChevronRight')
  ]))
  const controls='<div class="rep-tools">'+tabs(filters,String(tab),'task-period','pills')+select('category','分类',[['','全部分类'],...Object.entries(categoryName)],category)+'</div>'
  const footer='<div class="bar pad">'+help('共 '+rows.length+' 项，当前筛选中有日期的事项共 '+rows.filter(r=>r.due).length+' 项。')+
   '<div class="actions">'+(offset?btn('task-page','上一页','ChevronLeft','compact',{offset:offset-size}):'')+(rows.length>offset+size?btn('task-page','下一页','ChevronRight','compact',{offset:offset+size}):'')+'</div></div>'
  const tools=btn('task-xlsx','导出待办清单','FileSpreadsheet')+btn('task-calendar','导出日历','CalendarClock','primary')
  render('<div class="stack"><div>'+link('go','返回工作概览',{key:'overview'},'tiny','ChevronRight')+'</div><div>'+header('我的待办','从申报、课题进度、课堂和联席评审汇总。点「处理」打开相应记录。',tools)+
   panel('',controls+(rows.length?list:empty('没有符合条件的待办','可切换到全部，或刷新当前数据。'))+footer,'','',true)+'</div>'+
   help('按北京时间显示。未来 7 天指明天至 7 天后。申报按场次合并，项目按组统计。按右上角刷新即可更新状态。')+'</div>')
  $('[name=category]').onchange=e=>{category=e.target.value;offset=0;display()}
 }
 pages.jobs=(code,key,keep)=>{
  if(!keep){offset=0;tab=0;category=''}
  all=H.desktop(s.info);offset=0;display()
 }
 actions['task-period']=d=>{tab=Number(d.value);offset=0;display()}
 actions['task-page']=d=>{offset=Number(d.offset);display()}
 actions['task-xlsx']=()=>{
  if(!rows.length)fail('当前筛选下没有可导出的待办')
  if(confirm('清单包含活动、课题和小组名称。确认导出当前筛选的 '+rows.length+' 项待办？'))xlsx('待办清单-'+s.info.date,[{name:'待办事项',rows:[['分类','类型','活动或课题','待办内容','复核日或截止日','到期情况'],...rows.map(x=>[categoryName[x.key],x.type,x.title,x.desc,x.due,x.dueText])]}])
 }
 actions['task-calendar']=()=>{
  const n=rows.filter(t=>t.due).length
  if(!n)fail('当前筛选下没有设定日期的事项')
  modal('导出 '+n+' 条日历事项',form('job-calendar',
   '<div class="note">仅导出当前筛选下有日期的事项，默认只显示待办类型。导入手机或电脑日历后不会自动同步，请按最新安排核对。</div>'+
   select('alarm','日历提醒 · 北京时间',H.alarms.map((name,i)=>[String(i),name]),'0')+
   check('names','在日历中附上活动或课题名称')+help('仅对未来的提醒时间写入闹钟。能否提醒取决于日历应用和通知权限。'),'生成 .ics 文件'))
 }
 forms['job-calendar']=v=>{
  const data=H.calendar(rows,!!v.names,new Date(),Number(v.alarm))
  download('质慧圈-'+(s.info.org.demo?'演练-':'')+'待办-'+s.info.date+'.ics',data,'text/calendar;charset=utf-8')
  close()
 }
})()
