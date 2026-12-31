function open(){
 const fallback=()=>wx.showModal({title:'隐私保护指引',content:'暂时无法打开，请在手机微信中从右上角菜单查看小程序隐私保护指引。',showCancel:false})
 if(!wx.openPrivacyContract)return fallback()
 wx.openPrivacyContract({fail:fallback})
}
module.exports={open}
