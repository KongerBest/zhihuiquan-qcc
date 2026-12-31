'use strict'
;(()=>{
const {Deck,Exchange,M}=ZHQ
const {$,all,h,btn,link,actions,forms,status,help,empty,table,definition,field,options,select,form,tabs,modal,toast,fail,download,copy}=UI
const nodes=(x,name)=>Array.from(x.getElementsByTagNameNS('*',name))
const ensure=(ok,t='无法读取台账，请选用质慧圈直接导出的 .xlsx 文件')=>{if(!ok)fail(t)}
function xml(source){
 ensure(!/<!(DOCTYPE|ENTITY)\b/i.test(source)&&source.length<8500000)
 const d=new DOMParser().parseFromString(source,'application/xml')
 ensure(!nodes(d,'parsererror').length)
 return d
}
const stringVal=x=>nodes(x,'t').map(v=>v.textContent).join('')
function cells(source,shared){
 const sheet=xml(source),rows=nodes(sheet,'row')
 ensure(!nodes(sheet,'f').length,'台账中发现公式，请选择未经编辑的导出文件')
 ensure(rows.length>=2&&rows.length<=1102)
 return rows.map(row=>{
  const out=[]
  for(const cell of nodes(row,'c')){
   const ref=/^([A-Z]{1,2})[1-9][0-9]{0,5}$/.exec(cell.getAttribute('r')||'')
   ensure(ref)
   const i=Array.from(ref[1]).reduce((v,ch)=>v*26+ch.charCodeAt(0)-64,0)-1
   ensure(i>=0&&i<48&&out[i]===undefined)
   const type=cell.getAttribute('t'),val=nodes(cell,'v')[0]?.textContent||''
   ensure(!type||['n','inlineStr','s','str'].includes(type))
   if(type==='s')ensure(/^\d+$/.test(val)&&shared[Number(val)]!==undefined)
   const v=type==='inlineStr'?stringVal(cell):type==='s'?shared[Number(val)]:val
   ensure(v.length<=5000)
   out[i]=v
  }
  return out
 })
}
async function readFile(file){
 ensure(file&&/\.xlsx$/i.test(file.name)&&file.size>22&&file.size<=40*1024*1024,'请选择不超过 40 MB 的质慧圈申报台账 .xlsx')
 const read=async(at,n)=>new Uint8Array(await file.slice(at,at+n).arrayBuffer())
 let parts
 try{parts=await Deck.readParts({size:file.size,read},/^xl\/(?:sharedStrings\.xml|worksheets\/sheet[12]\.xml|workbook\.xml)$/)}catch(err){fail('工作簿不完整或已加密，请选择原始 .xlsx')}
 const load=async path=>{try{return await parts.part(path)}catch(e){fail('表格结构异常或内容过大，请重新导出申报台账')}}
 const sheets=nodes(xml(await load('xl/workbook.xml')),'sheet')
 ensure(sheets.length>=2&&sheets[0].getAttribute('name')==='申报台账'&&sheets[1].getAttribute('name')==='部门进度','请使用质慧圈导出的「申报台账」，保留原表顺序')
 const list='xl/sharedStrings.xml'
 const shared=parts.files[list]?nodes(xml(await load(list)),'si').map(stringVal):[]
 ensure(shared.length<=70000)
 return Exchange.snapshot(cells(await load('xl/worksheets/sheet1.xml'),shared),cells(await load('xl/worksheets/sheet2.xml'),shared))
}
let doc=null,filter='all',selected,page=0,query='',dept='',note='',decision='return',generation=0
function release(){
 generation++;doc=null;selected=new Set();filter='all';page=0;query='';dept='';note='';decision='return'
}
const dlg=$('#dialog')
dlg.addEventListener('close',()=>{if(!dlg.open)release()})
actions.ledger=()=>{
 release()
 const file=field('file','微信导出的申报台账','',{type:'file',accept:'.xlsx',required:true,hint:'申报管理 → 进入活动 → 设置与导出 → 导出本场全部申报'})
 modal('查看微信台账',form('read-ledger',file+help('0.2.0 可查进度、整理审核意见。0.3.0 还可将建议文件带回手机核对。')+help('仅在当前浏览器读取，不写入电脑工作区。关闭窗口即清空，建议导出时不勾选电话和工号。'),'打开台账'),{sub:'支持质慧圈直接导出的 .xlsx 文件，最大 40 MB。'})
}
forms['read-ledger']=async({file},f)=>{
 const task=++generation
 const data=await readFile(file)
 if(task!==generation||!f.isConnected)return
 doc=data;list()
}
function show(html,foot=''){
 modal(doc.name,html,{sub:'微信台账快照 · '+(doc.modern?'新版格式，可带回审核建议':'旧版格式，可复制审核意见')+' · 仅供本次查看，没有自动同步',cls:'wide',foot})
}
const footer=()=>btn('ledger','换台账','FolderOpen')+btn('ledger-report','打印简报','Printer','',{value:'print'})+btn('ledger-report','导出统计','FileSpreadsheet','',{value:'xlsx'})+(selected.size?btn('ledger-note','整理意见 · 已选 '+selected.size+' 组','PencilLine','primary'):btn('ledger-report','复制汇报','Copy','primary',{value:'brief'}))
actions['ledger-report']=({value})=>UI.reportSnapshot(doc,value)
function list(){
 const a=doc.stat
 const opts=[['all','全部 '+a.total],['pending','待审核 '+a.pending],['returned','待修改 '+a.returned],['approved','已立项 '+a.approved],['dept','部门进度']]
 const top=tabs(opts,filter,'ledger-tab','pills')
 const foot=footer()
 if(filter==='dept'){
  const units=doc.units
  const body=table([doc.unit,'应报','实报','待审','待改','立项','缺口'],units.slice(page*20,(page+1)*20).map(u=>[link('ledger-unit',u.dept,{value:u.dept},'normal'),u.goal||'—',u.count,u.pending,u.returned,u.approved,u.short?status('差 '+u.short+' 组','orange'):u.goal?status('达标','green'):'—']))
  show('<div class="stack">'+top+'<div class="spread"><strong>共 '+units.length+' 个单位 · 还差 '+a.short+' 组</strong>'+(a.short?btn('ledger-follow','复制补报提醒','Copy','compact'):'')+'</div>'+body+pages(units.length)+'</div>',foot)
  return
 }
 const q=M.nameKey(query)
 const rows=doc.rows.filter(r=>(filter==='all'||r.state===filter)&&(!dept||r.dept===dept)&&M.nameKey([r.dept,r.title,r.team,r.leader,r.track,r.serial].join(' ')).includes(q))
 const tools='<div class="ledger-search"><input id="ledger-query" aria-label="查找小组" maxlength="90" placeholder="搜课题、小组、组长或编号" value="'+h(query)+'"><select id="ledger-unit" aria-label="按单位筛选">'+options([['','全部单位'],...doc.units.map(u=>u.dept)],dept)+'</select>'+btn('ledger-search','筛选','Search','soft')+'</div>'
 const body=rows.length?table(['选组','小组 / 课题','申报单位','组长','状态','最近更新'],rows.slice(page*20,(page+1)*20).map(r=>[
  r.state==='pending'?'<input type="checkbox" aria-label="选中'+h(r.team)+'" class="ledger-pick" value="'+r.index+'" '+(selected.has(r.index)?'checked':'')+'>':'',
  '<div class="cell-text">'+link('ledger-detail',r.team,{index:r.index},'normal')+'<small>'+h(r.title)+'</small></div>',h(r.dept),h(r.leader),status(M.STATES[r.state],r.state),h(r.updated)
 ])):empty('没有对应记录','可更换筛选条件查看其他小组。')
 show('<div class="stack">'+top+tools+body+pages(rows.length)+help('点小组名称查看选题理由。每次可为 1 至 10 个待审小组整理同一份意见。')+'</div>',foot)
 $('#ledger-query').onkeydown=e=>{if(e.key==='Enter')actions['ledger-search']()}
 $('#ledger-unit').onchange=actions['ledger-search']
 for(const input of all('.ledger-pick'))input.onchange=()=>{
  if(!pick(Number(input.value),input.checked)){input.checked=false;return}
  const bar=$('.dialog-foot')
  bar.innerHTML=footer()
 }
}
function pick(i,on){
 if(on&&selected.size>=10){toast('一次可选择 1 至 10 组',true);return false}
 if(on)selected.add(i)
 else selected.delete(i)
 return true
}
function pages(n){
 const pages=Math.ceil(n/20)
 return pages<=1?'':'<div class="spread">'+help('第 '+(page+1)+' / '+pages+' 页 · 共 '+n+' 条')+'<div class="actions">'+(page?btn('ledger-page','上一页','ChevronLeft','compact',{page:page-1}):'')+(page+1<pages?btn('ledger-page','下一页','ChevronRight','compact',{page:page+1}):'')+'</div></div>'
}
actions['ledger-page']=d=>{page=Number(d.page);list()}
actions['ledger-tab']=d=>{page=0;filter=d.value;list()}
actions['ledger-unit']=d=>{page=0;filter='all';query='';dept=d.value;list()}
actions['ledger-search']=()=>{page=0;query=$('#ledger-query').value;dept=$('#ledger-unit').value;list()}
actions['ledger-follow']=()=>copy(['【'+doc.name+'】请核对申报进度',...doc.units.filter(u=>u.short).map(u=>u.dept+'　已报 '+u.count+'/'+u.goal+' 组，还差 '+u.short+' 组'),'数据来自导出时的台账，已补报的小组请忽略。'].join('\n'))
actions['ledger-detail']=({index})=>{
 const r=doc.rows[index]
 show('<div class="stack"><h2>'+h(r.title)+'</h2>'+definition([['小组',r.team],['单位',r.dept],['组长',r.leader],['人数',String(r.size)],['申报进度',M.STATES[r.state]+' · 第 '+r.round+' 版'],['课题类型',r.type],['赛道',r.track],['选题理由',r.reason],['最近意见',r.note],['最后更新',r.updated]])+'</div>',btn('ledger-list','返回台账','ArrowLeft')+(r.state==='pending'?btn('ledger-pick',selected.has(r.index)?'取消选中':'选中本组','Check','primary',{index}):''))
}
actions['ledger-pick']=({index})=>{const i=Number(index);if(pick(i,!selected.has(i)))list()}
actions['ledger-list']=list
actions['ledger-note']=()=>{
 const rows=Array.from(selected,i=>doc.rows[i])
 const body='<p class="wrap"><strong>共 '+rows.length+' 组</strong>　'+rows.map(r=>h(r.team)).join('、')+'</p>'+select('decision','建议处理方式',[['return','退回修改'],['pass','通过立项']],decision)+field('note','统一审核意见',note,{type:'textarea',max:500,ph:'请填写清晰的补正建议或通过意见'})+
 help(doc.modern?'文件只带申报标识、记录版本和审核建议。请将文件发给自己，在小程序对应活动的「设置与导出」中导入，核对后仍需由管理员确认。':'旧版文件没有申报标识。可复制意见，在手机端逐组核对、审核。')
 show(form('ledger-advice',body,doc.modern?'下载建议文件':'复制审核意见','',btn('ledger-list','返回选择','ArrowLeft')))
 const formEl=$('[data-form=ledger-advice]')
 formEl.oninput=()=>{note=formEl.elements.note.value;decision=formEl.elements.decision.value}
}
forms['ledger-advice']=async({decision,note})=>{
 const approve=decision==='pass',rows=Array.from(selected,i=>doc.rows[i])
 note=M.clean(note,'审核意见',500,!approve,true)
 if(doc.modern){
  const data=Exchange.proposal(rows,approve,note)
  download('质慧圈-审核建议-'+rows.length+'组-'+Date.now()+'.json',data,'application/json;charset=utf-8')
 }else await copy([doc.name,rows.map(r=>r.team).join('、'),approve?'建议通过立项':'建议退回修改',note].filter(Boolean).join('\n'))
 show('<div class="stack"><h2>'+h(doc.modern?'已生成建议文件':'已复制审核意见')+'</h2>'+help('没有提交任何审核。'+(doc.modern?'在手机上切到对应活动，导入文件，核对小组、课题和意见，再选择通过或退回。':'请在手机上逐一核对申报后处理。'))+'</div>',btn('ledger-clear','继续查看','ArrowLeft')+btn('close','完成','Check','primary'))
}
actions['ledger-clear']=()=>{selected.clear();note='';decision='return';list()}
})()
