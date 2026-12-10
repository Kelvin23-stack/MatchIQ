import React,{useState} from 'react'
import {T,LG} from './data'
import {COUNTRIES} from './countries'
import {flag} from './compData'
import {I} from './Icon'
import {Crest} from './ui'
import {LeagueBadge} from './MatchCard'
import {getClub,getAllClubs,searchClubs,getClubStorageValue,CLUB_GROUPS} from './clubs'

export const CLUBS_LIST=['ARS','CHE','LIV','MUN','MCI','TOT','RMA','BAR','BAY','PSG','JUV','MIL'];
export const LEAGUES_LIST=['Premier League','La Liga','Champions League','Serie A','Bundesliga','Ligue 1','Europa League'];
const Search=({v,set,ph})=><div className="relative mb-3"><span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-mute"><I n="search" s={16}/></span><input value={v} onChange={e=>set(e.target.value)} placeholder={ph} className="w-full rounded-xl bg-card border border-line pl-10 pr-4 py-3 text-sm outline-none focus:border-white/40 placeholder:text-mute"/></div>;
const Tick=()=><span className="absolute top-2 right-2 w-5 h-5 rounded-full bg-lime text-ink grid place-items-center"><I n="check" s={12}/></span>;

const PAGE=24;
const byName=(a,b)=>a.name.localeCompare(b.name,'en',{sensitivity:'base'});
// Country chips are asset-folder groupings (where the artwork is filed), not claims about a club's current league.
const POPULAR=CLUBS_LIST.map(c=>getClub(c)).filter(Boolean);
const GROUPS=CLUB_GROUPS.map(g=>({...g,clubs:getAllClubs().filter(c=>c.league===g.id).sort(byName)}));
const CHIPS=[{id:'popular',label:'Popular'},...CLUB_GROUPS,{id:'all',label:'All'}];

// Stored values are never rewritten: selection is compared by canonical club, so a saved "ARS", "ars" or "arsenal" all show Arsenal as selected.
// Picking a DIFFERENT club saves its legacy code (the 19 existing clubs) or its canonical id (the rest). Re-picking the selected club does nothing.
export function ClubPicker({value,onChange}){
 const sel=getClub(value);
 const [chip,setChip]=useState(()=>!sel||POPULAR.some(c=>c.id===sel.id)||!GROUPS.some(g=>g.id===sel.league)?'popular':sel.league);
 const [q,setQ]=useState(''),[lim,setLim]=useState({k:'',n:PAGE});
 const searching=!!q.trim(),vk=searching?'q:'+q:chip,n=lim.k===vk?lim.n:PAGE;
 const pick=c=>{if(sel&&sel.id===c.id)return;const v=getClubStorageValue(c.id);if(v)onChange(v)};
 let sections,total;
 if(searching){const r=searchClubs(q);total=r.length;sections=[{clubs:r.slice(0,n)}]}
 else if(chip==='popular'){total=POPULAR.length;sections=[{clubs:POPULAR.slice(0,n)}]}
 else if(chip==='all'){total=GROUPS.reduce((t,g)=>t+g.clubs.length,0);let left=n;sections=[];for(const g of GROUPS){if(left<=0)break;const cs=g.clubs.slice(0,left);sections.push({label:g.label,clubs:cs});left-=cs.length}}
 else{const g=GROUPS.find(x=>x.id===chip);total=g.clubs.length;sections=[{clubs:g.clubs.slice(0,n)}]}
 const shown=sections.reduce((t,x)=>t+x.clubs.length,0);
 return <div><Search v={q} set={v=>{setQ(v);setLim({k:'',n:PAGE})}} ph="Search clubs…"/>
  <div role="group" aria-label="Filter clubs by country" className="flex gap-2 overflow-x-auto no-scrollbar -mx-1 px-1 pb-1 mb-3">{CHIPS.map(c=>{const on=!searching&&chip===c.id;return <button type="button" key={c.id} aria-pressed={on} onClick={()=>{setChip(c.id);setQ('');setLim({k:'',n:PAGE})}} className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-bold transition active:scale-95 ${on?'border-lime bg-white/10 text-white':'border-line bg-card text-mute hover:border-white/30'}`}>{c.label}</button>})}</div>
  {searching&&total>0&&<p className="text-xs text-mute mb-2" aria-live="polite">{total} {total===1?'club':'clubs'} found</p>}
  {total?<>{sections.map((x,i)=><div key={x.label||i}>{x.label&&<p className="text-xs font-bold uppercase tracking-wider text-mute mb-2 mt-4 first:mt-0">{x.label}</p>}
   <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">{x.clubs.map(c=>{const on=!!sel&&sel.id===c.id;return <button type="button" key={c.id} aria-pressed={on} onClick={()=>pick(c)} className={`relative flex flex-col items-center gap-1.5 rounded-2xl border p-3 transition active:scale-95 ${on?'border-lime bg-white/5':'border-line bg-card hover:border-white/30'}`}>{on&&<Tick/>}<Crest k={c.id} s={40}/><span className="text-[13px] font-semibold text-center leading-tight line-clamp-2">{c.name}</span></button>})}</div></div>)}
   {shown<total&&<button type="button" onClick={()=>setLim({k:vk,n:n+PAGE})} className="mt-4 w-full rounded-xl border border-line bg-card py-3 text-sm font-bold transition hover:border-white/30 active:scale-[.99]">Show {Math.min(PAGE,total-shown)} more · {total-shown} left</button>}</>
  :<p className="text-sm text-mute text-center py-8">No clubs match “{q}”.</p>}</div>}

export function LeaguePicker({value,onChange}){
 const tog=l=>onChange(value.includes(l)?value.filter(x=>x!==l):[...value,l]);
 return <div className="grid sm:grid-cols-2 gap-3">{LEAGUES_LIST.map(l=>{const on=value.includes(l);return <button type="button" key={l} onClick={()=>tog(l)} className={`relative flex items-center gap-3 rounded-2xl border p-4 text-left transition active:scale-[.98] ${on?'border-lime bg-white/5':'border-line bg-card hover:border-white/30'}`}><LeagueBadge lg={l} s={30}/><span className="text-sm font-semibold flex-1">{l}</span>{on&&<span className="w-5 h-5 rounded-full bg-lime text-ink grid place-items-center"><I n="check" s={12}/></span>}</button>})}</div>}

export function CountryPicker({value,onChange}){
 const [q,setQ]=useState('');const list=COUNTRIES.filter(c=>c[1].toLowerCase().includes(q.trim().toLowerCase()));
 return <div><Search v={q} set={setQ} ph="Search countries…"/>
  <div className="max-h-72 overflow-y-auto rounded-2xl border border-line bg-card divide-y divide-line">{list.length?list.map(([cc,n])=><button type="button" key={cc} onClick={()=>onChange(cc)} className={`w-full flex items-center gap-3 px-4 py-3 text-sm text-left transition hover:bg-white/5 ${value===cc?'bg-white/[0.07]':''}`}><span className="text-lg">{flag(cc)}</span><span className="flex-1 font-semibold">{n}</span>{value===cc&&<span className="text-lime"><I n="check" s={16}/></span>}</button>):<p className="p-6 text-sm text-mute text-center">No countries match “{q}”.</p>}</div></div>}
