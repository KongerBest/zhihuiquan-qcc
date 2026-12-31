// Data-only interchange. An Excel snapshot grants no access to a live event.
const M=require('./apply-model')
const {check,fail}=M
const MAX=16384
const TYPE='ZHQ_REVIEW_1'
const text=v=>String(v==null?'':v).trim()
const valid=r=>r&&typeof r.id==='string'&&/^r_[a-f0-9]{24}$/.test(r.id)&&Number.isSafeInteger(r.version)&&r.version>0
function table(rows,required,max){
 check(Array.isArray(rows)&&rows.length>1&&rows.length<=max+1,'台账为空或行数超限，请重新导出')
 const keys=rows[0].map(text)
 check(keys.length<=48&&new Set(keys).size===keys.length&&required.every(x=>keys.includes(x)),'表头不符合质慧圈申报台账格式，请用直接导出的工作簿')
 const read=(r,k)=>text(r[keys.indexOf(k)])
 return {keys,read,rows:rows.slice(1).filter(row=>row.some(text))}
}
function snapshot(reg,progress){
 const unit=reg[0]&&reg[0].includes('公司名称')?'公司名称':'一级部门'
 const t=table(reg,[unit,'小组名称','组长','人数','课题名称','状态','类型','赛道','选题理由','最后更新','申报轮次','最近意见','申报活动'],1000)
 const d=table(progress,[unit,'应报组数','实报组数','待审核','待修改','已立项'],1101)
 const modern=t.keys.includes('申报标识')
 check(modern===t.keys.includes('记录版本'),'缺少申报标识或版本，请重新导出')
 const names=new Set(),ids=new Set()
 const rows=t.rows.map((line,i)=>{
  const val=k=>t.read(line,k)
  const name=val('申报活动'),state=Object.keys(M.STATES).find(k=>M.STATES[k]===val('状态'))
  names.add(name)
  const r={index:i,dept:val(unit),team:val('小组名称'),title:val('课题名称'),size:Number(val('人数')),leader:val('组长'),reason:val('选题理由'),state,type:val('类型'),track:val('赛道'),created:val('首次提交'),updated:val('最后更新'),round:val('申报轮次'),note:val('最近意见'),serial:val('QCC 编号')}
  check(name&&state&&r.team&&r.title&&r.dept&&Number.isInteger(r.size)&&r.size>0&&r.size<=100&&Object.values(r).every(v=>typeof v!=='string'||v.length<=3000),'第 '+(i+2)+' 行信息不完整或异常')
  if(modern){
   r.id=val('申报标识');r.version=Number(val('记录版本'))
   check(valid(r)&&!ids.has(r.id),'第 '+(i+2)+' 行标识重复或版本不完整，请重新导出')
   ids.add(r.id)
  }
  return r
 })
 check(names.size===1,'请使用同一场活动的完整台账')
 const summary=d.rows[d.rows.length-1]
 check(summary&&d.read(summary,unit)==='合计','请保留部门进度的合计行')
 const targets=d.rows.slice(0,-1).map(line=>{
  const dept=d.read(line,unit),raw=d.read(line,'应报组数'),goal=raw==='未设'?0:Number(raw)
  check(dept&&raw&&Number.isSafeInteger(goal)&&goal>=0&&goal<=9999,'部门进度格式有误')
  return {dept,goal}
 })
 check(new Set(targets.map(t=>t.dept)).size===targets.length,'部门进度存在重复单位')
 const {stat,units}=M.summary({targets},rows)
 const fields=(o,n)=>['实报组数','待审核','待修改','已立项'].every((k,i)=>d.read(n,k)!==''&&Number(d.read(n,k))===[o.count===undefined?o.total:o.count,o.pending,o.returned,o.approved][i])
 check(units.length===targets.length&&fields(stat,summary)&&units.every(u=>fields(u,d.rows.find(row=>d.read(row,unit)===u.dept))),'申报台账和部门进度数目不一致，请重新导出')
 return {name:[...names][0],unit,rows,stat,units,modern}
}
function clean(approve,note,entries){
 check(typeof approve==='boolean'&&typeof note==='string','请核对建议类型及审核意见')
 check(Array.isArray(entries)&&entries.length>0&&entries.length<=10&&entries.every(valid)&&new Set(entries.map(e=>e.id)).size===entries.length,'请选择 1 至 10 组不同的待审申报')
 return {type:TYPE,approve,note:M.clean(note,'审核意见',500,!approve,true),entries:entries.map(({id,version})=>({id,version}))}
}
function proposal(rows,approve,note){
 check(rows.every(r=>r.state==='pending'),'只能为待审核的小组生成建议')
 return JSON.stringify(clean(approve,note,rows))
}
function validate(raw,current){
 check(typeof raw==='string'&&raw.length<=MAX,'建议文件过大，请重新导出')
 let obj
 try{obj=JSON.parse(raw.replace(/^\uFEFF/,''))}catch(e){fail('无法解析建议文件，请使用电脑端下载的原文件')}
 check(obj&&obj.type===TYPE,'请选择质慧圈电脑端生成的审核建议')
 const data=clean(obj.approve,obj.note,obj.entries)
 const rows=data.entries.map(e=>{
  const r=current.find(row=>row.id===e.id)
  check(r,'未在本场找到对应的小组，请核对活动与文件')
  check(r.version===e.version&&r.state==='pending','小组已更新或已审核，请重新导出后核对')
  return r
 })
 return {...data,rows}
}
module.exports={MAX,snapshot,proposal,validate}
