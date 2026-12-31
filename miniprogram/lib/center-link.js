// A LAN connection belongs to one invite and one activity. It is never a fallback for WeChat cloud.
const V=require('./v2')
const sessions=Object.create(null)
const problem=msg=>{throw Object.assign(Error(msg),{explain:msg})}
const validToken=t=>typeof t==='string'&&/^[A-Za-z0-9_-]{32,64}$/.test(t)
function parse(input){
 const m=/^(http:\/\/(\d{1,3}(?:\.\d{1,3}){3}):(\d{4,5}))\/phone#([a-zA-Z0-9_-]{32,64})$/.exec(String(input||'').trim())
 if(!m)return null
 const ip=m[2].split('.').map(Number)
 if(!ip.every(n=>n>=0&&n<=255)||ip.join('.')!==m[2]||+m[3]<1024||+m[3]>65535)return null
 if(!(ip[0]===10||ip[0]===192&&ip[1]===168||ip[0]===172&&ip[1]>=16&&ip[1]<=31||m[2]==='127.0.0.1'))return null
 return {origin:m[1],invite:m[4]}
}
function request(origin,path,data,session){
 if(wx.centerPost)return wx.centerPost(origin,path,data,session)
 if(!wx.request)problem('请使用新版微信端，或打开讲师提供的本地网页')
 return new Promise((resolve,reject)=>{
  const fail=message=>reject(Object.assign(Error(message),{explain:message}))
  wx.request({url:origin+'/api/'+path,timeout:12000,method:'POST',
   header:{'content-type':'application/json','x-zhq-client':'mini',...(session?{Authorization:'Bearer '+session}:{})},data,
   success:r=>r.data&&r.data.ok?resolve(r.data.value):fail(r.data&&r.data.message||'连接未获确认，请核对课堂'),
   fail:()=>fail('无法连接讲师电脑，请确认在同一网络，或用浏览器打开讲师展示的地址')})
 })
}
async function connect(value,mode=''){
 const info=parse(value)
 if(!info)problem('请使用讲师电脑生成的连接二维码')
 const {origin,invite}=info
 const key='connection-'+origin+'-'+invite
 const saved=V.get(key,'')
 const r=await request(origin,'connect',{invite,recovery:mode==='recover',confirmed:mode==='confirm'},validToken(saved)?saved:null)
 if(!r||!['room','apply','jury'].includes(r.kind)||!validToken(r.session)||!/^[A-Z2-9]{10,12}$/.test(r.code))problem('请核对电脑课堂信息')
 if(wx.centerRehearsal&&!r.demo)problem('新角色窗口只用于演练工作区')
 const persisted=V.put(key,r.session)
 if(mode==='recover'){
  if(!r.pairing||!persisted)problem('无法保存核验，请检查本机存储或更新讲师工作台')
  return {...r.pairing,name:r.name}
 }
 const id=V.id()
 sessions[id]={origin,token:r.session,kind:r.kind,code:r.code,scope:invite}
 const base=r.kind==='apply'?'apply/index?role=team':r.kind==='jury'?'jury/index?role=judge':'room/index?id=sign'
 return '/pages/'+base+'&link='+id+'&code='+r.code+(r.resume?'&resume=1':'')
}
function link(id,kind){
 if(!id)return null
 const s=sessions[id]
 if(!s||s.kind!==kind)problem('此连接已失效，请重新扫描讲师电脑的二维码')
 return s
}
async function rpc(id,kind,input){
 const s=link(id,kind)
 if(!s||input.code&&input.code!==s.code)problem('当前仅能操作已连接的活动')
 return request(s.origin,'act',{kind,input},s.token)
}
module.exports={parse,connect,rpc,link}
