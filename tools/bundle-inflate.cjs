// Build offline with pako@1.0.11. Only the static dependencies of inflate are bundled.
const fs=require('node:fs'),path=require('node:path')
const dir=path.dirname(require.resolve('pako'))
if(require('pako/package.json').version!=='1.0.11')throw Error('Expected pako 1.0.11')
const parts=[],seen=new Map()
function walk(name){
 const f=require.resolve(name)
 if(!f.startsWith(dir+path.sep))throw Error('Unexpected pako path')
 if(seen.has(f))return seen.get(f)
 const n=parts.length
 seen.set(f,n);parts.push('')
 const src=fs.readFileSync(f,'utf8').replace(/require\('pako'\)/g,'PAKO').replace(/require\(['"]([^'"]+)['"]\)/g,(_,s)=>'loadPart('+walk(path.resolve(path.dirname(f),s))+')')
 if(/<\/script/i.test(src))throw Error('Unexpected text in source')
 parts[n]='// '+path.relative(dir,f).replace(/\\/g,'/')+'\nfunction(module,exports,loadPart){\n'+src+'\n}'
 return n
}
const main=walk(path.join(dir,'lib/inflate.js'))
const decode=walk(path.join(dir,'lib/utils/strings.js'))
const license=fs.readFileSync(path.join(dir,'LICENSE'),'utf8')
const output='/*\nModified build of pako 1.0.11 (inflate only, static module references).\nBuilt by tools/bundle-inflate.cjs. Original copyright notices retained.\n'+license+'\n*/\nconst parts=[\n'+parts.join(',\n')+'\n]\nconst cache=[]\nfunction loadPart(n){\n if(cache[n])return cache[n].exports\n const mod={exports:{}};cache[n]=mod;parts[n](mod,mod.exports,loadPart);return mod.exports\n}\nmodule.exports={Inflate:loadPart('+main+').Inflate,decode:loadPart('+decode+').buf2string}\n'
fs.writeFileSync('miniprogram/lib/inflate.js',output)
console.log('Bundled',parts.length,'static modules,',output.length,'characters')
