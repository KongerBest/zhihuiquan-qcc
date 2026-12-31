// Hand-built vector icon for the application inbox. Render using Sharp.
const sharp=require('sharp')
const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="620" height="562" viewBox="0 0 310 281">
<defs>
 <linearGradient id="paper" x1=".7" y1="0" x2=".35" y2="1"><stop stop-color="#fff"/><stop offset=".54" stop-color="#f2f9ff"/><stop offset="1" stop-color="#bad9ff"/></linearGradient>
 <linearGradient id="file" x1=".4" x2=".65" y2="1"><stop stop-color="#8ceeff"/><stop offset=".5" stop-color="#428efe"/><stop offset="1" stop-color="#194bc8"/></linearGradient>
 <linearGradient id="front" x1=".4" y1="0" x2=".55" y2="1"><stop stop-color="#d0f8ff"/><stop offset=".2" stop-color="#83dfff"/><stop offset=".67" stop-color="#52aaff"/><stop offset="1" stop-color="#2873eb"/></linearGradient>
 <linearGradient id="check" x1=".4" y1="0" x2=".62" y2="1"><stop stop-color="#79fff0"/><stop offset=".5" stop-color="#16dbbd"/><stop offset="1" stop-color="#00a89f"/></linearGradient>
 <linearGradient id="gold" x1="0" x2=".4" y2="1"><stop stop-color="#fff7ca"/><stop offset=".35" stop-color="#ffda57"/><stop offset="1" stop-color="#fd8f10"/></linearGradient>
 <filter id="blur"><feGaussianBlur stdDeviation="8"/></filter>
</defs>
<ellipse cx="159" cy="239" rx="108" ry="13" filter="url(#blur)" fill="#0646b8" opacity=".55"/>
<g transform="rotate(-7 152 150)">
 <path d="M54 94q0-19 17-19h47l16 21h102q12 0 12 14v110q0 16-14 16H70q-16 0-16-16Z" fill="#1449c3"/>
 <path d="M54 88q0-19 17-19h47l16 21h102q12 0 12 14v110q0 16-14 16H70q-16 0-16-16Z" fill="url(#file)" stroke="#8ad7ff" stroke-width="2"/>
 <rect width="134" height="167" x="92" y="53" rx="14" fill="#b6dbff" transform="rotate(17 157 125)" stroke="#edfaff" stroke-width="3"/>
 <g transform="rotate(1 149 136)">
 <rect width="135" height="165" x="81" y="47" rx="14" fill="#77b6fb"/>
 <rect width="135" height="165" x="81" y="42" rx="14" fill="url(#paper)" stroke="white" stroke-width="3"/>
 <path d="M104 69h51" stroke="#2775eb" stroke-width="10" stroke-linecap="round"/>
 <path d="M103 92h87m-87 19h74m-74 18h43" stroke="#98bff5" stroke-width="7" stroke-linecap="round"/>
 </g>
 <path d="M39 155q-2-15 13-15h87l16 15h88q14 0 12 15l-10 52q-3 15-19 15H73q-17 0-20-13Z" fill="#154dbf" opacity=".9"/>
 <path d="M37 148q-2-14 13-14h83q6 0 10 5l11 11h91q14 0 12 14l-10 51q-3 15-19 15H71q-17 0-20-13Z" fill="url(#front)" stroke="#c2f9ff" stroke-width="2.4"/>
 <path d="M78 169h49" stroke="white" stroke-width="9" opacity=".9" stroke-linecap="round"/>
 <path d="M83 188h21" stroke="#d9f4ff" stroke-width="6" stroke-linecap="round"/>
</g>
<g transform="rotate(13 229 101)">
 <path d="m193 138 26-73 18 7-27 76-20 15Z" fill="#165cb7" opacity=".25"/>
 <path d="M222 47q5-12 18-7l6 3q10 5 5 17l-35 87-28 23 1-35Z" fill="#d87b10"/>
 <path d="M220 44q5-11 16-7l8 4q9 4 5 16l-35 86-26 23 0-34Z" fill="url(#gold)"/>
 <path d="M188 132l26 11-26 23Z" fill="#fff4d2"/>
 <path d="M188 153l10 4-10 9Z" fill="#163687"/>
 <path d="M219 55l25 10" stroke="#fffcf5" stroke-width="8"/>
 <path d="M223 70l-25 60" stroke="#fff2a0" stroke-width="5" stroke-linecap="round"/>
</g>
<circle cx="223" cy="207" r="42" fill="#005493" opacity=".3" filter="url(#blur)"/>
<circle cx="225" cy="204" r="41" fill="#0a9893"/>
<circle cx="225" cy="199" r="40" fill="url(#check)" stroke="#c9fffc" stroke-width="3"/>
<path d="M205 199l13 13 26-27" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M44 18Q47 35 62 37Q46 40 44 56Q41 40 25 37Q41 34 44 18" fill="url(#gold)"/>
<path d="M273 98Q275 111 286 113Q275 115 273 127Q271 115 259 113Q271 111 273 98" fill="white"/>
<circle cx="20" cy="116" r="6" fill="#baf6ff"/><circle cx="202" cy="14" r="5" fill="#d0fcff"/>
</svg>`
sharp(Buffer.from(svg)).png().toFile('miniprogram/assets/apply.png')
// A fixed share card prevents the default screenshot from including the organizer's roster.
const share=`<svg xmlns="http://www.w3.org/2000/svg" width="640" height="512" viewBox="0 0 640 512">
<defs><linearGradient id="b" x2="1" y2="0.45"><stop stop-color="#1545cb"/><stop offset="1" stop-color="#439af8"/></linearGradient></defs>
<rect width="640" height="512" fill="url(#b)"/><ellipse cx="555" cy="294" rx="450" ry="236" stroke="#ffffff50" fill="#defcff20" transform="rotate(-25 555 294)"/>
<g transform="translate(120 80) scale(1.3)">${svg.slice(svg.indexOf('<defs>'),-6)}</g></svg>`
sharp(Buffer.from(share)).png().toFile('miniprogram/assets/apply-share.png')
