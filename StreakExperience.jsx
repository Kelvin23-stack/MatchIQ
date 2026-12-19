import React,{useContext} from 'react'
import {Ctx} from './context'
import {I} from './Icon'
import {Btn,Surface,ProgressBar,Eyebrow} from './ui'
import {StreakMascot,MilestoneBadge} from './StreakMascot'
import {useStreak,initStreak} from './streakStore'

// The streak screen. PRESENTATION ONLY: every number, date and state comes from useStreak() (rules in streakLogic.js, data from the streak source),
// nothing is hard-coded here. Works for any streak count, any set of completed days and any achievement state.

const pad2=n=>n<10?'0'+n:String(n),plural=(n,w)=>`${n} ${w}${n===1?'':'s'}`;

/** Sunday-to-Saturday tracker for the current week. done = lime check, today (not done yet) = pulsing ring, missed = dim, future = outline. */
export function WeekTracker({week,className=''}){
 return <ul role="list" aria-label="This week" className={`grid grid-cols-7 gap-1.5 sm:gap-3 ${className}`}>{week.map((d,i)=>{
  const state=d.done?'done':d.isToday?'today':d.future?'future':'missed';
  return <li key={d.iso} data-day={d.iso} data-state={state} aria-label={`${d.name}, ${d.done?'completed':d.isToday?'today, not completed yet':d.future?'upcoming':'missed'}`} className="flex flex-col items-center gap-2">
   <span className={`text-[11px] font-bold ${d.isToday?'text-brand':'text-mute'}`} aria-hidden="true">{d.label}</span>
   <span aria-hidden="true" className={`grid place-items-center w-8 h-8 sm:w-10 sm:h-10 rounded-full border-2 transition ${d.done?'bg-lime border-lime text-ink shadow-[0_0_18px_-2px_rgba(163,255,18,.65)]':d.isToday?'border-brand ring-pulse text-brand':d.future?'border-line/70':'border-line bg-white/[.03]'}`}>
    {d.done?<span className="check-in" style={{animationDelay:i*70+'ms'}}><I n="check" s={16}/></span>:d.missed?<span className="w-1.5 h-0.5 rounded bg-mute/50"/>:null}</span></li>})}</ul>}

function Hero({s}){
 const {nav}=useContext(Ctx),n=s.current,mood=n===0?'sleep':'idle';
 const line=s.todayDone?'Streak secured for today. See you tomorrow.':n>0?`Make a prediction today to keep your ${n}-day streak alive.`:'Make a prediction to start your streak.';
 return <Surface tone="glow" className="p-5 sm:p-8 text-center">
  <div className="relative flex flex-col items-center">
   <Eyebrow>Your streak</Eyebrow>
   <div className="mt-2"><StreakMascot mood={mood} size={156}/></div>
   <p aria-label={`${plural(n,'day')} streak`} data-testid="streak-count" className="num display -mt-1 select-none" style={{fontSize:'clamp(84px,28vw,136px)',color:n>0?'#A3FF12':'rgb(var(--mute))',textShadow:n>0?'0 0 40px rgba(163,255,18,.45),0 6px 0 rgba(0,0,0,.35)':'none'}}>{pad2(n)}</p>
   <p className="text-lg sm:text-xl font-extrabold text-brand -mt-1 tracking-tight">day streak{n>0?'!':''}</p>
   <p className="text-sm text-mute mt-3 max-w-xs">{line}</p>
   <WeekTracker week={s.week} className="w-full max-w-md mt-6"/>
   <div className="w-full max-w-md mt-6">{s.todayDone
    ?<div className="flex items-center justify-center gap-2 rounded-xl border border-brand/40 bg-brand/10 text-brand font-bold text-sm py-3 min-h-[44px]"><I n="check" s={16}/>Today's activity complete</div>
    :<Btn className="w-full" onClick={()=>nav('matches')}><I n="target" s={16}/>Make today's prediction</Btn>}</div></div></Surface>}

function NextMilestone({s}){
 const m=s.next;
 return <Surface className="p-5">
  <Eyebrow>Next milestone</Eyebrow>
  {m?<><div className="flex items-center gap-4 mt-3"><MilestoneBadge days={m.days} unlocked={false} size={52}/><div className="min-w-0"><p className="font-extrabold text-lg leading-tight">{m.name}</p><p className="text-sm text-mute">{plural(m.days-s.current,'day')} to go</p></div></div>
   <ProgressBar value={s.current} max={m.days} label={`Progress to ${m.name}`} className="mt-4"/>
   <div className="flex justify-between text-[11px] text-mute mt-1.5 num"><span>{s.current} {s.current===1?'day':'days'}</span><span>{m.days} days</span></div></>
  :<p className="mt-3 text-sm text-mute">Every milestone reached. Keep the streak going.</p>}</Surface>}

function Stats({s}){
 const week=s.week.filter(d=>d.done).length,best=s.history.weeks.length?Math.max(...s.history.weeks.map(w=>w[1])):null;
 const t=[['Longest',plural(s.longest,'day'),'bolt'],['This week',`${week} / 7`,'check'],...(best!=null?[['Best week',plural(best,'day'),'trophy']]:[])];
 return <div className="grid grid-cols-3 gap-3">{t.map(([l,v,ic])=><Surface key={l} className="p-3.5"><p className="text-[11px] text-mute flex items-center gap-1.5"><I n={ic} s={12} c="text-brand"/><span>{l}</span></p><p className="font-extrabold text-base sm:text-lg mt-1.5 num">{v}</p></Surface>)}</div>}

function Achievements({s}){
 return <section aria-labelledby="ach-h"><div className="flex items-end justify-between mb-3"><h3 id="ach-h" className="font-extrabold text-lg">Achievements</h3><p className="text-xs text-mute num">{s.achievements.filter(a=>a.unlocked).length} of {s.achievements.length} unlocked</p></div>
  <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">{s.achievements.map((a,i)=>
   <Surface key={a.id} data-testid={`ach-${a.days}`} data-state={a.unlocked?'unlocked':a.isNext?'next':'locked'} style={{animationDelay:i*70+'ms'}} className={`pop p-4 flex flex-col items-center text-center ${a.unlocked?'border-brand/35':''}`}>
    <MilestoneBadge days={a.days} unlocked={a.unlocked} size={60}/>
    <p className={`font-bold text-sm mt-3 leading-tight ${a.unlocked?'':'text-mute'}`}>{a.name}</p>
    <p className="text-[11px] text-mute mt-1 leading-snug">{a.blurb}</p>
    {a.unlocked?<span className="mt-3 inline-flex items-center gap-1 rounded-full bg-brand/15 text-brand text-[11px] font-bold px-2.5 py-1"><I n="check" s={11}/>Unlocked</span>
     :<div className="w-full mt-3">{a.isNext&&<ProgressBar value={s.current} max={a.days} label={`${a.name} progress`} className="!h-1.5"/>}<p className="text-[11px] text-mute mt-1.5 num">{plural(a.remaining,'day')} to go</p></div>}</Surface>)}</div></section>}

function History({s}){
 const {weeks,recent}=s.history;if(!weeks.length&&!recent.length)return null;const max=Math.max(1,...weeks.map(w=>w[1])),hit=recent.filter(Boolean).length;
 return <Surface className="p-5"><h3 className="font-extrabold text-lg">History</h3><p className="text-xs text-mute">Longest run each week</p>
  {weeks.length>0&&<div className="flex items-end gap-2 sm:gap-3 h-28 mt-4" role="img" aria-label={`Longest run per week: ${weeks.map(w=>`${w[0]} ${w[1]}`).join(', ')}`}>{weeks.map(w=><div key={w[0]} className="flex-1 min-w-0 flex flex-col items-center justify-end h-full gap-1.5"><span className="text-[11px] font-bold num">{w[1]}</span><div className="grow w-full rounded-t-lg" style={{height:w[1]/max*78+'%',transformOrigin:'bottom',background:w[1]===max?'linear-gradient(180deg,#C9FF3F,#7BDB00)':'rgb(var(--brand)/.28)'}}/><span className="text-[10px] text-mute">{w[0]}</span></div>)}</div>}
  {recent.length>0&&<><div className="mt-5 flex items-center justify-between"><p className="font-bold text-sm">Recent predictions</p><p className="text-xs text-mute num">{hit} of {recent.length} correct</p></div>
   <div className="flex gap-1.5 mt-2">{recent.map((r,i)=><div key={i} aria-label={r?'Correct':'Incorrect'} className={`flex-1 h-8 rounded-lg grid place-items-center ${r?'bg-brand/15 text-brand':'bg-white/[.05] text-mute'}`}><I n={r?'check':'x'} s={13}/></div>)}</div></>}</Surface>}

// Hidden unless localStorage 'matchiq.streakDemo' = '1'. Lets anyone exercise every state of the mock source (see SETUP.md). Never shown to normal users.
function DemoTools({s}){
 const on=(()=>{try{return localStorage.getItem('matchiq.streakDemo')==='1'}catch(e){return false}})();if(!on||s.source.id!=='mock')return null;
 const b=(l,f)=><button key={l} type="button" onClick={f} className="pill px-3 py-1.5 text-xs">{l}</button>;
 return <Surface className="p-4 border-dashed"><p className="eyebrow">Demo tools · mock data only</p><div className="flex flex-wrap gap-2 mt-3">
  {[0,3,6,13,29,99].map(n=>b(`Streak ${n}`,()=>s.demoSet({current:n,longest:n})))}{b('Complete today',()=>s.completeToday())}{b('Reset',()=>s.demoReset())}</div></Surface>}

export function StreakExperience(){
 const s=useStreak();
 if(s.loading)return <div className="space-y-4" aria-busy="true"><div className="h-[28rem] rounded-hero bg-card/60 animate-pulse"/><div className="h-28 rounded-card bg-card/60 animate-pulse"/></div>;
 if(s.status==='error')return <Surface className="p-6 text-center"><p className="font-bold">Couldn't load your streak</p><p className="text-sm text-mute mt-1">{s.error}</p><Btn className="mt-4" onClick={()=>initStreak(null)}>Try again</Btn></Surface>;
 return <div className="space-y-5">
  <div className="grid lg:grid-cols-5 gap-4 items-start"><div className="lg:col-span-3 min-w-0"><Hero s={s}/></div><div className="lg:col-span-2 min-w-0 space-y-4"><NextMilestone s={s}/><Stats s={s}/></div></div>
  <Achievements s={s}/>
  <History s={s}/>
  <DemoTools s={s}/>
  {!s.source.persistent&&<p className="text-[11px] text-mute text-center">Demo data. Your streak is kept on this device only and isn't saved to an account or synced across devices yet.</p>}</div>}

// The dedicated Streak screen (route `streak`).
export function StreakPage(){return <div><div className="mb-5"><Eyebrow>Gamification</Eyebrow><h1 className="display text-3xl sm:text-4xl mt-1">Keep the streak alive.</h1><p className="text-mute text-sm mt-2 max-w-md">Make a prediction every day. Hit milestones, unlock achievements and watch Kix level up with you.</p></div><StreakExperience/></div>}
