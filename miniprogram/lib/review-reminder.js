const M=require('./apply-model')
function optIn(template){
 M.check(wx.requestSubscribeMessage,'当前微信无法申请订阅，请在「我的申报」查看结果')
 return new Promise(resolve=>{
  wx.requestSubscribeMessage({tmplIds:[template],
   success:r=>resolve(r[template]==='accept'),
   fail:()=>resolve(false)})
 })
}
function status(result){
 const d=result&&result.delivery
 return !d?'':d.unknown?'。订阅提醒状态未知，请以申报记录为准':d.pending?'。有 '+d.pending+' 份提醒未确认发送，请以申报记录为准':'。已提交 '+d.accepted+' 份订阅提醒'
}
module.exports={optIn,status}
