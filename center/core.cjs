'use strict'
const DB=require('./db.cjs'),S=require('./services.cjs'),backup=require('./backup.cjs')
const {check,clean}=require('../miniprogram/lib/apply-model')
const {randomBytes}=require('node:crypto')
const HOUR=3600000
const version='0.3.0'
const scenes=['auto','sign','board','poll','buzz','exam','lot','clock']
const roleToken=value=>typeof value==='string'&&/^[a-zA-Z0-9_-]{43}$/.test(value)
const actor={apply:'小组',jury:'评委',room:'学员'}
const now=()=>Date.now()
function createCenter({filename,linkBase,lan,clock=now}){
 const live=DB.getDB(filename),demo=DB.getDB(':memory:')
 const sessions=new Map(),queue=DB.queue(),recovery=require('./recovery.cjs').create(clock)
 const orgs=db=>db.prepare('SELECT name,id FROM org ORDER BY created DESC').all()
 const sessionLife=6*HOUR
 const expires=()=>clock()+sessionLife
 function session(db,row){
  const session=DB.token()
  const entry={db,org:row.id,name:row.name,uid:S.HOST,until:expires()}
  sessions.set(DB.hash(session),entry)
  return {session,org:{id:row.id,name:row.name,demo:db===demo},lan,version}
 }
 function cleanup(){
  recovery.purge()
  for(const [k,v] of sessions)if(clock()>=v.until)sessions.delete(k)
  for(const db of [live,demo])db.prepare('DELETE FROM invites WHERE expires<=?').run(clock())
 }
 function admin(auth,renew=true){
  const who=roleToken(auth)&&sessions.get(DB.hash(auth))
  check(who&&who.until>clock(),'请先登录工作区')
  if(renew)who.until=expires()
  return who
 }
 function invite(token,purpose){
  check(roleToken(token),'请重新扫描讲师的邀请')
  for(const db of [live,demo]){
   const raw=db.prepare('SELECT * FROM invites WHERE secret=? AND purpose=? AND expires>?').get(token,purpose,clock())
   if(raw)return {db,raw}
  }
  check(false,'邀请已过期或关闭，请联系主持人')
 }
 function guest(auth){
  check(roleToken(auth),'请重新扫描参与码')
  for(const db of [live,demo]){
   const row=db.prepare("SELECT i.org, i.kind, i.code, i.id, g.uid FROM guests g JOIN invites i ON g.invite=i.id WHERE g.secret=? AND i.expires>? AND i.purpose='phone'").get(DB.hash(auth),clock())
   if(row)return {db,org:row.org,guest:row,uid:row.uid}
  }
  check(false,'邀请已关闭或过期，请重新连接')
 }
 async function createOrg(db,body,isDemo=false,rows=null){
  const name=isDemo?'青川制造 · 演练空间':clean(body.name,'工作区名称',45,true)
  check(!db.prepare('SELECT 1 FROM org WHERE name=?').get(name),'已有同名工作区，请登录或换一个名称')
  const {salt,key}=isDemo?{salt:randomBytes(16),key:randomBytes(32)}:await DB.credential(body.password)
  const org=DB.id()
  await DB.transact(db,async()=>{
   db.prepare('INSERT INTO org VALUES(?,?,?,?,?)').run(org,name,salt,key,clock())
   if(isDemo)await S.seed(db,org)
   else if(rows)backup.restore(db,org,rows)
   else DB.record(db,org,'org','create')
  })
  return {id:org,name}
 }
 function describe(r){
  const base=linkBase()
  return {id:r.id,kind:r.kind,code:r.code,name:r.name,expires:r.expires,purpose:r.purpose,scene:r.scene,joinAllowed:!!r.joinAllowed,
   url:(r.purpose==='phone'?base.phone+'/phone#':base.admin+'/screen#')+r.secret,role:actor[r.kind]}
 }
 function shares(db,org){
  return db.prepare('SELECT * FROM invites WHERE org=? AND expires>? ORDER BY expires DESC').all(org,clock()).map(describe)
 }
 function share(who,body){
  const {db,org}=who,{kind,code,purpose}=body
  const target=S.target(db,org,kind,code)
  check(['phone','screen'].includes(purpose),'请选择参与入口或投屏')
  const hour=Number(body.hours||4)
  check(Number.isInteger(hour)&&hour>0&&hour<=24*30,'邀请有效期为 1 小时至 30 天')
  const show=body.joinAllowed===true&&purpose==='screen'
  const scene=scenes.includes(body.scene)?body.scene:'auto'
  let row=db.prepare('SELECT * FROM invites WHERE org=? AND kind=? AND code=? AND purpose=? AND expires>?').get(org,kind,code,purpose,clock())
  if(!row){
   row={id:DB.id(),org,kind,code,purpose,secret:DB.token(),name:target.name,expires:clock()+HOUR*hour,scene,joinAllowed:show?1:0}
   db.prepare('INSERT INTO invites(id,org,secret,kind,code,purpose,name,expires,scene,joinAllowed) VALUES(?,?,?,?,?,?,?,?,?,?)').run(row.id,org,row.secret,kind,code,purpose,row.name,row.expires,scene,row.joinAllowed)
   DB.record(db,org,'share',purpose,code)
  }else if(purpose==='screen'||body.extend===true){
   if(purpose==='screen'){row.scene=scene;row.joinAllowed=show?1:0}
   if(body.extend===true)row.expires=clock()+HOUR*hour
   db.prepare('UPDATE invites SET expires=?,scene=?,joinAllowed=? WHERE org=? AND id=?').run(row.expires,row.scene,row.joinAllowed,org,row.id)
  }
  return describe(row)
 }
 function connect(data,bearer){
  const {db,raw:r}=invite(data.invite,'phone')
  const {org,id,kind,code}=r
  const target=S.target(db,org,kind,code)
  let session=bearer
  const old=roleToken(session)&&db.prepare('SELECT uid FROM guests WHERE invite=? AND secret=?').get(id,DB.hash(session))
  if(data.confirmed===true)recovery.confirmed(db,r,session)
  if(!old){
   check(db.prepare('SELECT count(*) AS n FROM guests WHERE invite=?').get(id).n<2000,'本邀请连接数已满')
   session=DB.token()
   db.prepare('INSERT INTO guests VALUES(?,?,?,?)').run(DB.hash(session),id,'member-'+DB.id(),clock())
  }
  const pairing=data.recovery===true?recovery.request(db,r,session):null
  return {kind,code,session,name:target.name,demo:db===demo,pairing,resume:!!old&&recovery.assigned(db,r,old.uid)}
 }
 const failure=new Map()
 async function handle(route,data,bearer,client){
  cleanup()
  check(data&&typeof data==='object'&&!Array.isArray(data),'请求格式错误')
  if(client==='phone'||client==='mini'){
   if(route==='connect')return connect(data,bearer)
   check(route==='act','请使用参与者入口')
   const who=guest(bearer)
   return DB.transact(who.db,()=>S.act(who.db,who,data))
  }
  if(client==='screen'){
   check(route==='screen','投屏只允许读取展示内容')
   const {db,raw:r}=invite(bearer,'screen')
   const state=S.projected(db,r.org,r)
   const phone=r.joinAllowed&&db.prepare("SELECT * FROM invites WHERE org=? AND kind=? AND code=? AND purpose='phone' AND expires>?").get(r.org,r.kind,r.code,clock())
   if(phone)state.phone=describe(phone).url
   return {...state,lan,demo:db===demo}
  }
  check(client==='center','请使用工作台入口')
  if(route==='welcome')return {orgs:orgs(live),lan,version}
  if(route==='demo'){
   const row=orgs(demo)[0]||await createOrg(demo,{},true)
   return session(demo,row)
  }
  if(route==='create')return session(live,await createOrg(live,data))
  if(route==='restore')return session(live,await createOrg(live,data,false,await backup.readBytes(data.data,data.passphrase)))
  if(route==='login'){
   const row=live.prepare('SELECT * FROM org WHERE id=?').get(data.id||'')
   check(row,'请先选择工作区')
   const old=failure.get(row.id)
   check(!old||old.n<5||clock()-old.first>60000,'连续登录失败，请一分钟后再试')
   if(!await DB.verify(row,data.password)){
    failure.set(row.id,old&&clock()-old.first<60000?{...old,n:old.n+1}:{first:clock(),n:1})
    check(false,'请检查工作区和密码')
   }
   failure.delete(row.id)
   DB.record(live,row.id,'org','login')
   return session(live,row)
  }
  const who=admin(bearer,route!=='pulse'),{db,org}=who
  if(route==='pulse'){
   const {revision,stats}=S.target(db,org,'apply',data.code)
   return {revision,total:stats.total,pending:stats.pending}
  }
  if(route==='logout'){sessions.delete(DB.hash(bearer));return {}}
  if(route==='backup'){
   check(db===live,'演练工作区不备份')
   const file=await backup.exportBytes(db,org,data.passphrase)
   DB.record(db,org,'org','backup')
   return {file}
  }
  if(route==='state')return {...S.state(db,org),org:{name:who.name,id:org,demo:db===demo},lan,version,shares:shares(db,org)}
  if(route==='report')return S.report(db,org,data.code)
  if(route==='act')return DB.transact(db,()=>S.act(db,who,data))
  if(route==='recover')return recovery.approve(who,data)
  if(route==='case')return DB.transact(db,()=>S.saveCase(db,org,data))
  if(route==='share')return DB.transact(db,()=>share(who,data))
  if(route==='revoke')return DB.transact(db,async()=>{
   const result=db.prepare('DELETE FROM invites WHERE org=? AND id=?').run(org,data.id)
   check(result.changes===1,'邀请已失效')
   DB.record(db,org,'share','revoke')
   return {shares:shares(db,org)}
  })
  check(false,'操作不可用')
 }
 return {call:(...args)=>queue(()=>handle(...args)),close:()=>queue(async()=>{sessions.clear();live.close();demo.close()})}
}
module.exports={createCenter,version}
