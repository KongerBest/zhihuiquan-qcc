const H=require('../../lib/agenda'),V=require('../../lib/v2'),M=require('../../lib/apply-model'),A=require('../../lib/apply')
const S=require('../../lib/scores'),X=require('../../lib/xlsx'),R=require('../../lib/room'),T=require('../../lib/training')
Page({
 data:{alarm:0,alarms:H.alarms,preview:false,local:false,role:0,roles:H.roles,filter:0,tags:H.tag,list:[],total:0,date:M.day(),late:0,today:0,hasDate:false,scope:'',busy:false,error:'',notes:'',withNames:false,slice:20,count:0},
 onLoad(o={}){
  this.setData({role:+(o.role||V.get('home-role',0)),local:!!wx.downloadLocal||o.demo==='1',preview:!!wx.downloadLocal})
 },
 onShow(){this.refresh()},
 onUnload(){this.gone=true;this.seq++},
 onPullDownRefresh(){this.refresh().finally(()=>{if(wx.stopPullDownRefresh)wx.stopPullDownRefresh()})},
 mode(){
  this.setData({local:!this.data.local,filter:0,alarm:0,withNames:false})
  this.refresh()
 },
 role(e){
  this.setData({role:+V.field(e).i,filter:0,alarm:0,withNames:false})
  this.refresh()
 },
 filter(e){this.setData({filter:+V.field(e).i,slice:20});this.show()},
 more(){this.setData({slice:this.data.slice+20});this.show()},
 show(){
  const all=this.items||[],{filter,slice}=this.data
  this.filtered=all.filter(x=>filter===0||x.filter===filter)
  this.setData({list:this.filtered.slice(0,slice),total:all.length,count:this.filtered.length,hasDate:this.filtered.some(x=>x.due),today:all.filter(x=>x.filter===2).length,late:all.filter(x=>x.filter===1).length})
 },
 async refresh(){
  const seq=this.seq=(this.seq||0)+1
  const {role,local}=this.data,results=[],errors=new Set(),scope=[],notes=[]
  const live=()=>!this.gone&&this.seq===seq
  const add=(...tasks)=>results.push(...tasks)
  const demo=local?'1':''
  this.items=[]
  this.show()
  this.setData({date:M.day(),busy:true,error:'',scope:'',notes:'',slice:20})
  const api=(op,args={},person)=>A.api(local,role===0,{op,...args},'',person)
  const attempt=async(label,job)=>{
   if(!live())return
   try{await job()}catch(e){errors.add(label)}
  }
  const pages=async(op,args={})=>{
   let page=0,more=true,rows=[]
   while(more&&live()){
    const r=await api(op,{...args,page:page++})
    rows.push(...r.rows);more=r.more
   }
   return rows
  }
  if(role===0){
   await attempt('申报活动',async()=>{
    const events=await pages('owned')
    scope.push('申报 '+events.length+' 场')
    for(const s of events){
     let rows=[]
     if(s.stats.approved&&s.schemaVersion>=3&&(!s.progress||s.progress.closed!==s.stats.approved)){
      await attempt('项目进度',async()=>{rows=(await api('manage',{code:s.code})).rows})
     }
     add(...H.application(s,rows,local))
    }
   })
   if(!local)await attempt('本机班级',async()=>{
    const current=T.current(T.read())
    if(current&&!current.demo)for(const x of T.summary(current).teams)if(x.dueNow)add({type:'复查',title:x.title||x.name,desc:'本机班级 · '+current.name+' / '+x.name,due:x.due,order:1,url:H.url('studio',{tab:2,focus:1})})
   })
  }
  if(role===1){
   await attempt('申报记录',async()=>{
    const rows=await pages('mine')
    const cache={}
    scope.push('申报 '+rows.length+' 份')
    for(const r of rows){
     if(r.state==='returned'&&!cache[r.code])await attempt('补正时限',async()=>{cache[r.code]=(await api('join',{code:r.code})).event})
     add(...H.personal(r,cache[r.code],local))
    }
   })
   await attempt('本机草稿',async()=>{
    for(const d of A.drafts(local))add({type:'草稿',title:d.form.title||d.form.team||d.name,desc:'本机暂存 · '+d.time,due:'',order:2,url:H.url('apply',{role:'team',demo,draft:d.code,record:d.id})})
   })
  }
  if(role!==2)await attempt('课堂',async()=>{
   const code=local&&V.get('sandboxCode','')
   const rooms=local?code?[{code}]:[]:V.get('rooms',[]).filter(r=>!!r.teacher===(role===0))
   scope.push('课堂 '+Math.min(rooms.length,6)+' 个')
   if(rooms.length>6)notes.push('课堂只检查最近 6 个')
   for(const item of rooms.slice(0,6))await attempt('部分课堂',async()=>{
    const r=await R.call({op:'read',code:item.code},local?role===0?'trainer':'one':'')
    add(...H.classroom(r,local))
   })
  })
  if(role!==1)await attempt('多人评审',async()=>{
   const actor=role===2?1:0,seen=V.get('jury-seen-'+(local?'demo-'+actor:'cloud'),[])
   const rows=role===2?seen.filter(x=>!x.host):local||seen.some(x=>x.host)?await pages('jury',{action:'owned'}):[]
   const active=rows.filter(x=>!x.published)
   if(active.length>6)notes.push('联席评审只检查最近 6 场未公布记录')
   for(const r of active.slice(0,6))await attempt('部分评审',async()=>{
    const item=await api('jury',{action:'read',code:r.code},local&&actor?'jury1':'teacher')
    add(...H.jury(item,local,actor))
   })
   if(role===2){
    const all=S.readScores()
    for(const x of (local?all.demo:all.real).filter(v=>!v.done).map(S.describe))add({type:'本机评分',title:x.title,desc:x.team+' · 完成 '+x.count+' / '+x.size+' 项',order:3,due:'',url:'/pages/review/index?real='+(local?'0':'1')+'&id='+encodeURIComponent(x.id)})
    scope.push(local?'模拟评委 1 与练习课题':'本机评审与近期场次')
   }
  })
  if(!live())return
  this.items=H.sorted(results)
  this.setData({busy:false,error:errors.size?Array.from(errors).join('、')+' 暂时无法核实，列表可能不完整，请刷新重试。':'',scope:scope.join('　·　'),notes:notes.join('。')})
  this.show()
 },
 visit(e){const task=this.filtered[+V.field(e).i];if(task)wx.navigateTo({url:task.url})},
 titleMode(){this.setData({withNames:!this.data.withNames})},
 xlsx(){
  const header=['事项','课题或活动','说明','截止或复核日','状态']
  X.download((this.data.local?'演示-':'')+'我的待办-'+M.day(),[{name:'待办清单',rows:[header,...this.filtered.map(t=>[t.type,t.title,t.desc,t.due,t.dueText])]}])
 },
 setAlarm(e){this.setData({alarm:Number(V.field(e).i)})},
 async ics(){
  const withNames=this.data.withNames
  if(!await V.confirm('生成日历文件','只导出当前筛选下有日期的事项。'+(withNames?'将包含课题或活动名称，请确认可在外部日历显示。':'默认不含课题和活动名称。')+'提醒设置为「'+H.alarms[this.data.alarm]+'」。导入后不自动更新。','生成'))return
  try{
   const name='质慧圈-'+(this.data.local?'演示-':'')+'待办-'+M.day()+'.ics'
   const text=H.calendar(this.filtered,withNames,new Date(),this.data.alarm)
   if(wx.downloadLocal)return wx.downloadLocal(name,text)
   if(!wx.shareFileMessage)return V.toast('请在手机微信中导出日历')
   const filePath=wx.env.USER_DATA_PATH+'/'+name
   wx.getFileSystemManager().writeFileSync(filePath,text,'utf8')
   wx.shareFileMessage({filePath,fileName:name,fail:()=>V.toast('日历文件未分享，可导出清单')})
  }catch(e){V.toast(e.explain||'请检查本机存储空间')}
 }
})
