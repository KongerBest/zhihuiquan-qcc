const C=require('../../lib/contest')
const {download}=require('../../lib/xlsx')
const {readScores,describe}=require('../../lib/scores')
Page({
 data:{mode:'list',ready:false,blocked:false,competition:null,names:[],selected:0,rows:[],policy:'',entry:null,index:-1,rule:{},estimate:null,pool:[],poolNames:[],poolIndex:0},
 onLoad(){
   try{
    this.saved=wx.getStorageSync(C.key)||{index:0,events:[C.demo()]}
    this.load()
   }catch(e){this.setData({blocked:true})}
 },
 load(){
   const {index,events}=this.saved,c=events[index],rows=C.ranked(c)
   this.setData({ready:true,mode:'list',names:events.map(e=>e.name),selected:index,competition:c,rows,policy:C.policy(c)})
   wx.pageScrollTo({scrollTop:0,duration:0})
 },
 warn(title){wx.showToast({title,icon:'none'})},
 store(next){
   try{wx.setStorageSync(C.key,next)}catch(e){this.warn('未能保存，请检查本机存储');return false}
   this.saved=next;this.load();return true
 },
 change(e){this.store({...this.saved,index:Number(e.detail.value)})},
 create(){this.setData({mode:'create',rule:{name:'',judges:'5',weight:'60',trim:false}});wx.pageScrollTo({scrollTop:0,duration:0})},
 changeRule(e){this.setData({rule:{...this.data.rule,[e.currentTarget.dataset.k]:e.detail.value}})},
 trim(e){this.setData({rule:{...this.data.rule,trim:e.currentTarget.dataset.k==='on'}})},
 start(){
   const r=this.data.rule,error=C.checkRules(r)
   if(error)return this.warn(error)
   if(this.saved.events.some(c=>c.name===r.name.trim()))return this.warn('请换一个场次名称')
   const event={id:String(Date.now()),name:r.name.trim(),weight:Number(r.weight),judges:Number(r.judges),trim:r.trim,entries:[],demo:false}
   this.store({index:0,events:[event,...this.saved.events]})
 },
 back(){this.load()},
 edit(e){
   const {competition:c}=this.data
   const index=e.currentTarget.dataset.i===undefined?-1:Number(e.currentTarget.dataset.i)
   const entry=index>=0?c.entries[index]:C.blank(c.judges)
   // Copy names only. Do not turn a single judge's score into the panel result.
   let pool=[]
   try{pool=readScores()[c.demo?'demo':'real'].map(describe).filter(p=>p.team&&p.title)}catch(e){}
   const poolNames=['从评审记录带入圈名与课题',...pool.map(p=>p.team+' · '+p.title)]
   this.setData({entry:{...entry,scores:entry.scores.slice()},mode:'edit',index,pool,poolNames,poolIndex:0,estimate:C.compute(c,entry)})
   wx.pageScrollTo({scrollTop:0,duration:0})
 },
 take(e){
   const i=Number(e.detail.value),p=this.data.pool[i-1]
   if(p)this.setData({poolIndex:i,entry:{...this.data.entry,team:p.team,title:p.title}})
 },
 input(e){
   const {k,i}=e.currentTarget.dataset
   const entry={...this.data.entry}
   if(k==='judge'){
     entry.scores=entry.scores.slice()
     entry.scores[i]=e.detail.value
   }else entry[k]=e.detail.value
   this.setData({entry,estimate:C.compute(this.data.competition,entry)})
 },
 saveEntries(entries){
   const {events,index}=this.saved
   const next=events.slice()
   next[index]={...next[index],entries}
   return this.store({index,events:next})
 },
 save(){
   const {entry,index,competition}=this.data
   const row={...entry,title:entry.title.trim(),team:entry.team.trim()}
   if(!row.team||!row.title)return this.warn('请填写圈名和课题')
   const result=C.compute(competition,row)
   if(result.error)return this.warn(result.error)
   const entries=competition.entries.slice()
   if(entries.some((g,i)=>i!==index&&g.team===row.team&&g.title===row.title))return this.warn('此组课题已录入，请在原记录上修改')
   if(index===-1)entries.push(row);else entries[index]=row
   if(this.saveEntries(entries))this.warn('已保存并重新排名')
 },
 removeEntry(){
   const {competition,index}=this.data
   wx.showModal({title:'删除这条成绩？',content:'将从当前场次移除并重新排名。',success:e=>{
    if(e.confirm)this.saveEntries(competition.entries.filter((r,i)=>i!==index))
   }})
 },
 remove(){
   const {events,index}=this.saved
   if(events[index].demo)return
   wx.showModal({title:'删除当前场次？',content:'将删除「'+events[index].name+'」全部成绩，不能恢复。',confirmText:'删除',confirmColor:'#ac3729',success:r=>{
    if(r.confirm)this.store({index:0,events:events.filter((v,i)=>i!==index)})
   }})
 },
 copy(){wx.setClipboardData({data:C.summary(this.data.competition)})},
 excel(){const c=this.data.competition;download(c.demo?'模拟排名':'发表排名',C.sheets(c))}
})
