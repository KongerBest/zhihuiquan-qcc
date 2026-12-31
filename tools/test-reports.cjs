'use strict'
const assert=require('node:assert/strict'),R=require('../miniprogram/lib/reports'),M=require('../miniprogram/lib/apply-model')
const today='2026-12-30'
const e=(label,goals,rows,external=false)=>({event:{name:label,kind:M.KINDS[external?1:0],targets:goals.map(([dept,goal])=>({dept,goal}))},rows})
const row=(dept,state='pending',more={})=>({dept,state,leader:'内部姓名',files:['附件名称'],title:'课题敏感内容',phone:'12345678901',type:'问题解决型',track:'工程师',size:4,created:Date.parse(today),round:1,...more})
const rows=[e('场次 A',[['甲',1],['乙',3]],[row('甲'),row('甲','approved',{flowState:'submitted',due:'2026-12-29'}),row('甲','approved',{flowState:'closed',due:'2026-12-29'}),row('乙','returned',{round:2}),row('甲','withdrawn')]),
 e('场次 B',[['甲',2]],[row('甲','approved',{flowState:'doing',due:'2027-01-06'})]),e('供应商',[['甲',1]],[row('甲','approved',{flowState:'ready',due:'2027-01-08'})],true),e('未设目标',[],[row('丙','pending',{created:Date.parse('2020-12-30')})])]
const a=R.summary(rows,today)
assert.equal(a.all.met,4);assert.equal(a.all.goal,7);assert.equal(a.all.short,3)
assert.equal(a.all.persons,28);assert.equal(a.all.total,7);assert.equal(a.all.approved,4)
assert.equal(a.all.revised,1);assert.equal(a.all.late,1);assert.equal(a.all.next,1);assert.equal(a.units.length,4)
assert.equal(a.periods.at(-1).n,6)
assert.equal(R.rate(a.all.met,a.all.goal),57.1);assert.equal(R.rate(0,0),null)
assert.equal(R.summary([],today).all.goal,0)
assert.equal(R.summary(rows,today,true).all.late,0)
assert(!/12345678901|内部姓名|附件名称|课题敏感内容/.test(JSON.stringify([a,R.brief(a),R.sheets(a)])))
assert.equal(R.sheets(a).length,6)
console.log('PASS grouped caps by event and unit, vendors, late and upcoming, no PII, no target and withdrawal cases')
