// Curves span the viewport independently of the ticket dimensions.
const wave=(i,n=34)=>{
 const t=i/n,round=Math.round
 return 'M-40 '+round(488+265*t)+' C315 '+round(285+572*t)+' 374 '+round(866-191*t)+' 840 '+round(658+98*t)+' S1295 '+round(247+549*t)+' 1640 '+round(464+99*t)
}
module.exports=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="none">
 <defs>
  <linearGradient id="flow" x2="1" y2="0"><stop stop-color="#4283f9"/><stop offset=".46" stop-color="#7bb8ff"/><stop offset="1" stop-color="#16bcbd"/></linearGradient>
  <linearGradient id="sea" x2="0" y2="1"><stop stop-color="#83baff"/><stop offset="1" stop-color="#e7f6ff" stop-opacity="0"/></linearGradient>
 </defs>
 <path d="${wave(0)} V910 H-40Z" fill="url(#sea)" opacity=".17"/>
 <path d="${wave(22)} V910 H-40Z" fill="url(#flow)" opacity=".045"/>
 <g stroke="url(#flow)" fill="none" stroke-width="1" opacity=".25">
 ${Array.from({length:35},(_,i)=>'<path d="'+wave(i)+'"/>').join('\n')}
 </g>
</svg>`
