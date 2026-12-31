// Run with node tools/check.cjs. Tests use only in-memory, fictional data.
const assert=require('node:assert/strict')
const C=require('../miniprogram/lib/contest')
const T=require('../miniprogram/lib/training')
const S=require('../miniprogram/lib/scores')
const M=require('../miniprogram/lib/timer')
const X=require('../miniprogram/lib/xlsx')
const catalog=require('../miniprogram/lib/catalog')
const store=new Map()
let page,clip,now=0
global.wx={
 getStorageSync:key=>structuredClone(store.get(key)),
 setStorageSync:(key,value)=>store.set(key,structuredClone(value)),
 removeStorageSync:key=>store.delete(key),
 showToast(){},showModal:o=>o.success?.({confirm:true}),pageScrollTo(){},setNavigationBarTitle(){},
 setClipboardData:o=>clip=o.data
}
global.Page=p=>{page=p;p.setData=o=>Object.assign(p.data,o)}
function load(route,options={}){
 const mod=require.resolve('../miniprogram/pages/'+route+'/index')
 delete require.cache[mod]
 require(mod);page.onLoad(options);page.onShow?.()
 return page
}
function ev(k,value,i){return {currentTarget:{dataset:{k,i}},detail:{value}}}
const material=S.readScores().demo
assert.equal(S.describe(material[1]).limit,95)
assert.equal(S.describe(material[1]).display,'35.0')
assert.equal(S.feedback(material[0]).includes('83.0/100'),true)
assert.deepEqual(S.rubrics.map(t=>t.items.reduce((s,i)=>s+i.max,0)),[100,95,100,100,100,100,100])
assert.deepEqual(S.metrics(3).map(t=>t.max),[20,30,10,20,10,10])
assert.deepEqual(S.metrics(4).map(t=>t.max),[15,30,20,20,5,10])
let review=load('review',{create:'1'})
review.input(ev('title','试验课题 A&B <引用>'))
review.input(ev('team','=1+1'))
assert.equal(review.data.edit.size,6)
assert.equal(review.data.edit.count,0)
review.save(ev(null,null,1))
assert.equal(store.has(S.key),false)
review.input(ev('score','0',0))
review.input(ev('score','30.5',1))
assert.equal(review.data.edit.count,1)
review.addNote(ev(null,null,0));review.addNote(ev(null,null,0))
assert.equal(review.data.edit.note.split('\n').length,1)
review.onUnload()
assert.equal(store.has(S.key),false)
review=load('review')
assert.equal(review.data.savedEdit.record.scores[0],'0')
review.restore()
for(let i=1;i<6;i++)review.input(ev('score',String(S.metrics(3)[i].max),i))
review.save(ev(null,null,1))
assert.equal(review.data.done,1)
assert.equal(review.data.rows[0].display,'80.0')
assert.deepEqual(S.readScores().demo,material)
review.copy()
assert.match(clip,/80.0\/100/)
review.newTemplate()
review.templateInput(ev('name','诊断专用'))
for(let i=0;i<3;i++){
 review.templateInput(ev('title','分项'+i,i))
 review.templateInput(ev('max',String([30,30,40][i]),i))
}
review.saveTemplate()
assert.equal(review.data.edit.size,3)
review.input(ev('title','课题 2'));review.input(ev('team','青松圈'))
for(let i=0;i<3;i++)review.input(ev('score',['0','12.5','34'][i],i))
review.save(ev(null,null,1))
assert.equal(S.describe(S.readScores().real[0]).display,'46.5')
review.switchList();assert.equal(review.data.done,1);review.switchList()
assert.equal(review.data.done,2)
review.search(ev('query','课题 2'));assert.equal(review.data.exportable.length,1)
review=load('review',{id:S.readScores().real[0].id})
assert.equal(review.data.fields[2].max,40)
review.rule(ev(null,'4'));assert.equal(review.data.edit.count,0)
assert.equal(review.data.edit.size,6)
review.back()
assert.equal(S.readScores().real[0].custom.items.length,3)
console.log('PASS review, restore, templates, simulated/real isolation')
const rule={name:'发表赛',judges:5,weight:60,trim:true}
const score=(scores,material='80',more={})=>C.compute({...rule,...more},{material,scores})
assert.equal(score(['0','0','0','0','0'],'0').total,'0.00')
assert.ok(score(['0','0','0','','0']).error)
assert.ok(score([100,100,100,100,101]).error)
assert.ok(score([1,1],1,{judges:2}).error)
assert.ok(score([1,1],1,{judges:2,trim:false,weight:100}).error)
assert.ok(score([1,1,1,1,1],'5.001').error)
assert.ok(score([1,1,1,1,1],'  ').error)
assert.equal(score([100,0,10,50,30]).total,'60.00')
assert.equal(score([100,0,10,50,30],'80',{trim:false}).total,'63.20')
assert.equal(score([40,50,50,80,80],'',{weight:0}).total,'60.00')
assert.deepEqual(score([90,90,90,90,90]).dropped,[0,4])
assert.equal(score(['65.01','65.02'],'',{judges:2,weight:0,trim:false}).total,'65.02')
assert.equal(score(['100','0','0','0','0'],0,{trim:false,weight:0}).total,'20.00')
const tied=C.demo()
tied.entries[1]={...tied.entries[0],team:'平行圈'}
assert.deepEqual(C.ranked(tied).map(r=>r.place),[1,1,3])
for(let n=1;n<=20;n++){
 for(const weight of [0,1,40,60,85,99]){
  for(const trim of [true,false]){
    if(trim&&n<3)continue
    const panel=Array.from({length:n},(_,i)=>(n*7+i*59)%101)
    const result=score(panel,79,{weight,trim,judges:n})
    const sum=panel.reduce((a,b)=>a+b,0)-(trim?Math.max(...panel)+Math.min(...panel):0)
    assert.equal(result.points,Math.round(79*weight+sum*(100-weight)/(n-(trim?2:0))+1e-8))
    now++
  }
 }
}
console.log('PASS ties, input validation and '+now+' weighting/trim combinations')
const clock={minutes:1,used:0,start:1000}
assert.equal(M.snapshot(clock,1000).text,'01:00')
assert.equal(M.snapshot(clock,61000).over,true)
assert.equal(M.snapshot(clock,71000).text,'00:10')
assert.equal(M.snapshot({minutes:1,used:10500,start:0},80000).text,'00:50')
const batch=T.createClass('测试','甲，乙、丙\n丁,戊',3,()=>0.25)
assert.deepEqual(batch.teams.map(g=>g.people.length),[2,2,1])
assert.throws(()=>T.createClass('课程','一，二',3))
assert.throws(()=>T.createClass('','',2))
assert.throws(()=>T.createClass('课程','',0))
assert.equal(T.phases(1)[1].title,'方案优选')
assert.equal(T.phases(0)[1].title,'要因确认')
const g=batch.teams[0]
g.title='模拟课题'
const entry={proof:'第12页',note:'请标明样本量',pass:false,owner:'组长',due:T.day()}
assert.throws(()=>T.register(g,{...entry,proof:''}))
assert.throws(()=>T.register(g,{...entry,due:T.day(-1)}))
T.register(g,entry);assert.ok(T.status(g).dueNow)
for(let i=0;i<5;i++)T.register(g,{...entry,pass:true})
assert.equal(T.status(g).finished,true)
assert.throws(()=>T.register(g,{...entry,pass:true}))
assert.equal(T.summary(batch).due,0)
assert.equal(g.log.length,6)
assert.equal(T.change({before:'50',after:'40'}),'20.0%')
assert.equal(T.change({before:'0',after:'40'}),'')
let school=load('studio')
school.create();school.setData({className:'测试班',roster:'一、二、三、四',number:'2'});school.saveClass()
assert.equal(school.data.enrolled,4)
const activeId=school.data.teams[0].id
school.mark({currentTarget:{dataset:{id:activeId,i:'all'}}})
assert.equal(school.data.attendance,2)
school.points({currentTarget:{dataset:{id:activeId,step:1}}})
school.showCoach(activeId)
school.setData({fastTitle:'课题甲',...entry})
school.log(ev('fix'))
assert.equal(school.data.history[0].state,'待修改')
const school2=load('studio',{tab:2})
assert.equal(school2.data.dueCount,1)
assert.equal(school2.data.teams[0].points,1)
review=load('review',{create:1,classId:school2.state.active,teamId:activeId})
assert.equal(review.data.edit.title,'课题甲')
assert.equal(review.data.edit.event,'测试班')
console.log('PASS class, attendance, points, timer, feedback, follow-up and scoring handoff')
assert.ok(catalog.sectionsFor('all','QC七大手法').length)
assert.equal(catalog.routes[catalog.sectionsFor('all','智能选题')[0].items[0].id],'coach')
assert.equal(Object.keys(catalog.routes).length,38)
for(const id of Object.keys(catalog.routes))assert.ok(catalog.catalog[id],id)
const exportsToTest=[S.exportRows(S.readScores().real),T.sheets(batch),C.sheets(C.demo())]
for(const [i,sheets] of exportsToTest.entries()){
 const data=X.workbook(sheets)
 assert.ok(data.byteLength>1000)
 if(process.argv.includes('--samples')){
  const file=require('node:path').join(require('node:os').tmpdir(),'zhq-app-qa-'+i+'.xlsx')
  require('node:fs').writeFileSync(file,new Uint8Array(data))
 }
}
console.log('PASS catalog and 3 export workbooks')
