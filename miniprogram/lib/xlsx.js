// Tiny open XML export for the local app. Cells are text or numbers, never formulas.
// Store-only ZIP keeps the export offline and avoids a large spreadsheet runtime.
function encode(s){
 const bytes=[]
 for(const ch of s){
   let n=ch.codePointAt(0)
   if(n>=0xd800&&n<=0xdfff)n=0xfffd
   if(n<128)bytes.push(n)
   else if(n<2048)bytes.push(192|(n>>6),128|(n&63))
   else if(n<65536)bytes.push(224|(n>>12),128|((n>>6)&63),128|(n&63))
   else bytes.push(240|(n>>18),128|((n>>12)&63),128|((n>>6)&63),128|(n&63))
 }
 return new Uint8Array(bytes)
}
function checksum(data){
 let c=0xffffffff
 for(let i=0;i<data.length;i++){
   c^=data[i]
   for(let j=0;j<8;j++)c=(c>>>1)^((c&1)?0xedb88320:0)
 }
 return (c^0xffffffff)>>>0
}
function zip(files){
 const body=[],directory=[]
 let offset=0,dirBytes=0
 for(const path of Object.keys(files)){
   const name=encode(path),raw=encode(files[path]),local=new Uint8Array(30+name.length)
   const h=new DataView(local.buffer)
   h.setUint32(0,0x04034b50,true)
   h.setUint16(4,20,true);h.setUint16(6,0x0800,true);h.setUint16(12,33,true)
   h.setUint32(14,checksum(raw),true);h.setUint32(18,raw.length,true);h.setUint32(22,raw.length,true)
   h.setUint16(26,name.length,true);local.set(name,30)
   const center=new Uint8Array(46+name.length),d=new DataView(center.buffer)
   d.setUint32(0,0x02014b50,true);d.setUint16(4,20,true)
   center.set(local.subarray(4,30),6);d.setUint32(42,offset,true);center.set(name,46)
   body.push(local,raw);directory.push(center)
   offset+=local.length+raw.length;dirBytes+=center.length
 }
 const end=new Uint8Array(22),view=new DataView(end.buffer)
 view.setUint32(0,0x06054b50,true);view.setUint16(8,directory.length,true);view.setUint16(10,directory.length,true)
 view.setUint32(12,dirBytes,true);view.setUint32(16,offset,true)
 const out=new Uint8Array(offset+dirBytes+22)
 let i=0
 for(const part of body.concat(directory,[end])){out.set(part,i);i+=part.length}
 return out.buffer
}
function xml(value){
 return String(value==null?'':value).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g,'')
   .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')
}
function col(n){
 let label=''
 while(n){n--;label=String.fromCharCode(65+n%26)+label;n=Math.floor(n/26)}
 return label
}
const main='http://schemas.openxmlformats.org/spreadsheetml/2006/main'
const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const pkg='http://schemas.openxmlformats.org/package/2006/relationships'
const fileType='application/vnd.openxmlformats-officedocument.spreadsheetml.'
function width(value){return String(value==null?'':value).replace(/[^\x00-\x7f]/g,'xx').length}
function sheet(rows){
 const widths=rows[0].map((title,i)=>{
   let w=width(title)
   for(const row of rows)w=Math.max(w,width(row[i]))
   return Math.min(52,Math.max(13,w+5))
 })
 const cols=widths.map((w,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>').join('')
 const data=rows.map((row,n)=>{
   let lines=1
   const cells=row.map((v,i)=>{
     const ref=col(i+1)+(n+1),num=typeof v==='number'&&Number.isFinite(v)
     const count=String(v||'').split('\n').reduce((a,line)=>a+Math.max(1,Math.ceil(width(line)/(widths[i]-3))),0)
     lines=Math.max(lines,count)
     const style=!n?1:num?3:2
     return '<c r="'+ref+'" s="'+style+'" t="'+(num?'n':'inlineStr')+'">'+(num?'<v>'+v+'</v>':'<is><t xml:space="preserve">'+xml(v)+'</t></is>')+'</c>'
   })
   return '<row r="'+(n+1)+'" ht="'+Math.min(405,lines*18+12)+'" customHeight="1">'+cells.join('')+'</row>'
 }).join('')
 return '<worksheet xmlns="'+main+'"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>'+cols+'</cols><sheetData>'+data+'</sheetData><autoFilter ref="A1:'+col(widths.length)+rows.length+'"/></worksheet>'
}
// Printable registration sheets. Spans always total eight columns.
function printed(rows){
 const spans=[]
 const body=rows.map(([height,...cells],index)=>{
   let offset=1,content='',need=height
   for(const [value,span,style] of cells){
    const ref=col(offset)+(index+1)
    if(span>1)spans.push(ref+':'+col(offset+span-1)+(index+1))
    const lines=String(value||'').split('\n').reduce((n,s)=>n+Math.max(1,Math.ceil(width(s)/Math.max(8,span*10-2))),0)
    need=Math.max(need,lines*17+10)
    for(let i=0;i<span;i++){
      const key=col(offset+i)+(index+1)
      const body=i?'/>':' t="inlineStr"><is><t xml:space="preserve">'+xml(value)+'</t></is></c>'
      content+='<c r="'+key+'" s="'+style+'"'+body
    }
    offset+=span
   }
   if(offset!==9)throw Error('Unexpected form layout')
   return '<row r="'+(index+1)+'" ht="'+Math.min(405,need)+'" customHeight="1">'+content+'</row>'
 }).join('')
 const areas=spans.length?'<mergeCells count="'+spans.length+'">'+spans.map(r=>'<mergeCell ref="'+r+'"/>').join('')+'</mergeCells>':''
 return '<worksheet xmlns="'+main+'"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0" showGridLines="0"/></sheetViews>'+
  '<cols><col min="1" max="8" width="13" customWidth="1"/></cols><sheetData>'+body+'</sheetData>'+areas+
  '<printOptions horizontalCentered="1"/><pageMargins left="0.32" right="0.32" top="0.43" bottom="0.43" header="0.2" footer="0.2"/>'+
  '<pageSetup paperSize="9" orientation="portrait" fitToWidth="1" fitToHeight="1"/></worksheet>'
}
function printableStyles(s){
 const fonts='<font><b/><sz val="18"/><color rgb="FFFFFFFF"/><name val="Microsoft YaHei"/></font>'+
  '<font><b/><sz val="10"/><color rgb="FF183975"/><name val="Microsoft YaHei"/></font>'+
  '<font><sz val="10"/><color rgb="FF173354"/><name val="Microsoft YaHei"/></font>'
 const pale='<fill><patternFill patternType="solid"><fgColor rgb="FFE6F0FF"/><bgColor indexed="64"/></patternFill></fill>'
 const border='<border>'+['left','right','top','bottom'].map(k=>'<'+k+' style="thin"><color rgb="FFACC3E6"/></'+k+'>').join('')+'<diagonal/></border>'
 const variants=[[2,2,'center'],[3,3,'center'],[4,0,'left'],[4,0,'center'],[1,2,'left']]
 const styles=variants.map(([font,fill,align])=>'<xf numFmtId="0" fontId="'+font+'" fillId="'+fill+'" borderId="1" xfId="0" applyBorder="1" applyFill="1" applyFont="1" applyAlignment="1"><alignment vertical="center" horizontal="'+align+'" indent="'+(align==='left'?1:0)+'" wrapText="1"/></xf>').join('')
 return s.replace('fonts count="2"','fonts count="5"').replace('</fonts>',fonts+'</fonts>')
  .replace('fills count="3"','fills count="4"').replace('</fills>',pale+'</fills>')
  .replace('borders count="1"','borders count="2"').replace('</borders>',border+'</borders>')
  .replace('cellXfs count="4"','cellXfs count="9"').replace('</cellXfs>',styles+'</cellXfs>')
}
function workbook(sheets){
 const files={}
 let types='<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'
 let links='<Relationships xmlns="'+pkg+'">',book='<workbook xmlns="'+main+'" xmlns:r="'+rel+'"><sheets>'
 const link=(id,type,to)=>'<Relationship Id="rId'+id+'" Type="'+rel+'/'+type+'" Target="'+to+'"/>'
 const override=(path,type)=>'<Override PartName="/xl/'+path+'" ContentType="'+fileType+type+'+xml"/>'
 files['_rels/.rels']='<Relationships xmlns="'+pkg+'">'+link(1,'officeDocument','xl/workbook.xml')+'</Relationships>'
 sheets.forEach((s,i)=>{
   const path='worksheets/sheet'+(i+1)+'.xml'
   files['xl/'+path]=s.print?printed(s.rows):sheet(s.rows)
   types+=override(path,'worksheet')
   links+=link(i+1,'worksheet',path)
   book+='<sheet name="'+xml(s.name)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>'
 })
 files['[Content_Types].xml']=types+override('workbook.xml','sheet.main')+override('styles.xml','styles')+'</Types>'
 files['xl/workbook.xml']=book+'</sheets></workbook>'
 files['xl/_rels/workbook.xml.rels']=links+link(sheets.length+1,'styles','styles.xml')+'</Relationships>'
 files['xl/styles.xml']='<styleSheet xmlns="'+main+'">'+
 '<fonts count="2"><font><sz val="11"/><color rgb="FF173354"/><name val="Microsoft YaHei"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Microsoft YaHei"/></font></fonts>'+
 '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1949BC"/><bgColor indexed="64"/></patternFill></fill></fills>'+
 '<borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'+
 '<cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'+
 [1,2,3].map(i=>'<xf numFmtId="0" fontId="'+(i===1?1:0)+'" fillId="'+(i===1?2:0)+'" borderId="0" xfId="0" applyFill="1" applyFont="1" applyAlignment="1"><alignment vertical="center" horizontal="'+(i===3?'right':'left')+'" wrapText="1"/></xf>').join('')+
 '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'
 if(sheets.some(s=>s.print))files['xl/styles.xml']=printableStyles(files['xl/styles.xml'])
 return zip(files)
}
function download(label,sheets){
 try{
   const bytes=workbook(sheets)
   const name='质慧圈-'+label+'.xlsx'
   if(wx.downloadLocal)return wx.downloadLocal(name,bytes)
   const filePath=wx.env.USER_DATA_PATH+'/'+name
   wx.getFileSystemManager().writeFileSync(filePath,bytes)
   wx.openDocument({filePath,fileType:'xlsx',showMenu:true,fail:()=>{
     wx.showModal({title:'本机预览不可用',content:'已生成 '+name+'。请在手机微信中打开或使用复制汇总。',showCancel:false})
   }})
 }catch(err){wx.showToast({title:'导出失败，请检查本地存储空间',icon:'none'})}
}
module.exports={workbook,download,checksum,zip,xml}
