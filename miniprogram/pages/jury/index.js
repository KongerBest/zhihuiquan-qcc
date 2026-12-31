const A=require('../../lib/apply'),C=require('../../lib/contest'),M=require('../../lib/apply-model')
const V=require('../../lib/v2'),S=require('../../lib/scores'),J=require('../../lib/jury-service')
const Link=require('../../lib/center-link'),X=require('../../lib/xlsx')
const ids=Array.from({length:12},(_,i)=>'评委 '+(i+1))
const wait=5000
function qr(code){
 const obj=require('../../lib/qrcode')(0,'M')
 obj.addData('ZHQJ:'+code);obj.make()
 return obj.createDataURL(6,24)
}
function view(row){
 const time=V.time(row.created)
 return {...row,time,caption:row.host?'主持':row.myName||'评委'}
}
function blank(){
 return {mode:'home',name:'',nickname:'',code:'',invited:false,judges:'3',trim:true,weight:'0',items:'',r:null,track:'',event:'',ruleIndex:0,tracks:[],projects:[],picked:0,
  policy:'',note:'',reason:'',values:[],score:'',percent:'',focus:0,current:null,correction:null,locked:false,focusPanel:[],qr:'',notice:'',error:'',busy:false}
}
Page({
 data:{...blank(),local:false,link:'',preview:false,role:0,ids:['主持人',...ids],actor:0,rules:[],brief:[],saved:[],hosted:[],more:false,template:[],watch:false},
 onLoad(o={}){
  const link=o.link||'',preview=!!wx.downloadLocal,local=!link&&(preview||o.demo==='1')
  const role=link||o.role==='judge'?1:0
  this.setData({local,link,preview,role,actor:local?(Number(o.actor)||role):0,code:M.code(o.code),invited:!!o.code,event:M.code(o.event)})
  this.loadRules()
  if(o.event&&!link)return this.start()
  if(o.code)return this.revisit(M.code(o.code),true)
  this.history()
 },
 onShow(){this.hidden=false;this.watch();clearInterval(this.cloudList)
  if(!this.data.local&&!this.data.link)this.cloudList=setInterval(async()=>{
   const ready=()=>!this.hidden&&!this.gone&&!this.running&&!this.data.link&&!this.data.local&&!this.data.role&&this.data.mode==='home'&&this.page===1
   if(this.listing||!ready())return
   this.listing=true
   try{const out=await this.request('owned',{page:0})
    if(ready())this.setData({hosted:out.rows.map(view),more:out.more})
   }catch{}finally{this.listing=false}
  },6000)
 },
 onHide(){clearInterval(this.cloudList);this.hidden=true;this.stop();this.saveDraft()},
 onUnload(){clearInterval(this.cloudList);this.hidden=true;this.gone=true;this.stop();this.saveDraft()},
 onPullDownRefresh(){Promise.resolve(this.refresh()).finally(()=>{if(wx.stopPullDownRefresh)wx.stopPullDownRefresh()})},
 onShareAppMessage(){
  const {r,local,link}=this.data
  return r&&r.host&&!local&&!link?{title:'评委邀请 · '+r.name,path:'/pages/jury/index?role=judge&code='+r.code}:{title:'质慧圈 · 联席评审',path:'/pages/jury/index'}
 },
 loadRules(){
  let saved=wx.getStorageSync(S.customKey)||[]
  if(!Array.isArray(saved))saved=[]
  this.rubrics=S.rubrics.concat(saved.filter(r=>r&&Array.isArray(r.items)))
  this.setData({rules:this.rubrics.map(r=>r.name),template:this.rubrics[0].items})
 },
 request(action,input={}){
  const {local,role,link,actor}=this.data
  const body={op:'jury',action,...input}
  if(link)return Link.rpc(link,'jury',body)
  return A.api(local,role===0,body,'',local&&actor?'jury'+actor:'teacher')
 },
 async run(fn,quiet=false){
  if(this.data.busy||this.running||this.gone)return
  this.running=true
  if(!quiet)this.setData({busy:true,error:'',notice:''})
  try{await fn()}catch(err){
   const error=err.explain||err.message||'请刷新核对当前场次'
   if(!this.gone){this.setData({error});if(!quiet)V.toast(error)}
  }finally{this.running=false;if(!this.gone&&!quiet)this.setData({busy:false});this.watch()}
 },
 stop(){clearTimeout(this.timer);this.timer=null},
 watch(){
  this.stop()
  const {r,local,mode}=this.data
  if(this.gone||this.hidden||mode!=='session'||!r||local||r.published)return
  if(!r.host&&!r.waiting&&!r.marks.every(Boolean))return
  this.timer=setTimeout(()=>this.refresh(true),wait)
 },
 refresh(silent=false){
  if(this.data.mode==='home')return this.history()
  if(!this.data.r)return
  const old=this.data.r
  return this.run(async()=>{
   const r=await this.request('read',{code:old.code})
   if(r.revision!==old.revision||r.waiting!==old.waiting)this.present(r,true)
   if(this.data.error)this.setData({error:''})
   if(silent!==true)this.setData({notice:'已刷新 · '+V.time()})
  },silent===true)
 },
 field(e){
  const {k}=V.field(e),value=e.detail.value
  this.setData({[k]:value,error:''})
  if(k==='judges'&&+value<3)this.setData({trim:false})
  if(k==='note')this.saveDraft()
 },
 key(){
  const {local,actor}=this.data
  return 'jury-seen-'+(local?'demo-'+actor:'cloud')
 },
 history(){
  const {role,link}=this.data
  if(link)return
  this.setData({saved:V.get(this.key(),[]).filter(r=>!!r.host===(role===0)),more:false,hosted:[]})
  this.page=0
  if(!role)return this.owned()
 },
 owned(){
  return this.run(async()=>{
   const out=await this.request('owned',{page:this.page})
   this.page++
   this.setData({hosted:this.data.hosted.concat(out.rows.map(view)),more:out.more})
  })
 },
 home(){
  if(this.data.busy||this.data.link)return
  this.stop();this.saveDraft();this.setData(blank());V.scroll();this.history()
 },
 changeRole(e){
  if(this.data.link||this.running)return
  const n=+V.field(e).i
  this.setData({role:n,actor:this.data.local?n:0,error:''})
  this.history()
 },
 toggle(){
  if(this.data.preview||this.data.link||this.running)return
  const local=!this.data.local
  this.setData({local,actor:local?this.data.role:0})
  this.home()
 },
 changeActor(e){
  if(this.running)return
  this.stop();this.saveDraft()
  const {r}=this.data,actor=Number(e.detail.value)
  this.setData({...blank(),code:r?r.code:this.data.code,actor,role:actor?1:0,nickname:actor?ids[actor-1]:'',invited:!!r})
  if(r)return this.revisit(r.code,true)
  this.history()
 },
 async start(){
  this.setData({mode:'setup',role:0,actor:0,name:'',error:'',ruleIndex:0,template:this.rubrics[0].items})
  if(!this.data.event)return
  return this.run(async()=>{
   const res=await A.api(this.data.local,true,{op:'manage',code:this.data.event})
   M.check(res.event.schemaVersion>=3,'当前云服务尚未升级，请在本机演示中体验联席评审')
   this.approved=res.rows.filter(x=>x.state==='approved').map(x=>({...x,material:''}))
   this.setData({name:(res.event.name+' · 成果评审').slice(0,52),tracks:['全部赛道',...new Set(this.approved.map(r=>r.track))]})
   this.setTrack('')
  })
 },
 sample(){
  this.setData({name:'示范 · 班组长成果发表',judges:'2',weight:'20',trim:false,items:'青禾圈 | 缩短换型时间 | 87\n星火圈 | 降低漏装率 | 92'})
 },
 setTrack(track){
  const list=this.approved.filter(x=>!track||x.track===track)
  this.setData({track,projects:list.map((x,i)=>({...x,selected:i<30})),picked:Math.min(30,list.length)})
 },
 track(e){const n=Number(e.detail.value);this.setTrack(n?this.data.tracks[n]:'')},
 row(e){
  const {i,k}=V.field(e),projects=this.data.projects.slice()
  if(k==='material')projects[i]={...projects[i],material:e.detail.value}
  else projects[i]={...projects[i],selected:!projects[i].selected}
  this.setData({projects,picked:projects.filter(x=>x.selected).length})
 },
 rule(e){
  const index=Number(e.detail.value)
  this.setData({ruleIndex:index,template:this.rubrics[index].items})
 },
 trim(){if(+this.data.judges<3)return V.toast('至少需 3 位评委');this.setData({trim:!this.data.trim})},
 create(){
  return this.run(async()=>{
   const {name,judges,weight,trim,ruleIndex,event,track,items,projects}=this.data
   M.check(/^\d+$/.test(judges)&&/^\d+$/.test(weight),'请填写评委人数和材料占比')
   const entries=event?projects.filter(x=>x.selected).map(x=>({ref:x.id,material:x.material})):items.split(/\r?\n/).filter(x=>x.trim()).map(line=>{
    const cells=line.split(/[|｜\t]/).map(x=>x.trim())
    M.check(cells.length<=3&&cells[0]&&cells[1],'每行填写圈组 | 课题 | 材料分（可选）')
    return {team:cells[0],title:cells[1],material:cells[2]||''}
   })
   const body={name,judges:+judges,weight:+weight,trim,event,track,entries,rubric:this.rubrics[ruleIndex]}
   const policy=J.policy(body)
   M.check(entries.length>=1&&entries.length<=30,'每场可安排 1 至 30 个课题')
   if(!await V.confirm('核对评审规则',entries.length+' 个课题，'+policy.rubric.name+'。'+C.policy(policy)+'。创建后规则固定。','创建'))return
   this.present(await this.request('create',body))
  })
 },
 scan(){
  if(!wx.scanCode)return V.toast('请在微信中扫码')
  wx.scanCode({success:r=>{
   const m=/^ZHQJ:([A-Z2-9]{12})$/.exec(r.result)
   if(!m)return V.toast('请扫本场评审码')
   this.setData({code:m[1]});this.revisit(m[1],true)
  }})
 },
 historyItem(e){return this.revisit(V.field(e).code,false)},
 revisit(code,invite){
  return this.run(async()=>{
   try{this.present(await this.request('read',{code}))}
   catch(e){if(!invite)throw e;this.setData({mode:'home',code,invited:true,notice:'请确认评审码并填写姓名，向主持人申请入席。'})}
  })
 },
 join(){
  return this.run(async()=>{
   const code=M.code(this.data.code)
   M.check(code.length===12,'请填写 12 位评审码')
   this.present(await this.request('join',{code,name:this.data.nickname}))
  })
 },
 present(r,keep=false){
  if(this.gone)return
  const {code,name,host,myName,created,published}=r
  const saved=[view({code,name,host,myName:myName||'',created,published}),...V.get(this.key(),[]).filter(x=>x.code!==code)].slice(0,25)
  if(!this.data.link)V.put(this.key(),saved)
  const focus=keep?this.data.focus:host||r.waiting?0:Math.max(0,r.marks.findIndex(x=>!x))
  const entries=(r.entries||[]).map((x,i)=>({...x,label:r.host?x.marked+' / '+r.judges:r.marks[i]?'已提交':r.returned[i]?'待重评':'待评分'}))
  const watch=!r.host&&!r.waiting&&r.marks.every(Boolean)
  this.setData({mode:'session',r,role:host?0:1,policy:C.policy(r),qr:host?qr(code):'',code,saved,brief:entries,watch,
    notice:keep?this.data.notice:'',error:'',reason:keep?this.data.reason:''})
  if(!r.waiting)this.focus(focus,keep)
  if(!keep)V.scroll()
 },
 draftKey(){
  const {link,local,actor,code,focus}=this.data
  return 'jury-draft-'+(link?'pc':local?'demo'+actor:'cloud')+'-'+code+'-'+focus
 },
 saveDraft(){
  const {r,values,note,locked,mode,correction}=this.data
  if(mode!=='session'||!r||r.waiting||r.host||locked||!values.length)return
  V.put(this.draftKey(),{values,note,revision:correction&&correction.at||0})
 },
 focus(i,keep=false){
  const {r}=this.data,current=r.entries[i]
  this.setData({focus:i,current})
  if(r.host){
   const panel=r.panel.map(j=>({id:j.id,name:j.name,mark:j.marks[i]||null}))
   this.setData({focusPanel:panel})
  }else{
   const correction=r.returned[i]||null,mark=r.marks[i]
   const cached=V.get(this.draftKey(),{})
   const draft=cached.revision===(correction&&correction.at||0)&&cached.values&&cached.values.length===r.rubric.items.length?cached:{}
   const values=mark?mark.values.map(String):draft.values||r.rubric.items.map(()=>'')
   this.setData({values,correction,note:mark?mark.note:draft.note||'',locked:!!mark||!!r.published})
   this.score()
  }
 },
 choose(e){this.saveDraft();this.focus(+V.field(e).i);this.setData({error:'',notice:'',reason:''})},
 copy(){
  const {r}=this.data
  V.copy(r.name+'\n评审码 '+r.code+'\n打开质慧圈「联席评审」，选择「我是评委」，输入评审码和姓名申请入席。')
 },
 score(){
  const {r,values}=this.data
  const score=values.reduce((n,x,i)=>n+(C.valid(x)&&Number(x)<=r.rubric.items[i].max?Math.round(+x*100):0),0)
  this.setData({score:(score/100).toFixed(2),percent:(score/r.rubric.limit).toFixed(2)})
 },
 value(e){
  if(this.data.locked)return
  const values=this.data.values.slice()
  values[V.field(e).i]=e.detail.value
  this.setData({values,error:''});this.score();this.saveDraft()
 },
 mark(){
  return this.run(async()=>{
   const {r,focus,values,note,current,correction}=this.data
   const body={code:r.code,index:focus,values,note,reopened:correction?correction.at:0}
   const g=J.grade(r,body,Date.now())
   if(!await V.confirm('确认独立评分',current.team+'，原分 '+g.raw+'/'+r.rubric.limit+'，折合 '+g.total+' 分。提交后需主持人退回才能修改。','提交'))return
   const result=await this.request('mark',body)
   V.put(this.draftKey(),{})
   this.present(result)
   this.setData({notice:'已提交「'+current.team+'」的评分。'+(this.data.watch?'请等待主持人公布结果。':'已定位到下一份未评课题。')})
  })
 },
 action(e){
  const {k,seat,name}=V.field(e)
  return this.run(async()=>{
   const {r,focus,reason,current}=this.data
   const body={code:r.code,seat:seat||'',revision:r.revision,index:focus,note:reason}
   const msg=k==='publish'?'所有评委将看到名次和综合分，公布后不能修改分数。':k==='reopen'?name+' 将重新评定「'+current.team+'」，原评分进入复核记录。':'请核实申请人身份。'+name
   if(k==='reopen')M.check(reason.trim(),'请写明复核原因')
   if(!await V.confirm(({publish:'公布成绩',admit:'确认入席',deny:'拒绝申请',unseat:'移除空席',reopen:'退回重评'})[k],msg))return
   this.present(await this.request(k,body),true)
   this.setData({reason:'',notice:k==='publish'?'已正式公布成绩':'已更新评审进度'})
  })
 },
 export(){
  const {r,local}=this.data
  X.download((local?'演示-':'')+(r.published?'正式成绩-':'内部复核-')+r.code,J.sheets(r))
 },
 register(e){
  const {r,local}=this.data
  wx.navigateTo({url:'/pages/path/index?code='+r.event+'&id='+V.field(e).id+'&admin=1&jury='+r.code+(local?'&demo=1':'')})
 }
})
