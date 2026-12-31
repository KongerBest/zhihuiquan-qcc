'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const mod={exports:{}}
const sdk={init(){},database(){return {collection(){return {}}}}}
const file='cloudfunctions/zhqDesk/index.js'
vm.runInNewContext(fs.readFileSync(file,'utf8'),{exports:mod.exports,require:n=>n==='wx-server-sdk'?sdk:require(n),Buffer,console})
const qcc='https://desk.example.invalid'
const old='https://api.example.invalid'
const call=(origin,httpMethod='POST',route='start',headers={})=>mod.exports.main({httpMethod,body:JSON.stringify({route}),headers:{Origin:origin,'Content-Type':'application/json','X-ZHQ-Client':'desk','Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'Content-Type, X-ZHQ-Client',...headers}})
;(async()=>{
 for(const origin of [old,qcc]){
  const pre=await call(origin,'OPTIONS')
  assert.equal(pre.statusCode,204)
  assert.equal(pre.headers['Access-Control-Allow-Origin'],origin)
  assert.equal((await call(origin,'OPTIONS','start',{'Access-Control-Request-Method':'PUT'})).statusCode,403)
  assert.equal((await call(origin,'OPTIONS','start',{'Access-Control-Request-Headers':'authorization'})).statusCode,403)
  const res=await call(origin)
  assert.equal(res.headers['Access-Control-Allow-Origin'],origin)
  assert(JSON.parse(res.body).value.id)
  assert.equal(JSON.parse((await call(origin,'POST','state')).body).ok,false)
 }
 for(const origin of ['null',undefined,'https://desk.example.invalid.example.com','https://your-pages-project.pages.dev','http://desk.example.invalid']){
  for(const method of ['POST','OPTIONS']){
   const r=await call(origin,method)
   assert.equal(r.statusCode,403);assert(!r.headers['Access-Control-Allow-Origin'])
  }
 }
 const html=fs.readFileSync('output/zhq-pages/index.html','utf8')
 assert(html.includes("connect-src 'self' "+old+"/zhq-api;"))
 assert(fs.readFileSync('output/zhq-pages/ui.js','utf8').includes("fetch('"+old+"/zhq-api'"))
 console.log('PASS Pages build, CORS preflight, allowed origins, unsupported requests, unauthorized read')
})().catch(e=>{console.error(e);process.exitCode=1})
