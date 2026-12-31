// The supplied file preview and cloud function use the same field rules.
const fs=require('node:fs'),path=require('node:path')
const base=path.join(__dirname,'..')
for(const mod of ['apply-model','apply-service','pathway','entry-files','jury-service','scores','contest']){
 const from=path.join(base,'miniprogram','lib',mod+'.js'),to=path.join(base,'cloudfunctions','zhqApply',mod+'.js')
 const js=fs.readFileSync(from)
 if(process.argv.includes('--check')){
  if(!js.equals(fs.readFileSync(to)))throw new Error('Run node tools/sync-apply.cjs to update '+mod)
 }else fs.writeFileSync(to,js)
}
