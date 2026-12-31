'use strict'
;(()=>{
const {M,X,qr}=ZHQ
const $=(q,root=document)=>root.querySelector(q),all=(q,root=document)=>[...root.querySelectorAll(q)]
const escape={'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}
const h=v=>String(v??'').replace(/[&<>"']/g,x=>escape[x])
const icon=(name,n=18)=>name?'<svg aria-hidden="true" class="icon" width="'+n+'" height="'+n+'"><use href="/icons.svg#'+h(name)+'"></use></svg>':''
const attrs=(item={})=>Object.entries(item).filter(([,v])=>v!==undefined&&v!==null).map(([k,v])=>' data-'+k+'="'+h(v)+'"').join('')
const btn=(action,text,sym='',css='',data={})=>'<button type="button" class="btn '+css+'" data-action="'+action+'"'+attrs(data)+'>'+icon(sym,css.includes('compact')?15:17)+h(text)+'</button>'
const link=(action,text,data={},css='',sym='')=>'<button type="button" class="link '+css+'" data-action="'+action+'"'+attrs(data)+'>'+h(text)+icon(sym,15)+'</button>'
const bare=(action,sym,title,data={})=>'<button type="button" class="icon-btn" title="'+h(title)+'" aria-label="'+h(title)+'" data-action="'+action+'"'+attrs(data)+'>'+icon(sym)+'</button>'
const nav=(key,text,code='',sym='',css='',tab='')=>btn('go',text,sym,css,{key,code,tab})
const status=(text,tone='')=>'<span class="tag '+h(tone)+'">'+h(text)+'</span>'
const pct=(x,n)=>n?Math.min(100,Math.max(0,Math.round(100*x/n))):0
const bar=(value,tone='')=>'<div class="line" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Number(value)+'"><i class="'+tone+'" style="width:'+Number(value)+'%"></i></div>'
const code=t=>'<span class="code">'+h(t)+'</span>'
const help=t=>'<p class="help">'+h(t)+'</p>'
const cap=t=>'<span class="caption">'+h(t)+'</span>'
const empty=(t,s='',action='',sym='Inbox')=>'<div class="empty">'+icon(sym,33)+'<h3>'+h(t)+'</h3>'+help(s)+action+'</div>'
const header=(title,sub='',actions='')=>'<div class="page-head"><div><h1>'+h(title)+'</h1>'+(sub?help(sub):'')+'</div><div class="actions">'+actions+'</div></div>'
const panel=(title,inner,actions='',subtitle='',raw=false)=>'<section class="panel">'+(title?'<div class="panel-head"><div><h2>'+h(title)+'</h2>'+(subtitle?help(subtitle):'')+'</div><div class="actions">'+actions+'</div></div>':'')+(raw?inner:'<div class="panel-body">'+inner+'</div>')+'</section>'
const row=(left,right='',css='')=>'<div class="row-line '+css+'"><div class="grow">'+left+'</div>'+right+'</div>'
function metric(title,n,unit,caption,sym,theme='',action='',data={}){
 const tag=action?'button':'section'
 return '<'+tag+' class="panel metric-card '+(action?'metric-link" data-action="'+action:'')+'"'+attrs(data)+'><div class="spread"><span class="label">'+h(title)+'</span><span class="metric-icon '+theme+'">'+icon(sym,20)+'</span></div><div class="value">'+h(n)+'<small>'+h(unit)+'</small></div>'+cap(caption)+'</'+tag+'>'
}
function table(titles,rows,css=''){
 return '<div class="table-wrap"><table class="'+css+'"><thead><tr>'+titles.map(v=>'<th scope="col">'+h(v)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(t=>'<td>'+t+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
}
const definition=items=>'<dl class="detail-dl">'+items.map(([k,v])=>'<dt>'+h(k)+'</dt><dd>'+h(v||'—')+'</dd>').join('')+'</dl>'
const field=(name,label,value='',opts={})=>{
 const {type='text',required,max=200,ph='',wide='',min,accept='',hint='',step,read}=opts
 const a=' name="'+name+'" '+(required?'required ':'')+(read?'readonly ':'')+'placeholder="'+h(ph)+'" '+(type==='number'?' max="'+max+'"':' maxlength="'+max+'"')+(min!==undefined?' min="'+h(min)+'"':'')+(step?' step="'+h(step)+'"':'')
 const input=type==='textarea'?'<textarea'+a+'>'+h(value)+'</textarea>':'<input type="'+type+'"'+a+(accept?' accept="'+h(accept)+'"':'')+' value="'+h(value)+'">'
 return '<label class="field '+(wide?'wide':'')+'"><span class="'+(required?'required':'')+'">'+h(label)+'</span>'+input+(hint?help(hint):'')+'</label>'
}
const options=(values,current)=>values.map(item=>{
 const [v,name]=Array.isArray(item)?item:[item,item]
 return '<option value="'+h(v)+'"'+(String(current)===String(v)?' selected':'')+'>'+h(name)+'</option>'
}).join('')
const select=(name,label,items,value='')=>'<label class="field"><span>'+h(label)+'</span><select name="'+name+'">'+options(items,value)+'</select></label>'
const check=(name,text,on=false)=>'<label class="check"><input name="'+name+'" type="checkbox"'+(on?' checked':'')+'>'+h(text)+'</label>'
const form=(id,contents,submit='保存',cls='',buttons='')=>'<form data-form="'+id+'" class="stack '+cls+'">'+contents+(submit?'<div class="actions end">'+buttons+'<button type="submit" class="btn primary">'+h(submit)+'</button></div>':'')+'</form>'
const props=f=>Object.fromEntries(new FormData(f).entries())
const tabs=(names,current,action,css='tabs')=>'<div class="'+css+'">'+names.map(x=>{
 const [k,label]=Array.isArray(x)?x:[x,x]
 return '<button type="button" data-action="'+action+'" data-value="'+h(k)+'" class="'+(k===current?'active':'')+'">'+h(label)+'</button>'
}).join('')+'</div>'
const safeURL=path=>path.startsWith('http://127.0.0.1:'+location.port+'/screen#')
const qrCode=(text,px=6)=>{const obj=qr(0,'M');obj.addData(text);obj.make();return obj.createDataURL(px,px*4)}
const state={session:sessionStorage.getItem('zhq-center')||'',info:null,page:'overview',code:'',tab:'',query:{},task:0,active:0}
let toastClock
function toast(text,bad=false){
 const t=$('#toast'),d=$('#dialog-error')
 if($('#dialog').open&&d){
  d.hidden=false;d.textContent=text;d.className=bad?'warn':'ok'
  d.style.background=bad?'#fff0e9':'#e5f8f0'
  d.style.color=bad?'#9c3e24':'#006950'
  clearTimeout(toastClock)
  toastClock=setTimeout(()=>{d.hidden=true},bad?5800:2700)
  return
 }
 t.className=bad?'bad':''
 t.textContent=text;t.hidden=false
 clearTimeout(toastClock);toastClock=setTimeout(()=>{t.hidden=true},bad?6500:3000)
}
const fail=reason=>{throw Error(reason)}
const modal=(title,html,{sub='',cls='',foot=''}={})=>{
 const d=$('#dialog')
 d.className=cls
 d.innerHTML='<div class="dialog-head"><div class="grow"><h2 class="wrap" id="dialog-title">'+h(title)+'</h2>'+(sub?help(sub):'')+'</div>'+bare('close','X','关闭')+'</div><div class="dialog-content">'+html+'</div><div id="dialog-error" hidden role="alert"></div>'+(foot?'<div class="dialog-foot">'+foot+'</div>':'')
 $('#toast').hidden=true
 if(!d.open)d.showModal()
 d.scrollTop=0
}
const close=()=>{const d=$('#dialog');if(d.open)d.close();d.replaceChildren()}
const wait=n=>new Promise(done=>setTimeout(done,n))
function download(name,bytes,type='application/octet-stream'){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([bytes],{type}))
 a.download=name.replace(/[\\/:*?"<>|]/g,'-').slice(0,160)
 a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),12000)
}
function xlsx(label,sheets){download('质慧圈-'+(state.info.org.demo?'演练-':'')+label.slice(0,106)+'.xlsx',X.workbook(sheets),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')}
function base64(bytes){
 let text=''
 for(let i=0;i<bytes.length;i+=8192)text+=String.fromCharCode(...bytes.subarray(i,i+8192))
 return btoa(text)
}
const decode=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0))
async function copy(text){
 try{await navigator.clipboard.writeText(text);toast('已复制')}
 catch{modal('手动复制','<textarea readonly>'+h(text)+'</textarea>');$('#dialog textarea').select()}
}

const actions={},forms={},pages={}
function remember(token){
 state.session=token||''
 if(token)sessionStorage.setItem('zhq-center',token)
 else sessionStorage.removeItem('zhq-center')
}
async function api(route,data={},quiet=false){
 if(!quiet){state.active++;$('#pending').hidden=false}
 const session=state.session
 try{
  const reply=await fetch('/api/'+route,{method:'POST',cache:'no-store',credentials:'omit',redirect:'error',
   headers:{'content-type':'application/json','x-zhq-client':'center',...(session?{Authorization:'Bearer '+session}:{})},body:JSON.stringify(data)})
  if(route==='backup'&&reply.ok)return new Uint8Array(await reply.arrayBuffer())
  const r=await reply.json()
  if(!r.ok){
   if(reply.status===401&&session===state.session){remember('');if(UI.welcome)await UI.welcome()}
   fail(r.message)
  }
  return r.value
 }catch(e){if(e instanceof TypeError)fail('无法连接本机服务，请检查工作台窗口是否打开，再刷新核对');throw e}
 finally{if(!quiet){state.active--;$('#pending').hidden=state.active===0}}
}
const act=(kind,input,quiet=false)=>api('act',{kind,input},quiet)
const task=(k,scope='')=>state.page===k&&(!scope||state.code===scope)
function render(html){
 const view=$('#view')
 if(view)view.innerHTML=html
}
function handle(err){toast(err.message||'操作未完成，请重试',true)}
async function perform(node,fn){
 if(node.dataset.running)return
 node.dataset.running='1'
 const old=node.disabled
 node.disabled=true
 try{await fn()}catch(e){handle(e)}
 finally{node.disabled=old;delete node.dataset.running}
}
document.addEventListener('click',e=>{
 const item=e.target.closest('[data-action]')
 if(!item||item.disabled)return
 const name=item.dataset.action
 if(actions[name]){e.preventDefault();perform(item,()=>actions[name](item.dataset,item,e))}
})
document.addEventListener('submit',e=>{
 e.preventDefault()
 const f=e.target,send=e.submitter||f.querySelector('[type="submit"]')||f
 if(forms[f.dataset.form])perform(send,()=>forms[f.dataset.form](props(f),f,send))
})
document.addEventListener('keydown',e=>{if(e.key==='Escape')document.body.classList.remove('menu')})
$('#dialog').addEventListener('cancel',()=>{if(state.uploading)return;$('#dialog').replaceChildren()})
Object.assign(actions,{
 close:()=>{if(!state.uploading)close()},
 menu:()=>document.body.classList.toggle('menu'),
 go:({key,code,tab})=>UI.jump(key,code||'',tab||''),
 refresh:()=>UI.jump(state.page,state.code,state.tab,true),
 copy:({value})=>copy(value),
 print:()=>window.print()
})
window.UI={state,api,act,actions,forms,pages,render,remember,handle,task,$,all,h,icon,attrs,btn,link,bare,nav,status,pct,bar,code,help,cap,empty,header,panel,row,metric,table,definition,field,options,select,check,form,props,tabs,safeURL,qrCode,toast,fail,modal,close,wait,download,xlsx,base64,decode,copy}
})()
