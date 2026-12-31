'use strict'
const crypto=require('crypto'),cloud=require('wx-server-sdk')
cloud.init({env:cloud.DYNAMIC_CURRENT_ENV,throwOnNotFound:false})
const db=cloud.database({throwOnNotFound:false}),col=db.collection('zhq_desk_v1')
// Exact HTTPS origins for the two internal-test entry points. This function handles CORS for this route only.
const origins=new Set(['https://api.example.invalid','https://desk.example.invalid'])
const pin=id=>String(parseInt(id.slice(-8),16)%10000).padStart(4,'0')
const challenge=token=>token.slice(0,14)+crypto.createHash('sha256').update(token).digest('hex').slice(0,40)
function deny(){throw {explain:'登录已过期，请重新扫码',unauthorized:true}}
async function handle({route,token,data}){
 const now=Date.now()
 if(route==='start'){
  const until=now+120000
  const secret=until+'-'+crypto.randomBytes(32).toString('hex'),id=challenge(secret)
  return {id,token:secret,pin:pin(id),until}
 }
 if(typeof token!=='string'||!/^\d{13}-[a-f0-9]{64}$/.test(token))deny()
 const id=challenge(token),ref=col.doc('q_'+id),row=(await ref.get()).data
 if(route==='status'&&!row&&Number(id.slice(0,13))>now)return {waiting:true}
 if(!row||row.type!=='session'||row.id!==id||!row.user||row.expires<=now)deny()
 if(route==='logout'){
  await ref.set({data:{type:'ended',expires:Math.max(Number(id.slice(0,13)),now)}})
  return true
 }
 if(row.internal!==1)deny()
 if(route==='status')return {expires:row.expires}
 return require('./services').run(db,row.user,route,data||{})
}
exports.main=async event=>{
 const cors={Vary:'Origin'}
 const reply=(body,statusCode=200)=>({statusCode,headers:{...cors,'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'},body:JSON.stringify(body)})
 try{
  const headers=Object.fromEntries(Object.entries(event.headers||{}).map(([k,v])=>[k.toLowerCase(),v]))
  if(!origins.has(headers.origin))return reply({ok:false,message:'请使用质慧圈网页版'},403)
  cors['Access-Control-Allow-Origin']=headers.origin
  if(event.httpMethod==='OPTIONS'){
   const fields=String(headers['access-control-request-headers']||'').toLowerCase().split(',').map(x=>x.trim())
   if(headers['access-control-request-method']!=='POST'||!fields.every(x=>['content-type','x-zhq-client'].includes(x)))return reply({ok:false},403)
   return {statusCode:204,headers:{...cors,'Access-Control-Allow-Methods':'POST','Access-Control-Allow-Headers':'content-type, x-zhq-client','Access-Control-Max-Age':'600'},body:''}
  }
  if(event.httpMethod!=='POST'||headers['x-zhq-client']!=='desk'||!/^application\/json(?:\s*;|$)/i.test(headers['content-type']||''))return reply({ok:false,message:'请使用质慧圈网页版'},403)
  const raw=event.isBase64Encoded?Buffer.from(event.body,'base64').toString():event.body
  if(typeof raw!=='string'||raw.length>520000)return reply({ok:false,message:'请求格式或大小不正确'},400)
  return reply({ok:true,value:await handle(JSON.parse(raw))})
 }catch(e){
  if(!e.explain)console.error('desk failed',String(e.errCode||e.code||'unknown').slice(0,36))
  return reply({ok:false,unavailable:!!e.unavailable,expired:!!e.unauthorized,message:e.explain||'云端暂时不可用，请刷新核对后重试'})
 }
}
