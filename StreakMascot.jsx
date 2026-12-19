import React,{useId} from 'react'

// KIX, the MatchIQ streak mascot. A football with attitude: panelled ball head, a lime flame tuft (the streak itself), a dark visor, gloves and boots.
// Pure SVG (no image files, no emoji), so it is crisp at any size and recolours with the brand. Moods:
//   'idle'  floats and flickers: the default
//   'cheer' hops, arms up, sparkles: celebrations
//   'sleep' eyes closed, flame turned down, "z z z": no active streak, nothing to lose yet
// The flame and float animations live in index.css and switch themselves off under prefers-reduced-motion.
const INK='#0A110D',LIME='#A3FF12';
const pent=(cx,cy,r)=>[0,1,2,3,4].map(i=>{const a=-Math.PI/2+i*2*Math.PI/5;return`${(cx+r*Math.cos(a)).toFixed(1)},${(cy+r*Math.sin(a)).toFixed(1)}`}).join(' ');

export function StreakMascot({mood='idle',size=180,className=''}){
 const uid=useId().replace(/[^a-zA-Z0-9]/g,''),id=n=>`${n}${uid}`,cheer=mood==='cheer',sleep=mood==='sleep';
 const anim=cheer?'mascot-hop':sleep?'':'mascot-bob';
 const label={idle:'Kix, the MatchIQ streak mascot',cheer:'Kix, the MatchIQ streak mascot, celebrating',sleep:'Kix, the MatchIQ streak mascot, asleep'}[mood]||'Kix';
 return <div className={`relative shrink-0 select-none ${anim} ${className}`} style={{width:size,height:size*1.1}}>
  <svg viewBox="0 0 200 220" width="100%" height="100%" role="img" aria-label={label} style={{overflow:'visible'}}>
   <defs>
    <radialGradient id={id('aura')} cx="50%" cy="52%" r="50%"><stop offset="0" stopColor={LIME} stopOpacity={sleep?.12:.42}/><stop offset="1" stopColor={LIME} stopOpacity="0"/></radialGradient>
    <radialGradient id={id('ball')} cx="34%" cy="28%" r="78%"><stop offset="0" stopColor="#FFFFFF"/><stop offset=".62" stopColor="#E4EAE6"/><stop offset="1" stopColor="#BAC6BF"/></radialGradient>
    <linearGradient id={id('flame')} x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#5FC400"/><stop offset=".55" stopColor={LIME}/><stop offset="1" stopColor="#E3FF8A"/></linearGradient>
    <linearGradient id={id('lens')} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#17301E"/><stop offset="1" stopColor="#050A07"/></linearGradient>
    <clipPath id={id('clip')}><circle cx="100" cy="132" r="62"/></clipPath>
   </defs>
   <ellipse cx="100" cy="118" rx="98" ry="92" fill={`url(#${id('aura')})`}/>
   {/* ground shadow */}
   <ellipse cx="100" cy="212" rx="46" ry="6" fill="#000" opacity=".35"/>
   {/* flame tuft: the streak. Turned down while sleeping. */}
   <g className={sleep?'':'flame-flick'} style={sleep?{transform:'scaleY(.62)',transformOrigin:'100px 78px',opacity:.55}:undefined}>
    <path d="M74 44C64 38 62 22 68 12C72 24 82 30 86 40Z" fill={`url(#${id('flame')})`}/>
    <path d="M126 44C136 38 138 22 132 12C128 24 118 30 114 40Z" fill={`url(#${id('flame')})`}/>
    <path d="M100 2C108 20 127 30 125 56C124 71 114 80 100 80C86 80 76 71 75 56C73 30 92 20 100 2Z" fill={`url(#${id('flame')})`}/>
    <path d="M100 34C105 46 114 50 113 62C112 70 107 74 100 74C93 74 88 70 87 62C86 50 95 46 100 34Z" fill="#EFFFB0"/>
   </g>
   {/* boots */}
   <g stroke={INK} strokeWidth="4" strokeLinejoin="round"><rect x="56" y="192" width="40" height="20" rx="10" fill="#101B14"/><rect x="104" y="192" width="40" height="20" rx="10" fill="#101B14"/></g>
   <g stroke={LIME} strokeWidth="3" strokeLinecap="round"><path d="M62 207H90"/><path d="M110 207H138"/></g>
   {/* gloves (raised when cheering) */}
   <g stroke={INK} strokeWidth="4" fill={LIME}>
    <circle cx="30" cy={cheer?92:150} r="14"/><circle cx="170" cy={cheer?92:150} r="14"/>
    {cheer&&<><path d="M44 104 L58 132" stroke={INK} strokeWidth="6" strokeLinecap="round" fill="none"/><path d="M156 104 L142 132" stroke={INK} strokeWidth="6" strokeLinecap="round" fill="none"/></>}
   </g>
   {/* ball head */}
   <circle cx="100" cy="132" r="62" fill={`url(#${id('ball')})`}/>
   <g clipPath={`url(#${id('clip')})`}>
    <polygon points={pent(38,160,20)} fill="#101914"/><polygon points={pent(162,160,20)} fill="#101914"/><polygon points={pent(100,208,18)} fill="#101914"/><polygon points={pent(100,70,18)} fill="#101914"/>
    <g stroke="#101914" strokeWidth="2.6" strokeLinecap="round" opacity=".85"><path d="M56 152L68 158"/><path d="M144 152L132 158"/><path d="M86 84L80 100"/><path d="M114 84L120 100"/></g>
   </g>
   <circle cx="100" cy="132" r="62" fill="none" stroke={INK} strokeWidth="5"/>
   <path d="M62 96C70 80 84 72 100 72" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".55"/>
   {/* face */}
   {sleep?<g stroke={INK} strokeWidth="5" strokeLinecap="round" fill="none"><path d="M68 124Q78 133 88 124"/><path d="M112 124Q122 133 132 124"/><path d="M92 154Q100 159 108 154"/></g>
   :<>
    <rect x="54" y="108" width="92" height="32" rx="16" fill={`url(#${id('lens')})`} stroke={INK} strokeWidth="4"/>
    <path d="M70 114L62 134" stroke={LIME} strokeWidth="4" strokeLinecap="round" opacity=".55"/><path d="M84 112L74 136" stroke={LIME} strokeWidth="2.5" strokeLinecap="round" opacity=".4"/>
    <path d="M118 114L110 134" stroke={LIME} strokeWidth="4" strokeLinecap="round" opacity=".55"/>
    {cheer?<g><path d="M76 150Q100 184 124 150Z" fill={INK} stroke={INK} strokeWidth="4" strokeLinejoin="round"/><path d="M90 163Q100 174 110 163Q100 157 90 163Z" fill="#FF7A8A"/></g>
    :<path d="M80 150Q100 168 120 150" fill="none" stroke={INK} strokeWidth="5.5" strokeLinecap="round"/>}
    <circle cx="68" cy="152" r="7" fill={LIME} opacity=".4"/><circle cx="132" cy="152" r="7" fill={LIME} opacity=".4"/>
   </>}
   {cheer&&<g fill={LIME}>{[[22,40,0],[176,48,.5],[168,170,1],[34,176,1.3]].map(([x,y,d],i)=><path key={i} className="sparkle" style={{animationDelay:d+'s'}} d={`M${x} ${y-9}L${x+2.6} ${y-2.6}L${x+9} ${y}L${x+2.6} ${y+2.6}L${x} ${y+9}L${x-2.6} ${y+2.6}L${x-9} ${y}L${x-2.6} ${y-2.6}Z`} fill={i%2?'#fff':LIME}/>)}</g>}
   {sleep&&<g fill={LIME} fontWeight="800" fontFamily="inherit"><text className="zzz" x="150" y="60" fontSize="22">z</text><text className="zzz" style={{animationDelay:'.9s'}} x="164" y="40" fontSize="17">z</text><text className="zzz" style={{animationDelay:'1.8s'}} x="176" y="24" fontSize="13">z</text></g>}
  </svg></div>}

// Milestone badge: a shield with the day count. unlocked = lime and lit, locked = unlit with a padlock. Never shows a locked milestone as earned.
export function MilestoneBadge({days,unlocked,size=64}){
 const uid=useId().replace(/[^a-zA-Z0-9]/g,''),g=`mb${uid}`;
 return <svg viewBox="0 0 100 108" width={size} height={size*1.08} role="img" aria-label={`${days} day milestone, ${unlocked?'unlocked':'locked'}`} style={{overflow:'visible',filter:unlocked?'drop-shadow(0 8px 14px rgba(163,255,18,.38))':'none'}}>
  <defs><linearGradient id={g} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#D8FF72"/><stop offset=".55" stopColor="#A3FF12"/><stop offset="1" stopColor="#5DB800"/></linearGradient></defs>
  <path d="M50 4L90 18V52C90 76 72 92 50 102C28 92 10 76 10 52V18Z" fill={unlocked?`url(#${g})`:'rgb(var(--card))'} stroke={unlocked?'#0A110D':'rgb(var(--line))'} strokeWidth={unlocked?4:3}/>
  <path d="M50 14L80 25V52C80 70 67 83 50 91C33 83 20 70 20 52V25Z" fill={unlocked?'#0B130E':'rgb(var(--bg2))'}/>
  <text x="50" y={days>99?62:64} textAnchor="middle" fontSize={days>99?26:days>9?32:38} fontWeight="800" fill={unlocked?LIME:'rgb(var(--mute))'} fontFamily="inherit" style={{letterSpacing:'-.04em'}}>{days}</text>
  {!unlocked&&<g transform="translate(40 70)" fill="none" stroke="rgb(var(--mute))" strokeWidth="3" strokeLinecap="round"><rect x="2" y="7" width="16" height="11" rx="3" fill="rgb(var(--mute))" stroke="none"/><path d="M5 7V5a5 5 0 0 1 10 0v2"/></g>}
  {unlocked&&<g transform="translate(40 68)" fill={LIME}><path d="M10 0l2.4 5.6 6 .5-4.6 4 1.4 5.9L10 12.8 4.8 16l1.4-5.9L1.6 6.1l6-.5Z" transform="scale(1)"/></g>}</svg>}
