// Paste from a worksheet or a TSV export. Quoted cells may contain newlines.
const M=require('./apply-model')
const column={dept:'一级部门',branch:'二级部门',team:'小组名称',founded:'成立日期',leader:'组长',title:'课题名称',type:'课题类型',track:'赛道',reason:'选题理由',coach:'辅导员',manager:'部门负责人',slogan:'口号',members:'组员分工',staffNo:'组长工号',phone:'联系电话',position:'组长职务',trained:'QC 培训'}
const required=['dept','team','founded','leader','title','type','reason']
const alias={组长姓名:'leader',公司名称:'dept',公司:'dept',所属部门:'dept',单位:'dept',部门名称:'dept',小组:'team',圈组:'team',圈名:'team',主题:'title',课题:'title',改善课题:'title',类型:'type',选题原因:'reason',组建日期:'founded',建组时间:'founded',参赛赛道:'track',成员分工:'members',组员名单:'members',联系方式:'phone'}
const key=x=>String(x).trim().replace(/\s+/g,'')
function parseRows(value){
 M.check(typeof value==='string'&&value.length<150000,'请粘贴最多 100 组的表格')
 const input=value.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n')
 const sep=input.split('\n')[0].includes('\t')?'\t':','
 let quote=false,s='',row=[],rows=[]
 for(let i=0;i<input.length;i++){
  const c=input[i]
  if(c==='"'&&(quote||!s)){
   if(quote&&input[i+1]==='"'){s+='"';i++}else quote=!quote
  }else if(!quote&&(c===sep||c==='\n')){
   row.push(s.trim());s=''
   if(c==='\n'){if(row.some(Boolean))rows.push(row);row=[]}
  }else s+=c
 }
 M.check(!quote,'单元格引号不配对')
 row.push(s.trim())
 if(row.some(Boolean))rows.push(row)
 return rows
}
function date(v){
 const m=/^(\d{4})[-/.年](\d{1,2})[-/.月](\d{1,2})日?$/.exec(v)
 return m?m[1]+'-'+m[2].padStart(2,'0')+'-'+m[3].padStart(2,'0'):v
}
function checkRows(text,s,prior=[]){
 const rows=parseRows(text)
 M.check(rows.length>=2&&rows.length<=101,'请连同表头一起粘贴，每次 1 至 100 组')
 const labels=rows.shift().map(key)
 const map=Object.assign(Object.create(null),alias)
 for(const k of Object.keys(column))map[key(column[k])]=k
 map['部门']=labels.includes('公司名称')||labels.includes('一级部门')?'branch':'dept'
 const names=labels.map(x=>map[x]||'')
 const missing=required.filter(k=>!names.includes(k)).map(k=>column[k])
 M.check(!missing.length,'缺少列　'+missing.join('、'))
 M.check(new Set(names.filter(Boolean)).size===names.filter(Boolean).length,'表头有重复列')
 const used=prior.slice(),unknown=labels.filter((v,i)=>v&&!names[i])
 const out=rows.map((cells,i)=>{
  const x=M.blankForm()
  names.forEach((k,n)=>{if(k)x[k]=cells[n]||''})
  x.founded=date(x.founded)
  x.members=x.members.replace(/[；;]/g,'\n')
  x.track=x.track||M.TRACKS[0]
  let error=''
  try{
   M.check(cells.length<=names.length,'列数超过表头，请检查引号或分隔符')
   M.formFields(x,s,0,Date.now())
   const same=v=>M.nameKey(v.dept)===M.nameKey(x.dept)&&(M.nameKey(v.team)===M.nameKey(x.team)||M.nameKey(v.title)===M.nameKey(x.title))
   M.check(!used.some(same),'本部门的小组名或课题已存在')
   used.push(x)
  }catch(e){error=e.explain||'本行信息不完整'}
  return {row:i+2,form:x,error}
 })
 return {rows:out,errors:out.filter(r=>r.error).length,unknown}
}
function template(external=false){
 const keys=Object.keys(column)
 return [{name:'申报代录',rows:[keys.map(k=>external&&k==='dept'?'公司名称':external&&k==='branch'?'部门':column[k])]},
  {name:'填写说明',rows:[['栏目','要求'],['必填',required.map(k=>column[k]).join('、')],['成立日期','如 2025-03-16，不能晚于今天'],['课题类型',M.TYPES.join(' 或 ')],['赛道',M.TRACKS.join('、')],['组员分工','姓名，分工，工号。多人用中文分号隔开，不重复组长。'],['使用','在第一个工作表录入，连同表头整段复制到工作台。仅代录已经获准的资料。']]}]
}
module.exports={column,required,parseRows,checkRows,template}
