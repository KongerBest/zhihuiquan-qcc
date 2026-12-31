'use strict'
;(()=>{
const {M}=ZHQ
const {state:s,$,h,api,actions,forms,pages,nav,btn,link,icon,bar,status,cap,help,empty,panel,header,table,row,check,select,field,form,render,toast,fail,modal,download,xlsx}=UI
const service={apply:'申报',room:'课堂',jury:'评审',org:'工作区',case:'案例',share:'邀请'}
const ops={recover:'核验并找回参与记录',register:'批量登记成绩',registrar:'手动登记',create:'创建',sample:'载入演练',login:'登录',backup:'导出备份',restore:'恢复备份',save:'保存案例',submit:'提交',join:'加入',admit:'同意入席',deny:'拒绝入席',unseat:'移除空席',mark:'评分或批改',publish:'公布成绩',approve:'通过立项',return:'退回补正',withdraw:'撤回',batchReview:'批量审核',phone:'开放参与',screen:'开启投屏',revoke:'关闭邀请',edit:'编辑',settings:'更新设置',pause:'调整收件状态',attend:'签到',makeup:'补签',bank:'更新题库',buzz:'出抢答题',poll:'发起投票',exam:'发起考试',task:'布置作业',vote:'投票',hit:'抢答',points:'调整积分',clock:'倒计时',lot:'抽签',reopen:'退回重评',sign:'调整签到',nextSign:'新一轮考勤',hand:'提交作业',rate:'提交反馈',cert:'发放结业证书',notice:'发布通知',lock:'调整入班',closeExam:'结束考试',closePoll:'关闭投票',discard:'清理空场',file:'提交课件',dropFile:'删除课件',
 'project.pass':'通过本步','project.revise':'退回本步','project.schedule':'安排复核','project.plan':'进度计划','project.hand':'提交本步证据','project.permission':'调整案例授权','project.close':'结题','project.grade':'登记成绩','file.begin':'开始上传','file.drop':'移除材料'}
const scenes=[['auto','自动跟随课堂'],['sign','签到进度'],['board','小组积分'],['poll','课堂投票'],['buzz','抢答结果'],['exam','考试进度'],['lot','抽签'],['clock','倒计时']]
const hours=[[1,'1 小时'],[4,'4 小时'],[12,'12 小时'],[24,'1 天'],[168,'7 天'],[720,'30 天']]
const timer=v=>M.dateTime(v)
const detail=r=>'<div class="caption">'+h(service[r.kind])+' · '+(r.purpose==='screen'?'投屏':'参与邀请')+'　有效至 '+timer(r.expires)+'</div>'
const remember=invite=>{s.info.shares=[...s.info.shares.filter(x=>x.id!==invite.id),invite];return invite}
const issue=async(kind,code,purpose,extra={})=>remember(await api('share',{kind,code,purpose,...extra}))
const linkOf=(kind,code,purpose)=>s.info.shares.find(v=>v.kind===kind&&v.code===code&&v.purpose===purpose&&v.expires>Date.now())
function phoneDisplay(r){
 const off=!s.info.lan,qr=UI.qrCode(r.url)
 const address=off?'<div class="warn">当前仅本机可用。请用本机无痕窗口体验另一位学员，若要用手机，请在可信网络运行「开启局域网课堂」。</div>':'<div class="note">参与者连接同一网络后，用浏览器打开邀请链接或扫描二维码。局域网为明文传输，请勿填写私人或涉密信息。</div>'
 modal('邀请'+r.role+'参与', '<div class="stack">'+address+'<div class="center"><img alt="本场参与二维码" class="qr-card" src="'+qr+'"><h3 class="wrap">'+h(r.name)+'</h3>'+detail(r)+'</div>'+
  '<div class="actions center">'+btn('copy','复制参与链接','Copy','primary',{value:r.url})+btn('open-phone','在本机参与','ExternalLink','',{id:r.id})+btn('save-qr','保存二维码','Download','',{id:r.id})+'</div>'+
  (s.info.org.demo?'<div class="note">'+btn('practice-phone','模拟一位新'+(r.kind==='apply'?'组长':r.role),'Users','compact',{id:r.id})+help(r.kind==='jury'?'每点一次打开独立窗口。模拟两位评委时点两次，分别填写虚构姓名，保留两个窗口直至交分。':'每点一次打开独立窗口。可在同一台电脑模拟多位参与者，请用虚构姓名。')+'</div>':'')+
  '<p class="help">请妥善保管链接。再次进入请使用同一设备和浏览器，关闭邀请会使已连接的参与者一并断开。</p>'+
  '<div class="actions">'+link('extend-invite','延长有效期',{id:r.id})+link('recover-record','找回记录',{id:r.id})+link('revoke','关闭本邀请',{id:r.id},'danger')+'</div></div>',{sub:off?'本机演练链接 · 手机无法连接':'限当前场次 · 仅在可信网络中使用'})
}
actions['recover-record']=async({id})=>{
 const r=s.info.shares.find(x=>x.id===id)
 if(!r)fail('请重新打开本场邀请')
 const list=await api('recover',{id,op:'list'})
 if(!list.length)fail('本场还没有参与者自行提交的记录')
 const body=select('record','要找回的原身份',[['','请选择参与者'],...list.map(x=>[x.id,x.label])])+
  '<div class="note wrap" id="identity-note">请当面核对原小组、学员或评委的身份。</div>'+
  field('pin','新设备上的 8 位核验码','',{required:true,max:9,ph:'请让本人在连接页点「找回原记录」'})+
  '<div class="warn">原设备将立即断开。新设备会接管该身份在本场的所有记录'+(r.kind==='apply'?'，包括以该身份申报的其他小组及附件':'')+'。核验码 5 分钟内有效，且受邀请期限限制。</div>'+
  check('confirmed','我已当面核对参与者，并确认转移上述记录')
 modal('找回参与记录',form('recover-record',body,'确认换机'),{sub:r.name+' · '+r.role+'专用'})
 const el=$('[data-form=recover-record]')
 el.dataset.id=id
 el.elements.record.onchange=()=>{
  el.elements.confirmed.checked=false
  $('#identity-note').textContent=el.elements.record.value?'将转移本场身份　'+el.elements.record.selectedOptions[0].textContent:'请先选择要找回的记录'
 }
}
forms['recover-record']=async(v,f)=>{
 const pin=v.pin.replace(/\s+/g,'')
 if(!v.record||!/^\d{8}$/.test(pin)||!v.confirmed)fail('请核对原记录、核验码并勾选确认')
 const label=f.elements.record.selectedOptions[0].textContent
 await api('recover',{id:f.dataset.id,op:'confirm',record:v.record,label,pin,checked:true})
 modal('核验完成',help('请让本人在新设备上点「已核验，进入原记录」。原设备不再能访问本场记录。'),{foot:btn('close','完成','Check','primary')})
}
function showScreenForm(kind,code){
 const cur=linkOf(kind,code,'screen')
 const mode=kind==='room'?select('scene','展示内容',scenes,cur?.scene):'<div class="note">'+(kind==='jury'?'公布前只显示交分进度。公布后展示圈组、排名与综合分。':'展示单位申报进度与收件数量。请先核对投屏场合。')+'</div>'
 const q=check('joinAllowed','在大屏展示参与二维码',!!cur?.joinAllowed)
 modal(cur?'调整投屏':'打开教室大屏',form('screen',UIHidden('kind',kind)+UIHidden('code',code)+mode+q+
  help('默认隐藏参与二维码。投屏不包含学员名单、作业、个人分数或未公布成绩。请只在获准的场合展示。')+
  (!s.info.lan?'<div class="warn">当前是本机模式，大屏上的参与链接只能在本机打开。</div>':'')+
  (cur?'<div>'+detail(cur)+link('revoke','停止投屏',{id:cur.id},'danger')+'</div>':''),cur?'更新投屏':'准备投屏'))
}
function UIHidden(name,value){return '<input type="hidden" name="'+name+'" value="'+h(value)+'">'}
forms.screen=async v=>{
 const {kind,code}=v
 if(v.joinAllowed&&!linkOf(kind,code,'phone'))await issue(kind,code,'phone')
 const r=await issue(kind,code,'screen',{scene:v.scene||'auto',joinAllowed:!!v.joinAllowed,extend:true,hours:6})
 modal('大屏已就绪','<div class="stack"><div class="ok">把大屏窗口拖到投影仪或第二块屏幕。已打开的大屏将自动更新展示模式。</div>'+detail(r)+
  '<div class="actions">'+btn('open-screen','打开大屏窗口','MonitorUp','primary',{id:r.id})+btn('screen','调整展示内容','Settings2','',{kind,code})+'</div>'+
  link('revoke','停止投屏',{id:r.id},'danger')+'</div>',{sub:r.name})
}
Object.assign(actions,{
 invite:({kind,code})=>{
  const r=linkOf(kind,code,'phone')
  if(r)return phoneDisplay(r)
  modal('生成参与邀请',form('invite',UIHidden('kind',kind)+UIHidden('code',code)+select('hours','有效期',hours,kind==='apply'?168:4)+
   '<div class="note">'+(s.info.lan?'仅向可信的参与者提供链接。局域网明文传输，工作台需保持开启。':'仅本机参与。可以在同一电脑用不同浏览器体验多人流程。')+'</div>'+help('邀请与本场活动绑定。请在活动结束后关闭邀请。'),'生成邀请'),{sub:service[kind]+' · '+code})
 },
 screen:({kind,code})=>showScreenForm(kind,code),
 'open-screen':({id})=>{
  const r=s.info.shares.find(x=>x.id===id)
  if(!r||!UI.safeURL(r.url))fail('请重新生成大屏')
  window.open(r.url,'_blank','noopener,noreferrer')
 },
 'practice-phone':({id})=>{
  const r=s.info.shares.find(x=>x.id===id)
  if(!r||r.purpose!=='phone'||!s.info.org.demo)fail('仅演练可用')
  window.open(location.origin+'/phone#practice-'+r.url.split('#')[1],'_blank','noopener,noreferrer')
 },
 'open-phone':({id})=>{
  const r=s.info.shares.find(x=>x.id===id)
  if(!r||r.purpose!=='phone')fail('请重新生成邀请')
  window.open(r.url,'_blank','noopener,noreferrer')
 },
 'save-qr':({id})=>{
  const r=s.info.shares.find(x=>x.id===id)
  if(!r)fail('请重新生成邀请')
  const url=UI.qrCode(r.url,11)
  download('质慧圈-'+service[r.kind]+'参与码-'+r.code+'.gif',UI.decode(url.split(',')[1]),'image/gif')
 },
 'extend-invite':({id})=>modal('延长邀请有效期',form('extend',UIHidden('id',id)+select('hours','从现在起算',hours,168),'确认延长')),
 revoke:async({id})=>{
  if(!confirm('确认关闭所选邀请或大屏？已连接的设备也会失去访问权限。'))return
  const r=await api('revoke',{id})
  s.info.shares=r.shares
  UI.close()
  if(s.page==='settings')pages.settings()
  toast('已关闭')
 }
})
forms.invite=async({kind,code,hours})=>phoneDisplay(await issue(kind,code,'phone',{hours:Number(hours)}))
forms.extend=async({id,hours})=>{
 const r=s.info.shares.find(x=>x.id===id)
 if(!r)fail('邀请已失效')
 if(Date.now()+Number(hours)*3600000<r.expires)fail('请选比原有效期更长的时间')
 phoneDisplay(await issue(r.kind,r.code,'phone',{hours:Number(hours),extend:true}))
}

pages.settings=()=>{
 const a=s.info,active=a.shares.filter(x=>x.expires>Date.now())
 const backupArea=a.org.demo?'<div class="warn">演练工作区仅在服务运行时保留。正式工作区支持口令备份与恢复。</div>':
  '<div class="stack">'+help('备份包含申报、成员、附件、课堂和评审档案。使用单独的口令保护，登录密码、参与链接、会话与操作日志不随备份导出。恢复时请在登录页选择「恢复备份」。')+
  '<div class="warn">恢复副本供教师查阅和继续管理。已有参与者需重新扫码，让老师在「邀请参与」中当面核验并找回原记录。整机迁移请关闭服务后复制整个数据目录。</div><div>'+btn('backup','备份当前工作区','Download','primary')+'</div></div>'
 const list=active.length?table(['场次','范围','有效至','操作'],active.map(r=>[
  '<span class="cell-text strong">'+h(r.name)+'</span><small>'+service[r.kind]+'</small>',status(r.purpose==='screen'?'大屏展示':'参与链接',r.purpose==='screen'?'blue':'green'),timer(r.expires),
  '<div class="actions">'+(r.purpose==='screen'?link('screen','投屏设置',{kind:r.kind,code:r.code}):link('invite','查看邀请',{kind:r.kind,code:r.code}))+link('revoke','关闭',{id:r.id},'danger')+'</div>'
 ])):empty('没有开放的邀请','生成参与链接或投屏后，可在此统一管理。','','Link2')
 const logs=table(['时间','模块','操作','身份'],a.audit.map(r=>[timer(r.at),service[r.kind]||h(r.kind),h(ops[r.operation]||'更新记录'),h(r.actor)]))
 render(header('数据与邀请','本机数据独立保存。不会自动同步或覆盖微信云端内容。',btn('logout','切换工作区','LogOut'))+
 '<div class="stack"><div class="cols">'+panel('当前工作区',UI.definition([['名称',a.org.name],['访问范围',a.lan?'教师限本机，参与者限受邀局域网设备':'仅本机'],['资料位置',a.org.demo?'演练内存，停止服务后清空':'%LOCALAPPDATA%\\ZhiHuiQuan\\center-v3'],['版本',a.version]])+'<div class="mt24">'+help('工作区密码用于本机服务的登录控制。请同时保护 Windows 账户和电脑资料目录，勿在公用电脑上保留工作区。')+'</div>')+
 panel('资料备份',backupArea)+'</div>'+panel('当前邀请',list,status(active.length+' 项'),'',true)+panel('最近操作',logs,cap('最近 18 条'),'',true)+'</div>')
}
actions.backup=()=>modal('导出工作区备份',form('backup',field('passphrase','新备份口令','',{required:true,type:'password',ph:'至少 8 位，妥善保管',max:120})+field('confirm','再次输入口令','',{required:true,type:'password',max:120})+help('忘记口令将无法打开备份。文件中包含本工作区的教学资料与附件，请妥善保管。'),'生成备份'))
forms.backup=async v=>{
 if(v.confirm!==v.passphrase)fail('两次输入的口令不一致')
 const file=await api('backup',{passphrase:v.passphrase})
 download('质慧圈-'+s.info.org.name+'-'+M.day()+'.zhq',file)
 UI.close();toast('已生成备份文件')
}
function caseList(){
 const q=($('#case-query')?.value||'').trim().toLowerCase()
 const items=s.info.cases.filter(x=>[x.title,x.tags,x.body].join(' ').toLowerCase().includes(q))
 $('#case-list').innerHTML=items.length?'<div class="cols">'+items.map(c=>'<article class="panel pad stack"><div class="bar">'+status('已授权','green')+cap(timer(c.created))+'</div><h2 class="wrap">'+h(c.title)+'</h2><p class="pre">'+h(c.body)+'</p><div class="spread">'+cap(c.tags)+link('case-edit','修改',{id:c.ref})+'</div></article>').join('')+'</div>':empty('暂无符合条件的教学案例','结题后请取得组长授权，再从项目详情撰写脱敏案例。',nav('projects','查看项目','','FolderKanban','soft','closed'),'BookOpen')
}
pages.cases=()=>{
 render(header('教学案例','只呈现已授权的脱敏文字，撤销授权后刷新会自动隐藏。',btn('case-export','导出授权案例','FileSpreadsheet'))+
 '<div class="stack"><div class="search">'+icon('Search')+'<input type="search" placeholder="搜索案例、关键词或正文" id="case-query"></div><div id="case-list"></div></div>')
 $('#case-query').oninput=caseList
 caseList()
}
actions['case-edit']=({id,grant})=>{
 const c=s.info.cases.find(t=>t.ref===id)||{}
 modal('整理脱敏教学案例',form('case',UIHidden('grant',grant||c.grant||0)+UIHidden('id',id)+field('title','案例名称',c.title,{required:true,max:80})+field('tags','检索词',c.tags,{required:true,max:100})+field('body','现场问题、分析依据、措施与结果',c.body,{type:'textarea',required:true,max:2000})+check('checked','我已核对内容脱敏，未包含个人或客户信息。'),'保存到案例库'))
}
forms.case=async v=>{
 await api('case',{...v,grant:Number(v.grant),checked:!!v.checked})
 await UI.jump('cases');toast('案例已保存')
}
actions['case-export']=async()=>{
 if(!confirm('将导出当前工作区全部已授权案例。导出后不会随授权状态自动更新，请妥善保管。'))return
 const data=await api('state')
 if(!data.cases.length)fail('还没有授权案例')
 xlsx('授权案例-'+M.day(),[{name:'脱敏案例',rows:[['案例名称','关键词','内容','整理日期'],...data.cases.map(c=>[c.title,c.tags,c.body,timer(c.created)])]}])
}
})()
