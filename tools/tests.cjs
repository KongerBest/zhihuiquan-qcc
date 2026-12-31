'use strict'
const {execFileSync}=require('node:child_process')
function run(file,...args) {
 console.log('> node',file,...args)
 execFileSync(process.execPath,[file,...args],{stdio:'inherit',cwd:require('node:path').resolve(__dirname,'..')})
}
for(const service of ['apply','room','desk'])run('tools/sync-'+service+'.cjs','--check')
run('preview.cjs')
run('center/server.cjs','--check')
run('tools/build-desk.cjs','--pages')
run('tools/check.cjs')
for(const name of ['041','042','agenda','apply','center','cloud-entry','deck','exchange','jury','mobile','notice','pages-gateway','pathway','recovery','reports','room','scale','transfer','v2']){
 run('tools/test-'+name+'.cjs')
}
