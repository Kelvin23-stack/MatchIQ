import React,{useState,useEffect,useContext} from 'react'
import {T,TEAM_REG,isBrand,isLiveTeam} from './data'
import {getClub,getClubColor} from './clubs'
import {initials} from './intelHelpers'
import {AvatarArt} from './Avatar'
import {ME} from './compData'
import {LogoGlyph} from './Logo'

function LiveCrest({k,s}){const r=TEAM_REG[k]||{},[bad,setBad]=useState(false);
 return r.logo&&!bad?<img src={r.logo} alt={`${r.name||''} logo`} loading="lazy" referrerPolicy="no-referrer" onError={()=>setBad(true)} className="object-contain shrink-0" style={{width:s,height:s}}/>
 :<div className="rounded-full grid place-items-center font-extrabold shrink-0 border border-line bg-bg2 text-mute" style={{width:s,height:s,fontSize:s*.3}}>{initials(r.name||k)}</div>}
// The coloured-circle crest (code on a club-colour gradient): the original look, still used whenever a real logo is not available.
const CodeCircle=({label,col,s})=><div className="rounded-full grid place-items-center font-extrabold shrink-0 border border-white/10" style={{width:s,height:s,fontSize:s*.3,background:`radial-gradient(circle at 30% 25%,${col}55,#0c110e)`,color:col}}>{label}</div>;
// Static club (clubs.json): its real logo, or the coloured circle if the logo is missing, fails to load, or is still under review (e.g. Marseille).
function StaticCrest({c,s}){const [bad,setBad]=useState(false),logo=!bad&&c.logo&&!c.review.length?c.logo:null;
 return logo?<img src={logo} alt={`${c.name} logo`} loading="lazy" decoding="async" onError={()=>setBad(true)} className="object-contain shrink-0" style={{width:s,height:s}}/>:<CodeCircle label={c.legacy[0]||initials(c.name)} col={getClubColor(c.id)} s={s}/>}
// Live provider teams ("T<id>") never reach the static resolver: they keep LiveCrest and their provider logo exactly as before.
export const Crest=({k,s=44})=>{const c=isLiveTeam(k)?null:getClub(k);return c?<StaticCrest key={c.id} c={c} s={s}/>:isBrand(k)?<CodeCircle label={k} col={T[k][1]} s={s}/>:<LiveCrest k={k} s={s}/>};

const AVC=['#5AA9FF','#FF8A3D','#B388FF','#34D399','#FF6FB5','#22D3EE','#F5C451'];
export const Av=({t,s=36,me})=>{if(me&&ME.avatar)return <AvatarArt a={ME.avatar} s={s}/>;const c=AVC[[...t].reduce((a,x)=>a+x.charCodeAt(0),0)%AVC.length];return <div className="rounded-full grid place-items-center font-bold shrink-0" style={{width:s,height:s,fontSize:s*.34,color:me?'#080B0A':c,background:me?'#fff':c+'22',border:'1px solid '+(me?'#fff':c+'55')}}>{t}</div>}

// The real MatchIQ logo (Logo.jsx). `s` is the height/width of its square box; the artwork keeps its own proportions and transparency.
export const LogoMark=({s=32})=><span className="inline-block shrink-0" style={{width:s,height:s}}><LogoGlyph size={s}/></span>;
export const Logo=({size=32})=><div className="flex items-center gap-2 font-extrabold text-xl tracking-tight"><LogoMark s={size}/><span>Match<span style={{color:'rgb(var(--brand))'}}>IQ</span></span></div>;
export const ClubBox=({k,s=28})=>{const c=T[k]?T[k][1]:'#7A857E';return <span className="inline-grid place-items-center shrink-0 font-extrabold text-[#fff]" style={{width:s,height:s*1.12,borderRadius:s*.22,fontSize:s*.3,background:`linear-gradient(160deg,${c},${c}88)`,boxShadow:`inset 0 0 0 1px rgba(255,255,255,.25)`}}>{k}</span>};

// Buttons. 'p' = the lime primary action, 's' = quiet secondary. min-h keeps a 44px touch target.
export const Btn=({v='p',className='',...p})=><button {...p} className={`inline-flex items-center justify-center gap-2 rounded-xl font-bold text-sm px-5 py-3 min-h-[44px] transition active:scale-95 disabled:opacity-60 disabled:pointer-events-none ${v==='p'?'btn-lime':'border border-line bg-white/[.03] text-white hover:border-white/25 hover:bg-white/[.06]'} ${className}`}/>;

// ---- Design-system building blocks (tokens live in index.css). Screens compose these rather than restyling cards by hand. ----
// Surface: tone 'base' (a card) | 'glow' (dark card lit from within) | 'hero' (the lime feature card) | 'live' (a match in play).
export const Surface=({tone='base',as:Tag='div',className='',...p})=><Tag {...p} className={`${tone==='live'?'surface-base surface-live':'surface-'+tone} ${className}`}/>;
// Pill: the rounded selector used for categories, dates and filters. `active` gives the lime selected state.
export const Pill=({active,className='',...p})=><button type="button" aria-pressed={active===undefined?undefined:!!active} {...p} className={`pill ${active?'pill-on':''} ${className}`}/>;
// ProgressBar: the one lime progress meter. `label` is its accessible name.
export const ProgressBar=({value,max=100,label,className=''})=>{const pct=Math.max(0,Math.min(100,max?value/max*100:0));return <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.min(value,max)} className={`h-2.5 rounded-full bg-white/[.08] overflow-hidden ${className}`}><div className="progress-fill h-full rounded-full" style={{width:pct+'%'}}/></div>};
export const Eyebrow=({children,className=''})=><p className={`eyebrow ${className}`}>{children}</p>;

export function Count({to,suffix=''}){const[v,setV]=useState(0);useEffect(()=>{let r,st;const f=t=>{st=st||t;const p=Math.min((t-st)/1100,1);setV(Math.round(to*(1-Math.pow(1-p,3))));if(p<1)r=requestAnimationFrame(f)};r=requestAnimationFrame(f);return()=>cancelAnimationFrame(r)},[to]);return <>{v.toLocaleString()}{suffix}</>}

