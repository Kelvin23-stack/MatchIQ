import React,{useState,useContext} from 'react'
import {Ctx} from './context'
import {useApi} from './footballApi'
import {normStandings} from './liveData'
import {useMatchDays,useLeagueList,dayStr,iso,useRefreshed,rehydrate} from './liveMatch'
import {useDataSettings,setLeague} from './dataMode'
import {useStored} from './hooks'
import {I} from './Icon'
import {Btn} from './ui'
import {TeamLogo,Async,tzName} from './LiveBits'
import {DateStrip} from './DateStrip'
import {useAuth} from './AuthContext'
import {useStreak} from './streakStore'
import {Empty} from './PlayerBits'
import {marketLines} from './data'
import {teamName as TN,teamLogo as TL} from './intelHelpers'

// Views reachable from the chips. Live and the day-by-day navigation live in the date bar; Yesterday / Tomorrow / any date use the arrows and calendar.
const CATS=[['Today','Matches'],['Upcoming','Upcoming'],['Finished','Finished'],['Favourites','Favourites'],['Table','Table']];
const EMPTY={Live:'No matches are live right now.',Yesterday:'No matches were played yesterday.',Today:'No matches scheduled for today.',Upcoming:'No upcoming matches found.',Finished:'No finished matches in the last 7 days.'};
const hhmm=ts=>ts?new Date(ts*1000).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit',hour12:false}):'TBC';
const SHORT={'Postponed':'PST','Cancelled':'CAN','Suspended':'SUS','Interrupted':'INT','Abandoned':'ABD','Awarded':'AWD','To be announced':'TBC','Half time':'HT','Break time':'BRK'};

// Left column of a row: kickoff time, live minute, HT, FT, or a short status (PST, CAN...).
function Clock({m}){
 if(m.st==='upcoming')return <span className="text-sm font-bold tabular-nums">{m.status.short==='TBD'?'TBC':hhmm(m.ts)}</span>;
 if(m.kind==='live')return <span className="flex flex-col items-center gap-1.5 text-brand text-sm font-extrabold tabular-nums"><span className="live-dot"/>{m.min!=null?m.min+"'":'LIVE'}</span>;
 if(m.kind==='break')return <span className="text-sm font-extrabold text-amber-400">{SHORT[m.status.long]||'HT'}</span>;
 if(m.st==='ft')return <span className="text-xs font-bold text-mute">{m.status.long==='Finished after penalties'?'PEN':m.status.long==='Finished after extra time'?'AET':'FT'}</span>;
 return <span className="text-[11px] font-bold text-amber-400">{SHORT[m.status.long]||'–'}</span>}

// Star button: adds/removes a favourite match (saved in this browser). Never opens the match.
export function FavStar({m,className=''}){
 const {favs,toggleFav}=useContext(Ctx);const on=!!favs[m.id],label=on?'Remove from favourites':'Add to favourites';
 return <button type="button" aria-pressed={on} aria-label={label} title={label} onClick={e=>{e.stopPropagation();toggleFav(m)}} className={`shrink-0 w-10 h-10 rounded-full grid place-items-center transition active:scale-90 ${on?'text-gold':'text-mute hover:text-white'} ${className}`}><I n="star" s={22} fill={on}/></button>}

// One match: time | divider | two stacked teams | score (live/finished) | predict | star. `m` comes from liveMatch.toMatch() or a stored snapshot.
export function MatchRow({m}){
 const {nav,store,openPick}=useContext(Ctx);const p=store[m.id],n=p?marketLines(p,m).length:0,show=(m.st==='live'||m.st==='ft')&&m.hasScore,go=()=>nav(`lmatch/${m.id}/overview`);
 const win=m.st==='ft'&&m.hasScore?(m.sc[0]>m.sc[1]?0:m.sc[0]<m.sc[1]?1:-1):-1;
 const team=(code,i)=><div className="flex items-center gap-2.5 min-w-0"><TeamLogo t={{name:TN(code),logo:TL(code)}} s={24}/><span className={`text-[15px] truncate ${win===i?'font-extrabold':win>=0?'font-semibold text-mute':'font-semibold'}`}>{TN(code)}</span></div>;
 return <div role="link" tabIndex={0} onClick={go} onKeyDown={e=>e.key==='Enter'&&go()} aria-label={`${TN(m.h)} vs ${TN(m.a)}`} className={`flex items-center gap-2.5 sm:gap-3 rounded-card bg-card border pl-3 pr-1.5 sm:pl-4 sm:pr-2 py-3 cursor-pointer transition active:scale-[.99] ${m.st==='live'?'surface-live hover:border-brand/60':'border-line hover:border-white/25 hover:bg-white/[.02]'}`}>
  <div className="w-11 sm:w-12 shrink-0 text-center"><Clock m={m}/></div><span className="w-px self-stretch bg-line" aria-hidden="true"/>
  <div className="flex-1 min-w-0 space-y-2">{team(m.h,0)}{team(m.a,1)}</div>
  {show&&<div className="shrink-0 flex flex-col gap-1.5 pr-1" aria-label={`Score ${m.sc[0]} to ${m.sc[1]}`}>{[0,1].map(i=><span key={i} className={`grid place-items-center min-w-[2rem] h-7 px-1.5 rounded-lg text-[15px] font-extrabold tabular-nums ${m.st==='live'?'bg-brand/15 text-brand':win===1-i?'bg-white/[.04] text-mute':'bg-white/[.08]'}`}>{m.sc[i]}</span>)}</div>}
  {m.st==='upcoming'&&<button type="button" onClick={e=>{e.stopPropagation();openPick(m)}} aria-label={n?'Edit prediction':'Predict this match'} title={n?'Edit prediction':'Predict this match'} className={`shrink-0 h-9 min-w-[2.25rem] rounded-full inline-flex items-center justify-center gap-1.5 px-2.5 text-xs font-bold transition active:scale-95 ${n?'bg-emerald-400/15 text-emerald-400 border border-emerald-400/30':'bg-lime text-ink hover:brightness-110'}`}><I n={n?'check':'target'} s={16}/><span className="hidden sm:inline">{n?'Edit':'Predict'}</span></button>}
  <FavStar m={m}/></div>}

// A competition section (logo ring, name, country) with a chevron that collapses its matches smoothly.
function Group({g,open,onToggle,children}){
 const id='grp-'+String(g.id).replace(/\W/g,'_'),liveN=g.items.filter(m=>m.st==='live').length;
 return <section className="mb-4"><button type="button" onClick={onToggle} aria-expanded={open} aria-controls={id} className="w-full flex items-center gap-3 px-1 py-2.5 text-left rounded-2xl">
   <span className="w-10 h-10 rounded-full p-[2px] shrink-0" style={{background:liveN>0?'linear-gradient(145deg,#C6FF47,rgb(var(--line)))':'linear-gradient(145deg,rgb(var(--fg)/.28),rgb(var(--line)))'}}><span className="w-full h-full rounded-full bg-bg2 grid place-items-center overflow-hidden">{g.logo?<img src={g.logo} alt="" referrerPolicy="no-referrer" loading="lazy" className="w-6 h-6 object-contain"/>:<I n="trophy" s={16}/>}</span></span>
   <span className="flex-1 min-w-0"><span className="block font-extrabold text-base truncate">{g.name}</span><span className="block text-xs text-mute truncate">{[g.country,`${g.items.length} match${g.items.length===1?'':'es'}`].filter(Boolean).join(' · ')}</span></span>
   {liveN>0&&<span className="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-brand/12 text-brand px-2.5 py-1 text-[11px] font-extrabold"><span className="live-dot"/>{liveN} live</span>}<span className="w-10 h-10 grid place-items-center text-mute shrink-0"><I n={open?'up':'down'} s={22}/></span></button>
  <div id={id} style={{display:'grid',gridTemplateRows:open?'1fr':'0fr',visibility:open?'visible':'hidden',transition:`grid-template-rows .3s ease, visibility 0s linear ${open?'0s':'.3s'}`}}><div className="overflow-hidden"><div className="space-y-2 pb-1">{children}</div></div></div></section>}

// "Top event": ONE real fixture from the day already loaded (a live match first, else the next kickoff). Nothing is invented; with no fixtures it does not render.
const pickFeatured=list=>{const live=list.find(m=>m.kind==='live')||list.find(m=>m.st==='live');if(live)return live;const now=Date.now()/1000,up=list.filter(m=>m.st==='upcoming'&&m.ts).sort((a,b)=>a.ts-b.ts);return up.find(m=>m.ts>=now-3600)||up[0]||null};
function Featured({m}){
 const {nav}=useContext(Ctx),live=m.st==='live',up=m.st==='upcoming',go=()=>nav(`lmatch/${m.id}/overview`),show=(live||m.st==='ft')&&m.hasScore;
 const side=code=><div className="flex flex-col items-center gap-2 min-w-0"><TeamLogo t={{name:TN(code),logo:TL(code)}} s={48}/><span className="text-sm font-extrabold text-center leading-tight line-clamp-2 break-words">{TN(code)}</span></div>;
 return <div role="link" tabIndex={0} onClick={go} onKeyDown={e=>e.key==='Enter'&&go()} aria-label={`Featured match: ${TN(m.h)} vs ${TN(m.a)}`} className="surface-hero p-3.5 sm:p-5 mb-4 cursor-pointer transition active:scale-[.99] sm:max-w-xl">
  <div className="relative flex items-center justify-between gap-3 text-xs font-bold"><span className="truncate min-w-0">{m.lg||'Top event'}</span>
   <span className="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-[#07100a] text-brand px-2.5 py-1">{live?<><span className="live-dot"/>{m.kind==='break'?(SHORT[m.status.long]||'HT'):m.min!=null?`Live ${m.min}'`:'Live'}</>:up?'Upcoming':'Full time'}</span></div>
  <div className="relative grid grid-cols-[1fr_auto_1fr] items-center gap-3 mt-3">{side(m.h)}
   <div className="text-center">{show?<p className="display text-[40px] sm:text-5xl num">{m.sc[0]}<span className="opacity-40 mx-1">:</span>{m.sc[1]}</p>:<><p className="display text-3xl sm:text-4xl num">{hhmm(m.ts)}</p><p className="text-[11px] font-bold opacity-60 mt-1">Kickoff</p></>}</div>{side(m.a)}</div></div>}

function Table(){const lp=useDataSettings().league;const r=useApi('standings',lp?{league:lp}:{},{ttl:3600000});return <Async s={r}><StandingsView groups={r.data&&normStandings(r.data)}/></Async>}
// `highlight` (optional): team ids to emphasise, e.g. the two clubs of the match being viewed. Groups containing them are listed first.
export function StandingsView({groups,highlight}){
 const hl=new Set((highlight||[]).filter(x=>x!=null).map(String)),shown=groups?groups.filter(g=>g.rows.length):[],has=g=>g.rows.some(t=>hl.has(String(t.teamId))),ordered=hl.size?[...shown].sort((a,b)=>has(b)-has(a)):shown;
 const Head=()=><div className="grid grid-cols-[1.75rem_1fr_2rem_2rem_2rem_2rem_2rem_2rem_2.5rem_2.5rem] gap-1.5 px-3 py-2.5 text-[10px] uppercase tracking-wider text-mute border-b border-line"><span>#</span><span>Club</span><span>P</span><span>W</span><span>D</span><span>L</span><span>GF</span><span>GA</span><span>GD</span><span>Pts</span></div>;
 return <>{shown.length?<div className="space-y-5">{ordered.map((g,gi)=><div key={gi}>{groups.length>1&&g.name&&<p className="text-xs font-bold uppercase tracking-wider text-mute mb-2">{g.name}</p>}<div className="rounded-2xl border border-line bg-card overflow-x-auto"><div className="min-w-[520px]"><Head/>
  <div className="divide-y divide-line">{g.rows.map(t=><div key={t.teamId} aria-current={hl.has(String(t.teamId))?'true':undefined} className={`grid grid-cols-[1.75rem_1fr_2rem_2rem_2rem_2rem_2rem_2rem_2.5rem_2.5rem] gap-1.5 px-3 py-2.5 items-center text-sm${hl.has(String(t.teamId))?' bg-lime/10 shadow-[inset_3px_0_0_#A3FF12]':''}`}><span className="text-mute tabular-nums">{t.rank}</span><span className="flex items-center gap-2 min-w-0"><TeamLogo t={t} s={22}/><span className={`truncate ${hl.has(String(t.teamId))?'font-extrabold':'font-semibold'}`}>{t.name}</span></span><span className="tabular-nums">{t.played??'–'}</span><span className="tabular-nums">{t.win??'–'}</span><span className="tabular-nums">{t.draw??'–'}</span><span className="tabular-nums">{t.lose??'–'}</span><span className="tabular-nums">{t.gf??'–'}</span><span className="tabular-nums">{t.ga??'–'}</span><span className="tabular-nums">{t.diff??'–'}</span><span className="font-extrabold tabular-nums">{t.points??'–'}</span></div>)}</div></div></div></div>)}</div>
  :<Empty title="No standings returned" body="The provider has no table for this competition and season. You can change the season in Settings."/>}</>}

export function CompetitionChips({all,onAll}){
 const {league}=useDataSettings();const L=useLeagueList();
 if(L.loading||!L.list.length)return null;
 const cur=all?'all':(league||String(L.list[0].id)),chip=on=>`pill shrink-0 max-w-[85vw] sm:max-w-xs whitespace-nowrap px-3.5 py-2 text-xs ${on?'pill-on':''}`;
 return <div role="tablist" aria-label="Competition" className="flex gap-2 overflow-x-auto no-scrollbar mb-4">{onAll&&L.list.length>1&&<button role="tab" aria-selected={cur==='all'} onClick={()=>onAll(true)} className={chip(cur==='all')}>All</button>}{L.list.map(l=>{const on=String(l.id)===cur;return <button key={l.id} role="tab" aria-selected={on} onClick={()=>{setLeague(l.id);onAll&&onAll(false)}} title={l.name} className={chip(on)}>{l.logo&&<img src={l.logo} alt="" referrerPolicy="no-referrer" className="w-4 h-4 object-contain shrink-0"/>}<span className="truncate min-w-0">{l.name}</span></button>})}</div>}

const FILTER={Live:m=>m.st==='live',Upcoming:m=>m.st==='upcoming',Finished:m=>m.st==='ft'};
// day -> competition -> matches. Competitions keep the order of HIGHLIGHTLY_LEAGUES.
function build(list,order){const days=[];
 list.forEach(m=>{const dk=m.ts?iso(new Date(m.ts*1000)):'tbc';let d=days.find(x=>x.key===dk);if(!d){d={key:dk,label:m.ts?new Date(m.ts*1000).toLocaleDateString([], {weekday:'long',day:'numeric',month:'long'}):'Date to be confirmed',groups:[]};days.push(d)}
  const gid=String(m.lgId??m.lg);let g=d.groups.find(x=>x.id===gid);if(!g){g={id:gid,name:m.lg||'Competition',logo:m.lgLogo,country:m.country,items:[]};d.groups.push(g)}g.items.push(m)});
 days.forEach(d=>d.groups.sort((a,b)=>order(a.id)-order(b.id)));return days}

export function LiveMatches(){
 const {favs,nav}=useContext(Ctx),{user:authUser}=useAuth(),streak=useStreak();
 const [view,setView]=useState('Today'),[date,setDate]=useState(''),[more,setMore]=useState(3),[all,setAll]=useStored('matchiq.feedAll',true),[collapsed,setCollapsed]=useStored('matchiq.collapsedGroups',[]);const {league}=useDataSettings();
 const cfg=useApi('config',{},{ttl:600000});const ids=(cfg.data&&cfg.data.leagues)||[];
 const shift=n=>{const d=date?new Date(date+'T12:00:00'):new Date();d.setDate(d.getDate()+n);setDate(iso(d))};
 const table=view==='Table'&&!date,fav=view==='Favourites'&&!date,liveView=view==='Live'&&!date,range=!date&&(view==='Upcoming'||view==='Finished'),allMode=all&&!table&&!fav&&ids.length>1;
 // Highlightly's /matches takes one date and one competition, so ranges and "All" are built from separate requests (each cached and shared).
 const dates=date?[date]:view==='Yesterday'?[dayStr(-1)]:view==='Today'||liveView?[dayStr(0)]:view==='Upcoming'?Array.from({length:more},(_,i)=>dayStr(i+1)):view==='Finished'?Array.from({length:more},(_,i)=>dayStr(-i)):[];
 const r=useMatchDays(dates,{enabled:!table&&!fav,leagues:allMode?ids:undefined,live:liveView,ttl:view==='Upcoming'&&!date?3600000:300000,poll:liveView?(allMode?120000:60000):undefined});
 const favs0=Object.values(favs).map(m=>rehydrate({...m})).sort((a,b)=>(a.ts||0)-(b.ts||0)),favList=useRefreshed(favs0);
 let list=fav?favList:r.list;if(!date&&FILTER[view])list=list.filter(FILTER[view]);if(view==='Finished'&&!date)list=[...list].reverse();
 const order=id=>{const i=ids.indexOf(String(id));return i<0?99:i},days=build(list,order);
 const todayStr=dayStr(0),curDate=date||todayStr,dateLabel=curDate===todayStr?'Today':curDate===dayStr(-1)?'Yesterday':curDate===dayStr(1)?'Tomorrow':new Date(curDate+'T12:00:00').toLocaleDateString([], {weekday:'short',day:'numeric',month:'short'}),
  centre=date?dateLabel:view==='Today'?'Today':view==='Live'?'Live now':view,dayNum=new Date(curDate+'T12:00:00').getDate(),longDate=new Date(curDate+'T12:00:00').toLocaleDateString([], {weekday:'long',day:'numeric',month:'long'}),
  hr=new Date().getHours(),hello=hr<12?'Good morning':hr<18?'Good afternoon':'Good evening',featured=!table&&!fav&&!date&&(view==='Today'||liveView)?pickFeatured(list):null;
 const toggle=k=>setCollapsed(c=>c.includes(k)?c.filter(x=>x!==k):[...c,k]);
 const body=<>{days.map(d=><div key={d.key}>{days.length>1&&<p className="text-xs font-bold uppercase tracking-wider text-mute mb-1 mt-6 first:mt-0">{d.label}</p>}{d.groups.map(g=><Group key={d.key+g.id} g={g} open={!collapsed.includes(g.id)} onToggle={()=>toggle(g.id)}>{g.items.map(m=><MatchRow key={m.id} m={m}/>)}</Group>)}</div>)}</>;
 const noLeagues=cfg.data&&cfg.data.configured!==false&&cfg.data.leagues&&!cfg.data.leagues.length;
 return <div>
  {cfg.data&&cfg.data.configured===false&&<div className="rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-sm mb-4">The server has no API key yet, so football data cannot load. See SETUP.md.</div>}
  {noLeagues&&<div className="rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-sm mb-4">{cfg.data.leaguesRejected&&cfg.data.leaguesRejected.length?`HIGHLIGHTLY_LEAGUES contains values that are not numeric ids: ${cfg.data.leaguesRejected.join(', ')}. Use the numeric league ids, separated by commas.`:'No competitions are enabled yet. Set HIGHLIGHTLY_LEAGUES on the server and restart it (see SETUP.md).'}</div>}
  {/* Headline. Greeting only for a signed-in user; the streak chip is the phone's shortcut to the Streak screen (the header shows it from `sm` up). */}
  <div className="flex items-start justify-between gap-3 mb-4">
   <div className="min-w-0">{authUser?<p className="text-xs text-mute">{hello}, <span className="font-bold text-white">{authUser.name.split(' ')[0]}</span></p>:<p className="eyebrow">Live football</p>}
    <h1 className="display text-[24px] sm:text-4xl mt-1"><span className="italic font-medium text-mute">Predict smart.</span> Play bold.</h1></div>
   {authUser&&<button type="button" onClick={()=>nav('streak')} aria-label={`${streak.current} day streak, open streak`} className="sm:hidden shrink-0 pill h-10 px-3 text-sm font-extrabold text-white"><I n="flame" s={15} c="text-flame"/>{streak.current}</button>}</div>
  {/* Football is the only sport MatchIQ supports, so it is the fixed, active "sport"; the pills after it are the existing views. */}
  <div role="tablist" aria-label="Match view" className="flex items-center gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 mb-4 pb-1">
   <span className="pill shrink-0 pl-2 pr-4 py-1.5 text-sm text-white"><span className="w-6 h-6 rounded-full btn-lime grid place-items-center"><I n="ball" s={13}/></span>Football</span>
   {CATS.map(([v,l])=>{const on=view===v&&!date;return <button key={v} type="button" role="tab" aria-selected={on} onClick={()=>{setView(v);setDate('');setMore(3)}} className={`pill shrink-0 px-4 py-2 text-sm active:scale-95 ${on?'pill-on text-white':''}`}>{v==='Favourites'&&<I n="star" s={14} fill={on}/>}{l}{v==='Favourites'&&Object.keys(favs).length>0&&<span className="text-[10px] font-extrabold opacity-80">{Object.keys(favs).length}</span>}</button>})}
   <button type="button" onClick={()=>nav('players')} className="pill shrink-0 px-4 py-2 text-sm active:scale-95"><I n="shirt" s={14}/>Players</button></div>
  {featured&&<Featured m={featured}/>}
  {!table&&!fav&&<div className="mb-4">
   <div className="flex items-center justify-between gap-3 mb-3">
    <div className="min-w-0"><h2 aria-live="polite" className="display text-2xl truncate">{centre}</h2><p className="text-xs text-mute mt-0.5 truncate">{longDate}</p></div>
    <div className="flex items-center gap-2 shrink-0">
     {(date||view!=='Today')&&<button type="button" onClick={()=>{setView('Today');setDate('');setMore(3)}} aria-label="Back to today" className="pill h-11 px-3.5 text-xs">Today</button>}
     <button type="button" onClick={()=>{setView(liveView?'Today':'Live');setDate('')}} aria-pressed={liveView} className={`pill h-11 px-4 text-xs font-extrabold tracking-wider active:scale-95 ${liveView?'pill-on text-white':''}`}><span className="live-dot"/>LIVE</button>
     <label className="pill relative shrink-0 w-11 h-11 justify-center cursor-pointer" title="Pick a date"><span aria-hidden="true" className="grid place-items-center w-6 h-6 rounded-md border-2 border-current text-[11px] font-extrabold leading-none tabular-nums">{dayNum}</span><span className="sr-only">Pick a date</span>
      <input type="date" aria-label="Pick a date" value={date||todayStr} onChange={e=>e.target.value&&setDate(e.target.value)} onClick={e=>{try{e.currentTarget.showPicker&&e.currentTarget.showPicker()}catch(x){}}} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"/></label></div></div>
   <DateStrip value={curDate} today={todayStr} onChange={d=>d===todayStr?(setView('Today'),setDate(''),setMore(3)):setDate(d)} onStep={shift}/></div>}
  {!fav&&<CompetitionChips all={allMode} onAll={table?undefined:setAll}/>}
  {!fav&&!table&&<p className="text-[11px] text-mute mb-2 leading-snug">Times in your timezone{tzName()?` (${tzName()})`:''}.{liveView?` Live scores refresh about every ${allMode?2:1} min.`:''}{allMode?` All ${ids.length} competitions = ${ids.length} API requests per day shown.`:''}</p>}
  {table?<Table/>:fav?(days.length?body:<Empty icon="star" title="No favourites yet" body="Tap the star on any match to follow it here. Favourites are saved in this browser."/>):<Async s={r}>{r.paging&&r.paging.truncated&&<p className="text-[11px] text-amber-400 mb-3">The provider returned only part of the list for at least one day. Use the date picker to narrow it down.</p>}
   {days.length?body:<Empty title={date?'No matches on this date':EMPTY[view]} body="Only matches returned by the data provider are shown."/>}
   {range&&more<14&&<div className="text-center mt-6"><Btn v="s" onClick={()=>setMore(more+3)}>Show 3 more days</Btn></div>}</Async>}</div>}
