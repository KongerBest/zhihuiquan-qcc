async function send(route,data,token){
 const control=new AbortController(),timer=setTimeout(()=>control.abort(),28000)
 try{
  const res=await fetch('/zhq-api',{method:'POST',cache:'no-store',credentials:'omit',redirect:'error',signal:control.signal,
   headers:{'content-type':'application/json','x-zhq-client':'desk'},body:JSON.stringify({route,data,token})})
  const obj=await res.json()
  if(!obj.ok)throw Object.assign(Error(obj.message||'云端服务暂不可用'),{expired:obj.expired,unavailable:obj.unavailable})
  return obj.value
 }catch(e){
  if(e instanceof TypeError||e instanceof SyntaxError||e.name==='AbortError')fail('云端连接中断，请检查网络并刷新核对')
  throw e
 }finally{clearTimeout(timer)}
}
async function api(route,data={},quiet=false){
 if(!quiet){state.active++;$('#pending').hidden=false}
 const token=state.session
 try{
  if(!token)fail('请重新扫码登录')
  const result=await send(route,data,token)
  if(token!==state.session)fail('此会话已结束')
  return result
 }catch(e){
  if(e.expired&&token===state.session){
   remember('');$('#root').replaceChildren();close();location.reload()
  }
  throw e
 }finally{if(!quiet){state.active--;$('#pending').hidden=state.active===0}}
}
