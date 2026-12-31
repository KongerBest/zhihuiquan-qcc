// Self-contained offline preview of the native templates. No server or network access required.
const fs=require('fs')
const read=f=>fs.readFileSync('miniprogram/'+f,'utf8')
const app=JSON.parse(read('app.json'))
const bundle=[...app.pages,...fs.readdirSync('miniprogram/lib').filter(f=>f.endsWith('.js')).map(f=>'lib/'+f.slice(0,-3))]
const moduleText=p=>p==='lib/desk'?"module.exports={}":p==='lib/cloud-env'?"module.exports={env:'',name:''}":read(p+'.js')
const modules=bundle.map(p=>JSON.stringify(p)+': (require, module, Page)=>{\n'+moduleText(p)+'\n}').join(',\n')
const iconNotice=fs.readFileSync('tools/LUCIDE-LICENSE.txt','utf8')
const images={}
for(const f of fs.readdirSync('miniprogram/assets'))images['/assets/'+f]='data:image/png;base64,'+fs.readFileSync('miniprogram/assets/'+f,'base64')
const css=f=>read(f+'.wxss').replace(/@import "..\/..\/lib\/work.wxss";/g,read('lib/work.wxss')).replace('@import "../../lib/v2.wxss";',read('lib/v2.wxss')).replace(/\bpage\s*\{/g,'body{').replace(/\bimage\b/g,'img').replace(/\bview\b/g,'div').replace(/\bpicker\b/g,'.selector').replace(/(-?\d+)rpx/g,(_,n)=>(n<0?'max(':'min(')+(n/7.5)+'vw,'+(n*0.6)+'px)')
const markup=f=>read(f+'.wxml').replace(/<include src="..\/..\/lib\/timer.wxml"\/>/g,read('lib/timer.wxml')).replace(/{{[\s\S]*?}}/g,expr=>expr.replace(/</g,'&lt;').replace(/>/g,'&gt;')).replace(/<input([^>]+)\/>/g,'<input$1>').replace(/<image([^>]+)\/>/g,'<img$1>').replace(/src="/g,'asset="').replace(/<(\/?)(view|text|block|picker)\b/g,(_,s,t)=>'<'+s+({view:'div',text:'span',block:'section',picker:'zhq-select'}[t]))
const views={home:'pages/home/index',review:'pages/review/index',hub:'lib/hub'}
for(const route of app.pages)if(!read(route+'.wxml').includes('lib/hub.wxml'))views[route.split('/')[1]]=route
const templates=Object.entries(views).map(([key,file])=>'<template id="'+key+'">'+markup(file)+'</template>').join('')
function start(){
 const root=document.querySelector('main'),topbar=document.querySelector('header'),nav=document.querySelector('nav')
 const stack=[]
 const current=()=>stack[stack.length-1]
 const cache={}
 function load(id){
  if(cache[id])return cache[id]
  const mod={exports:{}}
  modules[id](name=>load('lib/'+name.split('/').pop()),mod,p=>{current().page=p})
  if(id.startsWith('lib/'))cache[id]=mod.exports
  return mod.exports
 }
 const wx=window.wx={
  showToast:o=>alert(o.title),
  showModal(o){if(o.showCancel===false)alert(o.title+'\n'+o.content);else o.success({confirm:confirm(o.title+' '+(o.content||''))})},
  getStorageSync:k=>JSON.parse(localStorage.getItem(k)),
  setStorageSync:(k,v)=>localStorage.setItem(k,JSON.stringify(v)),
  removeStorageSync:k=>localStorage.removeItem(k),
  pickLocalPptx(o){
    const input=document.createElement('input')
    input.type='file';input.accept='.pptx'
    input.onchange=()=>{
      const file=input.files[0]
      if(file)o.success({tempFiles:[{name:file.name,size:file.size,read:async(at,len)=>new Uint8Array(await file.slice(at,at+len).arrayBuffer())}]})
    }
    input.click()
  },
  pickMaterial(o){
   const input=document.createElement('input')
   input.type='file';input.accept=o.extension.map(x=>'.'+x).join(',')
   input.oncancel=()=>o.fail()
   input.onchange=()=>{
    const file=input.files[0]
    if(!file)return o.fail()
    o.success({tempFiles:[{name:file.name,size:file.size,read:async(at,len)=>new Uint8Array(await file.slice(at,at+len).arrayBuffer())}]})
   }
   input.click()
  },
  browserBase64:buffer=>{
   const bytes=new Uint8Array(buffer)
   let raw=''
   for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192))
   return btoa(raw)
  },
  browserDecode:s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer,
  downloadLocal(name,bytes){
    const anchor=document.createElement('a')
    anchor.href=URL.createObjectURL(new Blob([bytes],{type:'application/octet-stream'}))
    anchor.download=name;anchor.click()
    setTimeout(()=>URL.revokeObjectURL(anchor.href),10000)
  },
  setClipboardData:async o=>{try{await navigator.clipboard.writeText(o.data);alert('已复制')}catch{prompt('手动复制',o.data)}},
  getMenuButtonBoundingClientRect:()=>({height:0}),
  pageScrollTo:(o={})=>requestAnimationFrame(()=>{const el=o.selector&&root.querySelector(o.selector);window.scrollTo(0,el?el.getBoundingClientRect().top+window.scrollY-58:o.scrollTop||0)}),
  setNavigationBarTitle:o=>current().title=o.title,
  navigateBack:()=>back(),navigateTo:o=>openScreen(o.url,false),switchTab:o=>openScreen(o.url,true)
 }
 const phone=location.protocol==='http:'&&location.pathname==='/phone'
 if(phone){
  addEventListener('hashchange',()=>openScreen('pages/connect/index',true))
  wx.centerRehearsal=location.hostname==='127.0.0.1'&&/^#practice-[a-zA-Z0-9_-]{43}$/.test(location.hash)
  if(wx.centerRehearsal){
   wx.getStorageSync=k=>JSON.parse(sessionStorage.getItem('practice-'+k))
   wx.setStorageSync=(k,v)=>sessionStorage.setItem('practice-'+k,JSON.stringify(v))
   wx.removeStorageSync=k=>sessionStorage.removeItem('practice-'+k)
  }
  wx.centerURL=()=>wx.centerRehearsal?location.href.replace('#practice-','#'):location.href
  wx.centerPost=async(origin,route,body,session)=>{
   if(origin!==location.origin)throw Error('请使用当前电脑的邀请')
   const response=await fetch('/api/'+route,{method:'POST',redirect:'error',credentials:'omit',cache:'no-store',
     headers:{'content-type':'application/json','x-zhq-client':'phone',...(session?{Authorization:'Bearer '+session}:{})},body:JSON.stringify(body)})
   const r=await response.json()
   if(!r.ok)throw Object.assign(Error(r.message),{explain:r.message})
   return r.value
  }
 }
 function openScreen(url,reset){
  if(current()){current().scroll=window.scrollY;current().page.onHide?.()}
  if(reset)for(const item of stack)item.page.onUnload?.()
  if(reset)stack.length=0
  const [path,params]=url.replace(/^\//,'').split('?'),name=path.split('/')[1]
  const view=styles[name]?name:'hub'
  const state={view,path,title:labels[path],scroll:0}
  stack.push(state)
  load(path)
  const page=state.page
  page.setData=function(v){
    Object.assign(this.data,v)
    if((['apply','inspect','room','lab','coach','company','ppt','voice','path','jury','agenda','rehearsal','home','connect'].includes(view))&&current()===state){
      const before=state.drawCount
      queueMicrotask(()=>{if(current()===state&&before===state.drawCount)draw()})
    }
    if(v.timer&&current()===state){
      const el=root.querySelector('.clock')
      if(el){
        el.querySelector('.clock-value').textContent=(v.timer.over?'超时 ':'')+v.timer.text
        el.classList.toggle('overtime',v.timer.over)
        el.classList.toggle('last',v.timer.near)
      }
    }
  }
  page.onLoad(Object.fromEntries(new URLSearchParams(params)))
  if(view==='home')page.setData({top:18,height:36,right:18})
  if(page.onShow)page.onShow()
  draw();window.scrollTo(0,0)
 }
 function back(){
  if(stack.length<2)return
  current().page.onUnload?.()
  stack.pop()
  if(current().page.onShow)current().page.onShow()
  draw();window.scrollTo(0,current().scroll)
 }
 topbar.querySelector('button').onclick=back
 function draw(){
  const state=current(),page=state.page
  state.drawCount=(state.drawCount||0)+1
  document.querySelector('#styles').textContent=styles[state.view]
  topbar.hidden=state.view==='home'
  topbar.querySelector('button').hidden=stack.length===1
  topbar.querySelector('strong').textContent=state.title
  nav.hidden=phone||stack.length!==1
  nav.replaceChildren()
  for(const tab of tabs){
    const btn=document.createElement('button'),img=document.createElement('img'),active=tab.pagePath===state.path
    img.src=images['/'+(active?tab.selectedIconPath:tab.iconPath)]
    if(active)btn.className='selected'
    btn.append(img,tab.text);btn.onclick=()=>openScreen(tab.pagePath,true);nav.append(btn)
  }
  const fragment=document.querySelector('template#'+state.view).content.cloneNode(true)
  function walk(el,scope){
    // Evaluate only expressions from local WXML source, passing user input as values.
    function expr(code){return Function('scope','with(scope){return ('+code+')}')(scope)}
    function expand(s){return s.replace(/{{(.*?)}}/g,(_,code)=>expr(code))}
    if(el.nodeType===3){el.textContent=expand(el.textContent);return}
    if(el.nodeType!==1)return
    if(el.hasAttribute('wx:for')){
      const list=expr(el.getAttribute('wx:for').slice(2,-2))||[]
      const key=el.getAttribute('wx:for-item')||'item'
      el.removeAttribute('wx:for')
      const indexName=el.getAttribute('wx:for-index')||'index'
      list.forEach((item,index)=>{const copy=el.cloneNode(true);el.before(copy);walk(copy,{...scope,[key]:item,[indexName]:index})})
      el.remove();return
    }
    if(el.hasAttribute('wx:if')&&!expr(el.getAttribute('wx:if').slice(2,-2))){el.remove();return}
    const range=el.getAttribute('range')
    for(const a of [...el.attributes])a.value=expand(a.value)
    if(el.tagName==='IMG')el.src=images[el.getAttribute('asset')]||el.getAttribute('asset')
    for(const c of [...el.childNodes])walk(c,scope)
    if(el.tagName==='ZHQ-SELECT'){
       el.classList.add('selector')
       const date=el.getAttribute('mode')==='date'
       const field=document.createElement(date?'input':'select')
       if(date){field.type='date';field.min=el.getAttribute('start')||''}
       else expr(range.slice(2,-2)).forEach((name,i)=>field.add(new Option(name,i)))
       field.value=el.getAttribute('value')
       el.append(field)
       Object.defineProperty(el,'value',{get:()=>field.value})
    }else if(el.hasAttribute('value'))el.value=el.getAttribute('value')
    for(const [attr,event] of [['bindinput','input'],['bindtap','click'],['bindchange','change']]){
      const method=el.getAttribute(attr)
      if(!method)continue
      el.addEventListener(event,ev=>{
        if(ev.isComposing)return
        const pos=el.selectionStart,idx=[...root.querySelectorAll('input,textarea')].indexOf(el),mode=page.data.mode
        page[method]({currentTarget:el,detail:{value:el.value}})
        if(current()!==state)return
        const scroll=window.scrollY
        draw()
        if(event==='input'){
          const field=root.querySelectorAll('input,textarea')[idx]
          if(field)field.focus({preventScroll:true})
          if(field&&pos!=null&&field.type!=='number')field.setSelectionRange(pos,pos)
        }
        window.scrollTo(0,page.data.mode===mode?scroll:0)
      })
    }
  }
  const scope={lesson:null,checks:null,sheets:null,question:null,card:null,labels:null,followup:0,...page.data}
  for(const el of [...fragment.children])walk(el,scope)
  root.replaceChildren(fragment)
 }
 addEventListener('pagehide',()=>current().page.onHide?.())
 openScreen(phone?'pages/connect/index':'pages/home/index',true)
}
const labels=Object.fromEntries(app.pages.map(path=>[path,JSON.parse(read(path+'.json')).navigationBarTitleText]))
const styles=Object.fromEntries(Object.entries(views).map(([key,path])=>[key,css(path)]))
fs.writeFileSync('质慧圈试用.html',`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data: blob:; style-src 'unsafe-inline'; script-src 'unsafe-inline' 'unsafe-eval'; connect-src 'none'; base-uri 'none'; form-action 'none'"><meta name="viewport" content="width=device-width,initial-scale=1"><title>质慧圈 · 本地试用</title>
<!-- ${iconNotice} -->
<style>body{max-width:450px;margin:auto;padding-bottom:76px}button,input,textarea,select{border:0;background:white;font:inherit;color:inherit}select{width:100%;color:#2054df;padding:14px 0}section{display:contents}[bindtap],button{cursor:pointer}button:active,[bindtap]:active{opacity:.7}img{object-fit:contain}header{position:sticky;z-index:5;top:0;text-align:center;background:#f4f8ff;line-height:48px}header button{position:absolute;left:10px;color:#2159de;background:none}nav:not([hidden]){display:flex;position:fixed;bottom:0;width:100%;max-width:450px;background:white;padding:9px 0 12px;box-shadow:0 -1px 15px #2138690a;z-index:10}nav button{flex:1;color:#607189;font-size:12px}nav img{width:25px;height:25px;margin:0 auto 3px}nav .selected{color:#205ded}input{min-width:0;padding:0}textarea{resize:none}${css('app')}</style><style id="styles"></style>
<style>.selector{display:block;position:relative}.selector>select,.selector>input[type=date]{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer;margin:0}.selector:focus-within{outline:1px solid #438aff}</style>
<header><button>‹ 返回</button><strong></strong></header><main></main><nav></nav>${templates}<script>
const modules={${modules}},styles=${JSON.stringify(styles)},tabs=${JSON.stringify(app.tabBar.list)},labels=${JSON.stringify(labels)},images=${JSON.stringify(images)}
;(${start.toString()})()
</script></html>`)
