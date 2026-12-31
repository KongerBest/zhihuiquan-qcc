const fs=require('fs')
for(const mod of ['room-service','class-log']){
 const src='miniprogram/lib/'+mod+'.js',dest='cloudfunctions/zhqRoom/'+mod+'.js'
if(process.argv.includes('--check'))require('assert').strictEqual(fs.readFileSync(src,'utf8'),fs.readFileSync(dest,'utf8'))
else fs.copyFileSync(src,dest)
}
