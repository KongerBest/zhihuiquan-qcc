const bc=new BroadcastChannel('zhq-show-'+key)
 let watchdog
 function poll(){
  bc.postMessage('read')
  clearTimeout(watchdog)
  watchdog=setTimeout(()=>{shutdown('请保持原工作台页面开启');poll()},12000)
 }
 bc.onmessage=({data:body})=>{
  clearTimeout(watchdog)
  if(!body.ok){shutdown('投屏已结束');bc.close();return}
  const r=body.value
  offset=r.now-Date.now()
  const next=JSON.stringify({...r,now:0,active:r.kind==='room'?scene(r):''})
  latest=r
  if(last!==next){draw(r);last=next}
  $('sync').textContent='云端同步'
  pollId=setTimeout(poll,latest.kind==='room'&&scene(latest)==='buzz'?1000:3000)
 }
