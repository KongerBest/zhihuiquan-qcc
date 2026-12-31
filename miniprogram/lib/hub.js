const {catalog,groups,sectionsFor,visit,categories}=require('./catalog')
const {practice,load}=require('./practice')
module.exports=function hub(tab){
 return Object.assign({
  data:{id:tab||'',sections:[],query:'',heading:'',desc:'',icon:'',isGroup:false,category:0,filters:categories.map(c=>c[0])},
  onLoad(options={}){
    const id=tab||options.id,entry=catalog[id]||catalog.all
    const isGroup=!!groups[entry.id]||entry.id==='all'
    if(!tab)wx.setNavigationBarTitle({title:entry.name})
    this.setData(Object.assign({
      id:entry.id,heading:entry.name,desc:entry.desc,icon:entry.icon,isGroup
    },isGroup?{sections:sectionsFor(entry.id)}:load(entry.id)))
  },
  search(e){
    const query=e.detail.value
    this.setData({query,category:0,sections:sectionsFor(this.data.id,query)})
  },
  filter(e){
    const category=Number(e.currentTarget.dataset.i)
    this.setData({category,sections:sectionsFor('all',this.data.query,category)})
    wx.pageScrollTo({scrollTop:0,duration:0})
  },
  clear(){this.setData({category:0,query:'',sections:sectionsFor(this.data.id)})},
  visit
 },practice)
}
