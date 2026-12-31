// Import the minimum data needed for instruction, with local identities for de-duplication.
const T=require('./training')
const M=require('./apply-model')
function bridge(current,event,rows,local=false){
 const next=JSON.parse(JSON.stringify(current))
 const approved=rows.filter(r=>r.state==='approved'&&r.code===event.code&&r.form&&r.serial)
 M.check(approved.length>0,'尚无已立项课题')
 const origin=(local?'demo-':'live-')+event.code
 const matches=next.classes.filter(c=>c.applySource===origin)
 let added=0,groups=0,batch=0
 const findById=r=>matches.find(c=>c.teams.some(g=>g.applyId===r.id))
 const idList=new Set()
 for(const r of approved){
   if(idList.has(r.id))continue
   idList.add(r.id)
   const existing=findById(r)
   if(existing){if(!batch)batch=existing.id;continue}
   const memberNames=M.people(r.form).map(x=>x.name)
   let c=matches.find(c=>c.teams.length<30&&c.teams.reduce((n,t)=>n+t.people.length,0)+memberNames.length<=400)
   if(!c){
    const n=matches.length+1,base=(local?'【体验】':'')+event.name
    let label=base+(n===1?'':' · '+n+' 班')
    let suffix=1
    while(next.classes.some(x=>x.name===label))label=base+' ('+(++suffix)+')'
    c={...T.createClass(label,'',1),teams:[],applySource:origin,fromTrial:local}
    next.classes.unshift(c);matches.push(c);groups++
   }
   if(!added)batch=c.id
   const g=T.group(r.form.team,memberNames)
   Object.assign(g,{title:r.form.title,kind:r.form.type==='创新型'?1:0,applyId:r.id,projectNo:r.serial,unit:r.form.dept})
   c.teams.push(g)
   added++
 }
 next.active=batch
 return {next,added,count:approved.length,newClasses:groups}
}
module.exports={bridge}
