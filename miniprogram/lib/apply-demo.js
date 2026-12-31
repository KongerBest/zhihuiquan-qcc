// Explicitly isolated local sandbox. This adapter is never used as a fallback for an online write.
const M=require('./apply-model')
const {run}=require('./apply-service')
const KEY='zhq-apply-demo-v1'
const clone=v=>v==null?v:JSON.parse(JSON.stringify(v))
function memory(seed={}){
 let docs=clone(seed)
 const get=id=>clone(docs[id])
 const store={
  get,
  dump:()=>clone(docs),
  add(id,doc){if(docs[id])M.fail('请重新创建活动');docs[id]=clone(doc)},
  owned(user,type,offset,sz){
    return Object.values(docs).filter(x=>x.owner===user&&x.docType===type)
     .sort((a,b)=>b.created-a.created).slice(offset,offset+sz).map(clone)
  },
  many(ids){return ids.map(get).filter(Boolean)},
  async atomic(work){
   const copy=clone(docs)
   const out=await work({get:id=>clone(copy[id]),put:(id,doc)=>{copy[id]=clone(doc)},remove:id=>{delete copy[id]}})
   docs=copy
   return out
  }
 }
 return store
}
function makeId(kind){
 const chars=kind==='event'?'ABCDEFGHJKLMNPQRSTUVWXYZ23456789':'0123456789abcdef'
 let value=kind==='event'?'':'r_'
 for(let i=0;i<(kind==='event'?12:24);i++)value+=chars[Math.floor(Math.random()*chars.length)]
 return value
}
function defaultSettings(){
 return {name:'',kind:M.KINDS[0],prefix:'QCC-'+M.day().slice(0,4),end:M.day(14),fixEnd:M.day(21),targets:'',memo:''}
}
function sampleSettings(){
 return {...defaultSettings(),name:'春季 QCC 改善提案征集',prefix:'QC-01',targets:'装配一部 3\n制造二部 2\n品质部 2',memo:'每组由组长填报一次。请写清改善对象、现状数据及影响，勿填写客户名称或涉密信息。'}
}
function sampleForm(i=0){
 const sample=[
 ['星火圈','减少装配工位漏装次数','装配一部','过去四周有 18 次返工，漏装占 10 次。计划优先改进备料和装配核对过程。','林组长'],
 ['青禾圈','缩短换线首件确认时间','制造二部','近一个月 24 次换线的平均确认时间为 28 分钟，影响产线开工。','沈组长'],
 ['同心圈','降低外观复检率','品质部','希望减少复检，提升检验效率。','陈组长'],
 ['向日葵圈','研制可调式定位夹具','装配一部','小批试制时更换 4 套夹具。开发通用定位机构，适配不同尺寸。','严组长']
 ][i]
 return {...M.blankForm(),team:sample[0],title:sample[1],dept:sample[2],reason:sample[3],leader:sample[4],
  type:M.TYPES[i===3?1:0],branch:'示范车间',founded:M.day(-30),coach:'周老师',track:M.TRACKS[i%2+1],members:'方同学，收集数据\n叶同学，验证效果'}
}
async function seedData(store){
 const day0=Date.now()-86400000
 let step=0
 const call=(who,args)=>run(store,who,args,()=>day0+(++step)*600000,kind=>kind==='event'?'QCC2DEMA2826':makeId(kind))
 const {event}=await call('teacher',{op:'create',settings:sampleSettings()})
 for(let i=0;i<4;i++){
   const {record:r}=await call(i===2?'group':'sample'+i,{op:'submit',code:event.code,settingRev:1,consent:true,form:sampleForm(i)})
   if(i===1||i===2)await call('teacher',{op:i===1?'approve':'return',code:event.code,id:r.id,version:r.version,
    note:i===1?'目标范围明确，同意立项。':'请补充近四周的复检数量、总检验量和复检率，并写明统计周期。'})
 }
 return event.code
}
let queue=Promise.resolve()
function demo(input,organizer,person){
 const next=queue.then(()=>execute(input,organizer,person))
 queue=next.catch(()=>{})
 return next
}
async function execute(input,organizer,person){
 const cached=wx.getStorageSync(KEY)
 if(input.op==='file'&&input.action==='begin'){
   const used=Object.values(cached||{}).reduce((n,r)=>n+(r.files||[]).reduce((z,f)=>z+f.size,0),0)
   M.check(used+input.size<=480*1024,'本机演示的附件合计上限为 480 KB，请选择小文件或移除旧材料')
 }
 const store=memory(cached||{})
 if(!cached)await seedData(store)
 const value=await run(store,person||(organizer?'teacher':'group'),input,Date.now,makeId)
 if(!cached||!['owned','mine','join','receipt','detail','manage','export'].includes(input.op)&&!(input.op==='jury'&&input.action==='read')&&!(input.op==='file'&&input.action==='read')){
  try{wx.setStorageSync(KEY,store.dump())}catch(e){M.fail('演示空间已满，请先导出记录，并清理不再需要的本机示例')}
 }
 return value
}
async function resetDemo(){
 await queue
 const store=memory()
 await seedData(store)
 wx.setStorageSync(KEY,store.dump())
}
module.exports={demo,resetDemo,memory,seedData,defaultSettings,sampleForm,sampleSettings,makeId}
