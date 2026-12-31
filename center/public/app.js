'use strict'
;(()=>{
const {M}=ZHQ
const {state:s,api,actions,forms,pages,remember,render,$,h,icon,btn,link,bare,nav,status,cap,help,empty,header,panel,row,metric,table,field,select,form,tabs,toast,fail,close,handle}=UI
const menu=[
 ['overview','工作概览','LayoutDashboard'],['events','申报管理','ClipboardList'],['projects','项目辅导','FolderKanban'],['rooms','互动课堂','Presentation'],['juries','联席评审','Scale'],['cases','教学案例','BookOpen'],['reports','统计报表','ChartNoAxesCombined'],['settings','数据与邀请','Settings2']
]
const logo='<div class="brand"><img src="/brand.png" alt=""><div><strong>质慧圈</strong><small>QCC 助手 · 讲师工作台</small></div></div>'
const keyFor=k=>({jobs:'overview',event:'events',project:'projects',room:'rooms',jury:'juries'})[k]||k
const total=(xs,fn)=>xs.reduce((n,x)=>n+Number(fn(x)||0),0)
function counts(a){
 return {pending:total(a.events,r=>r.stats.pending),projects:a.projects.filter(x=>x.flowState==='submitted').length,
  late:total(a.events,x=>x.late),class:total(a.rooms,x=>x.review),jury:total(a.juries,x=>!x.published&&x.waiting||0)}
}
let welcomeInfo
async function welcome(initial){
 close()
 if(UI.dispose)UI.dispose()
 s.info=null;s.task++
 document.body.classList.remove('menu')
 welcomeInfo=await api('welcome')
 const mode=initial||(!welcomeInfo.orgs.length?'create':'login')
 access(mode)
}
function access(mode){
 const {orgs,lan,version}=welcomeInfo
 let html=''
 if(mode==='login'&&orgs.length){
  html=form('login',select('id','工作区',orgs.map(w=>[w.id,w.name]))+field('password','工作区密码','',{type:'password',required:true,max:120,ph:'输入登录密码'}),'进入工作台')
 }else if(mode==='login')html=empty('还没有本机工作区','新建一个独立工作区或先体验演练数据。',btn('access','新建工作区','Plus','soft',{value:'create'}),'Building2')
 else{
  html=form(mode,(mode==='restore'?'<div class="note">将创建独立副本，原工作区不受影响。请使用本工作台生成的可信备份。</div>'+field('file','备份文件','',{type:'file',accept:'.zhq',required:true})+field('passphrase','原备份口令','',{type:'password',required:true,max:120}):'')+field('name','工作区名称','',{required:true,max:45,ph:'例如 华南工厂 · 质量改善'})+field('password','设置登录密码','',{required:true,type:'password',max:120,ph:'至少 8 位，妥善保管'})+field('again','确认登录密码','',{required:true,max:120,type:'password',ph:'再次输入密码'}),mode==='restore'?'恢复到新工作区':'创建并进入')
 }
 $('#root').innerHTML='<main class="access"><div class="access-panel"><section class="welcome"><span class="orb"></span>'+logo+
 '<div><h1>从课题申报<br>到成果评审</h1><p class="space">把收件、分步辅导和评审记录放在一起。上课时，打开大屏和学员一起互动。</p></div>'+
 '<div class="sample mini-stack"><div class="flow">'+icon('ClipboardCheck',21)+'申报<i></i>'+icon('Presentation',21)+'辅导<i></i>'+icon('Medal',21)+'评审</div><p class="caption mt8">每个企业使用独立工作区，数据保存在这台电脑。</p></div></section>'+
 '<section class="access-form"><div class="logo-mobile">'+logo+'</div><h2>打开工作区</h2><div class="space">'+tabs([['login','登录'],['create','新建工作区'],['restore','恢复备份']],mode,'access')+'</div>'+html+
 '<div class="divider"></div>'+btn('demo','体验演练工作区','FlaskConical','fill demo')+'<p class="help mt8">使用虚构课题练习审核、课堂和评分。关闭工作台服务后，演练数据会清空。</p><div class="access-foot">'+icon(lan?'Network':'Laptop',16)+(lan?'已开启局域网 · 仅在可信网络演练':'仅本机 · 不同步微信云端')+' · v'+h(version)+'</div></section></div></main>'
}
async function enter(route,v){
 if(['restore','create'].includes(route)){
  if(v.password!==v.again)fail('两次填写的密码不一致')
  if(v.password.trim().length<8)fail('请至少使用 8 位非空密码')
  if(route==='restore'){
   if(!v.file||v.file.size>144*1024*1024)fail('请选择不超过 144 MB 的质慧圈备份')
   v.data=UI.base64(new Uint8Array(await v.file.arrayBuffer()))
   delete v.file
  }
  delete v.again
 }
 const res=await api(route,v)
 remember(res.session)
 await jump('overview')
}
function shell(){
 const a=s.info,{pending,projects,jury}=counts(a),badges={events:pending,projects,juries:jury}
 const current=keyFor(s.page),title=menu.find(([name])=>name===current)[1]
 const navHtml=menu.map(([key,label,sym],i)=>(i===0?'<div class="nav-caption">工作台</div>':i===3?'<div class="nav-caption">培训与评审</div>':i===6?'<div class="nav-caption">管理</div>':'')+
  '<button class="nav-btn '+(current===key?'active':'')+'" data-action="go" data-key="'+key+'"'+(current===key?' aria-current="page"':'')+'>'+icon(sym,19)+label+(badges[key]?'<span class="counter">'+badges[key]+'</span>':'')+'</button>').join('')
 $('#root').innerHTML='<div id="shade" data-action="menu"></div><aside id="sidebar">'+logo+
 '<div class="org-box">'+icon(a.org.demo?'FlaskConical':'Building2',19)+'<div class="grow"><div class="org-name cut" title="'+h(a.org.name)+'">'+h(a.org.name)+'</div>'+cap(a.org.demo?'演练 · 临时保存':'独立工作区')+'</div></div><nav>'+navHtml+'</nav>'+
 '<div class="bottom"><div class="row gap status-row"><span class="dot"></span>'+(a.lan?'局域网已开启':'仅本机运行')+'</div><button class="nav-btn" data-action="logout">'+icon('LogOut',18)+'切换工作区</button></div></aside>'+
 '<main id="main"><div id="top"><div class="row crumbs"><button id="menu-btn" class="icon-btn" data-action="menu" aria-label="打开菜单">'+icon('Menu',21)+'</button><span class="desktop">讲师工作台</span><span class="desktop">'+icon('ChevronRight',15)+'</span><span class="crumb">'+title+'</span></div>'+
 '<div class="actions">'+status(a.org.demo?'演练数据':'电脑本机',a.org.demo?'orange':'green')+'<span class="desktop small">'+h(a.date)+' · '+['周日','周一','周二','周三','周四','周五','周六'][new Date(a.date).getUTCDay()]+'</span>'+bare('refresh','RefreshCw','刷新当前数据')+'</div></div><div id="view"></div></main>'
 document.title=title+' · 质慧圈 QCC 助手'
}
async function jump(key,code='',tab='',keep=false){
 if(!s.session)return welcome()
 if(!Object.hasOwn(pages,key))fail('此页面不可用')
 if(UI.dispose)UI.dispose()
 UI.dispose=null
 close();document.body.classList.remove('menu')
 const top=window.scrollY
 const nonce=++s.task
 const info=await api('state')
 if(nonce!==s.task)return
 Object.assign(s,{info,page:key,code,tab})
 shell()
 try{await pages[key](code,tab,keep)}
 catch(e){if(nonce===s.task){render(empty('暂时无法打开',e.message,nav('overview','回到工作概览')));throw e}}
 if(nonce===s.task)window.scrollTo(0,keep?top:0)
}
Object.assign(UI,{jump,welcome,shell})
Object.assign(forms,{login:v=>enter('login',v),create:v=>enter('create',v),restore:v=>enter('restore',v)})
Object.assign(actions,{
 access:({value})=>access(value),demo:()=>enter('demo',{}),
 logout:async()=>{await api('logout');remember('');await welcome()},
 refresh:()=>jump(s.page,s.code,s.tab,true)
})
function job(title,sub,tone,sym,key,code='',tab=''){
 return '<button class="button row-line" data-action="go"'+UI.attrs({key,code,tab})+'><span class="metric-icon '+tone+'">'+icon(sym,18)+'</span><div class="grow"><strong class="cut">'+h(title)+'</strong><div class="caption cut">'+h(sub)+'</div></div>'+icon('ChevronRight',16)+'</button>'
}
function tasks(a){
 return ZHQ.H.desktop(a).map(r=>{
  const [tone,sym]=({project:['green','FileText'],room:['violet','BookMarked'],jury:['violet','Scale']})[r.key]||['blue','ClipboardCheck']
  return job(r.type+' · '+r.desc,r.title+(r.due?'　'+r.dueText:''),r.hot?'orange':tone,r.hot?'Clock3':sym,r.key,r.code,r.tab)
 })
}
function activeArea(e){
 if(!e)return '<section class="stage"><img class="stage-art" src="/apply.png" alt=""><div class="stage-data"><h2>发起第一场课题申报</h2><p class="help mt8">按部门或供应商收集资料，审核后自动分配立项编号。</p></div><div class="space">'+btn('new-event','新建申报活动','Plus')+'</div></section>'
 const a=e.stats
 return '<section class="stage"><img class="stage-art" src="/apply.png" alt=""><div class="stage-data"><div class="actions">'+status(e.status)+cap(e.kind+'　·　申报至 '+e.end)+'</div><h2 class="mt8 wrap">'+h(e.name)+'</h2>'+
 '<div class="space"><span class="big">'+a.total+'</span> 组已报'+(a.goal?'　/　应报 '+a.goal+' 组':'')+'</div>'+
 (a.goal?'<div class="mt8">'+UI.bar(UI.pct(a.goal-a.short,a.goal))+'</div>':'')+
 '<div class="actions space">'+nav('event','进入管理',e.code,'ArrowUpRight','compact')+btn('invite','邀请填报','QrCode','soft compact',{code:e.code,kind:'apply'})+'</div></div></section>'
}
const overview=async()=>{
 const a=s.info,{pending,projects,late,class:work}=counts(a)
 const selected=a.events.find(e=>e.open)||a.events[0],jobs=tasks(a)
 const list=jobs.length?'<div class="compact">'+jobs.slice(0,5).join('')+'</div>':empty('今天没有待处理的事项','申报、复核和作业更新后会在这里显示。','','CheckCheck')
 const summary='<div class="quadrant">'+
  metric('待审核',pending,'份','申报活动 '+a.events.length+' 场','ClipboardList','blue','go',{key:'events'})+
  metric('待辅导',projects,'组','已立项 '+a.projects.length+' 组','FolderKanban','green','go',{key:'projects',tab:'submitted'})+
  metric('逾期复查',late,'组','按复核日期统计','CalendarClock','orange','go',{key:'projects',tab:'late'})+
  metric('待批改',work,'份','互动课堂 '+a.rooms.length+' 个','BookOpen','violet','go',{key:'rooms'})+'</div>'
 const item=a.rooms[0]
 const room=item?'<div class="spread"><div class="grow"><h3 class="cut">'+h(item.name)+'</h3>'+help('已签到 '+item.present+' / '+item.count+' 人　·　待批改 '+item.review+' 份')+'</div>'+status(item.sign?'签到中':'签到关闭',item.sign?'green':'neutral')+'</div>'+
 '<div class="space">'+UI.bar(UI.pct(item.present,item.count),'green')+'</div><div class="actions space">'+nav('room','进入课堂',item.code,'Presentation','compact')+btn('screen','投屏展示','MonitorUp','soft compact',{kind:'room',code:item.code})+'</div>':empty('还没有课堂','创建课堂后，邀请学员签到、答题和提交作业。',btn('new-room','创建课堂','Plus','soft'),'Presentation')
 const eventsList=table(['申报活动','实报 / 应报','待审核','待修改','已立项','收件状态',''],a.events.slice(0,6).map(e=>[
  link('go',e.name,{key:'event',code:e.code},'normal cell-text')+'<small>申报至 '+e.end+'</small>',e.stats.total+' / '+(e.stats.goal||'—'),e.stats.pending,e.stats.returned,e.stats.approved,status(e.status,e.open?'green':'neutral'),link('go','进入管理',{key:'event',code:e.code},'tiny','ChevronRight')]))
 render(header('工作概览',a.org.demo?'正在使用虚构数据。关闭工作台服务后，本次演练自动清空。':'当前工作区 · '+a.org.name+'　数据仅保存在这台电脑。',(a.org.demo?'<a href="/walkthrough" id="walkthrough" class="btn soft" target="_blank" rel="noopener noreferrer" style="text-decoration:none">'+icon('BookOpen',17)+'三分钟申报演练</a>':'')+btn('new-room','创建课堂','Presentation')+btn('new-event','新建申报','Plus','primary'))+
 '<div class="stack">'+summary+'<div class="main-col"><div class="stack">'+activeArea(selected)+panel('最近课堂',room,link('go','全部课堂',{key:'rooms'},'tiny','ChevronRight'))+'</div>'+
 panel('待办事项',list,link('jobs','全部 '+jobs.length+' 项',{},'tiny','ChevronRight'))+'</div>'+
 (a.events.length?panel('申报进度',eventsList,link('go','全部活动',{key:'events'},'tiny','ChevronRight'),'',true):'')+'</div>')
}
actions.jobs=()=>jump('jobs')
pages.overview=overview
;(async()=>{
 if(location.hash==='#demo'){
  history.replaceState(null,'','/')
  return enter('demo',{})
 }
 if(s.session)await jump('overview')
 else await welcome()
})().catch(e=>{
 if(s.session){remember('');welcome().catch(handle)}
 handle(e)
})
})()
