const V=require('./v2'),S=require('./room-service'),X=require('./xlsx'),qr=require('./qrcode')
const {env}=require('./cloud-env')
const ids='courses join sign buzzer poll bank exam assignment feedback certificate video messages'.split(' ')
const titles='课程 邀请 签到 抢答 投票 题库 考试 作业 评价 证书 课件 消息'.split(' ')
const tabs=ids.map((id,i)=>({id,name:titles[i]}))
function local(){
 const data=V.get('sandbox',{})
 const db={get:id=>data[id],put:(id,c)=>{data[id]=c},add:(id,c)=>{data[id]=c},remove:id=>{delete data[id]},atomic:fn=>fn(db)}
 return {db,save:()=>{if(!V.put('sandbox',data))throw Error('演练保存失败')},newId:()=>Array.from({length:10},()=> 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random()*32)]).join('')}
}
async function call(payload,role,link){
 if(link)return require('./center-link').rpc(link,'room',payload)
 if(role){
  const l=local()
  const res=await S.run(l.db,role,payload,Date.now,l.newId)
  if(payload.op!=='read')l.save()
  return res
 }
 if(!wx.cloud)throw Error('请在微信里使用多人课堂')
 const burst=['attend','vote','submit'].includes(payload.op)
 // Spread simultaneous submissions. Never replay a write after an ambiguous network failure.
 const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
 if(burst)await wait(Math.random()*450)
 let result
 for(let i=0;i<3;i++){
  try{result=(await wx.cloud.callFunction({name:'zhqRoom',config:{env},data:payload})).result}
  catch{throw Error(payload.op==='read'?'暂时无法读取课堂，请刷新':'尚未收到操作结果，请联网后先刷新核对，避免重复提交')}
  if(!burst||!result||!result.retryable||i===2)break
  await wait((350+Math.random()*600)*2**i)
 }
 if(!result||!result.ok)throw Error(result&&result.message||'课堂暂不可用')
 return result.value
}
const bank=require('./lessons').questions.slice(0,10).map(q=>[q[0],...q[1],String.fromCharCode(65+q[2])].join('|')).join('\n')
async function demo(){
 const last=V.get('sandboxCode','')
 if(last&&V.get('sandbox',{})[last])return last
 const {code}=await call({op:'create',name:'模拟 · 质量改善工作坊',plan:'练习抢答、签到和课题辅导。切换身份即可体验学员端。'},'trainer')
 const run=(op,fields={})=>call({code,op,...fields},'trainer')
 await run('sign',{value:true})
 await run('bank',{text:bank})
 await run('task',{text:'提交拟定课题、基线、目标和取数方法。'})
 await run('poll',{title:'先调查哪一项？',options:'漏装\n划伤\n外观色差'})
 for(const [role,name,team] of [['one','小许','青松圈'],['two','小何','晨光圈']])await call({op:'join',code,name,team},role)
 V.put('sandboxCode',code)
 return code
}
function image(code){
 const obj=qr(0,'M')
 obj.addData('ZHQ2:'+code);obj.make()
 return obj.createDataURL(8,32)
}
function sheets(r){
 const members=r.members
 const rows=[['课堂','姓名','圈组','签到','方式','得分','证书编号'],...members.map(m=>[r.name,m.name,m.team,m.signed?V.time(m.signed):'未签到',m.signed?(m.manual?'补签':'自签'):'',m.result?m.result.score:'',m.cert?m.cert.number:''])]
 const works=[['姓名','圈组','要求','提交内容','版次','评语','状态','建议提交日','首次提交','是否迟交'],...members.map(m=>[m.name,m.team,r.task?r.task.title:'',m.work?m.work.text:'',m.work?m.work.n:'',m.work?m.work.note:'',m.work?m.work.state:'未提交',r.task&&r.task.due||'',m.work?new Date((m.work.firstTime||m.work.time)+28800000).toISOString().slice(0,16).replace('T',' '):'',r.task&&r.task.due&&m.work?(m.work.late?'是':'否'):'—'])]
 const feedback=[['评分','意见'],...r.reviews.map(x=>[x.rating,x.comment])]
 const result=[{name:'学员记录',rows},{name:'作业与批改',rows:works},{name:'学员反馈',rows:feedback}]
 if(r.poll)result.push({name:'课堂投票',rows:[[r.poll.title,'票数'],...r.poll.options.map((s,i)=>[s,r.poll.counts[i]])]})
 if(r.exam)result.push({name:'考试',rows:[['题干','正确答案','答对人数','已交卷'],...r.exam.items.map((q,i)=>[q.title,q.options[q.answer],members.filter(m=>m.result&&m.result.answers[i]===q.answer).length,r.exam.submitted])]})
 if(r.pointLog&&r.pointLog.length)result.push({name:'小组积分',rows:[['小组','得分','签到人数','总人数'],...r.board.map(x=>[x.team,x.value,x.present,x.count]),[],['调整时间','小组','变动分值'],...r.pointLog.map(x=>[V.time(x.at),x.team,x.delta])]})
 return result
}
function issue(m,demo,save=X.download){
 const c=m.cert
 const lines=[['结 业 证 书',4,100],[demo?'模拟演练 · 仅供试用':'课 程 培 训 记 录',5,60],[m.name+'  同学',4,80],['完成《'+c.course+'》的学习，经授课讲师确认，特发此证。',6,120],['颁发日期　'+V.time(c.time).slice(0,10),5,60],['证书编号　'+c.number,6,60],['仅作班级学习记录',5,50]]
 save('结业证书-'+c.number,[{name:'结业证书',print:true,rows:lines.map(([s,style,h])=>[h,[s,8,style]])}])
}
async function upload(file,code,report){
 const {name,size,path}=file
 if(!size||size>6*1024*1024)throw Error('文件最大 6 MB')
 const r=await call({op:'file',name,size,code})
 const f=r.files[0],fs=wx.getFileSystemManager()
 for(let i=0;i<f.parts;i++){
  report('上传中 '+(i+1)+' / '+f.parts)
  const bytes=fs.readFileSync(path,undefined,i*S.chunkSize,Math.min(size-i*S.chunkSize,S.chunkSize))
  await call({op:'chunk',code,id:f.id,index:i,content:wx.arrayBufferToBase64(bytes)})
 }
}
async function open(f,code,report,link){
 const ext=f.name.split('.').pop().toLowerCase()
 const fileName='zhq-study-'+f.id+'.'+ext
 const bytes=new Uint8Array(f.size)
 for(let i=0;i<f.parts;i++){
  report('读取中 '+(i+1)+' / '+f.parts)
  const res=await call({op:'getFile',code,id:f.id,index:i},'',link)
  bytes.set(new Uint8Array((wx.browserDecode||wx.base64ToArrayBuffer)(res.data)),i*S.chunkSize)
 }
 if(wx.downloadLocal){wx.downloadLocal(f.name,bytes);return ''}
 const fs=wx.getFileSystemManager(),path=wx.env.USER_DATA_PATH+'/'+fileName
 fs.writeFileSync(path,bytes.buffer)
 if(ext==='mp4')return path
 wx.openDocument({filePath:path,fileType:ext,showMenu:true,fail:()=>V.toast('请在手机微信中打开课件')})
 return ''
}
module.exports={tabs,demo,call,bank,image,sheets,issue,upload,open}
