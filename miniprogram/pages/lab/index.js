const L=require('../../lib/qc-lab'),V=require('../../lib/v2'),X=require('../../lib/xlsx')
Page({
 data:{id:'',name:'',help:'',guide:'',fields:[],form:{},output:null,error:'',sample:true,history:[],limit:16},
 onLoad({id}){
   if(!L.methods[id])return
   const name=require('../../lib/catalog').catalog[id].name,s=L.methods[id],history=V.get('lab-'+id,[])
   wx.setNavigationBarTitle({title:name})
   this.setData({id,name,kicker:s[0],help:s[1],guide:s[2],history})
   this.replace(history[0]||L.preset(id),!history.length)
 },
 replace(v,sample){
   const {raw,title,args}=v
   this.setData({form:{raw,title,args},sample,fields:L.methods[this.data.id].slice(5).map((f,i)=>({label:f[0],value:args[i]}))})
   this.calculate()
 },
 sample(){this.replace(L.preset(this.data.id),true);V.scroll()},
 clear(){this.setData({form:{...this.data.form,title:'',raw:''},sample:false,output:null,error:''})},
 edit(e){
   const {k,i}=V.field(e),value=e.detail.value,form={...this.data.form}
   if(k==='arg'){form.args=form.args.slice();form.args[+i]=value;const fields=this.data.fields.slice();fields[i]={...fields[i],value};this.setData({fields})}
   else form[k]=value
   this.setData({form,error:'',sample:false,...(k==='title'?{}:{output:null})})
 },
 calculate(){
   try{const output=L.analyze(this.data.id,this.data.form);this.setData({output,error:'',limit:16,visible:output.items.slice(0,16)})}
   catch(e){this.setData({error:e.message||'请核对输入',output:null})}
 },
 bump(e){
   const {i,n}=V.field(e),{form,output}=this.data
   const raw=output.rows.map(([k,v],j)=>k+'\t'+Math.max(0,v+(+i===j?+n:0))).join('\n')
   const limit=this.data.limit
   this.setData({form:{...form,raw},sample:false})
   this.calculate();if(limit>16)this.expand(limit)
 },
 expand(n){const limit=typeof n==='number'?n:this.data.limit+32;this.setData({limit,visible:this.data.output.items.slice(0,limit)})},
 save(){
   const {form,history,id}=this.data
   if(!form.title.trim())return V.toast('请填写记录名称')
   const list=[{...form,when:V.time()},...history].slice(0,12)
   if(V.put('lab-'+id,list)){this.setData({history:list,sample:false});V.toast('已保存到本机')}
 },
 restore(e){this.replace(this.data.history[V.field(e).i],false);V.scroll()},
 async remove(e){const i=V.field(e).i,id=this.data.id;if(!await V.confirm('删除本机记录',this.data.history[i].title))return
 const list=this.data.history.filter((_,n)=>+i!==n);if(V.put('lab-'+id,list))this.setData({history:list})},
 excel(){
   const {form:f,output:o,name,fields}=this.data
   X.download(name,[{name:'结果',rows:[[name,f.title],...o.summary,[o.note],o.heads,...o.rows]},{name:'原始输入',rows:[...fields.map(s=>[s.label,s.value]),[this.data.guide],...f.raw.split('\n').map(s=>[s])]}])
 }
})
