'use strict'
;(()=>{
const {J,C,M,S}=ZHQ
const {state:s,$,all,h,api,act,actions,forms,pages,render,btn,link,bare,nav,icon,status,code,bar,pct,cap,help,empty,header,panel,table,row,metric,definition,select,field,check,form,options,tabs,modal,close,toast,fail,xlsx}=UI
const judge=(action,rest={},quiet=false)=>act('jury',{action,code:s.code,...rest},quiet)
let data,source,timer,token=0,active='panel',entry=0,order=0
const policies=()=>S.rubrics.map((t,n)=>[n,t.name]).concat([['custom','自定义评分表']])
const invite=code=>btn('invite','邀请评委','QrCode','primary',{kind:'jury',code})
const display=code=>btn('screen','投屏展示','MonitorUp','',{kind:'jury',code})
pages.juries=()=>{
 const items=s.info.juries
 const list=table(['评审场次','课题','已入席','待核对','交分进度','状态',''],items.map(x=>[
  '<div class="cell-text">'+link('go',x.name,{key:'jury',code:x.code},'normal')+'<small>'+h(x.track||'不分赛道')+' · '+M.dateTime(x.created)+'</small></div>',
  x.items,x.entered+' / '+x.judges,x.published?'—':x.waiting,bar(pct(x.n,x.items*x.judges),'green')+cap(x.n+' / '+x.items*x.judges),
  status(x.published?'已公布':x.n===x.items*x.judges?'待复核':'进行中',x.published?'green':'blue'),link('go',x.published?'查看成绩':'进入主持',{key:'jury',code:x.code},'tiny','ChevronRight')
 ]))
 render(header('联席评审','主持人核对评委身份，评委独立打分。收齐后再复核和公布。',btn('new-jury','发起评审','Plus','primary'))+
  panel('评审场次',items.length?list:empty('还没有评审场次','可选择活动中的立项课题，也可以手动录入参赛名单。',btn('new-jury','发起评审','Scale','soft'),'Scale'),status(items.length+' 场'),'',true))
}
actions['new-jury']=async({code})=>{
 source=[]
 const events=s.info.events.filter(x=>x.stats.approved>0)
 const html='<div class="grid">'+
   field('name','场次名称','',{wide:true,max:52,required:true,ph:'例如 工程师组 · 课题成果发表'})+
   select('event','名单来源',[['','手动录入'],...events.map(x=>[x.code,x.name])],code||'')+'<div id="track-slot">'+select('track','赛道',[['','不分赛道']])+'</div>'+
   field('judges','评委人数','3',{type:'number',min:1,max:12,required:true})+field('weight','材料占比（%）','0',{type:'number',min:0,max:99,required:true})+
   select('rubric','评分规则',policies(),0)+'<div class="mini-stack">'+check('trim','去掉一高一低（至少 3 位）',true)+help('分项合计会按模板满分换算为百分制。')+'</div></div>'+
   '<div id="jury-rules"></div><div id="jury-input"></div>'
 modal('发起评审',form('create-jury',html,'核对并创建场次'),{cls:'wide',sub:'最多 30 个课题、12 位评委。创建后评分规则固定。'})
 const f=$('#dialog form')
 const chooseRule=()=>{
  const n=f.elements.rubric.value
  $('#jury-rules').innerHTML=n==='custom'?field('custom','每行填写 评分项 | 最高分 | 提示（可选）','',{required:true,type:'textarea',max:2800}):'<div class="note">'+S.rubrics[n].items.map(x=>h(x.title)+' '+x.max+' 分').join('　')+'</div>'
 }
 const list=()=>{
  if(!f.elements.event.value){
   $('#jury-input').innerHTML=field('entries','参评名单','',{type:'textarea',required:true,max:5800,ph:'星火圈 | 降低漏装率 | 85',hint:'每行填写 圈组 | 课题 | 材料分，支持粘贴 Excel 列。材料占比为 0 时可省略材料分。'})
   return
  }
  const track=f.elements.track.value
  const rows=source.filter(x=>!track||x.track===track)
  $('#jury-input').innerHTML='<div class="label2"><strong>立项课题</strong>　'+cap('勾选参评组。材料占比大于 0 时填写百分制材料分。')+'</div>'+
   table(['参评','课题','小组','赛道','材料分'],rows.map((r,i)=>['<input type="checkbox" name="ref" aria-label="选择 '+h(r.team)+'" value="'+r.id+'"'+(i<30?' checked':'')+'>','<div class="cell-text">'+h(r.title)+'</div>',h(r.team),h(r.track),'<input type="number" min="0" max="100" step=".01" class="short-field" name="m'+r.id+'" aria-label="材料分">']))
 }
 const sourceChange=async()=>{
  const code=f.elements.event.value
  const result=code?await act('apply',{op:'manage',code}):null
  if(!f.isConnected||f.elements.event.value!==code)return
  source=result?result.rows.filter(r=>r.state==='approved'):[]
  $('#track-slot').innerHTML=select('track','赛道',[['','全部赛道'],...new Set(source.map(x=>x.track))])
  f.elements.track.onchange=list
  list()
 }
 f.elements.event.onchange=()=>sourceChange().catch(UI.handle)
 f.elements.rubric.onchange=chooseRule
 f.elements.judges.oninput=()=>{if(+f.elements.judges.value<3)f.elements.trim.checked=false}
 chooseRule();await sourceChange()
}
const cells=row=>row.split(/[|｜\t]/).map(t=>t.trim())
forms['create-jury']=async(v,f)=>{
 const rubric=v.rubric==='custom'?{name:'本场评分表',items:v.custom.split(/\r?\n/).filter(t=>t.trim()).map(row=>{
  const [title,max,hint]=cells(row)
  return {title,max:Number(max),hint:hint||''}
 })}:Number(v.rubric)
 const entries=v.event?new FormData(f).getAll('ref').map(ref=>({ref,material:v['m'+ref]})):v.entries.split(/\r?\n/).filter(t=>t.trim()).map(row=>{
  const [team,title,material,extra]=cells(row)
  if(extra)fail('请核对参评名单，每行仅包含圈组、课题和材料分')
  return {team,title,material:material||''}
 })
 const input={name:v.name,judges:+v.judges,weight:+v.weight,trim:!!v.trim,track:v.track,event:v.event,rubric,entries}
 const policy=J.policy(input)
 if(entries.length<1||entries.length>30)fail('需选择 1 至 30 个课题')
 if(!confirm(v.name+'，共 '+entries.length+' 个课题。\n'+C.policy(policy)+'。\n确认创建后规则将锁定。'))return
 const result=await judge('create',input)
 await UI.jump('jury',result.code)
}
function listPanel(r){
 const entryProgress=table(['课题','已交分','进度',''],r.entries.map(x=>['<div class="cell-text"><strong>'+h(x.team)+'</strong><small>'+h(x.title)+'</small></div>',x.marked+' / '+r.judges,bar(pct(x.marked,r.judges),'green'),link('jury-entry','查看',{index:x.index},'tiny','ChevronRight')]))
 const people=r.panel.length?r.panel.map(j=>row('<strong>'+h(j.name)+'</strong>'+help('已评 '+j.n+' / '+r.entries.length+' 份'),!j.n&&!r.published?link('seat','移除空席',{op:'unseat',id:j.id,name:j.name},'danger tiny'):status(j.n===r.entries.length?'已交齐':'评分中',j.n===r.entries.length?'green':'blue'))).join(''):help('尚无评委入席。请发送本场邀请。')
 const waiting=r.waitingList.length&&!r.published?r.waitingList.map(j=>row('<strong>'+h(j.name)+'</strong>','<div class="actions">'+link('seat','拒绝',{op:'deny',id:j.id,name:j.name},'danger tiny')+btn('seat','确认入席','Check','compact primary',{op:'admit',id:j.id,name:j.name})+'</div>')).join(''):help(r.published?'已公布成绩，席位已锁定。':'暂无新申请。请当面或通过已知联系方式核对姓名。')
 const info=panel('计分规则',definition([['评分表',r.rubric.name],['原始配分',r.rubric.items.map(x=>x.title+' '+x.max).join('，')],['排名',C.policy(r)+'。成绩保留两位小数，同分并列。']]))
 return '<div class="main-col"><div class="stack">'+panel('收分进度',entryProgress,'','全部交齐之前，主持人只看收分进度。',true)+info+'</div><div class="stack">'+panel('入席申请',waiting,status((r.published?0:r.waitingList.length)+' 位','blue'))+panel('在席评委',people,status(r.panel.length+' / '+r.judges,'green'))+'</div></div>'
}
function details(r){
 const item=r.entries[entry]
 const rows=r.panel.map(j=>{
  const m=j.marks[entry]
  const values=m&&r.complete?m.values:r.rubric.items.map(()=>'—')
  return [h(j.name),...values,m&&r.complete?m.raw:'—',m&&r.complete?m.total:m?'已交':'待交',m&&r.complete?'<div class="cell-text">'+h(m.note||'—')+'</div>':'—',
    m&&!r.published?link('redo','退回重评',{id:j.id,index:entry,name:j.name},'danger tiny'):'—']
 })
 return panel('逐项复核','<div class="toolbar"><select id="entry-pick" aria-label="选择课题">'+options(r.entries.map(x=>[x.index,x.team+' · '+x.title]),entry)+'</select></div>'+
  (rows.length?table(['姓名',...r.rubric.items.map(x=>x.title+' / '+x.max),'原分','折合分','评语','操作'],rows):empty('尚无入席评委')),status(item.marked+' / '+r.judges+' 已交'),r.complete?'复核时请核对每项打分、评语和满分。':'尚未收齐，具体分数和评语仍然隐藏。',true)
}

function ranking(r){
 if(!r.complete)return panel('综合排名',empty('等待全部交分','已交 '+r.n+' / '+(r.judges*r.entries.length)+' 份。收齐后将展示内部复核结果。',btn('jury-tab','查看收分进度','ClipboardList','soft',{value:'panel'}),'Medal'))
 const rows=r.ranks.map(x=>[status('第 '+x.place+' 名',x.place<=3?'green':'neutral'),'<div class="cell-text"><strong>'+h(x.team)+'</strong><small>'+h(x.title)+'</small></div>',
 r.weight?h(x.material):'—',x.live,'<strong class="blue">'+x.total+'</strong>','<span class="wrap">'+h(x.dropText||'—')+'</span>',link('jury-entry','分项明细',{index:x.index},'tiny')])
 return panel(r.published?'公布成绩':'内部复核成绩',table(['名次','小组 / 课题','材料分','发表均分','综合分','去除分数',''],rows),r.published?(r.event?btn('register-all','登记到项目','CheckCheck','primary compact'):''):btn('announce','公布成绩','CheckCheck','primary compact'),r.published?'公布于 '+M.dateTime(r.published):'当前仅主持人可见。请核对分数和排名后公布。',true)
}
function audit(r){
 return panel('评审操作记录',table(['时间','事项','评委','课题','重评前成绩','说明'],r.audit.slice().reverse().map(x=>[
  M.dateTime(x.at),h(x.action),h(x.judge||'—'),x.index==null?'—':h(r.entries[x.index].team),h(x.previous||'—'),'<span class="wrap">'+h(x.note||'—')+'</span>'
 ])),'','收齐评分之前不展示重评前成绩。',true)
}
function draw(){
 const r=data
 const progress=r.judges*r.entries.length
 const stats=metric('在席评委',r.panel.length+'/'+r.judges,'位',r.published?'已经结束':r.waitingList.length+' 位等待确认','Users','blue','jury-tab',{value:'panel'})+
  metric('交分进度',r.n+'/'+progress,'份','共 '+r.entries.length+' 个课题','FileText','green','jury-tab',{value:'details'})+
  metric('评审进度',pct(r.n,progress)+'%','',r.published?'成绩已公布':r.complete?'可核对并公布':'正在收分','ChartPie','violet','jury-tab',{value:'rank'})
 const titles=[['panel','评委与进度'],['details','分项复核'],['rank','综合排名'],['audit','操作记录']]
 const html=({panel:listPanel,details,rank:ranking,audit})[active](r)
 render('<div class="stack"><div class="bar">'+link('go','‹ 所有评审',{key:'juries'})+'<div class="actions"><span id="jury-sync" class="caption">'+(r.published?'已锁定':'自动同步中')+'</span>'+status(r.published?'已公布':r.complete?'待复核':'进行中',r.published?'green':'blue')+'</div></div>'+
 '<div>'+header(r.name,(r.track||'全部赛道')+'　·　'+C.policy(r),(r.complete?btn('jury-export','导出成绩','FileSpreadsheet'):'')+display(r.code)+(r.published?'':invite(r.code)))+'<div class="triple">'+stats+'</div></div>'+
 '<div class="bar">'+tabs(titles,active,'jury-tab')+(!r.published&&r.complete&&active!=='rank'?btn('jury-tab','复核并公布','Scale','primary compact',{value:'rank'}):'')+'</div>'+html+'</div>')
 if($('#entry-pick'))$('#entry-pick').onchange=e=>{entry=+e.target.value;draw()}
}
function stop(){clearInterval(timer);token++}
function watch(){
 stop()
 UI.dispose=stop
 if(data.published)return
 const seq=token
 let busy=false
 timer=setInterval(async()=>{
  if(document.hidden||$('#dialog').open||s.active||busy||!UI.task('jury',data.code))return
  busy=true
  try{
   const r=await judge('read',{},true)
   if(seq!==token||!UI.task('jury',r.code)||$('#dialog').open||s.active)return
   if(data.revision!==r.revision){data=r;draw();if(r.published)stop()}
   if($('#jury-sync'))$('#jury-sync').textContent='已同步 '+new Date().toLocaleTimeString('zh-CN',{hour12:false})
  }catch(e){if($('#jury-sync'))$('#jury-sync').textContent='同步中断，请点刷新'}
  finally{busy=false}
 },3000)
}
pages.jury=async(code,tab,keep)=>{
 const r=await judge('read')
 if(!UI.task('jury',code))return
 data=r
 if(!keep){active=r.published?'rank':'panel';entry=0}
 draw();watch()
}
actions['jury-entry']=({index})=>{entry=+index;active='details';draw()}
actions['jury-tab']=({value})=>{active=value;draw()}
async function move(action,body={}){
 const res=await judge(action,{revision:data.revision,...body})
 if(!UI.task('jury',res.code))return
 data=res;close();draw();watch();toast('评审进度已更新')
}
actions.seat=({op,id,name})=>{
 const text=op==='admit'?'确认已核对身份，同意入席':op==='unseat'?'移除未评分的空席':'拒绝本次入席申请'
 if(confirm(text+'「'+name+'」？'))return move(op,{seat:id})
}
actions.redo=({id,index,name})=>{
 const x=data.entries[+index]
 modal('退回重新评分',form('redo','<input type="hidden" name="seat" value="'+h(id)+'"><input type="hidden" name="index" value="'+Number(index)+'">'+
  help('原评分会写入复核记录。重新收齐前，其他评分与名次再次隐藏。')+field('note','复核原因','',{type:'textarea',max:150,required:true,ph:'说明需要核对的具体项目，评委可见。'}),'确认退回'),{sub:name+' · '+x.team+' · '+x.title})
}
forms.redo=v=>move('reopen',{seat:v.seat,index:+v.index,note:v.note})
actions.announce=()=>{
 if(confirm('确认公布本场成绩？公布后，全部入席评委可见排名与综合分，成绩将锁定。'))return move('publish')
}
actions['register-all']=async()=>{
 if(!confirm('将为本场关联项目登记最终成绩，已结题或已登记的项目自动跳过。'))return
 const r=await judge('register',{revision:data.revision})
 toast('已登记 '+r.added+' 组，跳过 '+r.skipped+' 组')
}
actions['jury-export']=()=>xlsx((data.published?'正式成绩-':'内部复核-')+data.name,J.sheets(data))
})()
