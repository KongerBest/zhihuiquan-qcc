const {list,visit,shortcuts,go}=require('../../lib/catalog')
const {readScores,describe}=require('../../lib/scores')
const T=require('../../lib/training')
const V=require('../../lib/v2')
const {pairFor,pathFor}=require('../../lib/role-guides')
const views=[
 {name:'讲师',title:'QCC 课题申报',desc:'在线填报 · 审核立项 · 项目辅导',art:'apply',one:'申报管理',to:'apply',two:'我要填报',next:'applyTeam',short:shortcuts},
 {name:'小组',title:'我的 QCC 课题',desc:'提交申报 · 补充材料 · 跟进进度',art:'circle',one:'我的申报',to:'applyTeam',two:'学员签到',next:'sign',short:['classroom','circle','report','defense','daily','case','tools','all']},
 {name:'评委',title:'QCC 现场评审',desc:'独立评分 · 复核意见 · 汇总排名',art:'trophy',one:'加入评审',to:'judgeJoin',two:'主持评审',next:'jury',short:['judge','calc','report','defense','case','daily','tools','all']}
]
Page({
 data:{
   walked:false,role:0,guides:pairFor(0),views,hero:views[0],todo:0,offline:false,top:48,height:32,right:104, shortcuts:list(shortcuts),inbox:{},followup:0,
   courses:list(['qcc','qc','lean']), current:null, real:false, ready:false
 },
 onLoad(){
   const role=V.get('home-role',0)
   this.choose(+role===1||+role===2?+role:0)
   this.setData({offline:!!wx.downloadLocal})
   const rect=wx.getMenuButtonBoundingClientRect()
   if(rect && rect.height>0 && rect.top>0){
     this.setData({top:rect.top,height:rect.height,right:wx.getWindowInfo().windowWidth-rect.left+12})
   }
 },
 choose(role){
   const hero=views[role]
   this.setData({role,hero,guides:pairFor(role),shortcuts:list(hero.short)})
   this.tally()
 },
 changeRole(e){const n=+V.field(e).i;V.put('home-role',n);this.choose(n)},
 tally(){
   const {role,inbox:a,followup,real,count,done}=this.data
   const todo=role===0?(a.pending||0)+(a.coaching||0)+followup:role===1?(a.returned||0)+(a.rework||0)+(a.saved||0):real?count-done:0
   this.setData({todo:todo||0})
 },
 guide(e){
   const key=V.field(e).topic
   if(this.data.guides.some(g=>g.key===key))wx.navigateTo({url:pathFor(key)})
 },
 agenda(){wx.navigateTo({url:'/pages/agenda/index?role='+this.data.role})},
 onShow(){
   this.setData({walked:!!V.get('walked',false)})
   const tick=this.ticket=(this.ticket||0)+1
   if(!wx.downloadLocal)require('../../lib/apply').inbox().then(inbox=>{
     if(this.ticket===tick){this.setData({inbox});this.tally()}
   }).catch(()=>{if(this.ticket===tick){this.setData({inbox:{}});this.tally()}})
   try{
     const c=T.current(T.read())
     this.setData({className:c.name,followup:c.demo?0:T.summary(c).due})
   }catch(e){this.setData({followup:0})}
   try{
     const all=readScores(),real=all.real.length>0,rows=(real?all.real:all.demo).map(describe)
     const current=rows.find(x=>!x.done&&x.count>0)||rows.find(x=>!x.done)||null
     this.setData({real,current,ready:true,count:rows.length,done:rows.filter(x=>x.done).length})
   }catch(err){this.setData({ready:false})}
   this.tally()
 },
 onHide(){this.ticket++},
 visit,
 resume(){
   const {current,real}=this.data
   if(!current)return go(this.data.count?'summary':'create')
   wx.navigateTo({url:'/pages/review/index?real='+(real?'1':'0')+'&id='+encodeURIComponent(current.id)})
 }
})
