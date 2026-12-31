const {env}=require('./cloud-env')
const url='https://desk.example.invalid/'
async function call(action,id,values={}){
 if(!wx.cloud)throw Error('请使用微信小程序')
 const {result}=await wx.cloud.callFunction({name:'zhqPhone',config:{env},data:{...values,action,id:id||''}})
 if(!result||!result.ok)throw Error(result&&result.message||'请检查网络后重试')
 return result.value
}
function internal(){
 try{return ['trial','develop'].includes(wx.getAccountInfoSync().miniProgram.envVersion)}catch{return false}
}
module.exports={url,call,internal}
