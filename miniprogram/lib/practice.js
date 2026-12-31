const {catalog}=require('./catalog')
const {questions,lessons,defense,checks}=require('./lessons')
const {rubrics,metrics}=require('./scores')
const logKey='zhq-reading-v1'
function history(){
  try{return wx.getStorageSync(logKey)||[]}catch(e){return []}
}
function record(id,detail){
  const entry={id,name:catalog[id].name,detail,date:new Date().toLocaleDateString()}
  const rows=history().filter(item=>item.id!==id)
  try{wx.setStorageSync(logKey,[entry].concat(rows).slice(0,40))}catch(e){wx.showToast({title:'学习记录未保存',icon:'none'})}
}
const forms={
  rates:['检查总件数','不良品件数'],
  goal:['现状值','症结占比（%）','预计解决比例（%）'],
  saving:['每月节约（元）','每月新增成本（元）','一次性投入（元）'],
  oee:['时间开动率（%）','性能开动率（%）','合格率（%）']
}
function outcome(id,values){
  if(values.some(s=>!s.trim()))return ''
  if(values.some(s=>!/^\d+(\.\d+)?$/.test(s)))return '请填写非负数'
  const [a,b,c]=values.map(Number)
  if(id==='rates'){
    if(!Number.isSafeInteger(a)||!Number.isSafeInteger(b)||!a||b>a)return '检查总数应为正整数，不良品件数不能超过总数'
    return '良率 '+(100-b/a*100).toFixed(2)+'%　不良率 '+(b/a*100).toFixed(2)+'%'
  }
  if(id==='saving')return '首年净节约 '+((a-b)*12-c).toFixed(2)+' 元'
  if(b>100||c>100||(id==='oee'&&a>100))return '百分比不能超过 100%'
  if(id==='oee')return 'OEE '+(a*b*c/10000).toFixed(2)+'%'
  return '下降型目标值 '+(a*(1-b*c/10000)).toFixed(3)
}
function newQuiz(id){
 const now=new Date()
 const n=id==='daily'?Math.floor(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())/86400000)%questions.length:0
 return {question:questions[n],n,answered:-1,correct:0,questionCount:questions.length,finished:false}
}
function load(id){
 if(lessons[id]){
   record(id,'已阅读')
   return {lesson:lessons[id]}
 }
 if(forms[id])return {labels:forms[id],values:forms[id].map(()=>''),result:''}
 if(id==='daily'||id==='quiz')return newQuiz(id)
 if(id==='history')return {history:history()}
 if(id==='report'||id==='topic')return {checks:checks[id],ticks:checks[id].map(()=>false),total:0}
 if(id==='defense')return {round:0,card:defense[0],rounds:defense.length,reveal:false}
 if(id==='rubrics')return {sheets:rubrics.map((r,i)=>({name:r.name,criteria:metrics(i)}))}
 if(id==='pareto')return {raw:'漏装 18\n错装 9\n外观 3',bars:[]}
 return {roster:'',size:'2',teams:[]}
}
const practice={
  answer(e){
    const {answered,question,correct,id}=this.data
    if(answered!==-1)return
    const value=Number(e.currentTarget.dataset.i)
    const right=value===question[2]
    this.setData({answered:value,correct:correct+Number(right)})
    if(id==='daily')record(id,right?'回答正确':'已练习')
  },
  next(){
    const {n,id,correct,finished}=this.data
    if(finished)return this.setData(newQuiz(id))
    if(n===questions.length-1){
      record(id,'答对 '+correct+' / '+questions.length+' 题')
      return this.setData({finished:true})
    }
    this.setData({n:n+1,question:questions[n+1],answered:-1})
  },
  tick(e){
    const ticks=this.data.ticks.slice(),n=e.currentTarget.dataset.i
    ticks[n]=!ticks[n]
    this.setData({ticks,total:ticks.filter(Boolean).length})
  },
  reveal(){this.setData({reveal:true})},
  ask(){
    const round=(this.data.round+1)%defense.length
    this.setData({round,card:defense[round],reveal:false})
  },
  fill(e){
    const values=this.data.values.slice()
    values[e.currentTarget.dataset.i]=e.detail.value
    this.setData({values,result:outcome(this.data.id,values)})
  },
  updateText(e){
    this.setData({[e.currentTarget.dataset.field]:e.detail.value,teams:[],bars:[]})
  },
  draw(){
    const {roster,size,id}=this.data
    const pool=roster.split(/[\s,，、]+/).filter(Boolean)
    const n=id==='pick'?1:Number(size)
    if(!pool.length||!Number.isInteger(n)||n<1||n>pool.length)return wx.showToast({title:pool.length?'组数需在 1 和人数之间':'请先填写学员名单',icon:'none'})
    for(let i=pool.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1)),temp=pool[i]
      pool[i]=pool[j];pool[j]=temp
    }
    const teams=Array.from({length:n},()=>[])
    pool.forEach((s,i)=>teams[i%n].push(s))
    this.setData({teams:id==='pick'?[pool[0]]:teams.map(a=>a.join('、'))})
  },
  makeChart(){
    const rows=this.data.raw.split(/\n/).filter(line=>line.trim()).map(line=>line.trim().match(/^(.+?)[,，\s]+(\d+)$/))
    if(!rows.length||rows.some(r=>!r))return wx.showToast({title:'每行填写类别和非负整数',icon:'none'})
    const totals=new Map()
    rows.forEach(r=>totals.set(r[1],(totals.get(r[1])||0)+Number(r[2])))
    const sorted=Array.from(totals.entries()).sort((a,b)=>b[1]-a[1])
    const sum=sorted.reduce((s,r)=>s+r[1],0)
    if(!sum||!Number.isSafeInteger(sum))return wx.showToast({title:'请检查频数合计',icon:'none'})
    let running=0
    this.setData({bars:sorted.map(([name,value])=>{
      running+=value
      return {name,value,width:100*value/sorted[0][1],percent:(running*100/sum).toFixed(1)}
    })})
  }
}
module.exports={load,practice,outcome}
