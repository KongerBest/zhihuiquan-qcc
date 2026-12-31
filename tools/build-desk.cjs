'use strict'
// Reuse the Windows renderer only. No local authentication, LAN shares or SQLite files.
const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm')
const pages=process.argv.includes('--pages')
const gateway='https://api.example.invalid'
const dst=pages?'output/zhq-pages/':'output/zhq-web/',src='center/public/'
fs.mkdirSync(dst,{recursive:true})
const read=f=>fs.readFileSync(f,'utf8').replace(/\r/g,'\n')
const local=f=>read(src+f),web=f=>read('web/'+f)
const files=new Set()
function emit(name,content){
 if(typeof content==='string'){
  content=content.replaceAll('src="/','src="./').replaceAll('href="/','href="./')
  if(pages&&name.endsWith('.html')){
   content=content.replace("connect-src 'self';","connect-src 'self' "+gateway+"/zhq-api;")
   assert(content.includes(gateway+'/zhq-api;'))
  }
  if(pages&&name==='ui.js'){
   content=content.replace("fetch('/zhq-api',","fetch('"+gateway+"/zhq-api',")
   assert(content.includes("fetch('"+gateway+"/zhq-api',"))
  }
  if(name.endsWith('.js'))new vm.Script(content,{filename:name})
 }
 files.add(name);fs.writeFileSync(dst+name,content)
}
for(const f of 'shared.js jobs.js reports.js ledger.js room.js jury.js screen.css reports.css license.txt icons.svg brand.png apply.png'.split(' '))emit(f,fs.readFileSync(src+f))
for(const f of ['index.html','screen.html']){
 emit(f,local(f).replace('<head>',"<head>\n<meta name=\"referrer\" content=\"no-referrer\"><meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'\">").replaceAll(/(\.(css|js))"/g,'$1?v=041"'))
}
emit('flow.svg',require('../web/waves.cjs'))
emit('ui.css',local('ui.css')+'\n'+web('desk.css'))
emit('ui.js',local('ui.js').replace(/async function api[\s\S]*?(?=const act=)/,()=>web('api.js')+'\n')
 .replaceAll('zhq-center','zhq-desk-v1').replace('window.UI={','window.UI={send,'))
emit('apply.js',local('apply.js')
 .replace('signal=value;showSignal()',`signal=value;showSignal()
    if(value.revision!==activity.event.revision&&!chosen.size&&!$('#dialog').open&&!s.active&&!document.activeElement?.matches('input,textarea,select'))await actions['event-update']()`)
 .replaceAll('p.caseAllowed','p.cloudAllowed')
 .replace('进入讲师电脑开放的申报入口填报',"在质慧圈QCC助手中输入活动码 '+e.code+' 填报")
 .replace('请使用邀请链接','请发送申报活动码'))
const workspace=local('workspace.js').split('\n')
emit('workspace.js',workspace.slice(0,4).concat(workspace.filter(l=>l.startsWith('const timer=')||l.startsWith('function UIHidden(')),web('workspace.js'),workspace.slice(workspace.findIndex(l=>l.startsWith('function caseList')))).join('\n').replace("UIHidden('id',id)+field('title'","UIHidden('id',id)+UIHidden('version',c.created||0)+field('title'"))
emit('app.js',local('app.js')
 .replace(/let welcomeInfo[\s\S]*?(?=function shell)/,()=>web('auth.js')+'\n')
 .replace(/Object.assign\(forms,[\s\S]*?(?=function job)/,"actions.refresh=()=>jump(s.page,s.code,s.tab,true)\n")
 .replace(/ if\(location.hash[\s\S]*?(?= if\(s.session\)await jump)/,'')
 .replace('数据与邀请','登录与同步').replace('独立工作区','微信扫码登录')
 .replace("'+(a.lan?'局域网已开启':'仅本机运行')+'",'<span id="online">云端已连接</span>')
 .replace('切换工作区','退出登录').replace('电脑本机','微信云端').replace('数据仅保存在这台电脑。','手机与电脑自动同步。'))
emit('screen.js',local('screen.js').replace(/ async function poll\([\s\S]*?(?= const cycle=)/,()=>web('screen.js')+'\n')
 .replace('{43}', '{36}').replace('if(!r.phone)return \'\'',"return ''"))
if(pages){
 emit('_headers',web('pages-headers.txt'))
 // Keep the public pages.dev hostname out of the list of trusted sign-in origins.
 emit('_redirects','https://your-pages-project.pages.dev/* https://desk.example.invalid/:splat 302\n')
}
for(const file of fs.readdirSync(dst))assert(files.has(file),'Unexpected output file '+file)
for(const f of ['app.js','ui.js','workspace.js','screen.js'])assert(!/\/api\/|zhq-center|仅本机运行|enter\('demo'/.test(read(dst+f)),f)
console.log('Built '+files.size+' public files')
