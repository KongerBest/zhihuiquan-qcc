'use strict'
// Generate an isolated WeChat project without putting deployment values into tracked files.
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const { execFileSync } = require('node:child_process')
const root = path.resolve(__dirname, '..')
const read = name => JSON.parse(fs.readFileSync(path.join(root, name), 'utf8').replace(/^\uFEFF/, ''))
const defaults = read('config.example.json')
assert(fs.existsSync(path.join(root,'config.local.json')), '请复制 config.example.json 为 config.local.json 并填写自己的部署信息')
const config = read('config.local.json')
for (const key of Object.keys(defaults)) {
 assert(typeof config[key] === 'string' && config[key] !== defaults[key], '未配置 ' + key)
}
assert(/^wx[a-f0-9]{16}$/.test(config.appid), 'AppID 格式错误')
assert(/^[a-zA-Z0-9_-]{3,80}$/.test(config.env), '云环境 ID 格式错误')
for (const key of ['gateway','desk']) {
 const u = new URL(config[key])
 assert(u.protocol === 'https:' && u.origin === config[key] && !u.hostname.endsWith('.invalid'), '请填写 HTTPS 来源，不带路径或末尾斜杠')
}
assert(/^[a-z0-9-]+\.pages\.dev$/.test(config.pages), '请填写 Pages 项目域名')
const out = path.join(root, 'local-build')
fs.mkdirSync(out, {recursive:true})
const dest = fs.mkdtempSync(path.join(out, 'qcc-'))
const entries = Object.entries(defaults)
function copy(name) {
 const src = path.join(root, name)
 const stat = fs.lstatSync(src)
 assert(!stat.isSymbolicLink(), '不复制符号链接')
 if (stat.isDirectory()) {
  for (const f of fs.readdirSync(src)) {
   if (!f.startsWith('.') && f !== 'node_modules') copy(path.join(name, f))
  }
  return
 }
 if (!/\.(c?js|css|wxml|wxss|html|json|txt|png|svg)$/.test(name) || name.endsWith('.local.json')) return
 let content = fs.readFileSync(src)
 if (!name.endsWith('.png')) {
  content = content.toString('utf8')
  for (const [key, placeholder] of entries) content = content.replaceAll(placeholder, config[key])
 }
 const target = path.join(dest, name)
 fs.mkdirSync(path.dirname(target), {recursive:true})
 fs.writeFileSync(target, content)
}
for (const f of ['project.config.json','miniprogram','cloudfunctions','center/public','web','tools/build-desk.cjs']) copy(f)
execFileSync(process.execPath, ['tools/build-desk.cjs','--pages'], {cwd:dest, stdio:'inherit'})
console.log('微信开发者工具导入目录',dest)
console.log('网页静态资源目录',path.join(dest,'output','zhq-pages'))
