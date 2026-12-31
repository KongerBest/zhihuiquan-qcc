const base=[
 ['选题与范围','选题|课题背景|课题选择|选题理由|课题来源','请明确改善对象、指标定义、边界和选题理由。'],
 ['现状与症结','现状|症结|排列图|柏拉图|分层|层别','请标注现状数据来源、样本总量、统计周期和主要症结。'],
 ['目标设定','目标值|目标设定|设定目标|可行性|目标依据','请说明目标测算依据，核对目标和基线的统计口径。'],
 ['原因分析','原因分析|分析原因|鱼骨图|因果图|末端原因|关联图','请把主要症结逐层展开，追溯到能够现场验证的末端原因。'],
 ['要因确认','要因确认|主因确认|确认主要原因|确认要因|要因验证|验证标准|主要原因确认','请逐项列出判定标准、验证方法和实测结果，说明对症结的影响。'],
 ['对策与实施','制定对策|对策制定|对策实施|实施对策|5W2H|对策表','请把每个要因对应到具体措施、负责人、期限和落实结果。']
]
const creative=[
 ['创新需求','需求|痛点|立题|选题|课题来源','请说明谁提出需求、使用场景及现有方法的不足。'],
 ['借鉴与启发','借鉴|查新|检索|启发|原理|对标','请注明借鉴的来源、原理，并说明如何将它用于本课题。'],
 ['目标可行性','目标|可行性|理论计算|模拟验证','请用试验或测算说明目标值的可行性。'],
 ['方案比选','最佳方案|提出方案|方案比选|优选|方案比较|方案选择|权重','请给出不同方案的实测比较和选择依据。'],
 ['设计与实施','方案实施|实施对策|制定对策|对策实施|参数设计|对策制定|试制','请将选定方案细化为参数、实施步骤和验证结果。']
]
const common=[
 ['效果验证','效果检查|效果确认|效果验证|改善前|改善后|达成率|效果对比|效益','请核对前后数据口径、样本量和目标达成情况，说明收益扣减项。'],
 ['巩固与标准化','巩固|标准化|标准书|作业指导书|纳入标准','请注明更新的文件、执行责任人、持续跟踪时间及结果。'],
 ['总结与下一步','下一步|总结|推广计划|后续计划','请说明未解决的问题、推广条件和下一步安排。']
]
function normalize(text){return text.replace(/\s+/g,'').toLowerCase()}
function prepare(slides){
 return slides.map(s=>({...s,search:normalize(s.text)}))
}
function locate(slides,type){
 const defs=(type?creative:base).concat(common)
 return defs.map(([name,terms,tip],i)=>{
  const words=terms.split('|').map(normalize)
  const found=slides.filter(s=>words.some(w=>s.search.includes(w))).map(s=>s.page)
  return {i,name,tip,found,refs:found.slice(0,4).join('、'),extra:Math.max(0,found.length-4),chosen:false,page:'',note:tip}
 })
}
function excerpt(s,q){
 const chars=s.text.replace(/\s+/g,' ')
 const query=normalize(q||'')
 let content=chars,offset=0
 if(query){
   content=chars.replace(/\s/g,'')
   offset=Math.max(0,content.toLowerCase().indexOf(query)-32)
 }
 return {page:s.page,hidden:s.hidden,pictures:s.pictures,excerpt:(offset?'…':'')+content.slice(offset,offset+115)+(content.length>offset+115?'…':'')}
}
function feedback(items,extra){
 const selected=items.filter(t=>t.chosen)
 const lines=selected.map(t=>(t.page?'第 '+t.page+' 页 · ':'')+t.name+'　'+t.note.trim())
 if(extra.trim())lines.push('综合意见　'+extra.trim())
 return lines.join('\n')
}
function sheets(items,extra,kind){
 const lines=[['序号','课题类型','核对环节','老师指定页码','反馈意见']]
 for(const t of items.filter(t=>t.chosen))lines.push([lines.length,kind,t.name,t.page?Number(t.page):'待补页码',t.note.trim()])
 if(extra.trim())lines.push([lines.length,kind,'综合意见','',extra.trim()])
 return [{name:'报告反馈',rows:lines}]
}
function example(){
 const values=[
  '缩短装配线换型时间\n示例课题 · 星火圈',
  '选题理由\n换型等待占用了每天的可用生产时间。',
  '现状调查\n近四周跟踪 24 次换型，平均用时 28 分钟。',
  '设定目标\n把平均换型时间从 28 分钟降到 18 分钟。',
  '原因分析\n末端原因包括工具准备不齐和首件检验排队。',
  '对策制定与实施\n设置预备工具车，提前通知检验岗位。',
  '',
  '效果检查\n试行两周后，平均用时 17 分钟。',
  '标准化\n发布换型作业指导书，安排班长复查。',
  '总结与下一步计划\n评估在其他规格产品上的适用性。'
 ]
 return values.map((text,i)=>({text,page:i+1,hidden:false,pictures:i===6||i===7,truncated:false}))
}
module.exports={normalize,prepare,locate,excerpt,feedback,sheets,example}
