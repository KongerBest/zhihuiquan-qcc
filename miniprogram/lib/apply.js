const M=require('./apply-model')
const {name,env}=require('./cloud-env')
const {demo}=require('./apply-demo')
const PAGES=['活动收件','我的申报']
const BASE='zhq-apply-drafts-v1-'
const ACTIVE='zhq-apply-roles-v1'
let recent=null
const expire=()=>{recent=null}
async function api(local,admin,input,link,person){
 if(link)return require('./center-link').rpc(link,'apply',input)
 if(local)return demo(input,admin,person)
 if(!wx.cloud||!wx.cloud.callFunction)M.fail('请使用支持云开发的微信打开')
 let r
 try{r=await wx.cloud.callFunction({name,config:{env},data:input})}
 catch(err){
   const msg=String(err.errMsg||err.message||'')
   if(/FUNCTION_NOT_FOUND|-501000/.test(msg))M.fail('申报服务尚未就绪，请稍后刷新，或先用本机演示')
   M.fail('未收到云端确认，请检查网络并刷新核对。表单仍保留在本机。')
 }
 if(r.result&&r.result.unavailable)throw Object.assign(Error(r.result.message),{unavailable:true,explain:r.result.message})
 if(!r.result||!r.result.ok)M.fail(r.result&&r.result.message||'服务没有返回结果，请稍后刷新')
 try{
   const flags=wx.getStorageSync(ACTIVE)||{}
   if(!flags[admin?'admin':'team'])wx.setStorageSync(ACTIVE,{...flags,[admin?'admin':'team']:true})
 }catch(ignored){}
 if(!['owned','mine','join','receipt','manage','detail','export'].includes(input.op)&&!(input.op==='jury'&&['owned','read'].includes(input.action)))expire()
 return r.result.value
}
async function inbox(){
 if(recent&&Date.now()-recent.at<45000)return {...recent.data,saved:drafts(false).length}
 const flags=wx.getStorageSync(ACTIVE)||{}
 const count=async admin=>{
   if(!flags[admin?'admin':'team'])return {total:0,coaching:0}
   let page=0,total=0,more=true,coaching=0
   while(more){
     const out=await api(false,admin,{op:admin?'owned':'mine',page:page++})
     total+=out.rows.reduce((n,r)=>n+(admin?r.stats.pending:Number(r.state==='returned')),0)
     coaching+=out.rows.reduce((n,r)=>n+(admin?r.progress&&r.progress.submitted||0:Number(r.flowState==='revise')),0)
     more=out.more
   }
   return {total,coaching}
 }
 const [pending,returned]=await Promise.all([count(true),count(false)])
 const data={pending:pending.total,returned:returned.total,saved:drafts(false).length,coaching:pending.coaching,rework:returned.coaching}
 recent={data,at:Date.now()}
 return data
}
function styleRow(r){
 return {...r,badge:M.STATES[r.state],time:M.dateTime(r.updated),shade:({pending:'pending',approved:'passed',returned:'backed',withdrawn:'gray'})[r.state]}
}
function invite(s){
 return ['【'+s.name+'】QCC 小组申报','请在质慧圈首页点「我要填报」，输入活动码 '+s.code+'。','首次申报至 '+s.end+'，退回补正至 '+s.fixEnd+'（北京时间）。',s.memo].filter(Boolean).join('\n')
}
function follow(s,units){
 return ['【'+s.name+'】申报进度提醒','截至 '+M.day()+'，以下单位仍需补报：',
  ...units.filter(u=>u.short>0).map(u=>u.dept+'　已报 '+u.count+'/'+u.goal+' 组，还差 '+u.short+' 组'),
  '请于 '+s.end+' 前在质慧圈完成申报。活动码 '+s.code].join('\n')
}
function receipt(s,r){
 const last=r.trail[r.trail.length-1]
 return [s.name,r.form.team+' · '+r.form.title,'第 '+r.round+' 次申报　'+M.STATES[r.state],r.serial&&'立项编号 '+r.serial,last.note&&'审核意见：'+last.note,
  r.state==='returned'&&'请在 '+s.fixEnd+' 前修改并重交。','更新于 '+M.dateTime(r.updated)].filter(Boolean).join('\n')
}
function sheets(s,rows,includeContacts){
 const ext=s.kind===M.KINDS[1],unit=ext?'公司名称':'一级部门'
 const reg=[['序号',unit,ext?'部门':'二级部门','小组名称','成立日期','QCC 编号','人数','组长',...(includeContacts?['联系电话','组长工号']:[]),'课题名称','状态','类型','赛道','选题理由','辅导员','部门负责人','口号','组长职务','QC 培训','申报轮次','首次提交','最后更新','最近意见','申报活动','申报标识','记录版本']]
 const members=[['QCC 编号',unit,'小组名称','成员','分工',...(includeContacts?['工号']:[])]]
 const history=[['小组名称','课题','时间','操作','意见','本轮修改项']]
 rows.forEach((r,i)=>{
   const f=r.form
   reg.push([i+1,f.dept,f.branch,f.team,f.founded,r.serial,r.size,f.leader,...(includeContacts?[f.phone,f.staffNo]:[]),f.title,M.STATES[r.state],f.type,f.track,f.reason,f.coach,f.manager,f.slogan,f.position,f.trained,r.round,M.dateTime(r.created),M.dateTime(r.updated),r.trail[r.trail.length-1].note,s.name,r.id,r.version])
   M.people(f).forEach(p=>members.push([r.serial,f.dept,f.team,p.name,p.role,...(includeContacts?[p.staff]:[])]))
   r.trail.forEach(t=>history.push([f.team,f.title,M.dateTime(t.at),t.action,t.note,t.changed.join('、')]))
 })
 const progress=[[unit,'应报组数','实报组数','待审核','待修改','已立项','缺口']]
 const {units,stat}=M.summary(s,rows)
 units.forEach(u=>progress.push([u.dept,u.goal||'未设',u.count,u.pending,u.returned,u.approved,u.goal?u.short:'—']))
 progress.push(['合计',stat.goal||'未设',stat.total,stat.pending,stat.returned,stat.approved,stat.goal?stat.short:'—'])
 return [{name:'申报台账',rows:reg},{name:'部门进度',rows:progress},{name:'成员分工',rows:members},{name:'审核记录',rows:history}]
}
function key(local){return BASE+(typeof local==='string'&&local?local:local?'demo':'cloud')}
function drafts(local){return wx.getStorageSync(key(local))||[]}
function saveDraft(local,row,remove=false){
 const items=drafts(local).filter(x=>x.code!==row.code||x.id!==row.id)
 if(!remove)items.unshift(row)
 wx.setStorageSync(key(local),items)
 return items
}
function parseInvite(text){
 const raw=M.txt(text)
 const labelled=raw.match(/活动码[：:\s]*([A-Za-z2-9]{4}[\s-]?[A-Za-z2-9]{4}[\s-]?[A-Za-z2-9]{4})(?![A-Za-z0-9])/)
 return M.code(labelled?labelled[1]:raw)
}
async function resetDemo(){
 await require('./apply-demo').resetDemo()
 wx.removeStorageSync(key(true))
}
module.exports={unavailable:e=>!!(e&&e.unavailable),expire,inbox,parseInvite,api,PAGES,styleRow,invite,follow,receipt,sheets,drafts,saveDraft,resetDemo}
