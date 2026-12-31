const P=require('../../lib/deck')
const E=require('../../lib/evidence')
const {download}=require('../../lib/xlsx')
const scroll=()=>wx.pageScrollTo({scrollTop:0,duration:0})
const get=e=>e.currentTarget.dataset
Page({
 data:{mode:'start',local:false,example:false,loading:false,progress:'',title:'',count:0,missing:0,linked:0,hidden:0,
   kind:0,kinds:['问题解决型','创新型'],tab:0,tabs:['按环节','按页查找','整理反馈'],topics:[],selected:0,found:0,
   phrase:'',pages:[],hasMore:false,limited:false,filterName:'',picked:null,extra:'',summary:'',warn:'',pageTotal:0,focus:-1},
 onLoad(){this.setData({local:!!wx.pickLocalPptx})},
 onUnload(){this.stopped=true;this.session=(this.session||0)+1;this.slides=[];this.items=[];this.matches=[]},
 warn(title){wx.showToast({title,icon:'none'})},
 manual(){wx.navigateTo({url:'/pages/catalog/index?id=report'})},
 pick(){
   if(this.data.loading)return
   const select=wx.pickLocalPptx||wx.chooseMessageFile
   if(!select)return this.warn('请升级微信或使用手工清单')
   select({count:1,type:'file',extension:['pptx','PPTX'],success:r=>this.parse(r.tempFiles[0]),fail:e=>{
     if(!/cancel/.test(e.errMsg||''))this.setData({warn:'没有读到文件。可先用示例，或选择微信聊天中的 PPTX。'})
   }})
 },
 async parse(file){
   let reader
   const token=this.session=(this.session||0)+1
   this.stopped=false
   this.setData({loading:true,progress:'正在读取目录',warn:''})
   try{
     reader=wx.pickLocalPptx?file:P.nativeReader(file)
     const slides=await P.readDeck(reader,(n,count)=>{
       if(this.stopped||this.session!==token)return false
       this.setData({progress:'正在提取文字　'+n+' / '+count+' 页'})
       return true
     })
     if(!this.stopped&&this.session===token)this.start(slides,file.name.replace(/\.pptx$/i,'').slice(0,100),false)
   }catch(e){
     if(!this.stopped&&this.session===token)this.setData({warn:e.hint||'读取失败，请确认文件已下载，或另存为标准 PPTX。'})
   }finally{
     if(reader&&reader.close)try{reader.close()}catch(ignored){}
     if(!this.stopped&&this.session===token)this.setData({loading:false})
   }
 },
 cancel(){
   this.stopped=true
   this.setData({loading:false,warn:'已停止，未保存课件内容'})
 },
 example(){this.start(E.example(),'缩短装配线换型时间',true)},
 start(slides,title,example){
   this.slides=E.prepare(slides)
   this.setData({mode:'check',title,example,kind:0,count:slides.length,missing:slides.filter(s=>!s.text).length,
    linked:slides.filter(s=>s.pictures).length,hidden:slides.filter(s=>s.hidden).length,extra:'',phrase:'',tab:0,
    limited:slides.some(s=>s.truncated),warn:'',picked:null,pages:[],filterName:'',focus:-1,loading:false})
   this.useKind(0)
   scroll()
 },
 useKind(kind){
   this.items=E.locate(this.slides,kind)
   this.setData({kind,focus:-1,found:this.items.filter(t=>t.found.length>0).length})
   this.update()
 },
 changeKind(e){
   const k=Number(get(e).k)
   if(k===this.data.kind)return
   if(!this.data.selected)return this.useKind(k)
   wx.showModal({title:'切换课题类型',content:'切换会重置已勾选的分项意见。综合意见会保留。',success:r=>{if(r.confirm)this.useKind(k)}})
 },
 update(){
   const chosen=this.items.filter(t=>t.chosen)
   this.setData({topics:this.items.map(({found,...t})=>({...t,n:found.length})),selected:chosen.length,
    summary:E.feedback(this.items,this.data.extra)})
 },
 reset(){
   const clear=()=>{
    this.slides=[];this.items=[];this.matches=[]
    this.setData({mode:'start',topics:[],pages:[],title:'',summary:'',warn:'',picked:null,extra:'',phrase:''})
    scroll()
   }
   if(!this.data.summary)return clear()
   wx.showModal({title:'结束核对',content:'课件文字和未导出的意见会清空，请确认已复制或导出。',success:r=>{if(r.confirm)clear()}})
 },
 tab(e){
   const tab=Number(get(e).k)
   this.setData({tab,picked:null,focus:-1,filterName:'',phrase:''})
   if(tab===1)this.search()
   scroll()
 },
 toggle(e){
  const t=this.items[Number(get(e).i)]
  t.chosen=!t.chosen
  this.update()
 },
 change(e){
  const {k,i}=get(e),v=e.detail.value
  if(k==='extra')this.setData({extra:v})
  else this.items[Number(i)][k]=v
  this.update()
 },
 goPages(e){
   const i=Number(get(e).i)
   this.setData({focus:i,tab:1,filterName:i>=0?this.items[i].name:i===-2?'无文字，需看原页':'全部页面',phrase:'',picked:null})
   this.search();scroll()
 },
 search(){
   this.visible=10
   const {focus,phrase}=this.data
   const q=E.normalize(phrase)
   const targets=focus>=0?this.items[focus].found:[]
   this.matches=this.slides.filter(s=>{
    if(q)return s.search.includes(q)||String(s.page)===q
    if(focus===-2)return !s.text
    return !targets.length||targets.includes(s.page)
   })
   this.showPages()
 },
 find(e){this.setData({phrase:e.detail.value,picked:null});this.search()},
 showPages(){
   this.setData({pages:this.matches.slice(0,this.visible).map(s=>E.excerpt(s,this.data.phrase)),pageTotal:this.matches.length,hasMore:this.matches.length>this.visible})
 },
 more(){this.visible+=10;this.showPages()},
 inspect(e){
   const s=this.slides[Number(get(e).page)-1]
   if(s){this.setData({picked:{page:s.page,text:s.text,hidden:s.hidden,pictures:s.pictures,truncated:s.truncated}});scroll()}
 },
 leave(){this.setData({picked:null});scroll()},
 pin(e){
   const t=this.items[this.data.focus]
   if(!t)return
   t.page=String(get(e).page);t.chosen=true
   this.setData({tab:2,picked:null,focus:-1,phrase:'',filterName:''})
   this.update();scroll()
 },
 valid(){
   if(!this.data.summary){this.warn('请先选择问题或填写综合意见');return false}
   for(const t of this.items.filter(x=>x.chosen)){
    if(t.page&&(!/^[1-9]\d*$/.test(t.page)||Number(t.page)>this.data.count)){this.warn('请核对「'+t.name+'」页码');return false}
    if(!t.note.trim()){this.warn('请补充「'+t.name+'」意见');return false}
   }
   return true
 },
 copy(){if(this.valid())wx.setClipboardData({data:this.data.summary})},
 exportNotes(){if(this.valid())download('报告反馈',E.sheets(this.items,this.data.extra,this.data.kinds[this.data.kind]))}
})
