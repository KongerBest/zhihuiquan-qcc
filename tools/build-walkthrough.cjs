'use strict'
const fs=require('node:fs'),crypto=require('node:crypto'),assert=require('node:assert/strict')
const read=name=>fs.readFileSync(name,'utf8').replace(/\r\n/g,'\n')
const ids='rehearsal apply-model apply apply-demo apply-service registration jury-service contest scores pathway entry-files xlsx'.split(' ')
const modules=ids.map(k=>JSON.stringify(k)+':function(module,require){\n'+read('miniprogram/lib/'+k+'.js')+'\n}').join(',\n')
const names={Lesson:'rehearsal',Service:'apply-service',M:'apply-model',A:'apply',D:'apply-demo',P:'pathway',X:'xlsx',registration:'registration'}
const js="(()=>{const modules={'cloud-env':function(m){m.exports={}},"+modules+'}\n'+
 'const cache={},load=path=>{const id=path.split("/").pop();if(!cache[id]){const m={exports:{}};cache[id]=m;modules[id](m,load)}return cache[id].exports};\n'+
 'const ZHQ=Object.fromEntries(Object.entries('+JSON.stringify(names)+').map(([k,n])=>[k,load(n)]));\n'+
 read('center/public/walkthrough.js')+'\n})();'
const css=read('center/public/walkthrough.css')
const sha=s=>crypto.createHash('sha256').update(s).digest('base64')
const policy="default-src 'none'; img-src data:; style-src 'sha256-"+sha(css)+"'; script-src 'sha256-"+sha(js)+"'; connect-src 'none'; base-uri 'none'; form-action 'none'"
assert(!/<\/script/i.test(js))
const html=read('center/public/walkthrough.html')
 .replace('<meta charset="utf-8">','<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="'+policy+'">')
 .replace('/brand.png','data:image/png;base64,'+fs.readFileSync('center/public/brand.png','base64'))
 .replace('<link rel="stylesheet" href="/walkthrough.css">',()=>'<style>'+css+'</style>')
 .replace('<script src="/shared.js"></script>','')
 .replace('<script src="/walkthrough.js"></script>',()=>'<script>'+js+'</script>')
const name='三分钟申报演练.html'
if(process.argv.includes('--check'))assert.equal(read(name),html)
else fs.writeFileSync(name,html)
console.log('Self-contained application practice '+Math.ceil(Buffer.byteLength(html)/1024)+' KiB')
