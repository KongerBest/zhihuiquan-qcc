// A contest keeps one fixed policy. All scores use integer cents internally.
const key='zhq-contests-v1'
function valid(value){
 const s=String(value).trim()
 return /^\d{1,3}(\.\d{1,2})?$/.test(s)&&Number(s)<=100
}
function cents(value){return Math.round(Number(value)*100)}
function checkRules(input){
 if(!input.name.trim())return '请填写场次名'
 if(!/^\d+$/.test(String(input.judges))||input.judges<1||input.judges>20)return '请填写 1 至 20 名评委'
 if(!/^\d+$/.test(String(input.weight))||input.weight<0||input.weight>=100)return '材料占比应为 0 至 99 的整数'
 if(input.trim&&input.judges<3)return '去极值至少需要三名评委'
 return ''
}
function compute(rule,row){
 const invalid=checkRules(rule)
 if(invalid)return {error:invalid}
 if(rule.weight>0&&!valid(row.material))return {error:'材料分须为 0 至 100 分，最多两位小数'}
 if(row.scores.length!==Number(rule.judges))return {error:'人数不一致'}
 const missing=row.scores.findIndex(n=>!valid(n))
 if(missing!==-1)return {error:'请核对评委 '+(missing+1)+' 的分数，范围为 0 至 100'}
 const sorted=row.scores.map((v,i)=>({v:cents(v),i})).sort((a,b)=>a.v-b.v||a.i-b.i)
 const dropped=rule.trim?[sorted.shift(),sorted.pop()]:[]
 const sum=sorted.reduce((sum,x)=>sum+x.v,0)
 const material=Number(rule.weight)>0?cents(row.material):0
 const count=sorted.length
 // Both terms share a denominator. Round exactly once when ranking.
 const points=Math.round((sum*(100-rule.weight)+material*rule.weight*count)/(100*count))
 return {live:(Math.round(sum/count)/100).toFixed(2),total:(points/100).toFixed(2),points,
  dropped:dropped.map(o=>o.i),dropText:dropped.map(o=>'评委 '+(o.i+1)+'（'+(o.v/100).toFixed(2)+'）').join('、')}
}
function ranked(c){
 const rows=c.entries.map((row,i)=>({...row,index:i,...compute(c,row)}))
 if(rows.some(r=>r.error))throw Error('成绩记录与规则不一致')
 rows.sort((a,b)=>b.points-a.points||a.index-b.index)
 let last=-1,place=0
 return rows.map((row,i)=>{
   if(row.points!==last)place=i+1
   last=row.points
   return {...row,place}
 })
}
function blank(n){return {team:'',title:'',material:'',scores:Array.from({length:n},()=>''),note:''}}
function demo(){
 return {name:'模拟发表赛',id:'practice',demo:true,trim:true,weight:60,judges:5,entries:[
  {team:'远帆圈',title:'缩短换型时间',material:'85',scores:['83','88','81','90','85'],note:''},
  {team:'星火圈',title:'降低漏装率',material:'90',scores:['87','89','92','93','94'],note:''},
  {team:'新芽圈',title:'开发定位夹具',material:'82',scores:['89','87','83','83','85'],note:''}
 ]}
}
function policy(c){return '材料 '+c.weight+'% · 发表 '+(100-c.weight)+'% · '+c.judges+' 名评委 · '+(c.trim?'去一高一低':'全部平均')}
function summary(c){
 return [c.name,policy(c),'按最终两位小数排名，同分并列',...ranked(c).map(g=>'第 '+g.place+' 名　'+g.team+'｜'+g.title+'　'+g.total+' 分')].join('\n')
}
function sheets(c){
 const top=[['名次','圈组','课题','材料分','发表均分','综合得分','去除的发表分','备注']]
 const raw=[['圈组','课题',...Array.from({length:c.judges},(_,i)=>'评委 '+(i+1))]]
 for(const r of ranked(c)){
  top.push([r.place,r.team,r.title,c.weight?Number(r.material):'',Number(r.live),Number(r.total),r.dropText,r.note])
  raw.push([r.team,r.title,...r.scores.map(Number)])
 }
 return [{name:'成绩排名',rows:top},{name:'发表原始分',rows:raw},{name:'计分说明',rows:[
  ['场次','材料占比（%）','发表占比（%）','现场评委数','现场计分','排名依据'],
  [c.name,c.weight,100-c.weight,c.judges,c.trim?'去一高一低后平均':'算术平均','原始发表均分参与加权，最终分四舍五入至两位小数，同分并列。']
 ]}]
}
module.exports={key,valid,checkRules,compute,ranked,blank,demo,policy,summary,sheets}
