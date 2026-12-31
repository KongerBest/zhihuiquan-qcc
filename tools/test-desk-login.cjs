const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path')
const fs=require('node:fs')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
  const p=await b.newPage()
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  let n=0,offline=false,denied=false
  await p.route('https://test.invalid/**',async r=>{
   const req=r.request(),file=new URL(req.url()).pathname.slice(1)
   if(file==='zhq-api'){
    if(offline)return r.abort()
    const {route}=req.postDataJSON()
    const value=route==='start'?{id:'1798701946166-'+String(++n).padStart(40,'0'),token:'local-test-only',pin:n===1?'0628':'7482'}:{waiting:true}
    return r.fulfill({json:denied&&route==='status'?{ok:false,expired:true}:{ok:true,value}})
   }
   const src=path.join('output/zhq-web',file)
   if(!fs.existsSync(src))return r.abort()
   return r.fulfill({path:src})
  })
  await p.clock.install()
  await p.goto('https://test.invalid/index.html')
  const pin=p.locator('#desk-pin'),qr=p.locator('.login-frame img')
  await qr.waitFor({timeout:4500})
  const decode=process.argv.includes('--decode')
  for(const [width,height] of [[558,742],[1366,768],[390,844],[320,568],[1024,600],[768,900],[1920,1080]]){
   await p.setViewportSize({width,height})
   const [w,h,iw,ih,bottom]=await p.evaluate(()=>{const logo=document.querySelector('.login-logo img').getBoundingClientRect()
    return [document.documentElement.scrollWidth,document.documentElement.scrollHeight,logo.width,logo.height,document.querySelector('#desk-pin').getBoundingClientRect().bottom]})
   console.log(width,height,'content',w,h,'logo',iw,ih,'pin bottom',bottom)
   assert.equal(iw,ih);assert(w<=width);assert(bottom<=height)
   if([558,1366,320,390].includes(width))await p.screenshot({path:'output/playwright/login-'+width+'.png',fullPage:true})
   if(decode){
    const {data,info}=await require('sharp')(await qr.screenshot()).ensureAlpha().raw().toBuffer({resolveWithObject:true})
    const obj=require('jsqr')(new Uint8ClampedArray(data),info.width,info.height)
    assert.equal(obj.data,'ZHQLOGIN:1:1798701946166-'+String(n).padStart(40,'0'))
   }
  }
  assert.equal(await pin.textContent(),'0628')
  await p.getByText('登录帮助').click();assert(await p.locator('dialog').isVisible());await p.keyboard.press('Escape')
  await p.getByLabel('刷新登录码').click()
  await qr.waitFor();assert.equal(await pin.textContent(),'7482')
  await p.clock.fastForward(122000)
  const retry=p.getByText('重新获取登录码')
  await retry.waitFor({timeout:3500});assert(!(await qr.isVisible()))
  offline=true
  await retry.click()
  await p.getByText(/云端连接中断/).waitFor({timeout:3000})
  offline=false;denied=true
  await retry.click();await qr.waitFor();await p.clock.fastForward(3000)
  await p.getByText(/已取消/).waitFor({timeout:3000})
  assert.deepEqual(errors,[])
  console.log('PASS layout, QR, leading zero, help, refresh, expiry, offline, cancellation')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
