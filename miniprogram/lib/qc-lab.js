// Workbench for the 13 QC methods. Source values stay separate from rounded display values.
const methods={
 fish:['人、机、料、法、环、测','一行一个待验证的原因。最后两列可填验证方法和负责人。','类别　原因　验证方法　负责人','人 新手不熟悉 观察30批 组长\n机 感应器偏移 复测间隙 设备员\n料 来料混放 批次追溯 物料员\n法 作业顺序不一致 对比录像 班长\n环 照度不足 测量照度 工程师\n测 漏检 交叉复判 质检员','降低工位漏装率'],
 hist:['分布与频数','按等宽分组，最后一组包含上界。可直接粘贴一列测量值。','分组数可留空自动计算','10 11 10 12 13 14 12 10 15 14 13 10 16 12 13 12 14 15 13 9','工序用时（秒）',['分组数','']],
 scatter:['相关性分析','每行一对数值。相关性不能代替因果验证。','X　Y','1 3\n2 7\n3 6\n4 10\n5 13\n6 12\n7 15\n8 18','温度与变形量'],
 control:['单值与移动极差','按测量先后录入连续数据。用相邻移动极差估算波动，只筛查超出三倍标准差的点。','依次输入测量值','10 9.8 10.1 10 10.2 9.9 10.2 10 10 9.9 9.8 10.1 10 9.8 10.1 10.1 10 10.2 10.3 10 11.6 10.1','厚度巡检（毫米）'],
 checksheet:['现场计数','输入类别和起始数量。生成后点加减号现场计数。','类别　次数（选填）','划伤 4\n漏装 2\n变形 1\n其他 0','来料缺陷查检'],
 strata:['分层比较','按层汇总不良品数和样本量，按不良率从高到低显示。','班别或机台　检查数　不良品数','早班 200 3\n中班 100 4\n夜班 50 4\n早班 100 1','班次分层'],
 theme:['加权选题','三项均按 1 到 5 分评价，分数越高越优先。权重按比例折算。','课题　重要性　可行性　效益','减少漏装 5 4 5\n降低返工 4 5 4\n缩短换线 4 3 5','选题比较',['重要性、可行性、效益权重','4 3 3']],
 gantt:['活动排期','日期用年-月-日，持续时间含首尾两天。浅色为计划，深色为已完成部分。','任务　开始日期　结束日期　完成百分比　负责人','现状调查 2027-01-05 2027-01-10 100 小林\n要因确认 2027-01-09 2027-01-14 65 小丁\n对策实施 2027-01-15 2027-01-28 20 小陈\n效果检查 2027-01-27 2027-02-02 0 小陈','春季改善计划'],
 radar:['无形成果','至少三项，满分 5 分。橙色为改善前，蓝色为改善后。','能力　改善前　改善后','协作 3 4\n创新 2 4\n质量意识 3 5\n工具应用 2 4\n表达 3 4','小组能力变化'],
 balance:['产线节拍','工序串联、每站一人。节拍为净可用时间除以需求量，平衡率按瓶颈工时计算。','工位　单件用时（秒）','备料 32\n装配 48\n检测 40\n包装 36','产线平衡',['每班净可用分钟、需求件数','420 600']],
 fp:['一次通过率','输入各工序的首次投入和首次合格数。按工序顺序连乘，返工后合格不计入。','工序　首投数　一次通过数','备料 1000 990\n装配 990 960\n测试 960 950','生产直通率'],
 capability:['能力与缺陷','每行填写一个等容量的合理子组。组内合并样本标准差计算 Cpk，总体样本标准差计算 Ppk。单列时组内采用移动极差法。','每行一组测量值','9.9 10.1 10.2\n10.1 10 9.8\n9.9 10 10.1\n10.3 10 10.2\n9.8 10 10.1','尺寸能力',['规格下限、规格上限','9.5 10.5'],['DPMO 选填，依次为产品数、每件机会数、缺陷数','1000 4 8']],
 fmea:['失效模式与措施','严重度 S、发生度 O、探测度 D 各为 1 到 10 的整数。优先复核高严重度，风险顺序数仅供排序参考。','失效模式　S　O　D　措施　责任人　期限','错装 9 3 5 增加防错 小张 2027-01-15\n划伤 4 6 4 增加隔板 小林 2027-01-22\n漏检 7 4 6 优化复核 小徐 2027-01-22','装配过程风险']
}
function ensure(x,msg){if(!x)throw Error(msg)}
const sum=v=>v.reduce((s,n)=>s+n,0),avg=v=>sum(v)/v.length
const sd=v=>Math.sqrt(sum(v.map(x=>(x-avg(v))**2))/(v.length-1))
const round=(n,k=3)=>Number(n.toFixed(k)),pct=x=>round(100*x,2)+'%'
function num(s,min=-1e12,max=1e12,int=false){
 ensure(s!==undefined&&String(s).trim()!==''&&Number.isFinite(+s)&&+s>=min&&+s<=max&&(!int||Number.isInteger(+s)),'检查数值范围或整数格式')
 return +s
}
function fields(str){return str.trim().split(/[\s,，;；]+/)}
function date(s){
 const v=Date.parse(s+'T00:00:00Z')
 ensure(Number.isFinite(v)&&new Date(v).toISOString().slice(0,10)===s,'请核对日期，如 2027-01-01')
 return v/86400000
}
function line(x,y,a,b,color='#2261dc',width=3){
 return 'left:'+x+'%;top:'+y+'%;width:'+Math.hypot(a-x,b-y)+'%;transform:rotate('+Math.atan2(b-y,a-x)+'rad);background:'+color+';height:'+(width/2)+'px;'
}
function chart(xs,ys,bounds=[],curve=false){
 let left=Math.min(...xs),right=Math.max(...xs),bottom=Math.min(...ys,...bounds),top=Math.max(...ys,...bounds)
 const points=[],lines=[],tags=[]
 const py=y=>top===bottom?50:94-88*(y-bottom)/(top-bottom)
 if(bounds.length)bounds.forEach((y,i)=>lines.push(line(3,py(y),97,py(y),i===1?'#12ad90':'#f3a067')))
 xs.forEach((x,i)=>{
   const a=right===left?50:6+88*(x-left)/(right-left),b=py(ys[i])
   if(curve&&i)lines.push(line(points[i-1].x,points[i-1].y,a,b,'#9eb9ed'))
   const alert=bounds.length&&(ys[i]<bounds[0]||ys[i]>bounds[2])
   points.push({x:a,y:b,style:'left:'+a+'%;top:'+b+'%;background:'+(alert?'#e43e24':'#1e5be6')+';'})
 })
 return {points,lines,tags,axis:'横轴 '+round(left)+' 至 '+round(right)+'　纵轴 '+round(bottom)+' 至 '+round(top)}
}
function star(rows){
 const lines=[],points=[],tags=[]
 function ring(scale,color,labels=false){
   const a=rows.map((r,i)=>{const t=2*Math.PI*i/rows.length-Math.PI/2,rad=scale(r);return [50+rad*Math.cos(t),50+rad*Math.sin(t)]})
   a.forEach(([x,y],i)=>{
     lines.push(line(x,y,...a[(i+1)%rows.length],color,labels?2:4))
     if(labels){lines.push(line(50,50,x,y,color,2));tags.push({name:i+1,style:'left:'+(50+1.2*(x-50))+'%;top:'+(50+1.2*(y-50))+'%;'})}
   })
 }
 ring(()=>19,'#d4def3',true);tags.splice(0)
 ring(()=>38,'#d4def3',true)
 ring(r=>7.6*num(r[1],0,5),'#ee943b')
 ring(r=>7.6*num(r[2],0,5),'#1d54da')
 return {lines,points,tags,axis:'按编号顺时针排列　橙线改善前 · 蓝线改善后'}
}
function preset(id){
 const spec=methods[id]
 return {title:spec[4],raw:spec[3],args:spec.slice(5).map(v=>v[1])}
}
function analyze(id,input){
 const {raw,args}=input
 const lines=raw.trim().split(/\r?\n/).filter(v=>v.trim())
 ensure(lines.length>0&&lines.length<=600,'请输入 1 至 600 行')
 const data=lines.map(v=>/[\t，,]/.test(v)&&!['hist','control','capability'].includes(id)?v.split(/[\t，,]/).map(s=>s.trim()):fields(v))
 const table=(least,most=least,max=80)=>{
   ensure(data.length<=max,'最多 '+max+' 行')
   data.forEach((r,i)=>ensure(r.length>=least&&r.length<=most&&r.every(v=>v.length&&v.length<150),'请检查第 '+(i+1)+' 行，列之间可用制表符分隔'))
 }
 const nums=()=>{const n=fields(raw).map(x=>num(x));ensure(n.length<=600,'请使用不超过 600 个观测值');return n}
 const param=(i,n)=>{const a=fields(args[i]||'');ensure(a.length===n,'参数数量应为 '+n+' 个');return a}
 let rows=[],heads=[],summary=[],note='',plot=null,bones=[],bar=-1,max=1,positions=[]
 if(id==='fish'){
   table(2,4,48)
   bones=['人','机','料','法','环','测'].map(name=>({name,causes:[]}))
   for(const [key,cause,proof,owner] of data){
     const box=bones.find(b=>b.name===key);ensure(box,'首列只填人、机、料、法、环、测之一')
     box.causes.push(cause);rows.push([key,cause,proof||'待设计',owner||'待分配'])
   }
   heads=['维度','可能原因','验证方法','负责人']
   summary=[['候选原因',rows.length],['已覆盖维度',bones.filter(b=>b.causes.length).length+'/6'],['待设计验证',data.filter(r=>!r[2]).length]]
   note='鱼骨图列的是假设。确认主因前请回到现场逐条验证。'
 }else if(id==='hist'){
   const v=nums(),lo=Math.min(...v),hi=Math.max(...v)
   const k=lo===hi?1:args[0]?num(args[0],1,40,true):Math.ceil(1+Math.log2(v.length)),w=(hi-lo)/k
   const bins=Array(k).fill(0)
   v.forEach(x=>bins[w?Math.min(k-1,Math.floor((x-lo)/w)):0]++)
   heads=['区间','频数','占比'];bar=1
   rows=bins.map((n,i)=>['['+round(lo+i*w,6)+', '+round(lo+(i+1)*w,6)+(i===k-1?']':')'),n,pct(n/v.length)])
   summary=[['样本数',v.length],['平均值',round(avg(v))],['组宽',round(w,6)]]
 }else if(id==='scatter'){
   table(2,2,300);ensure(data.length>=2,'至少两对数据')
   const x=data.map(r=>num(r[0])),y=data.map(r=>num(r[1])),ax=avg(x),ay=avg(y)
   const p=sum(x.map((v,i)=>(v-ax)*(y[i]-ay))),xx=sum(x.map(v=>(v-ax)**2)),yy=sum(y.map(v=>(v-ay)**2))
   plot=chart(x,y);heads=['点号','X','Y'];rows=x.map((a,i)=>[i+1,a,y[i]])
   summary=[['配对数',x.length],['相关系数 r',xx&&yy?round(p/Math.sqrt(xx*yy),4):'未定义'],['回归斜率',xx?round(p/xx,4):'未定义']]
   note=x.length<5?'样本很少，请继续收集配对数据。':'先排查异常值、分层和非线性趋势。'
 }else if(id==='control'){
   const x=nums();ensure(x.length>=3&&x.length<=250,'请输入 3 到 250 个单值')
   const mu=avg(x),mr=x.slice(1).map((v,i)=>Math.abs(v-x[i])),d=3*avg(mr)/1.128
   const l=mu-d,u=mu+d,flag=x.map((n,i)=>n<l||n>u?i+1:0).filter(Boolean)
   summary=[['下限 LCL',round(l,5)],['中心 CL',round(mu,5)],['上限 UCL',round(u,5)]]
   heads=['序号','读数','移动极差','判断'];rows=x.map((n,i)=>[i+1,n,i?round(mr[i-1],6):'—',flag.includes(i+1)?'越界':'限内'])
   plot=chart(x.map((_,i)=>i+1),x,[l,mu,u],true)
   note=(d===0?'没有观测到波动，请核对分辨率。':flag.length?'越界点序号 '+flag.join('、')+'。':'没有单点越界，仍需检查非随机趋势。')+(x.length<20?' 当前数据较少，仅作试算。':'')
 }else if(['checksheet','strata','fp'].includes(id)){
   const check=id==='checksheet';table(check?1:3,check?2:3,200)
   const m=new Map()
   for(const [key,n,c] of data){
     const a=num(n===undefined?0:n,check?0:1,1e9,true),b=check?0:num(c,0,a,true)
     ensure(!check||!m.has(key),'查检类别不可重复')
     if(id==='fp')rows.push([key,a,b,b/a])
     else{const t=m.get(key)||[key,0,0];t[1]+=a;t[2]+=b;m.set(key,t)}
   }
   if(check){
     const total=sum(data.map(r=>+(r[1]||0)));bar=1
     rows=Array.from(m.values()).map(([key,n])=>[key,n,pct(total?n/total:0)])
     summary=[['次数',total],['类别',rows.length]];heads=['类别','次数','占比']
   }else if(id==='strata'){
     rows=Array.from(m.values()).map(r=>r.concat(r[2]/r[1])).sort((a,b)=>b[3]-a[3])
     const total=sum(rows.map(r=>r[1])),bad=sum(rows.map(r=>r[2]))
     summary=[['检查数',total],['不良品数',bad],['综合不良率',pct(bad/total)]]
     heads=['层别','检查','不良','不良率'];bar=3
     note='优先核对 '+rows[0][0]+'，比较时同时看样本量。'
   }else{
     const worst=rows.slice().sort((a,b)=>a[3]-b[3])[0]
     summary=[['直通率',pct(rows.reduce((p,r)=>p*r[3],1))],['薄弱工序',worst[0]]];bar=3
     heads=['工序','投入','一次通过','一次通过率']
   }

 }else if(id==='theme'){
   table(4);const ws=param(0,3).map(v=>num(v,0,1000)),w=sum(ws);ensure(w>0,'至少一项权重大于零')
   rows=data.map(([n,...v])=>[n,...v,round(sum(v.map((x,i)=>num(x,1,5)*ws[i]))/w,4)]).sort((a,b)=>b[4]-a[4])
   heads=['课题','重要性','可行性','效益','加权分'];bar=4
   summary=[['首选',rows[0][0]],['最高分',rows[0][4]],['并列数',rows.filter(r=>r[4]===rows[0][4]).length]]
 }else if(id==='gantt'){
   table(4,5)
   const a=data.map(r=>date(r[1])),b=data.map(r=>date(r[2])),lo=Math.min(...a),hi=Math.max(...b),len=hi-lo+1
   rows=data.map((r,i)=>{const n=b[i]-a[i]+1;ensure(n>0,'结束日不可早于开始日')
     positions.push({left:pct((a[i]-lo)/len),size:pct(n/len),done:pct(num(r[3],0,100)/100)})
     return [r[0],r[1],r[2],r[3]+'%',r[4]||'待分配',n]})
   summary=[['周期',len+' 天'],['任务',rows.length],['已完成',data.filter(r=>+r[3]===100).length]]
   heads=['任务','开始','结束','进度','负责人','天数']
 }else if(id==='radar'){
   table(3,3,12);ensure(data.length>=3,'至少三个维度')
   plot=star(data);rows=data.map(([n,a,b],i)=>[(i+1)+' '+n,+a,+b,round(b-a)])
   heads=['维度','改善前','改善后','变化']
   summary=[['改善前',round(avg(rows.map(r=>r[1])),2)],['改善后',round(avg(rows.map(r=>r[2])),2)],['平均变化',round(avg(rows.map(r=>r[3])),2)]]
 }else if(id==='balance'){
   table(2);const [min,qty]=param(0,2),t=num(min,0.01)*60/num(qty,1,1e9,true)
   const v=data.map(r=>num(r[1],0.00001)),peak=Math.max(...v)
   rows=data.map((r,i)=>[r[0],v[i],round(t-v[i]),v[i]>t?'超节拍':'达标']);bar=1
   summary=[['节拍',round(t)+' 秒'],['瓶颈',peak+' 秒'],['平衡率',pct(avg(v)/peak)]]
   note='按瓶颈测算每班最多 '+Math.floor(+min*60/peak)+' 件，未扣除停机、换型与损耗。'
   heads=['工位','工时/秒','节拍余量','判断']
 }else if(id==='capability'){
   const [l,u]=param(0,2).map(v=>num(v));ensure(u>l,'规格上限必须大于下限')
   const v=nums(),n=v.length
   ensure(n>=3&&data.every(r=>r.length===data[0].length),'至少三个测量值且各行组内数量相同')
   const mu=avg(v),within=data[0].length===1?avg(v.slice(1).map((x,i)=>Math.abs(x-v[i])))/1.128:Math.sqrt(sum(data.map(r=>sd(r.map(Number))**2))/data.length)
   const overall=sd(v),z=Math.min(u-mu,mu-l),index=(s,k)=>s>1e-14?round(k/(3*s)):'未定义'
   rows=[['组内',round(within,6),index(within,(u-l)/2),index(within,z)],['整体',round(overall,6),index(overall,(u-l)/2),index(overall,z)]]
   heads=['估计方法','标准差','Cp / Pp','Cpk / Ppk']
   summary=[['Cpk',rows[0][3]],['Ppk',rows[1][3]],['均值',round(mu,6)]]
   if(args[1]&&args[1].trim()){const p=param(1,3),total=num(p[0],1,1e8,true)*num(p[1],1,1e6,true);summary.push(['DPMO',round(1e6*num(p[2],0,total,true)/total,1)])}
   note='样本 '+n+' 件，超规格 '+v.filter(x=>x<l||x>u).length+' 件。先确认过程稳定、分布与抽样合理。波动为零时不计算能力指数。'
 }else if(id==='fmea'){
   table(4,7)
   rows=data.map(([n,s,o,d,fix,who,by])=>{if(by)date(by);return [n,+s,+o,+d,[s,o,d].reduce((p,x)=>p*num(x,1,10,true),1),fix||'待制定',who||'未分配',by||'未定']}).sort((a,b)=>b[4]-a[4]||b[1]-a[1])
   heads=['失效模式','S','O','D','RPN','措施','负责人','期限'];bar=4
   summary=[['最高 RPN',rows[0][4]],['S ≥ 9',rows.filter(r=>r[1]>=9).length],['待制定措施',rows.filter(r=>r[5]==='待制定').length]]
   note='高严重度优先复核，措施完成后请重新评分并保留前后版本。'
 }else throw Error('请选择一种方法')
 if(bar>=0)max=Math.max(...rows.map(r=>r[bar]))||1
 const items=rows.map((r,i)=>{
   const width=bar<0?'':pct(r[bar]/max)
   if(id==='strata'||id==='fp')r[3]=pct(r[3])
   return {title:r[0],info:heads.slice(1).map((h,j)=>h+' '+r[j+1]).join('　'),n:r[1],width,position:positions[i]||null}
 })
 return {summary,heads,rows,items,note,plot,bones}
}
module.exports={analyze,preset,methods}
