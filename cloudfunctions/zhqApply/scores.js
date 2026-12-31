// IDs 0–2 are stored by the first release. Never reorder or reinterpret them.
const key='zhq-review-v1'
const customKey='zhq-custom-rubrics-v1'
const descriptions={
  '选题与目标':'问题范围是否明确？目标有数据支撑吗？',
  '原因分析与确认':'用什么现场数据确认主要原因？影响程度有多大？',
  '需求与选题':'谁提出需求？目标和借鉴依据是否对应？',
  '方案比较与选择':'是否在可比条件下评价了各个备选方案？',
  '对策与实施':'对策能否逐项落实？实施记录和验证结果是否完整？',
  '效果确认':'前后是否同口径？是否考虑了投入与负面影响？',
  '成果报告':'图表、单位与原始记录是否相符？过程能否复现？',
  '成果特点':'改进有什么独到之处？哪些做法能推广？',
  '主题与逻辑':'是否紧扣课题，证据能否支撑下一步判断？',
  '图表与数据':'图表有明确结论吗？能否脱离大段文字讲清数据？',
  '通俗性':'听众能否理解专业术语与缩写？',
  '现场表达':'发言是否清晰自然？是否过度依赖照读？',
  '答辩表现':'能否正面、简洁地回答评委问题？',
  '成果与方法':'成果是否具体，运用的统计方法是否恰当？',
  '小组组织':'查登记、分工、出勤和实际参与。','活动记录':'原始台账是否完整？与发表材料相符吗？',
  '真实性与效果':'实地验证措施与效果，核对效益确认依据。','成果巩固':'现场是否按更新的标准执行？有没有持续跟踪？',
  '成员掌握':'抽问小组成员，确认其理解方法并能实际运用。'
}
function template(name,titles,max,kind){
  return {name,max,kind,items:titles.map((title,i)=>({title,hint:descriptions[title],max:max[i]}))}
}
const problem=['选题与目标','原因分析与确认','对策与实施','效果确认','成果特点']
const innovation=['需求与选题','方案比较与选择',...problem.slice(2)]
const addReport=titles=>titles.slice(0,4).concat('成果报告','成果特点')
const rubrics=[
 template('问题解决型 · 录入表 100 分',problem,[20,30,20,20,10],'材料'),
 template('问题解决型 · 细则 95 分',problem,[15,30,20,20,10],'材料'),
 template('创新型 · 细则 100 分',innovation,[20,30,20,15,15],'材料'),
 template('现场发表 · 100 分',['主题与逻辑','图表与数据','通俗性','现场表达','答辩表现','成果与方法'],[20,30,10,20,10,10],'发表'),
 template('问题解决型 · 含报告 100 分',addReport(problem),[15,30,20,20,5,10],'材料'),
 template('创新型 · 含报告 100 分',addReport(innovation),[20,30,20,15,5,10],'材料'),
 template('现场核查 · 100 分',['小组组织','活动记录','真实性与效果','成果巩固','成员掌握'],[10,30,30,20,10],'核查')
]
const tips={
 '材料':[
 ['选题范围','请把课题缩小到小组能控制的工序，并明确评价指标。'],
 ['目标依据','请列出现状值、目标值和支持可行性的实测数据。'],
 ['验证主因','请逐条补充末端原因的验证方法、样本量及影响程度。'],
 ['方案比较','请在相同条件下比较备选方案，列明取舍依据。'],
 ['对策对应','请逐项对应主因、对策、负责人、完成日期和验证结果。'],
 ['效果口径','请核对改善前后的产品范围、观察时长和样本量。'],
 ['巩固措施','请标出修订的文件、责任人及下次复查日期。'],
 ['数据扎实','取数口径清楚，结论可追溯到现场记录。']
 ],
 '发表':[
 ['逻辑清晰','问题、证据与措施衔接清楚，听众容易跟上。'],
 ['图表结论','建议每张图先说出最重要的结论，再说明数据依据。'],
 ['减少照读','请用自己的话讲出判断过程，减少逐字读稿。'],
 ['解释术语','请在首次出现时解释专业缩写，并举一个现场例子。'],
 ['正面答辩','答辩时建议先给出结论，再用一条现场证据支持。'],
 ['亮点推广','请说明推广条件，以及其他工位如何复用这项改进。']
 ],
 '核查':[
 ['原始记录','请提供能回溯到现场的原始查检记录。'],
 ['现场执行','请抽查不同班次，确认新标准已经执行。'],
 ['效益确认','请补充效益确认依据，并列出新增投入。'],
 ['成员参与','请补充成员各自参与了哪些验证与改进。']
 ]
}
const sum=values=>values.reduce((v,s)=>v+Number(s),0)
const getRule=p=>p.custom||rubrics[p.r]
const metrics=i=>rubrics[i].items
const noteOptions=p=>tips[getRule(p).kind]||tips['材料']
function describe(p){
 const t=getRule(p)
 if(!t||p.scores.length!==t.items.length)throw Error('评分模板与记录不匹配')
 const count=p.scores.filter(v=>v!=='').length
 return Object.assign({},p,{
   display:sum(p.scores).toFixed(1),limit:sum(t.items.map(v=>v.max)),rule:t.name,kind:t.kind,
   count,size:t.items.length,status:p.done?'已复核':count?'草稿':'待评审'
 })
}
function validate(p,done){
 if(!p.team.trim()||!p.title.trim())return '请填写圈名和课题'
 const fields=getRule(p).items
 if(p.scores.length!==fields.length)return '请核对评分表'
 for(let i=0;i<fields.length;i++){
   const score=p.scores[i]
   if(score===''){
     if(done)return '请填写「'+fields[i].title+'」，零分请填 0'
   }else if(!/^\d+(\.\d?)?$/.test(score)||Number(score)>fields[i].max)return '请核对「'+fields[i].title+'」'
 }
 return ''
}
function feedback(p){
 const d=describe(p)
 return [p.team+'｜'+p.title,d.rule+' · '+d.display+'/'+d.limit,
   getRule(p).items.map((f,i)=>f.title+' '+(p.scores[i]||'—')+'/'+f.max).join('，'),p.note||'暂无评语'].join('\n')
}
function exportRows(rows){
 const summary=[['场次','圈名','课题','评审类型','评分模板','得分','满分','评语']]
 const detail=[['场次','圈名','课题','模板','评审项','得分','满分']]
 for(const row of rows.filter(r=>r.done)){
   const p=describe(row)
   summary.push([p.event,p.team,p.title,p.kind,p.rule,Number(p.display),p.limit,p.note])
   getRule(p).items.forEach((item,i)=>detail.push([p.event,p.team,p.title,p.rule,item.title,Number(p.scores[i]),item.max]))
 }
 return [{name:'复核汇总',rows:summary},{name:'分项明细',rows:detail}]
}
function sample(){
  return [
    {title:'降低装配工位漏装率',team:'星火圈',r:0,scores:['18','24','17','16','8'],note:'请补充各班次的漏装样本量。',done:true},
    {title:'缩短包装线换型时间',team:'远帆圈',r:1,scores:['12','23','','',''],note:'',done:false},
    {title:'开发可调式定位夹具',team:'新芽圈',r:2,scores:['','','','',''],note:'',done:false}
  ].map((p,i)=>Object.assign(p,{id:'demo'+i,demo:true}))
}

function readScores(){
 const data=wx.getStorageSync(key)||{real:[],demo:sample()}
 if(!Array.isArray(data.real)||!Array.isArray(data.demo))throw Error('未能读取本机评分记录')
 return data
}
module.exports={rubrics,key,customKey,metrics,getRule,describe,readScores,noteOptions,validate,feedback,exportRows}
