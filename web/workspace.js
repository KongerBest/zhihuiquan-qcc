const meta={
 apply:['申报活动','我要填报','ZHQA:'],
 room:['互动课堂','加入课堂','ZHQ2:'],
 jury:['联席评审','加入评审','ZHQJ:']
}
actions.invite=({kind,code})=>{
 const [title,path,start]=meta[kind]
 const text='请打开微信小程序「质慧圈QCC助手」→「'+path+'」，输入'+title+'码 '+code
 const url=UI.qrCode(start+code,10)
 modal('邀请参与 · '+title,'<div class="desk-auth"><img src="'+url+'" alt="参与二维码"><h2>'+h(code)+'</h2>'+help('在小程序「'+path+'」中扫码，或直接输入上方代码。')+
 '<div class="actions space">'+btn('copy','复制邀请','Copy','primary',{value:text})+'<a class="btn" href="'+url+'" download="质慧圈-'+h(title)+'参与码.gif">下载二维码</a></div></div>'+help('请只发给对应的参与人员。登录工作台的二维码不能用于邀请。'))
}
actions.screen=({kind,code})=>{
 const id=crypto.randomUUID(),bc=new BroadcastChannel('zhq-show-'+id)
 const token=s.session
 let stop=false,busy=false,last=Date.now()
 const timer=setInterval(()=>{if(stop||s.session!==token||Date.now()-last>40000){bc.close();clearInterval(timer)}},10000)
 bc.onmessage=async()=>{
  if(busy||stop||token!==s.session)return
  busy=true;last=Date.now()
  try{
   const value=await api('screen',{kind,code,scene:'auto'},true)
   bc.postMessage({ok:true,value})
  }catch(e){if(e.expired||token!==s.session){stop=true;bc.postMessage({ok:false})}}
  finally{busy=false}
 }
 window.open('./screen.html#'+id,'_blank','noopener,noreferrer')
 toast('请保持工作台开启，关闭投屏标签页即可结束')
}
pages.settings=()=>render(header('登录与同步','云端版 · 0.4.0')+'<div class="stack">'+
 panel('当前电脑',UI.definition([['微信身份','扫码确认的微信账号'],['同步范围','本人发起的申报、项目、课堂与评审'],['登录时长','最多 8 小时，可在小程序「连接电脑」中退出'],['同步方式','保持页面打开，前台自动检查变化。填写审核意见时请先保存再切换。']]),btn('logout','退出登录','LogOut'))+
 panel('邀请组长、学员和评委',Object.entries(meta).map(([k,[title,path]])=>row('<strong>'+title+'</strong>'+help('在小程序「'+path+'」中扫码或输入活动码'),nav(({apply:'events',room:'rooms',jury:'juries'})[k],'查看活动','','ArrowRight','soft compact'))).join(''))+
 panel('本地演练',help('原 Windows 工作台、局域网记录与微信云端分开保存。请勿将演练资料作为正式记录。'))+'</div>')
