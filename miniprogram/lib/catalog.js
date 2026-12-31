// A destination has one stable key everywhere it appears, including search.
const groups = {
  classroom:['互动课堂','classroom','加入课堂，参与分组和测验',[
    ['connect','连接电脑','在同一局域网参加电脑课堂与评审'],
    ['live','课堂抽签与积分','已到场学员与小组抽签，团队计分、同步倒计时'],['archive','往期记录','查看历轮签到、投票、作业版本与考试结果'],
    ['workshop','分牌实战课','六轮练习、计时、抽组与复测'],['classes','班级与出勤','新建班级、分组与手动签到'],
    ['join','加入课堂','扫码加入老师的培训班'],['sign','扫码签到','签到、出勤与补签记录'],
    ['grouping','自动分组','按名单随机分配圈员'],['pick','随机点名','从名单中抽取一位学员'],
    ['buzzer','实时抢答','小组抢答和计时'],['poll','课堂投票','发起主题投票和方案评价'],
    ['points','小组积分','随课加减分，复盘时查看排行'],['quiz','随堂测验','练习 QCC 基础知识'],
    ['feedback','培训评价','课后反馈与改进建议'],['certificate','电子证书','查看培训结业证书']
  ]],
  circle:['圈组活动','circle','跟着步骤开展 QCC 课题',[
    ['applyTeam','小组申报','输入活动码、提交课题、查看审核意见与补正'],
    ['steps','QCC 十大步骤','问题解决型课题练习'],['members','我的圈组','本班成员、圈名和课题'],
    ['projects','我的改善项目','按圈组跟踪课题与辅导进度'],['assignment','提交作业','提交报告和查看老师点评'],
    ['changes','修改跟踪','回看各轮证据与辅导意见'],['ppt','生成成果 PPT','按活动记录导出可编辑的报告']
  ]],
  teacher:['讲师工作台','teacher','班级管理与作业辅导',[
    ['agenda','我的待办','申报审核、补正、辅导、复查和评审进度'],['jury','主持多人评审','创建场次、核对评委、去极值、公布成绩'],
    ['apply','线上申报管理','新建申报活动、审核立项、催报和导出部门台账'],
    ['rehearsal','三分钟申报演练','同一人体验组长填报、讲师退回、补正立项与辅导'],
    ['workshop','分牌实战课','计时、讨论与上台展示'],['classroom','互动课堂','签到、点名和分组'],['classes','班级管理','创建企业培训班和管理学员'],
    ['courses','课程管理','维护教学课件与课程安排'],['bank','题库管理','设置试题与考试'],
    ['marking','作业批改','分步点评、退回及项目辅导'],['caseManage','案例管理','整理授权的案例与专家知识库'],
    ['training','培训总结','统计出勤、积分与复测结果'],['focus','到期复查','查看本班今天和逾期的反馈']
  ]],
  judge:['评委工作台','judge','现场评分与复核汇总',[
    ['judgeJoin','联席评审','独立评分、重评、查看公布的名次'],['jury','主持多人评审','邀请评委、核对成绩并公布排名'],
    ['review','现场评审','查看课题、打分和填写评语'],['create','新建课题','选择圈组和评分模板'],
    ['summary','复核汇总','查看和复制已复核的成绩'],['rubrics','评分标准','比较材料评审、现场发表与现场核查模板'],
    ['custom','自定义评分表','设置分项与配分'],['voice','语音评语','本机录音、回放与评语整理'],
    ['rank','多评委评分与排名','录入评委总分、去极值和排名'],['excel','导出 Excel','导出已复核的成绩单和评语']
  ]],
  learn:['学习中心','learn','从课堂知识到现场应用',[
    ['qcc','QCC 品管圈','从身边的问题开始选题'],['qc','QC 七大手法','根据问题选择合适的图表'],
    ['lean','精益生产','识别等待与多余动作'],['sigma','六西格玛','认识 DMAIC 的五个阶段'],
    ['eight','8D 问题解决','先控制影响，再验证原因'],['five','5S 现场管理','从定置到持续维护'],
    ['case','案例学习','通过模拟案例练习分析'],['daily','每日一题','每天练一个评审知识点'],
    ['quiz','在线练习','基础知识自测'],['exam','在线考试','参加班级考试并查看成绩'],
    ['video','视频课程与课件','观看视频和下载课程资料']
  ]],
  case:['案例学习','case','两道模拟课题，练习如何找证据',[
    ['case1','降低装配工位漏装率','问题解决型 · 模拟案例'],['case2','开发可调式定位夹具','创新型 · 模拟案例']
  ]],
  ai:['AI 助手','ai','离线辅导 · 本机规则分析，不调用在线模型',[
    ['report','报告诊断','本机查阅 PPTX、按页定位和整理反馈'],['defense','模拟答辩','练习现场提问和追问'],
    ['topic','选题自查','明确范围、指标和数据来源'],
    ['aiTopic','AI 智能选题','根据问题描述诊断课题范围'],['aiReport','AI 报告评审','在本机读取 PPTX，按页查证'],
    ['aiDebate','AI 模拟评委','限时答辩、追问和点评'],['aiAdvice','AI 改善建议','分析可能原因和验证思路'],
    ['aiChat','专家知识问答','查询质量管理方法与授权资料'],['aiSpeech','发表演讲稿','润色讲稿和预演时间'],
    ['ppt','生成成果 PPT','整理课题数据和图表']
  ]],
  tools:['质量工具箱','tools','选用图表、计算指标、检查结果',[
    ['calc','改善计算','改善率和目标达成率'],['rates','良率与不良率','按总数和不良品数计算'],
    ['pareto','柏拉图','按频数生成排列图与累计占比'],['fish','鱼骨图','按人机料法环测梳理原因'],
    ['hist','直方图','查看数据分布'],['scatter','散布图','观察两个变量之间的关系'],
    ['control','管制图','判断过程是否稳定'],['checksheet','查检表','记录现场数据'],
    ['strata','层别法','按班次、机台、批次分层'],['theme','主题评价表','对候选课题打分'],
    ['gantt','甘特图','制定活动计划'],['radar','雷达图','对比无形成果'],
    ['goal','目标值计算','结合症结占比与改善能力测算'],['saving','改善效益','计算年度节约金额'],
    ['oee','OEE 设备综合效率','时间、性能和质量三个维度'],['balance','节拍与产线平衡率','比较工位时间和节拍'],
    ['fp','直通率','合并各工序的一次通过率'],['capability','过程能力与统计','CPK、PPK、DPMO'],
    ['why','5Why 分析','从现象追问到可验证原因'],['plan','5W2H 对策表','明确措施与责任'],
    ['fmea','FMEA','梳理潜在失效模式及后果'],['eight','8D 报告指南','梳理问题解决流程']
  ]],
  mine:['我的','circle','评审记录与练习进度保存在本机',[
    ['guide','使用教程','申报讲师、授课讲师、小组组长、学员、评委与主持人分身份操作指南'],
    ['agenda','我的待办','汇总申报、课堂与联席评审提醒'],['connect','连接电脑','用老师提供的局域网邀请加入活动'],
    ['applyTeam','我的申报','本机草稿、申报记录和修改意见'],['apply','申报管理','我发起的活动与审核进度'],
    ['teacher','讲师工作台','管理课堂和辅导作业'],['judge','评委工作台','评审课题和复核成绩'],
    ['enterprise','企业管理','培训管理与项目统计'],['classroom','我的课堂','加入班级和参与互动'],
    ['circle','圈组活动','我的圈组和改善项目'],['myReview','我的评审课题','仅查看自己建立的课题'],
    ['history','学习记录','查看本机阅读与答题记录'],['certificate','我的证书','查看结业证书'],
    ['messages','消息中心','作业、课题与班级通知'],['all','全部功能','按名称或用途搜索']
  ]],
  enterprise:['企业管理','tools','企业培训与改善成果',[
    ['apply','课题申报管理','企业和供应商课题登记、编号、进度和汇总'],
    ['staff','员工管理','管理组织和学员'],['track','项目管理与进度','跟踪各圈组的活动进展'],
    ['benefits','改善效益与成果排行','统计节约金额及优秀案例'],['reports','企业数据报表','分析培训效果和参与率']
  ]]
}
const shortcuts=['classroom','circle','report','defense','calc','case','daily','all']
const tabs={home:'home',learn:'learn',ai:'ai',tools:'tools',mine:'mine'}
const review={review:'',create:'?create=1',summary:'?tab=1',calc:'?tab=2',myReview:'?real=1',custom:'?custom=1',excel:'?tab=1'}
const studio={teacher:0,workshop:0,classes:1,points:0,members:1,projects:2,marking:2,changes:2,training:3,focus:2}
const local=['daily','quiz','report','defense','topic','pick','grouping','history','rubrics','rates','oee','goal','saving','pareto','steps','qcc','qc','lean','sigma','eight','five','case1','case2','why','plan']
const destinations={
 "lab": "fish hist scatter control checksheet strata theme gantt radar balance fp capability fmea",
 "room": "join sign buzzer poll feedback certificate assignment courses bank exam video messages",
 "company": "staff track benefits reports caseManage",
 "coach": "aiTopic aiReport aiDebate aiAdvice aiChat aiSpeech",
 "ppt": "ppt",
 "voice": "voice"
}
const extra={guide:'guide/index',rehearsal:'rehearsal/index',agenda:'agenda/index',connect:'connect/index',live:'room/index?id=live',archive:'room/index?id=archive',jury:'jury/index?role=host',judgeJoin:'jury/index?role=judge'}
const routes={}
for(const page of Object.keys(destinations))for(const id of destinations[page].split(' '))routes[id]=page
const catalog={}
for(const id of Object.keys(groups)){
 const [name,icon,desc]=groups[id]
 catalog[id]={id,name,icon,desc}
}
catalog.all={id:'all',name:'全部功能',icon:'all',desc:'查找功能、课程与工具'}
for(const key of Object.keys(groups)){
 groups[key][3]=groups[key][3].map(([id,name,desc])=>{
   if(!routes[id]&&!extra[id]&&!(id in groups)&&!['all','rank','apply','applyTeam'].includes(id)&&!(id in review)&&!(id in studio)&&!local.includes(id))throw Error('缺少功能页 '+id)
   const item={id,name,desc,icon:id==='guide'?'learn':id==='daily'?'quiz':id==='rehearsal'?'task':id}
   if(!catalog[id])catalog[id]=item
   return item
 })
}
const list=ids=>ids.map(id=>catalog[id])
const categories=[
 ['全部',[]],['评审',['judge']],['课堂',['classroom','teacher']],['圈组',['circle']],
 ['学习',['learn','case']],['AI',['ai']],['工具',['tools']],['企业',['enterprise']],['我的',['mine']]
]
function sectionsFor(id,query='',category=0){
 const q=query.toLowerCase().replace(/\s/g,'')
 const keys=id!=='all'?[id]:category?categories[category][1]:['judge','classroom','teacher','circle','learn','case','ai','tools','mine','enterprise']
 return keys.map(k=>{
  const [name,icon,desc,items]=groups[k]
  const matches=items.filter(item=>!(id==='all'&&item.id==='all')&&(!q||[name,item.name,item.desc].join('').toLowerCase().replace(/\s/g,'').includes(q)))
  return {name,icon,desc,id:k,items:matches}
 }).filter(group=>group.items.length)
}
function go(id){
 if(extra[id])return wx.navigateTo({url:'/pages/'+extra[id]})
 if(id==='report')return wx.navigateTo({url:'/pages/inspect/index'})
 if(id==='apply'||id==='applyTeam')return wx.navigateTo({url:'/pages/apply/index'+(id==='applyTeam'?'?role=team':'')})
 if(id==='rank')return wx.navigateTo({url:'/pages/board/index'})
 if(id in studio)return wx.navigateTo({url:'/pages/studio/index?tab='+studio[id]+(id==='focus'?'&focus=1':'')})
 if(tabs[id])return wx.switchTab({url:'/pages/'+tabs[id]+'/index'})
 if(id in review)return wx.navigateTo({url:'/pages/review/index'+review[id]})
 const item=catalog[id]
 if(!item)return
 if(routes[id])return wx.navigateTo({url:'/pages/'+routes[id]+'/index?id='+id})
 wx.navigateTo({url:'/pages/catalog/index?id='+id})
}
function visit(e){go(e.currentTarget.dataset.id)}
module.exports={extra,routes,catalog,sectionsFor,go,visit,groups,list,shortcuts,categories}
