const fs=require('node:fs')
for(const name of 'apply-model apply-service jury-service pathway entry-files scores contest room-service class-log intake reports'.split(' ')){
 const src='miniprogram/lib/'+name+'.js',dst='cloudfunctions/zhqDesk/'+name+'.js'
 if(process.argv.includes('--check'))require('assert').deepEqual(fs.readFileSync(src),fs.readFileSync(dst))
 else fs.copyFileSync(src,dst)
}
const cases='cloudfunctions/zhqPhone/case.js',to='cloudfunctions/zhqDesk/case.js'
if(process.argv.includes('--check'))require('assert').deepEqual(fs.readFileSync(cases),fs.readFileSync(to))
else fs.copyFileSync(cases,to)
