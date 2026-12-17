import React,{useState,useEffect,useContext,useMemo,useRef} from 'react'
import {createPortal} from 'react-dom'
import {Ctx} from './context'
import {I} from './Icon'
import {useApi} from './footballApi'
import {useMatchDays,useLeagueList,dayStr} from './liveMatch'
import {MatchRow} from './LiveMatches'
import {setLeague} from './dataMode'
import {teamName as TN} from './intelHelpers'

// Header search. Highlightly has no fixture-search endpoint, so this searches data MatchIQ already loads (no new API calls beyond what the
// feed uses): today's fixtures in EVERY enabled competition (the same per-competition requests as the feed's "All" view, so they are shared from cache),
// the user's favourites and the enabled competitions.
// Players use the existing Player Intelligence search, which is one tap away.
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();

export function SearchSheet({onClose}){
 const {nav,favs}=useContext(Ctx);const [q,setQ]=useState('');const ref=useRef(null);
 const cfg=useApi('config',{},{ttl:600000}),ids=(cfg.data&&cfg.data.leagues)||[];
 const r=useMatchDays([dayStr(0)],{ttl:300000,leagues:ids.length?ids:undefined}),L=useLeagueList();
 useEffect(()=>{if(ref.current)ref.current.focus();const k=e=>{if(e.key==='Escape')onClose()};addEventListener('keydown',k);addEventListener('hashchange',onClose);   // opening a match changes the route: close with it
  return()=>{removeEventListener('keydown',k);removeEventListener('hashchange',onClose)}},[]);
 const needle=norm(q.trim()),on=needle.length>=2;
 const pool=useMemo(()=>{const m=new Map();[...Object.values(favs),...r.list].forEach(x=>{if(x&&!m.has(x.id))m.set(x.id,x)});return[...m.values()]},[favs,r.list]);
 const matches=on?pool.filter(m=>[TN(m.h),TN(m.a),m.lg,m.country].some(s=>norm(s).includes(needle))).sort((a,b)=>(a.ts||0)-(b.ts||0)).slice(0,25):[];
 const comps=on?L.list.filter(c=>norm(c.name).includes(needle)||norm(c.country).includes(needle)):[];
 return createPortal(<div role="dialog" aria-modal="true" aria-label="Search" className="fixed inset-0 z-[70] bg-bg/95 backdrop-blur-xl pop overflow-y-auto">
  <div className="max-w-2xl mx-auto pb-10" style={{paddingTop:'max(1rem,env(safe-area-inset-top))',paddingLeft:'max(1rem,env(safe-area-inset-left,0px))',paddingRight:'max(1rem,env(safe-area-inset-right,0px))'}}>
   <div className="flex items-center gap-3">
    <div className="relative flex-1"><span className="absolute left-4 top-1/2 -translate-y-1/2 text-mute"><I n="search" s={18}/></span>
     <input ref={ref} value={q} onChange={e=>setQ(e.target.value)} placeholder="Search teams and competitions" aria-label="Search teams and competitions" autoComplete="off" className="w-full h-12 rounded-full bg-card border border-line pl-11 pr-4 text-[15px] outline-none focus:border-lime/60 transition"/></div>
    <button onClick={onClose} className="text-sm font-semibold text-mute hover:text-white px-1">Cancel</button></div>
   {!on&&<p className="text-sm text-mute mt-8 text-center">Type at least two letters. Results come from today’s fixtures, your favourites and the enabled competitions.</p>}
   {on&&<div className="mt-6 space-y-7">
    {comps.length>0&&<section><h2 className="text-xs font-bold text-mute mb-2">Competitions</h2><div className="rounded-2xl border border-line bg-card divide-y divide-line overflow-hidden">{comps.map(c=><button key={c.id} onClick={()=>{setLeague(c.id);onClose();nav('matches')}} className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-white/5 transition"><span className="w-9 h-9 rounded-full bg-bg2 border border-line grid place-items-center overflow-hidden shrink-0">{c.logo?<img src={c.logo} alt="" referrerPolicy="no-referrer" className="w-6 h-6 object-contain"/>:<I n="trophy" s={16}/>}</span><span className="min-w-0"><span className="block font-bold text-sm truncate">{c.name}</span><span className="block text-xs text-mute truncate">{c.country||'Competition'}</span></span></button>)}</div></section>}
    <section><h2 className="text-xs font-bold text-mute mb-2">Matches</h2>
     {matches.length?<div className="space-y-2">{matches.map(m=><MatchRow key={m.id} m={m}/>)}</div>
      :<p className="text-sm text-mute rounded-2xl border border-dashed border-line px-4 py-6 text-center">{r.loading?'Loading fixtures…':'No matching fixtures today. Use the date bar on the match feed to look at other days.'}</p>}</section>
    <button onClick={()=>{onClose();nav('players')}} className="w-full flex items-center gap-3 rounded-2xl border border-line bg-card px-4 py-3 text-left hover:border-white/25 transition"><span className="w-9 h-9 rounded-full bg-bg2 border border-line grid place-items-center shrink-0"><I n="shirt" s={16}/></span><span className="flex-1 min-w-0"><span className="block font-bold text-sm">Looking for a player?</span><span className="block text-xs text-mute">Search player profiles and statistics</span></span><I n="right" s={16} c="text-mute"/></button></div>}
  </div></div>,document.body)}
