const {env}=require('./lib/cloud-env')
App({
 onLaunch(){
  if(wx.cloud){
   try{wx.cloud.init({env,traceUser:false})}
   catch(e){this.cloudError=true}
  }
 }
})
