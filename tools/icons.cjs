// Run from the project root with sharp and lucide available. See LUCIDE-LICENSE.txt.
const sharp = require('sharp')
const { icons } = require('lucide')
const out = (name, svg, size=168, vb=96) => sharp(Buffer.from(
  '<svg xmlns="http://www.w3.org/2000/svg" width="'+size+'" height="'+size+'" viewBox="0 0 '+vb+' '+vb+'">'+svg+'</svg>'
)).png().toFile('miniprogram/assets/'+name+'.png')
const glyph = (key, color, weight=2, fill='none') =>
  '<g fill="'+fill+'" stroke="'+color+'" stroke-width="'+weight+'" stroke-linecap="round" stroke-linejoin="round">'+
  icons[key].map(([tag,attr])=>'<'+tag+' '+Object.entries(attr).map(([k,v])=>k+'="'+v+'"').join(' ')+'/>').join('')+'</g>'
const grad=(id,colors)=>'<linearGradient id="'+id+'" x1="0" y1="0" x2="0.42" y2="1">'+colors.map((c,i)=>'<stop offset="'+i/(colors.length-1)+'" stop-color="'+c+'"/>').join('')+'</linearGradient>'
const paint=(name,palette,art,shadow=true)=>{
 const [light,mid,deep]=palette
 const defs=grad('p',palette)+grad('s',[light,mid])+grad('w',['#ffffff','#eef8ff','#cee3ff'])+grad('y',['#ffe089','#ff9b16'])+grad('mint',['#55fff2','#00c8b8'])
 const bg=shadow?'<ellipse cx="48" cy="85" rx="30" ry="4" fill="'+deep+'" opacity=".09"/>':''
 return out(name,'<defs>'+defs+'</defs>'+bg+'<g fill="url(#p)">'+art+'</g>')
}
const blue=['#70dbff','#428eff','#2155ee'],cyan=['#7af6e3','#1fd0bb','#00a89c'],orange=['#ffdb69','#ff9b2f','#f4601e'],purple=['#b8b0ff','#9271ff','#6641ed'],red=['#ffae80','#ff756e','#f3345c']
const square=(x,y,w,h,r,fill)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+fill+'"/>'
const lines=(path,w,color)=>'<path d="'+path+'" fill="none" stroke="'+color+'" stroke-linecap="round" stroke-linejoin="round" stroke-width="'+w+'"/>'
paint('brand',blue,'<circle cx="46" cy="46" r="42"/><circle cx="46" cy="46" r="23" fill="white"/><path d="M42 47L61 49L93 86Q96 90 90 90H71Z" fill="url(#mint)"/>',false)
paint('classroom',blue,lines('M48 56V80M25 81H71',8,blue[2])+square(6,13,84,56,12,'url(#p)')+square(11,16,74,46,9,'#ffffff22')+'<path fill="white" d="M39 28Q39 23 44 26L62 37Q67 40 62 43L44 54Q39 57 39 52Z"/>'+lines('M69 13H80',5,'#ffc031'))
paint('circle',cyan,'<circle cx="22" cy="34" r="13" fill="url(#s)"/><circle cx="74" cy="34" r="13" fill="url(#s)"/>'+square(3,50,90,23,11,'url(#s)')+'<circle cx="48" cy="28" r="19" stroke="white" stroke-width="3"/><path d="M16 74Q17 49 48 49T80 74Q80 84 70 84H26Q16 84 16 74Z" stroke="white" stroke-width="3"/>'+lines('M39 67L46 73L58 61',5,'white'))
paint('report',purple,'<g transform="rotate(-9 38 44)">'+square(13,9,59,74,11,'url(#p)')+lines('M27 26H56M27 40H44M27 54H35',6,'white')+'</g>'+lines('M70 68L84 82',11,'#5738d7')+'<circle cx="59" cy="57" r="21" fill="url(#w)" stroke="#8a6bff" stroke-width="5"/>'+lines('M51 57L57 63L68 51',5,'#7354ef'))
paint('defense',orange,square(26,5,44,58,22,'url(#p)')+lines('M14 43A34 30 0 0 0 82 43M48 73V83M33 85H63',7,'#ff7e26')+lines('M28 27H38M28 39H38M58 27H68M58 39H68',5,'#fff4cc')+'<path fill="#ffd038" d="M79 2L83 12L93 16L83 20L79 30L75 20L65 16L75 12Z"/>')
paint('calc',cyan,square(14,8,68,78,13,'url(#p)')+square(22,16,52,19,5,'url(#w)')+lines('M26 49H42M34 41V57M55 49H69M28 66L39 77M28 77L39 66M55 67H69M55 76H69',5,'white'))
paint('case',orange,'<path d="M7 26Q7 15 18 15H39L49 23H79Q88 23 88 31V70H7Z" fill="#f4811c"/>'+square(15,30,64,36,6,'url(#w)')+'<path d="M4 46Q3 37 13 37H83Q93 37 92 46L87 73Q86 82 76 82H20Q10 82 9 73Z"/>'+lines('M22 53H42',6,'white'))
paint('quiz',red,'<g transform="rotate(6 48 48)">'+square(13,12,63,72,12,'url(#p)')+square(29,6,31,14,5,'url(#y)')+lines('M27 33H58M27 46H47M27 59H42',5,'white')+'</g><circle cx="66" cy="64" r="21" fill="url(#w)"/>'+lines('M56 64L63 71L76 57',6,'#ff5e69'))
paint('all',blue,square(9,10,35,35,10,'url(#p)')+square(9,51,35,35,10,'url(#p)')+square(51,51,35,35,10,'url(#p)')+'<g transform="rotate(22 69 27)">'+square(52,10,34,34,10,'url(#s)')+'</g>')
paint('teacher',blue,'<g transform="rotate(-10 49 47)">'+square(12,58,71,24,9,'url(#p)')+square(19,64,65,11,5,'url(#w)')+'<path d="M23 27H74V46Q49 66 23 46Z"/><path d="M4 27L47 6L92 27L47 47Z" fill="url(#s)"/>'+lines('M81 33V53',4,'#ffae38')+square(76,51,10,11,4,'url(#y)')+'</g>',false)
paint('judge',orange,'<g transform="rotate(12 48 48)"><path d="M26 44L18 85L37 76L47 90L52 49M69 44L78 85L58 76L47 90L40 49" fill="#ff7954"/><circle cx="48" cy="38" r="33" fill="url(#p)"/><circle cx="48" cy="38" r="27" fill="url(#y)" stroke="#fff2af" stroke-width="3"/><path d="M48 18L54 31L68 33L58 44L60 57L48 51L35 57L38 44L28 33L42 31Z" fill="white"/></g>',false)
paint('learn',blue,'<path d="M5 18Q29 12 48 25Q67 12 91 18V81Q67 75 48 86Q29 75 5 81Z"/><path fill="url(#w)" d="M13 9Q32 6 48 18Q64 6 83 9V70Q64 68 48 78Q32 68 13 70Z"/>'+lines('M48 19V76M22 27L37 31M22 40L37 44M58 31L73 27M58 44L73 40',4,'#5f9eff'))
paint('tools',blue,square(30,7,36,26,7,'url(#p)')+square(37,14,22,12,4,'white')+square(6,23,84,59,12,'url(#p)')+square(6,23,84,31,10,'url(#s)')+square(40,45,16,18,4,'url(#y)'))
paint('ai',purple,'<circle cx="48" cy="48" r="44"/><path fill="white" d="M42 16Q44 46 72 48Q44 52 42 80Q38 52 12 48Q38 46 42 16ZM69 11Q71 24 84 26Q71 28 69 41Q67 28 54 26Q67 24 69 11Z"/>',false)
for(const [name,ic] of Object.entries({home:'House',study:'BookOpen',box:'BriefcaseBusiness',mine:'UserRound',star:'Sparkles'})){
 for(const on of [false,true]){
  const c=on?'#2661ef':'#75839c'
  const body=name==='star'?'<circle cx="12" cy="12" r="12" fill="'+(on?'#285ae9':'#4468f8')+'"/><g transform="translate(4 4) scale(.6667)">'+glyph(ic,'white',1.8,'white')+'</g>':glyph(ic,c,on?2.2:1.85,on?'#dceaff':'none')
  out('tab-'+name+(on?'-on':''),body,78,24)
 }
}
for(const [name,ic,color] of [['find','Search','#576985'],['right','ChevronRight','#73829a'],['go','ArrowRight','#2157d9'],['back','ChevronLeft','#183765'],['next','ChevronRight','#255ae8'],['clear','X','#576985'],['check','CircleCheckBig','#137865'],['task','ClipboardCheck','#265ee8'],['arrow','MoveRight','#265ee8']])out(name,glyph(ic,color,2.1),72,24)
