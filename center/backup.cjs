'use strict'
// Offline portable copies exclude passwords, connection URLs, and authenticated sessions.
// Restore always creates a separate workspace. No existing records can be overwritten.
const crypto=require('node:crypto')
const zlib=require('node:zlib')
const {promisify}=require('node:util')
const gzip=promisify(zlib.gzip),unzip=promisify(zlib.gunzip)
const DB=require('./db.cjs')
const M=require('../miniprogram/lib/apply-model')
const maxBytes=128*1024*1024
const header=Buffer.from('ZHQ3B01\n')
function checkPassword(password){
 M.check(typeof password==='string'&&password.length>=8&&password.length<=120,'备份口令需 8 到 120 位，请妥善保管')
}
async function exportBytes(db,org,pass){
 checkPassword(pass)
 const bytes=db.prepare('SELECT sum(length(CAST(json AS BLOB))) AS n FROM docs WHERE org=?').get(org).n||0
 M.check(bytes<=maxBytes,'数据量较大，请退出工作台后备份整个本机数据目录')
 const rows=db.prepare('SELECT bucket,key,json FROM docs WHERE org=? ORDER BY bucket,key').all(org)
 const input=Buffer.from(JSON.stringify({version:1,rows}))
 M.check(input.length<=maxBytes,'导出内容过大，请退出工作台后备份本机数据目录')
 const data=await gzip(input,{level:3})
 const salt=crypto.randomBytes(16),iv=crypto.randomBytes(12),key=await DB.derive(pass,salt)
 const cipher=crypto.createCipheriv('aes-256-gcm',key,iv)
 cipher.setAAD(header)
 const body=Buffer.concat([cipher.update(data),cipher.final()])
 return Buffer.concat([header,salt,iv,cipher.getAuthTag(),body])
}
async function readBytes(text,password){
 checkPassword(password)
 M.check(typeof text==='string'&&text.length<=maxBytes*1.5,'请检查备份文件大小')
 const bytes=Buffer.from(text,'base64')
 M.check(bytes.subarray(0,8).equals(header)&&bytes.length>52,'请选择质慧圈工作台的 .zhq 文件')
 let data
 try{
  const key=await DB.derive(password,bytes.subarray(8,24))
  const decipher=crypto.createDecipheriv('aes-256-gcm',key,bytes.subarray(24,36))
  decipher.setAAD(header)
  decipher.setAuthTag(bytes.subarray(36,52))
  const payload=Buffer.concat([decipher.update(bytes.subarray(52)),decipher.final()])
  data=JSON.parse(await unzip(payload,{maxOutputLength:maxBytes}))
 }catch(e){M.fail('备份口令不匹配，或文件内容不完整')}
 M.check(data&&data.version===1&&Array.isArray(data.rows),'不支持该备份格式')
 return data.rows
}
function restore(db,org,rows){
 M.check(!db.prepare('SELECT 1 FROM docs WHERE org=? LIMIT 1').get(org),'请恢复到一个新工作区')
 for(const row of rows){
  M.check(row&&['apply','room','case'].includes(row.bucket)&&/^[A-Za-z0-9_-]{1,155}$/.test(row.key)&&typeof row.json==='string','记录格式不完整')
  const doc=JSON.parse(row.json)
  M.check(doc&&typeof doc==='object'&&!Array.isArray(doc),'数据格式无效')
  DB.store(db,org,row.bucket).add(row.key,doc)
 }
 DB.record(db,org,'org','restore')
}
module.exports={exportBytes,readBytes,restore,maxBytes}
