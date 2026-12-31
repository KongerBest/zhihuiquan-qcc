'use strict'
const http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const {createCenter,version}=require('./core.cjs')
const {maxBytes}=require('./backup.cjs')
const {gzipSync}=require('node:zlib')
const assert=(ok,reason)=>{if(!ok)throw Object.assign(Error(reason),{explain:reason})}
const local='127.0.0.1'
const isPrivate=ip=>/^10\.|^192\.168\.|^172\.(1[6-9]|2\d|3[0-1])\./.test(ip)
const addresses=()=>Object.entries(os.networkInterfaces()).flatMap(([name,values])=>values.filter(x=>x.family==='IPv4'&&!x.internal&&isPrivate(x.address)).map(x=>({name,ip:x.address})))
const mime={'.css':'text/css','.js':'text/javascript','.png':'image/png','.svg':'image/svg+xml','.html':'text/html','.txt':'text/plain'}
const common={'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cross-Origin-Resource-Policy':'same-origin','Cache-Control':'no-store','X-Frame-Options':'DENY','Permissions-Policy':'camera=(),microphone=(),geolocation=()'}
const csp="default-src 'none'; base-uri 'none'; form-action 'none'; connect-src 'self'; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; script-src 'self'; frame-ancestors 'none'"
const mobileCsp=csp.replace("script-src 'self'","script-src 'unsafe-eval' 'unsafe-inline'")
const base=path.join(__dirname,'public')
function send(r,status,data,content='application/json',policy=csp,extra={}){
 if(r.destroyed)return
 r.writeHead(status,{...common,'Content-Type':content+(content.startsWith('text')||content==='application/json'?'; charset=utf-8':''),'Content-Security-Policy':policy,...extra})
 r.end(data)
}
function error(r,m,status=400){
 send(r,status,JSON.stringify({ok:false,message:m}))
}
function read(req,max=350000){
 return new Promise((resolve,reject)=>{
  let size=0,parts=[]
  req.on('error',reject)
  req.on('data',c=>{
   size+=c.length
   if(size>max){parts=[];reject({explain:'一次提交的数据过大'})}
   else parts.push(c)
  })
  req.on('end',()=>{
   try{resolve(JSON.parse(Buffer.concat(parts).toString('utf8')))}
   catch{reject({explain:'数据格式不正确'})}
  })
 })
}
function files(url,remote){
 if(url==='/favicon.ico')return ['', 'image/png']
 if(remote)return
 const table={'/':'index.html','/screen':'screen.html','/walkthrough':'walkthrough.html','/license':'license.txt'}
 const file=Object.hasOwn(table,url)?table[url]:/^\/[a-z][a-z0-9-]{0,31}\.(js|css|png|svg)$/.test(url)?url.slice(1):null
 if(!file||!fs.existsSync(path.join(base,file)))return
 return [fs.readFileSync(path.join(base,file)),mime[path.extname(file)]]
}
function defaultPath(){
 return path.join(process.env.LOCALAPPDATA||os.homedir(),'ZhiHuiQuan','center-v3','workspaces.sqlite')
}
async function launch({port=48726,lan='',filename=defaultPath()}={}){
 assert(Number.isInteger(port)&&(port===0||port>=1024&&port<65536),'端口需为 1024 至 65535')
 assert(!lan||addresses().some(x=>x.ip===lan),'未找到所选局域网网卡')
 if(filename!==':memory:')fs.mkdirSync(path.dirname(filename),{recursive:true,mode:0o700})
 let actual=0
 const origins=()=>({admin:'http://'+local+':'+actual,phone:'http://'+(lan||local)+':'+actual})
 const core=createCenter({filename,linkBase:origins,lan:!!lan})
 const servers=[],buckets=new Map()
 // The same public, credential-free shell serves every participant. Never cache API responses.
 let phoneShell
 function phone(accept=''){
  if(!phoneShell){
   const plain=Buffer.from(fs.readFileSync(path.join(__dirname,'..','质慧圈试用.html'),'utf8').replace("connect-src 'none'","connect-src 'self'"))
   phoneShell={plain,gzip:gzipSync(plain,{level:5})}
  }
  const gzip=accept.split(',').some(v=>/^gzip(?:\s*;\s*q\s*=\s*(?:1(?:\.0{0,3})?|0?\.\d{0,2}[1-9]\d{0,2}))?$/i.test(v.trim()))
  const headers={Vary:'Accept-Encoding',...(gzip?{'Content-Encoding':'gzip'}:{})}
  return [gzip?phoneShell.gzip:phoneShell.plain,'text/html',mobileCsp,headers]
 }
 function limited(key,max){
  const at=Date.now(),b=buckets.get(key)
  if(!b||at-b.at>10000){
   if(buckets.size>1200)for(const [id,row] of buckets)if(at-row.at>10000)buckets.delete(id)
   buckets.set(key,{at,n:1});return false
  }
  return ++b.n>max
 }
 function create(ip){
  const remote=ip!==local
  return http.createServer({requestTimeout:60000,headersTimeout:12000,maxHeaderSize:12000},async(req,res)=>{
   try{
    const host=ip+':'+actual,origin='http://'+host,url=req.url
    if(req.headers.host!==host||req.socket.localAddress!==ip||!remote&&req.socket.remoteAddress!==local)return error(res,'请用工作台显示的地址打开',403)
    if(req.method==='GET'){
     if(!remote&&url==='/local-info')return send(res,200,JSON.stringify({name:'zhq-center',version,lan:!!lan}))
     if(limited('html-'+req.socket.remoteAddress,160))return error(res,'请求过快',429)
     const out=url==='/phone'?phone(req.headers['accept-encoding']):files(url,remote)
     return out?send(res,200,...out):error(res,'页面不存在',404)
    }
    const m=/^\/api\/([a-z]+)$/.exec(url)
    if(req.method!=='POST'||!m)return error(res,'入口无效',405)
    const route=m[1],client=req.headers['x-zhq-client']
    if(!['mini','phone','center','screen'].includes(client)||remote&&!['mini','phone'].includes(client))return error(res,'请使用参与者入口',403)
    if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))return error(res,'请求格式错误',415)
    if(req.headers.origin!==origin&&!(client==='mini'&&!req.headers.origin))return error(res,'请在本机工作台页面操作',403)
    if(remote&&!['connect','act'].includes(route))return error(res,'工作台仅在讲师电脑开放',403)
    const ipKey=req.socket.remoteAddress
    if(limited(ipKey,remote?360:720)||route==='connect'&&limited('connect-'+ipKey,32))return error(res,'操作频繁，请稍后再试',429)
    const auth=(/^Bearer ([a-zA-Z0-9_-]{43})$/.exec(req.headers.authorization||'')||[])[1]||''
    const data=await read(req,route==='restore'&&client==='center'?maxBytes*1.5+5000:400000)
    const value=await core.call(route,data,auth,client)
    if(route==='backup'&&client==='center')return send(res,200,value.file,'application/octet-stream')
    send(res,200,JSON.stringify({ok:true,value}))
   }catch(e){
    if(!e.explain)console.warn('操作未完成',String(e.code||e.name||'internal').slice(0,30))
    const reason=e.explain||'操作未完成，请刷新核对'
    error(res,reason,reason==='请先登录工作区'?401:400)
   }
  })
 }
 const listen=(ip,port)=>new Promise((resolve,reject)=>{
  const server=create(ip);servers.push(server)
  server.once('error',reject)
  server.listen({host:ip,port,exclusive:true},()=>{server.removeListener('error',reject);resolve(server.address().port)})
 })
 async function close(){
  await Promise.all(servers.map(s=>new Promise(done=>{if(!s.listening)return done();s.close(done);s.closeAllConnections()})))
  await core.close()
 }
 try{
  actual=await listen(local,port)
  if(lan)await listen(lan,actual)
  return {...origins(),port:actual,close}
 }catch(err){await close();throw err}
}
async function inspectExisting(){
 try{
  const res=await fetch('http://127.0.0.1:48726/local-info',{signal:AbortSignal.timeout(1600),redirect:'error'})
  if(!res.ok)return null
  const app=await res.json()
  return app.name==='zhq-center'&&app.version===version?app:null
 }catch{return null}
}
function openWindow(url,args){
 if(process.platform==='win32'&&!args.includes('--no-open')){
  const open=require('node:child_process').spawn('explorer.exe',[url],{windowsHide:true,stdio:'ignore'})
  open.on('error',()=>console.log('请在浏览器中手动打开上方地址'))
 }
}
async function verify(){
 const ctx=await launch({port:0,filename:':memory:'})
 try{
  const call=async(route,session)=>{
   const r=await fetch(ctx.admin+'/api/'+route,{method:'POST',headers:{'content-type':'application/json',origin:ctx.admin,'x-zhq-client':'center',...(session?{authorization:'Bearer '+session}:{})},body:'{}'})
   const result=await r.json()
   assert(result.ok,'启动校验未通过')
   return result.value
  }
  const auth=await call('demo')
  const state=await call('state',auth.session),report=await call('report',auth.session)
  assert(state.org.demo&&state.rooms[0].count===8&&report.all.total===4,'请检查演练数据')
  for(const url of ['/','/screen','/phone','/walkthrough','/walkthrough.js','/walkthrough.css','/shared.js','/app.js','/ui.css','/reports.js']){
   const page=await fetch(ctx.admin+url)
   assert(page.ok&&(await page.text()).length>100,'缺少本机页面')
  }
  console.log('ZHQ '+version+' LOCAL TEST OK')
 }finally{await ctx.close()}
}
async function main(){
 const args=process.argv.slice(2)
 if(args.includes('--check'))return verify()
 const suffix=args.includes('--demo')?'#demo':''
 if(args.includes('--addresses')){for(const n of addresses())console.log(n.ip,n.name);return}
 const existing=await inspectExisting()
 if(existing){
  assert(!!existing.lan===args.includes('--lan'),'已经开启另一种模式，请先关闭原来的工作台窗口再切换。')
  const url='http://127.0.0.1:48726/'+suffix
  console.log('已在运行，请用浏览器打开 '+url)
  openWindow(url,args)
  return
 }
 let lan=''
 if(args.includes('--lan')){
  const items=addresses()
  assert(items.length,'未检测到专用 IPv4 网络，请连接可信局域网')
  console.log('局域网参与使用明文传输。仅在可信内部网络开启，请勿传输保密材料。')
  for(const [n,x] of items.entries())console.log('  '+(n+1)+'  '+x.name+'   '+x.ip)
  const ask=require('node:readline/promises').createInterface({input:process.stdin,output:process.stdout})
  const choice=await ask.question('请选择课堂网卡序号，直接回车取消 > ');ask.close()
  if(!choice)return
  const item=items[Number(choice)-1];assert(item,'未选择有效的网卡')
  lan=item.ip
 }
 const ctx=await launch({lan})
 console.log('质慧圈 QCC 助手 · 电脑工作台 '+version)
 const url=ctx.admin+'/'+suffix
 console.log('请用浏览器打开 '+url)
 console.log(lan?'已启用局域网参与，讲师后台仍只允许本机访问。':'已启用本机模式，手机暂不能接入。')
 console.log('资料目录 '+path.dirname(defaultPath()))
 console.log('使用期间请保持本窗口打开，结束时按 Ctrl+C。')
 openWindow(url,args)
 let closing=false
 const stop=async()=>{if(!closing){closing=true;await ctx.close()}}
 process.once('SIGINT',stop);process.once('SIGTERM',stop)
}
if(require.main===module)main().catch(err=>{
 console.error(err.code==='EADDRINUSE'?'端口已在使用，请检查工作台是否已经运行。':err.explain||'启动失败，请检查 Node 版本与资料目录权限。')
 process.exitCode=1
})
module.exports={launch,defaultPath,addresses}
