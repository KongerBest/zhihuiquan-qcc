const P=require('../../lib/ppt'),F=require('../../lib/firm'),V=require('../../lib/v2')
Page({
 data:{sections:P.sections,step:0,form:{},labels:[],projects:[],selected:0,example:false,error:'',missing:'',delta:'',draft:false},
 onLoad(o){
  const projects=F.projects(F.read())
  this.setData({projects:projects.map(p=>p.id),labels:['选择要带入的项目',...projects.map(p=>p.team+' · '+p.title)],selected:0,draft:!!V.get('ppt',null)})
  this.replace(o.project?P.fromProject(o.project):V.get('ppt',P.fromProject('')),false)
 },
 replace(form,example){this.setData({form,example,step:0});this.preview();V.scroll()},
 preview(){
  try{const {v,missing}=P.values(this.data.form);this.setData({missing:missing.join('、'),delta:v.delta,error:''})}
  catch(e){this.setData({delta:'',missing:'',error:this.data.form.title?e.message:''})}
 },
 input(e){this.setData({form:{...this.data.form,[V.field(e).k]:e.detail.value}});this.preview()},
 step(e){this.setData({step:Number(V.field(e).i)})},
 async select(e){
  if(!Number(e.detail.value))return
  if(!await V.confirm('导入圈组记录','将替换表单。每段带入前 84 字，导出前请核对原始记录。'))return
  const selected=Number(e.detail.value)
  this.setData({selected:0});this.replace(P.fromProject(this.data.projects[selected-1]),false)
 },
 async example(){if(await V.confirm('查看模拟示例','当前表单将替换为虚构的换型案例。'))this.replace({...P.sample},true)},
 async clear(){if(await V.confirm('清空表单','不会删除已保存的草稿。'))this.replace(P.fromProject(''),false)},
 restore(){this.replace(V.get('ppt',{}),false)},
 save(){if(V.put('ppt',this.data.form)){this.setData({draft:true});V.toast('已保存本机草稿')}},
 async exportPpt(){
  this.preview()
  const {form,missing,error}=this.data
  if(error||!form.title)return V.toast(error||'请填写课题名称')
  if(missing&&!await V.confirm('导出未完成的报告','缺少的内容会标为“待填写”。'))return
  try{V.exportFile(form.title,P.render(form),'pptx')}catch(e){this.setData({error:e.message||'文件生成失败，请检查存储空间'})}
 }
})
