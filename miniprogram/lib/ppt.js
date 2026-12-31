const X=require('./xlsx'),F=require('./firm'),T=require('./training')
const sections=[
 ['课题信息',[['title','课题名称',40],['team','圈组或部门',32],['date','发表日期',24]]],
 ['现状与目标',[['why','选题理由'],['sample','调查周期、样本和取数口径'],['metric','指标与单位，如换型时间（分钟）',32],['before','改善前',12],['target','目标值',12],['basis','目标依据']]],
 ['验证与实施',[['cause','原因分析'],['proof','要因确认记录'],['action','对策及实施经过'],['owner','责任人与进度']]],
 ['成果与跟踪',[['after','改善后',12],['benefit','效益与成本'],['standard','标准化及复核安排'],['summary','活动总结'],['next','下一步计划']]]
].map(([label,fields])=>({label,fields:fields.map(([k,label,limit=84])=>({k,label,limit,number:['before','target','after'].includes(k)}))}))
const sample={title:'缩短包装线换型时间',team:'晨光圈 · 模拟案例',date:T.day(),why:'小批量订单增加，换型期间的等待影响准时交付。',sample:'固定产品系列，记录上一批末件完成到下一批首件合格的时间。改善前后各抽取 20 次。',metric:'平均换型时间（分钟）',before:'28',target:'21',after:'19',basis:'工具准备平均用时 10 分钟。预置工具后，预计每次可减少 7 分钟。',cause:'分解换型动作后，发现临时寻找工具导致等待。',proof:'同一班组、同一规格交替试验。预置工具组的平均准备时间比原方法少 9 分钟。',action:'按规格配置移动工具车，提前核对工具位置，在首件确认后归位。',owner:'换型班长每班核对清单，组长每周抽查。',benefit:'每次换型平均节省 9 分钟。尚未将工时折算为现金收益。',standard:'更新换型作业指导书。班长每周抽查 5 次并登记异常。',summary:'准备动作前移缩短了设备等待。当前验证范围限于单一产品系列。',next:'选取另一规格复测，评估工具车配置能否通用。'}
function fromProject(id){
 const db=F.read(),p=F.projects(db).find(v=>v.id===id)
 if(!p)return {date:T.day()}
 const benefits=db.benefits.filter(b=>b.project===p.id)
 const f={date:T.day(),title:p.title,team:p.team,owner:[p.lead,p.due].filter(Boolean).join(' · '),next:p.memo||''}
 if(benefits.length)f.benefit='已登记 '+benefits.length+' 期，累计净效益 '+benefits.reduce((n,b)=>n+b.net,0).toFixed(2)+' 元。'
 for(const l of p.log||[]){
  const key={'立题与目标':'why','要因确认':'proof','对策实施':'action','效果与巩固':'standard','成果发表':'summary','需求与目标':'why','方案优选':'basis','方案实施':'action'}[l.stage]
  if(key&&l.proof)f[key]=l.proof
 }
 for(const a of sections)for(const field of a.fields)if(f[field.k])f[field.k]=f[field.k].slice(0,field.limit)
 return f
}
function values(form){
 const v={},missing=[]
 for(const row of sections)for(const field of row.fields){
  const k=field.k,t=String(form[k]==null?'':form[k]).trim().replace(/\s+/g,' ')
  if(t.length>field.limit)throw Error(field.label+'过长')
  if(field.number&&t&&!/^\d+(\.\d+)?$/.test(t))throw Error(field.label+'请填非负数，单位放在指标中')
  if(!t)missing.push(field.label)
  v[k]=t||'待填写'
 }
 if(!String(form.title||'').trim()||!String(form.team||'').trim())throw Error('请先填写课题名称和圈组')
 const raw=['before','target','after'].map(k=>Number(v[k])),max=Math.max(...raw)
 const [a,b,c]=raw
 const widths=raw.map(n=>!Number.isFinite(max)||max===0?0:n/max)
 const round=n=>Number(n.toFixed(4))
 v.delta=!Number.isFinite(max)?'待填写三项指标后生成对比图。':a===b?'目标等于基线，未计算目标达成率。':'较改善前'+(c<a?'减少 ':c>a?'增加 ':'变化 ')+round(Math.abs(c-a))+'　　目标达成率 '+round((c-a)/(b-a)*100)+'%'
 return {v,widths,missing}
}
function render(form){
 const template=require('./ppt-template')
 const {v,widths}=values(form),files={}
 for(const path of Object.keys(template)){
  let t=template[path]
  if(path==='ppt/slides/slide6.xml'){
   t=t.replace(/(name="bar_(before|target|after)"[^]*?<a:ext cx=")(\d+)"/g,(_,prefix,key,w)=>prefix+Math.max(1,Math.round(Number(w)*widths[['before','target','after'].indexOf(key)]))+'"')
  }
  files[path]=t.replace(/\[\[([a-z]+)\]\]/g,(_,k)=>X.xml(v[k]))
 }
 return X.zip(files)
}
module.exports={sections,fromProject,values,render,sample}
