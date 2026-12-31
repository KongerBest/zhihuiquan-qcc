const F=require('../../lib/firm'),V=require('../../lib/v2'),T=require('../../lib/training'),C=require('../../lib/catalog'),X=require('../../lib/xlsx')
const names={staff:'员工',track:'项目',benefits:'效益',reports:'报表',caseManage:'案例'}
Page({
 data:{id:'',name:'',label:'',query:'',mode:'list',d:null,rows:[],form:{},fields:[],projects:[],labels:[],batch:'',groupName:'',groups:'1',stages:F.stages,error:'',limit:25},
 onLoad({id}){
  const name=C.catalog[id].name;wx.setNavigationBarTitle({title:name})
  this.setData({id,name,label:names[id]})
 },
 onShow(){this.reload()},
 visit:V.visit,
 reload(){
  try{
   const {id,query}=this.data,db=F.read(),d=F.dashboard(db,query)
   this.db=db;this.d=d
   const projects=F.projects(db)
   const rows=(d[id]||[]).slice(0,this.data.limit).map(x=>({...x,log:undefined}))
   this.setData({rows:rows.map(({log,...x})=>x),total:(d[id]||[]).length,d:{stats:d.stats,rank:d.rank,training:d.training,depts:d.depts},projects:projects.map(p=>p.id),labels:projects.map(p=>p.team+' · '+p.title)})
  }catch(e){this.setData({error:e.message||'无法读取本机数据'})}
 },
 more(){this.setData({limit:this.data.limit+25});this.reload()},
 change(e){const k=V.field(e).k;this.setData({[k]:e.detail.value});if(k==='query')this.reload()},
 edit(e){
  const {id}=this.data,key=V.field(e).key
  const x=key?this.d[id].find(v=>v.id===key):{stage:F.stages[0],from:T.day(),to:T.day(),due:T.day(),cost:'0',allow:false}
  const {log,...form}=x
  this.setData({form,mode:'edit',fields:F.specs[id].map(([k,label,type])=>({k,label,type:type||'short'})),error:'',si:F.stages.indexOf(x.stage),pi:this.data.projects.indexOf(x.project)})
  V.scroll()
 },
 input(e){
  const {k}=V.field(e),v=e.detail.value,form={...this.data.form}
  if(k==='project'){
   const p=F.projects(this.db).find(x=>x.id===this.data.projects[Number(v)])
   Object.assign(form,{project:p.id,title:p.title,dept:p.dept,team:p.team})
   this.setData({pi:Number(v)})
  }else if(k==='stage'){form.stage=F.stages[Number(v)];this.setData({si:Number(v)})}
  else form[k]=v
  this.setData({form})
 },
 allow(){this.setData({form:{...this.data.form,allow:!this.data.form.allow}})},
 back(){this.setData({mode:'list',error:'',batch:'',query:'',form:{}});this.reload();V.scroll()},
 save(){
  try{
   const next=F.read()
   F.append(next,this.data.id,this.data.form)
   if(F.write(next)){this.back();V.toast('已保存到本机')}
  }catch(e){this.setData({error:e.message})}
 },
 async remove(){
  const {form,id}=this.data,db=F.read()
  if(id==='track'&&db.benefits.some(v=>v.project===form.id))return this.setData({error:'项目已有收益明细，请先处理关联记录'})
  if(!await V.confirm('移除本机记录',form.source?'仅移除台账修改，讲师班级里的原记录仍保留。':'确定移除该条记录？','移除'))return
  db[id]=db[id].filter(x=>x.id!==form.id)
  if(F.write(db))this.back()
 },
 batch(){this.setData({mode:'batch',error:''});V.scroll()},
 paste(){try{if(F.write(F.addBatch(F.read(),this.data.batch)))this.back()}catch(e){this.setData({error:e.message})}},
 setup(){this.setData({mode:'class',error:''});V.scroll()},
 create(){
  try{
   const state=T.read(),c=T.createClass(this.data.groupName,this.d.staff.map(s=>s.title+(s.number?'（'+s.number+'）':'')).join('\n'),this.data.groups)
   if(state.classes.some(x=>x.name===c.name))throw Error('已有同名班级')
   state.classes.unshift(c);state.active=c.id;wx.setStorageSync(T.key,state)
   this.back();C.go('classes')
  }catch(e){this.setData({error:e.message})}
 },
 ppt(e){wx.navigateTo({url:'/pages/ppt/index?project='+V.field(e).key})},
 excel(){X.download(this.data.name,F.sheets(this.d,this.data.id))}
})
