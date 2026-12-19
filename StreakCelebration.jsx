import React,{useContext,useEffect} from 'react'
import {createPortal} from 'react-dom'
import {Ctx} from './context'
import {I} from './Icon'
import {Btn} from './ui'
import {StreakMascot,MilestoneBadge} from './StreakMascot'
import {WeekTracker} from './StreakExperience'
import {useStreak} from './streakStore'

// Shown once when today's activity is completed, with a bigger moment when a milestone unlocks for the first time.
// Lightweight by design: CSS-only motion (hop, count-pop, 18 confetti pieces). index.css switches all of it off under prefers-reduced-motion,
// and the dialog is fully usable without any animation (Escape or Continue closes it, focus starts on Continue).
const COLORS=['#A3FF12','#E3FF8A','#FFFFFF','#6CD200'];
// Deterministic pieces (no Math.random during render), so the celebration looks the same every time and re-renders never reshuffle it.
const PIECES=Array.from({length:18},(_,i)=>({left:(i*53)%100,dx:((i*37)%120)-60,rot:((i*97)%720)-360,delay:(i%6)*.12,color:COLORS[i%COLORS.length]}));

export function StreakCelebrationHost(){
 const s=useStreak(),{nav,setModal}=useContext(Ctx),c=s.celebration;
 useEffect(()=>{if(!c)return;const k=e=>{if(e.key==='Escape')s.dismissCelebration()};addEventListener('keydown',k);return()=>removeEventListener('keydown',k)},[c&&c.at]);
 if(!c)return null;
 const m=c.milestone,n=c.current,done=()=>s.dismissCelebration();
 return createPortal(<div role="dialog" aria-modal="true" aria-labelledby="cele-title" data-testid="streak-celebration" className="fixed inset-0 z-[90] grid place-items-center overflow-y-auto overscroll-contain safe-sides" style={{background:'radial-gradient(70% 55% at 50% 30%,rgba(163,255,18,.22),transparent 70%),rgba(4,7,5,.965)',backdropFilter:'blur(14px)',WebkitBackdropFilter:'blur(14px)',padding:'max(1rem,env(safe-area-inset-top)) 1rem max(1rem,env(safe-area-inset-bottom))'}}>
  <div aria-hidden="true" className="absolute inset-0 overflow-hidden pointer-events-none">{PIECES.map((p,i)=><span key={i} className="confetti" style={{left:p.left+'%',background:p.color,animationDelay:p.delay+'s','--dx':p.dx+'px','--rot':p.rot+'deg'}}/>)}</div>
  <div className="relative w-full max-w-sm flex flex-col items-center text-center py-4">
   <StreakMascot key={c.at} mood="cheer" size={170}/>
   {m?<>
    <p className="eyebrow !text-brand mt-2">Milestone unlocked</p>
    <div className="mt-3 count-pop"><MilestoneBadge days={m.days} unlocked size={92}/></div>
    <h2 id="cele-title" className="display text-3xl mt-3">{m.name}</h2><p className="text-sm text-mute mt-1">{m.blurb}</p>
    <p className="mt-3 text-sm font-bold text-brand num">{n} day streak</p></>
   :<>
    <p key={c.at} data-testid="cele-count" className="num display count-pop -mt-1" style={{fontSize:'clamp(96px,30vw,132px)',color:'#A3FF12',textShadow:'0 0 44px rgba(163,255,18,.5),0 6px 0 rgba(0,0,0,.35)'}}>{n<10?'0'+n:n}</p>
    <h2 id="cele-title" className="text-xl font-extrabold text-brand -mt-1">day streak!</h2>
    <p className="text-sm text-mute mt-2">{n===1?'Your streak starts today. Come back tomorrow.':'Today is done. Nice work. Come back tomorrow to keep it alive.'}</p></>}
   <WeekTracker week={s.week} className="w-full mt-6"/>
   <div className="w-full mt-7 space-y-2.5"><Btn autoFocus className="w-full" onClick={done}>Continue</Btn><Btn v="s" className="w-full" onClick={()=>{done();if(setModal)setModal(null);nav('streak')}}><I n="flame" s={16}/>View my streak</Btn></div>
  </div></div>,document.body)}
