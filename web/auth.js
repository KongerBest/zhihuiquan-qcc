let loginNo=0
actions['desk-help']=()=>UI.modal('如何登录讲师工作台',`
 <ol class="login-steps">
  <li><strong>在微信里打开「质慧圈QCC助手」</strong><p>使用发起活动的微信账号，打开 0.4.2 或更高版本的体验版。</p></li>
  <li><strong>在小程序内扫码</strong><p>首页点「连接电脑」，选择「扫码登录网页版」，对准本页二维码。手机和电脑可以使用不同网络。</p></li>
  <li><strong>核对四位数字</strong><p>确认是自己的电脑、两端数字一致后，在手机上点「数字一致，确认登录」。若二维码过期，请重新获取。</p></li>
 </ol>
 <p class="login-safety">${icon('ShieldCheck',17)}请勿转发登录码。离开电脑后，可在手机「连接电脑」里远程退出。</p>`)
async function welcome(){
 const seq=++loginNo
 if(UI.dispose)UI.dispose()
 UI.dispose=null
 close();s.task++;s.info=null;remember('')
 document.title='微信扫码登录 · 质慧圈 QCC 助手'
 document.body.classList.remove('menu')
 $('#root').innerHTML=`
 <main class="desk-login">
  <header class="login-head">
   <div class="login-logo"><img src="./brand.png" alt="" width="36" height="36"><strong>质慧圈</strong><span>讲师工作台</span></div>
   <button data-action="desk-help">${icon('CircleHelp',17)}登录帮助</button>
  </header>
  <div class="login-body">
   <section class="login-ticket" aria-labelledby="login-title">
    <div class="login-main">
     <h1 id="login-title"><svg aria-hidden="true" width="31" height="28" viewBox="0 0 34 30" fill="#07b964">
      <path d="M12 1C5.6 1 .5 5.4.5 10.8c0 3.1 1.7 5.8 4.5 7.6l-1.1 3.9 4.3-2.2c1.2.3 2.5.5 3.7.5-.2-.6-.3-1.4-.3-2.1 0-5.5 5.2-9.9 11.6-9.9C22 4.3 17.5 1 12 1Z"/><path d="M33.5 18.6c0-4.8-4.6-8.7-10.3-8.7s-10.3 3.9-10.3 8.7c0 4.7 4.6 8.6 10.3 8.6 1.2 0 2.3-.2 3.4-.5l3.8 2.1-1-3.4c2.5-1.6 4.1-4 4.1-6.8Z"/>
      <g fill="white"><circle cx="8" cy="8" r="1.55"/><circle cx="16" cy="8" r="1.55"/><circle cx="19.8" cy="16.3" r="1.3"/><circle cx="26.6" cy="16.3" r="1.3"/></g>
     </svg>微信扫码登录 · 内测</h1>
     <p class="login-how">打开「质慧圈QCC助手」小程序</p>
     <p class="login-path">首页 ${icon('ChevronRight',14)} 连接电脑 ${icon('ChevronRight',14)} 扫码登录网页版</p>
     <div id="desk-qr" aria-live="polite"><div class="login-wait">${icon('ScanLine',34)}正在获取登录码…</div></div>
     <div class="login-controls" hidden>
      <span id="desk-state" role="timer"></span>
      <button data-action="retry" aria-label="刷新登录码">${icon('RefreshCw',14)}刷新</button>
     </div>
    </div>
    <div class="login-match">
     <div><strong>核对数字</strong><p>一致后在手机确认登录</p></div>
     <b id="desk-pin" aria-label="等待登录码"><i>–</i><i>–</i><i>–</i><i>–</i></b>
    </div>
   </section>
   <p class="login-foot">${icon('ShieldCheck',16)}仅限本人扫码<span>·</span>登录有效期 8 小时</p>
  </div>
 </main>`
 const box=$('#desk-qr'),msg=$('#desk-state'),pin=$('#desk-pin'),controls=$('.login-controls')
 function clearLogin(){
  controls.hidden=true
  pin.innerHTML='<i>–</i>'.repeat(4)
  pin.setAttribute('aria-label','当前没有核对数字')
 }
 const showRetry=t=>{
  clearLogin()
  box.innerHTML='<div class="login-wait">'+icon('QrCode',34)+help(t)+btn('retry','重新获取登录码','RefreshCw','primary')+'</div>'
 }
 let r
 try{r=await UI.send('start',{},'')}catch(e){return showRetry(e.message)}
 if(seq!==loginNo)return
 const qr=UI.qrCode('ZHQLOGIN:1:'+r.id,8)
 box.innerHTML='<div class="login-frame"><img src="'+qr+'" alt="质慧圈网页登录码"></div>'
 pin.innerHTML=Array.from(String(r.pin),x=>'<i>'+h(x)+'</i>').join('')
 pin.setAttribute('aria-label',String(r.pin).split('').join(' '))
 controls.hidden=false
 const end=Date.now()+120000
 let reconnect=false,expired=false
 function countdown(){
  if(seq!==loginNo||!box.isConnected){clearInterval(tick);return}
  const left=Math.ceil((end-Date.now())/1000)
  if(left<=0){expired=true;clearInterval(tick);showRetry('二维码已过期');return}
  const time=Math.floor(left/60)+':'+String(left%60).padStart(2,'0')
  msg.textContent=reconnect?'连接中断，正在重试':time+' 后过期'
  msg.classList.toggle('soon',left<=20||reconnect)
 }
 const tick=setInterval(countdown,1000)
 countdown()
 async function poll(){
  if(seq!==loginNo||expired||Date.now()>=end)return
  if(!document.hidden){
   try{
    const v=await UI.send('status',{},r.token)
    if(seq!==loginNo||expired)return
    reconnect=false
    if(!v.waiting){
     clearInterval(tick);loginNo++;remember(r.token)
     clearLogin()
     box.innerHTML='<div class="login-wait">'+icon('CircleCheck',38)+'手机已确认，正在同步工作台…</div>'
     try{await jump('overview')}catch(e){handle(e);if(box.isConnected)box.innerHTML=btn('resume','重试进入工作台','RefreshCw','primary')}
     return
    }
   }catch(e){
    if(seq!==loginNo||expired)return
    if(e.expired){clearInterval(tick);return showRetry('登录已取消或二维码已失效')}
    reconnect=true
   }
  }
  setTimeout(poll,2000)
 }
 setTimeout(poll,1800)
}
actions.retry=welcome
actions.resume=()=>jump('overview')
actions.logout=async()=>{
 if(!confirm('退出当前电脑的云端工作台？'))return
 try{await api('logout')}catch{alert('云端退出尚未确认，请在手机「连接电脑」中退出这台设备。')}finally{remember('');location.reload()}
}
let checking=false
async function sync(){
 if(!s.session||!s.info||checking||document.hidden)return
 const task=s.task,session=s.session
 const canUpdate=()=>task===s.task&&session===s.session&&!s.active&&!s.uploading&&!$('#dialog').open&&!document.querySelector('#view :is(textarea,input,select):focus,#view input[type=file]:valid:focus')
 const project=s.page==='project'
 const onCases=s.page==='cases'
 const update=['overview','events','rooms','juries','jobs','cases','projects','reports','project'].includes(s.page)&&canUpdate()&&!$('#view input[type=search]')?.value
 checking=true
 try{
  const info=await api(update||onCases?'state':'status',{},true)
  if(onCases&&task===s.task&&session===s.session&&s.info.cases.some(c=>!info.cases.some(x=>x.ref===c.ref&&x.grant===c.grant))){
   close();s.info=info;pages.cases();toast('授权已变更，已移除失效案例')
  }
  if(update&&canUpdate()&&JSON.stringify(info)!==JSON.stringify(s.info)){
   if(project&&($('#view form textarea')?.value||$('#view input:checked'))){
    if($('#online'))$('#online').textContent='有新进度，请先保留输入'
    return
   }
   const top=window.scrollY
   s.info=info;shell()
   await pages[s.page](s.code,s.tab,true)
   if(task===s.task)window.scrollTo(0,top)
  }
  if($('#online'))$('#online').textContent='已同步 '+new Date().toLocaleTimeString('zh-CN',{hour12:false})
 }catch(e){if($('#online'))$('#online').textContent='连接中断，正在重试'}
 finally{checking=false}
}
setInterval(sync,5500)
document.addEventListener('visibilitychange',sync)
window.addEventListener('online',sync)
