const field=e=>e.currentTarget.dataset
const toast=title=>wx.showToast({title,icon:'none',duration:2300})
const confirm=(title,content,confirmText='确定')=>new Promise(resolve=>wx.showModal({title,content,confirmText,success:r=>resolve(!!r.confirm),fail:()=>resolve(false)}))
const copy=data=>wx.setClipboardData({data})
const scroll=()=>wx.pageScrollTo({scrollTop:0,duration:0})
const get=(key,init)=>wx.getStorageSync('zhq-v2-'+key)||init
function put(key,v){try{wx.setStorageSync('zhq-v2-'+key,v);return true}catch(err){toast('保存失败，请检查存储空间');return false}}
const id=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8)
const time=n=>new Date((n||Date.now())+28800000).toISOString().slice(0,16).replace('T',' ')
const visit=e=>require('./catalog').go(field(e).id)
function exportFile(name,bytes,type){
 name='质慧圈-'+name.replace(/[\\/:*?"<>|]/g,'-').slice(0,45)+'.'+type
 if(wx.downloadLocal)return wx.downloadLocal(name,bytes)
 const filePath=wx.env.USER_DATA_PATH+'/'+name
 wx.getFileSystemManager().writeFileSync(filePath,bytes instanceof Uint8Array?bytes.buffer:bytes)
 wx.openDocument({filePath,fileType:type,showMenu:true,fail:()=>{if(wx.shareFileMessage)wx.shareFileMessage({filePath,fileName:name,fail:()=>toast('请在手机微信中打开文件')});else toast('请在手机微信中打开文件')}})
}
module.exports={get,put,id,time,field,copy,toast,confirm,scroll,visit,exportFile}
