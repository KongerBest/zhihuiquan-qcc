// Deterministic local tests. No credentials, device audio, model or network required.
const assert=require('node:assert/strict'),fs=require('node:fs'),JSZip=require('jszip')
const cache={},mockFiles=new Map(),events={}
global.wx={
 getStorageSync:key=>cache[key]&&JSON.parse(cache[key]),
 setStorageSync:(key,v)=>cache[key]=JSON.stringify(v),showToast:()=>{},
 getRecorderManager:()=>({onStart:fn=>events.start=fn,onStop:fn=>events.stop=fn,onError:fn=>events.error=fn,
  start:cfg=>{assert.equal(cfg.duration,120000);events.start()},stop:()=>events.stop({duration:5000,tempFilePath:'tmp.mp3'})}),
 getFileSystemManager:()=>({copyFileSync:(a,b)=>mockFiles.set(b,a),unlinkSync:f=>mockFiles.delete(f)}),
 env:{USER_DATA_PATH:'mock'}
}
const lib=name=>require('../miniprogram/lib/'+name)
const lab=lib('qc-lab'),firm=lib('firm'),T=lib('training'),V=lib('v2'),A=lib('coach'),E=lib('evidence'),P=lib('ppt'),S=lib('scores'),voice=lib('voice')
const app=require('../miniprogram/app.json'),catalog=lib('catalog')
;(async()=>{
 assert.equal(Object.keys(catalog.routes).length,38)
 for(const [id,target] of Object.entries(catalog.routes)){
  let url
  wx.navigateTo=r=>url=r.url
  catalog.go(id)
  assert.equal(url,'/pages/'+target+'/index?id='+id)
  assert(app.pages.includes('pages/'+target+'/index'))
  for(const ext of ['wxml','wxss','js','json'])assert(fs.existsSync('miniprogram/pages/'+target+'/index.'+ext))
 }
 assert.equal(Object.keys(lab.methods).length,13)
 for(const k of Object.keys(lab.methods)){
  const v=lab.analyze(k,lab.preset(k))
  assert(v.rows.length&&v.summary.length)
  assert.equal(v.rows.length,v.items.length)
  assert(!/NaN|Infinity/.test(JSON.stringify(v)))
  for(const [,value] of v.summary)assert(value!==undefined)
  assert.throws(()=>lab.analyze(k,{raw:'',args:[]}))
 }
 const calc=(k,raw,args=[])=>lab.analyze(k,{raw,args})
 assert.equal(calc('fish','法 方案\n机 设备').summary[1][1],'2/6')
 assert.throws(()=>calc('fish','别 设备'))
 assert.deepEqual(calc('hist','0 1 2 3 4',['2']).rows.map(r=>r[1]),[2,3])
 assert.equal(calc('hist','2 2 2',['4']).rows.length,1)
 assert.equal(calc('scatter','0 5\n1 3\n2 1').summary[1][1],-1)
 assert.equal(calc('scatter','1 0\n1 1').summary[1][1],'未定义')
 assert.equal(calc('control','1 1 1 1 1 1 1 1 1 1 30').rows[10][3],'越界')
 assert.equal(calc('checksheet','A\nB 3').rows[0][1],0)
 assert.throws(()=>calc('checksheet','A 1\nA 2'))
 assert.equal(calc('strata','A 10 1\nB 90 1').summary[2][1],'2%')
 assert.throws(()=>calc('strata','A 2 3'))
 assert.equal(calc('theme','甲 5 1 4\n乙 2 5 3',['0 2 0']).rows[0][0],'乙')
 assert.equal(calc('gantt','试验 2028-02-28 2028-03-01 0').rows[0][5],3)
 assert.throws(()=>calc('gantt','试验 2027-02-29 2027-03-01 0'))
 assert.equal(calc('radar','a 1 2\nb 2 3\nc 3 4').summary[2][1],1)
 assert.equal(calc('balance','a 30\nb 50',['60 100']).summary[2][1],'80%')
 assert.equal(calc('fp','a 10 9\nb 10 8').summary[0][1],'72%')
 const caps=calc('capability','1 3\n1 3',['0 4','100 2 5'])
 assert.equal(caps.summary[3][1],25000)
 assert.equal(caps.summary[0][1],0.471)
 assert.equal(calc('capability','1 1 1',['0 4']).summary[1][1],'未定义')
 assert.equal(calc('fmea','失效 8 3 6').rows[0][4],144)
 assert.throws(()=>calc('fmea','失效 11 3 6'))
 console.log('PASS 38 routed IDs and 13 QC methods, edge cases and rejection of invalid data')
 const db=firm.addBatch(firm.read(),'学员1,部门A,001\n学员2,部门B,002')
 assert.equal(db.staff.length,2)
 assert.throws(()=>firm.addBatch(db,'学员3,部门A,003\n学员4,部门B,002'))
 assert.equal(db.staff.length,2)
 const demo=T.createClass('模拟','甲',1),real=T.createClass('实际','乙',1)
 demo.fromTrial=true;real.teams[0].people[0].here=true;real.teams[0].title='控制';
 wx.setStorageSync(T.key,{active:real.id,classes:[demo,real]})
 assert.equal(firm.classes().length,1)
 const agg=firm.classroomStats({teacher:true,code:'x',name:'test',count:3,present:2,members:[{result:{score:60}},{result:{score:90}},{}]})
 assert.equal(agg.tests,2);assert.equal(agg.mean,75);assert(!agg.members)
 const summary=firm.localStats({...firm.classes()[0],teams:[{before:'30',after:'24'},{before:'0',after:'7'}]})
 assert.equal(summary.gain,'20.0%');assert.equal(summary.repeat,1)
 const project=firm.append(db,'track',{title:'降低漏贴率',dept:'部门A',lead:'甲',team:'测试圈',stage:'要因确认',due:'2026-01-01'})
 const row={...project,id:undefined,project:project.id,income:'100.60',cost:'200.33',from:'2027-01-01',to:'2027-01-31',basis:'模拟测算'}
 firm.append(db,'benefits',row)
 assert.throws(()=>firm.append(db,'benefits',{...row,from:'2027-01-31',to:'2027-02-03'}))
 const view=firm.dashboard(db)
 assert.equal(view.stats.rate,'100.0%');assert.equal(view.stats.net,-99.73)
 assert.equal(view.track.length,2);assert.equal(view.rank[0].net,-99.73)
 assert.equal(firm.dashboard(db,'部门A').staff.length,1)
 assert.equal(firm.sheets(view,'reports').length,5)
 firm.write(db)
 assert.match(P.fromProject(project.id).benefit,/-99.73/)
 assert.equal(P.fromProject(project.id).title,project.title)
 const docs=[{title:'专项脱敏记录',body:'样例ABC',source:'单位甲',allow:false}]
 assert.doesNotMatch(A.generate('aiChat','专项脱敏记录',{cases:docs}),/样例ABC/)
 docs[0].allow=true;assert.match(A.generate('aiChat','专项脱敏记录',{cases:docs}),/样例ABC/)
 assert.match(A.generate('aiTopic','A线包装工位近 4 周漏贴标签率为 3.2%，目标降到 1%。'),/降低A线包装工位漏贴标签率/)
 assert.match(A.generate('aiAdvice','划伤'),/接触/)
 assert.match(A.generate('aiSpeech','换型\n现状 20 分钟',{minutes:2,pace:200}),/20 分钟/)
 assert.match(A.review(E.example(),0),/第 6 页/)
 assert.notEqual(A.probe('效率低',0).note,A.probe('抽样测量 12 件',0).note)
 const disabled=A.adapter()
 assert.equal(disabled.available,false)
 await assert.rejects(disabled.request('aiTopic','演练',()=>true))
 let invoked=false
 const mock=A.adapter(()=>{invoked=true})
 await assert.rejects(mock.request('aiTopic','演练',()=>false));assert(!invoked)
 console.log('PASS enterprise summaries, authorization, AI disabled and consent fallback')
 let recorded=false,started=false
 voice.begin({start(){started=true},stop(r){recorded=r.duration===5000}})
 voice.stop();assert(started&&recorded)
 const name=voice.savePath('tmp.mp3','fake')
 assert.equal(mockFiles.size,1);voice.removePath('mock/other');assert.equal(mockFiles.size,1)
 voice.removePath(name);assert.equal(mockFiles.size,0)
 wx.setStorageSync(S.key,{real:[{id:'a',note:'原意见',done:false},{id:'b',done:true}],demo:[]})
 voice.attach('a','新意见');assert.equal(S.readScores().real[0].note,'原意见\n新意见')
 assert.throws(()=>voice.attach('a','新意见'));assert.throws(()=>voice.attach('b','禁止修改'))
 const bytes=P.render({...P.sample,title:'A&B<模拟>'})
 const deck=await JSZip.loadAsync(bytes,{checkCRC32:true})
 for(const f of Object.values(deck.files))if(!f.dir){const xml=await f.async('string');assert.ok(!/\[\[\w+\]\]/.test(xml))}
 for(let i=1;i<=8;i++){
  const xml=await deck.file('ppt/slides/slide'+i+'.xml').async('string')
  const shapes=[...xml.matchAll(/<a:off x="(-?\d+)" y="(-?\d+)"\/><a:ext cx="(\d+)" cy="(\d+)"\/>/g)]
  assert.ok(shapes.length,'Slide is empty')
  for(const shape of shapes){
   const [x,y,w,h]=shape.slice(1).map(Number)
   assert.ok(x>=0&&y>=0&&x+w<=12192000&&y+h<=6858000,'Slide '+i+' has an element outside the slide')
  }
 }
 const ppt=await lib('deck').readDeck({size:bytes.byteLength,read:(p,n)=>new Uint8Array(bytes,p,n)},()=>true)
 assert.equal(ppt.length,8);assert.match(ppt[0].text,/A&B<模拟>/);assert.match(ppt[5].text,/128.5714%/)
 assert.equal(P.values({title:'题',team:'圈'}).widths[0],0)
 assert.throws(()=>P.render({...P.sample,target:'-20'}))
 console.log('PASS recorder lifecycle mock, score draft protection and editable pptx content')
})().catch(e=>{console.error(e);process.exitCode=1})
