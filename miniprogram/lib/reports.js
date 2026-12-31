// Aggregate from active rows each time. No phone numbers, names, form text, codes,
// filenames, group names, comments or individual marks are needed by this report.
const M=require('./apply-model')
const count=()=>({total:0,goal:0,short:0,met:0,persons:0,approved:0,pending:0,returned:0,revised:0,doing:0,submitted:0,revise:0,ready:0,closed:0,late:0,next:0})
const rate=(v,total)=>total?Math.round(v*1000/total)/10:null
const percent=(v,total)=>total?rate(v,total)+'%':'未设置'
function summary(sources,today=M.day(),snapshot=false){
 const all=count(),units=new Map(),tracks=new Map(),types=new Map(),events=[]
 const end=M.day(7,Date.parse(today))
 const periods=Array.from({length:14},(_,i)=>({day:M.day(i-13,Date.parse(today)),n:0}))
 const group=(map,key,label)=>{if(!map.has(key))map.set(key,{...count(),label});return map.get(key)}
 const roll=(into,from)=>{for(const k of Object.keys(all))into[k]+=from[k]}
 for(const {event:s,rows} of sources){
  const e={...count(),label:s.name,end:s.end||'',fixEnd:s.fixEnd||'',status:s.status||''}
  const company=s.kind===M.KINDS[1]||s.unit==='公司名称'
  const byUnit=name=>group(units,(company?'V':'D')+name,(company?'供应商 · ':'')+name)
  // A surplus in one event or department cannot cancel another one's missing teams.
  for(const unit of M.summary(s,rows).units){
   if(!unit.goal)continue
   for(const b of [e,byUnit(unit.dept)]){
    b.goal+=unit.goal;b.short+=unit.short;b.met+=unit.goal-unit.short
   }
  }
  for(const r of rows){
   if(r.state==='withdrawn')continue
   const f=r.form||r,unit=byUnit(f.dept)
   const when=typeof r.created==='number'?M.day(0,r.created):String(r.created||'').slice(0,10)
   const period=periods.find(x=>x.day===when)
   if(period)period.n++
   const type=f.type||'未填写',track=f.track||'未填写'
   for(const b of [e,unit,group(tracks,track,track),group(types,type,type)]){
    b.total++;b.persons+=Number(r.size)||0;b[r.state]++
    if(Number(r.round)>1)b.revised++
    if(!snapshot&&r.state==='approved'){
     const state=r.flowState||'doing'
     b[state]++
     if(r.due&&state!=='closed'){
      if(r.due<today)b.late++
      else if(r.due<=end)b.next++
     }
    }
   }
  }
  events.push(e)
  roll(all,e)
 }
 const ranked=m=>Array.from(m.values()).sort((a,b)=>b.short-a.short||b.late-a.late||b.total-a.total||a.label.localeCompare(b.label))
 return {all,events,units:ranked(units),tracks:ranked(tracks),types:ranked(types),periods,today,snapshot}
}
function highlights(d){
 const t=d.all,notes=[]
 if(t.short)notes.push('按各场活动和单位分别核算，还差 '+t.short+' 组。')
 if(t.pending||t.returned)notes.push('待审核 '+t.pending+' 组，待小组补正 '+t.returned+' 组。')
 if(!d.snapshot){
  if(t.late||t.next)notes.push('已逾期 '+t.late+' 组，今天至未来 7 天需复核 '+t.next+' 组。')
  if(t.submitted||t.ready)notes.push('有 '+t.submitted+' 组待辅导，'+t.ready+' 组待结题。')
 }
 return notes
}
function brief(d){
 const a=d.all
 return ['【QCC 申报进度】'+(d.snapshot?'导出台账快照':'截至 '+d.today),
  d.events.length===1?d.events[0].label:d.events.length+' 场活动汇总',
  '实报 '+a.total+' 组，共 '+a.persons+' 人次。'+(a.goal?'目标 '+a.goal+' 组，按单位达成 '+percent(a.met,a.goal)+'。':''),
  '已立项 '+a.approved+' 组。'+(d.snapshot?'':'其中已结题 '+a.closed+' 组。'),
  ...highlights(d)].filter(Boolean).join('\n')
}
function sheets(d){
 const base=['实报组数','参与人次','待审核','待修改','已立项','有重交记录']
 const plan=['目标组数','有效达成','缺口','达成率']
 const flow=d.snapshot?[]:['准备中','待辅导','复核退回','待结题','已结题','逾期未结','七天内复核（含今天）']
 const row=(x,hasPlan)=>[x.label,...(hasPlan?[x.goal||'未设',x.goal?x.met:'—',x.short,percent(x.met,x.goal)]:[]),x.total,x.persons,x.pending,x.returned,x.approved,x.revised,...(d.snapshot?[]:[x.doing,x.submitted,x.revise,x.ready,x.closed,x.late,x.next])]
 const group=(name,label,rows,hasPlan)=>({name,rows:[[label,...(hasPlan?plan:[]),...base,...flow],...rows.map(x=>row(x,hasPlan)),row({...d.all,label:'合计'},hasPlan)]})
 return [
  group('活动汇总','活动名称',d.events,true),group('单位汇总','单位名称',d.units,true),group('赛道分布','赛道',d.tracks,false),group('类型分布','课题类型',d.types,false),
  {name:'近14天首次提交',rows:[['日期','首次提交组数（现仍有效）'],...d.periods.map(x=>[x.day,x.n])]},
  {name:'统计说明',rows:[['项目','说明'],['数据来源',d.snapshot?'微信文件快照，按文件内容统计，不代表当前实时数据':'电脑工作区，统计日 '+d.today],
   ['人数与组数','实报不包含已撤回。同一成员参加不同课题分别计人次。'],
   ['目标达成','各活动按单位分别计算，超额和无目标申报不抵扣其他缺口，未设置目标不计算百分比。'],
   ['重交记录','按申报轮次大于 1 统计，包含撤回后的重新提交。'],
   ['首次提交','只计现仍有效的申报，以第一次提交日计入最近 14 天。'],
   ['进度',d.snapshot?'微信申报快照不含项目辅导进度。':'复核逾期按未结题项目的复核日早于统计日计算，七天内指今天到七天后（含）。']] }
 ]
}
module.exports={summary,brief,highlights,sheets,rate,percent}
