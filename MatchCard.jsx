import React from 'react'
import {LG} from './data'
import {I} from './Icon'
import {LiveStatus} from './LiveBits'
import {initials} from './intelHelpers'

// Rounded league code box. Size and colours are unchanged. The code is centred on both axes (line-height 1, no stray line box), clipped to the box, and its
// font only shrinks when a code would not otherwise fit, so text can never cross the border. The full league name is the tooltip.
export const LeagueBadge=({lg,s=22})=>{const[c,col]=LG[lg]||[initials(lg||'?').slice(0,3)||'?','#A3FF12'];
 const w=s+(c.length>2?6:0),fit=(w-6)/(c.length*.72);   // 2px border + 2px padding each side; an extra-bold capital is about .72em wide
 return <span title={lg||undefined} className="inline-grid place-items-center rounded-md font-extrabold border shrink-0 overflow-hidden whitespace-nowrap select-none" style={{width:w,height:s,padding:'0 2px',boxSizing:'border-box',lineHeight:1,fontSize:Math.min(s*.36,fit),color:col,borderColor:col+'55',background:col+'18'}}>{c}</span>}
// The one way to show "league badge / logo + league name" in a row. The name truncates with an ellipsis instead of overflowing or pushing its neighbours,
// the badge never shrinks, and both stay vertically centred. `logo` (a provider image) replaces the code box. Put text styles in className.
export const LeagueLabel=({lg,text,logo,s=22,className=''})=><span className={`flex items-center gap-2 min-w-0 max-w-full ${className}`}>{logo?<img src={logo} alt="" referrerPolicy="no-referrer" className="w-5 h-5 object-contain shrink-0"/>:<LeagueBadge lg={lg} s={s}/>}<span className="truncate min-w-0" title={text??lg}>{text??lg}</span></span>
// m = match from liveMatch.toMatch() (or a stored snapshot of one)
export const StatusPill=({m})=>m.st==='upcoming'?<span className="flex items-center gap-1.5 text-xs text-mute"><I n="clock" s={12}/>{m.t}</span>:m.status?<LiveStatus st={m.status}/>:null;
