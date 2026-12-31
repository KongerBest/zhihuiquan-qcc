const Desk=require('../../lib/desk')
const C=require('../../lib/center-link'),V=require('../../lib/v2')
Page({
 data:{internal:false,login:null,devices:[],webError:'',confirming:false,done:false,remote:false,practice:false,pairing:null,code:'',host:'',busy:false,error:'',browser:false},
 onLoad(){this.setData({internal:Desk.internal(),browser:!!wx.downloadLocal,practice:!!wx.centerRehearsal});if(wx.centerURL)this.setCode(wx.centerURL())
 },
 onShow(){this.listDevices()},
 async listDevices(){
  if(this.data.browser||!this.data.internal)return
  const seq=this.seq=(this.seq||0)+1
  try{
   const items=await Desk.call('devices')
   if(seq===this.seq)this.setData({devices:items.map(d=>({...d,time:V.time(d.since),end:V.time(d.expires).slice(-5)}))})
  }catch(e){if(seq===this.seq)this.setData({webError:'无法查询已登录设备，请检查网络后重试'})}
 },
 copyWeb(){if(this.data.internal)wx.setClipboardData({data:Desk.url})},
 webScan(){
  if(!this.data.internal)return
  if(!wx.scanCode)return V.toast('请在手机微信中扫码')
  wx.scanCode({onlyFromCamera:true,scanType:['qrCode'],success:r=>{
   const m=/^ZHQLOGIN:1:(\d{13}-[a-f0-9]{40})$/.exec(r.result)
   if(m)this.inspect(m[1])
   else this.setData({webError:'请扫描云端讲师工作台的登录码'})
  },fail:()=>V.toast('未读取到二维码')})
 },
 async inspect(id){
  if(!this.data.internal||this.data.confirming)return
  this.setData({webError:'',confirming:true,done:false})
  try{
   const r=await Desk.call('inspect',id)
   this.setData({login:{id,pin:r.pin,time:V.time(r.until).slice(-5)}})
   V.scroll()
  }catch(e){this.setData({webError:e.message||'无法读取，请重新扫码'})}
  finally{this.setData({confirming:false})}
 },
 async decide(e){
  const {login,confirming}=this.data
  if(!this.data.internal||!login||confirming)return
  const yes=e.currentTarget.dataset.mode==='approve'
  this.setData({confirming:true,webError:''})
  try{
   await Desk.call(yes?'approve':'deny',login.id)
   this.setData({login:null,done:yes})
   V.toast(yes?'登录成功':'已取消登录')
  }catch(e){this.setData({login:null,webError:e.message||'操作未确认，请核对已登录设备'})}
  finally{this.setData({confirming:false});this.listDevices()}
 },
 async revoke(e){
  const id=e.currentTarget.dataset.id
  if(!await V.confirm('退出电脑登录','该网页将不能再访问你的云端数据。','退出'))return
  try{await Desk.call('revoke',id);this.setData({done:false,webError:''});V.toast('已退出')}
  catch(e){this.setData({webError:e.message||'请检查网络后重试'})}
  this.listDevices()
 },
 setCode(code){const c=C.parse(code);this.setData({pairing:null,code,host:c?c.origin:'',error:''})},
 input(e){this.setCode(e.detail.value)},
 toggleRemote(){this.setData({remote:!this.data.remote})},
 cloudEntry:V.visit,
 scan(){
  if(!wx.scanCode)return V.toast('请在手机微信中扫码')
  wx.scanCode({success:r=>this.setCode(r.result),fail:()=>V.toast('未读取到二维码')})
 },
 recover(){return this.enter('recover')},
 cancel(){this.setData({pairing:null,error:''})},
 join(){return this.enter(this.data.pairing?'confirm':'')},
 async enter(mode){
  if(this.data.busy)return
  if(!this.data.host)return this.setData({error:'请扫描电脑后台的参与二维码，或填写完整地址'})
  this.setData({busy:true,error:''})
  const code=this.data.code
  try{
   const result=await C.connect(code,mode)
   if(code!==this.data.code)return
   if(mode==='recover')return this.setData({pairing:{pin:result.pin.slice(0,4)+' '+result.pin.slice(4),name:result.name,time:V.time(result.expires)}})
   wx.navigateTo({url:result})
  }
  catch(e){this.setData({error:e.explain||e.message||'无法连接，请重试'})}
  finally{this.setData({busy:false})}
 }
})
