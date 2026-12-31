const M=require('./apply-model')
function registration(s,r,privateFields=false,demo=false){
 const f=r.form,persons=M.people(f),ext=s.kind===M.KINDS[1]
 const val=(data,span=3)=>[data||'—',span,6],lab=(data,span=1)=>[data,span,5],title=name=>[36,[(demo?'示例  ·  ':'')+name,8,4]]
 const row=(name,x,label,y)=>[27,lab(name),val(x),lab(label),val(y)]
 const whole=(name,x,h=30)=>[h,lab(name),val(x,7)]
 const band=name=>[28,['  '+name,8,8]]
 const footer=[24,['质慧圈   /   申报资料整理稿　　　'+M.dateTime(r.updated)+' 更新　　'+(privateFields?'含联络信息，请妥善保管':'未包含电话和工号'),8,5]]
 const sheets=[]
 const head=()=>[title(ext?'供应商 QCC 项目申报表':'QC 小组课题申报表'),whole('活动',s.name),
  row('小组',f.team,'状态',M.STATES[r.state]+'  '+(r.serial||'')),
  row(ext?'公司':'一级部门',f.dept,ext?'部门':'二级部门',f.branch),
  row('成立日期',f.founded,'人数',persons.length+' 人'),
  row('组长',f.leader,'辅导员',f.coach),
  row('负责人',f.manager,'类型',f.type+'  /  '+f.track)]
 const rows=head()
 if(privateFields)rows.push(row('组长工号',f.staffNo,'电话',f.phone))
 if(ext)rows.push(row('组长职务',f.position,'QC 培训',f.trained))
 if(f.slogan)rows.push(whole('口号',f.slogan))
 rows.push(band('01   /   课题与背景'),whole('课题名称',f.title,38))
 const split=(text,cap)=>{
   const chunks=[]
   let line='',n=0
   for(const ch of text){
    const w=ch==='\n'?68:ch.charCodeAt(0)>127?2:1
    if(n+w>cap&&line){chunks.push(line);line='';n=0}
    line+=ch;n+=w
   }
   if(line)chunks.push(line)
   return chunks
 }
 const reasons=split(f.reason,620)
 rows.push(whole('选题理由',reasons[0]+(reasons.length>1?'（续页）':''),76))
 const notes=split(r.trail[r.trail.length-1].note||'—',300)
 rows.push(whole('审核意见',notes[0]+(notes.length>1?'（续页）':''),43))
 const coverRows=persons.length<=6&&reasons.length===1&&notes.length===1&&f.reason.length<=190&&!ext
 const header=[26,lab('序号'),lab('姓名',2),lab('组内分工',privateFields?3:5)]
 if(privateFields)header.push(lab('工号',2))
 const memberRows=persons.map((p,i)=>{
  const line=[27,[String(i+1),1,7],val(p.name,2),val(p.role,privateFields?3:5)]
  if(privateFields)line.push(val(p.staff,2))
  return line
 })
 if(coverRows)rows.push(band('02   /   小组成员'),header,...memberRows)
 else rows.push(whole('成员名单','详见本文件的成员分工页。'))
 rows.push(band('签字留档   /   按实际需要填写'),[25,lab('组长',2),lab('部门负责人',2),lab('辅导员',2),lab(ext?'公司负责人':'活动负责人',2)],
  [50,['',2,6],['',2,6],['',2,6],['',2,6]],footer)
 sheets.push({name:'申报登记',rows,print:true})
 let j=0
 while(reasons.length>1||notes.length>1){
   const add=[title('课题说明 · 续页 '+(++j)),whole('小组',f.team),whole('课题',f.title)]
   if(reasons.length>1)add.push(whole('选题理由',reasons.splice(1,1)[0]))
   if(notes.length>1)add.push(whole('审核意见',notes.splice(1,1)[0]))
   sheets.push({name:'说明续页'+j,print:true,rows:add.concat([footer])})
 }
 if(!coverRows)for(let i=0;i<persons.length;i+=14){
   const n=i/14+1
   sheets.push({name:'成员分工'+n,print:true,rows:[title('成员分工 · '+n),whole('小组',f.team),whole('课题',f.title),header,...memberRows.slice(i,i+14),footer]})
 }
 return sheets
}
module.exports={registration}
