const V=require('../../lib/v2')
const {go}=require('../../lib/catalog')
const {resolve,pathFor}=require('../../lib/role-guides')
Page({
 data:{current:null,pair:[],others:[],internal:false,preview:false},
 onLoad(options={}){
  const role=Number(V.get('home-role',0))
  this.setData({...resolve(options.topic,role===1||role===2?role:0),internal:require('../../lib/desk').internal(),preview:!!wx.downloadLocal})
 },
 choose(e){
  const topic=V.field(e).topic
  if(!this.data.pair.concat(this.data.others).some(x=>x.key===topic)||topic===this.data.current.key)return
  this.setData(resolve(topic))
  V.scroll()
 },
 launch(){go(this.data.current.to)},
 desk(){go('connect')},
 practice(){go('rehearsal')},
 copy(){
  const c=this.data.current
  V.copy(['质慧圈 · '+c.name+'使用教程',c.route+'（'+c.code+'）',
    ...c.steps.map(s=>s.no+'. '+s.head+'\n'+s.body),c.tip+'\n'+c.note].join('\n\n'))
 },
 onShareAppMessage(){
  const c=this.data.current
  return {title:'质慧圈 · '+c.name+'教程｜'+c.title,path:pathFor(c.key)}
 }
})
