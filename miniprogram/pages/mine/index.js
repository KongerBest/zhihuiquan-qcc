const hub=require('../../lib/hub')('mine')
Page({...hub,
 onLoad(o){hub.onLoad.call(this,o);this.setData({isBrowser:!!wx.downloadLocal})},
 privacy(){require('../../lib/privacy').open()},
 togglePrivacy(){this.setData({privacyExpanded:!this.data.privacyExpanded})}
})
