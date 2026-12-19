import React from 'react'
import {I} from './Icon'

// Day selector: previous / next arrows around a strip of days centred on the selected one (5 on phones, 7 from `sm` up). The selected day gets the lime
// ring; today carries a small lime dot. Pure presentation: it only reports the ISO day the user picked, so any screen can reuse it.
const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const at=(s,n)=>{const d=new Date(s+'T12:00:00');d.setDate(d.getDate()+n);return d};

export function DateStrip({value,today,onChange,onStep}){
 const days=[-3,-2,-1,0,1,2,3].map(n=>{const d=at(value,n),k=iso(d);return{n,k,wd:d.toLocaleDateString([], {weekday:'short'}),num:d.getDate(),long:d.toLocaleDateString([], {weekday:'long',day:'numeric',month:'long'}),sel:n===0,today:k===today}});
 const arrow=(dir,label)=><button type="button" onClick={()=>onStep(dir)} aria-label={label} className="shrink-0 w-9 h-14 rounded-xl grid place-items-center text-mute hover:text-white hover:bg-white/5 transition active:scale-90"><I n={dir<0?'back':'right'} s={18}/></button>;
 return <div className="flex items-center gap-1">{arrow(-1,'Previous day')}
  <div role="group" aria-label="Choose a day" className="flex-1 min-w-0 grid grid-cols-5 sm:grid-cols-7 gap-1">{days.map(d=>
   <button key={d.k} type="button" aria-pressed={d.sel} aria-label={d.long+(d.today?' (today)':'')} onClick={()=>onChange(d.k)} className={`${Math.abs(d.n)===3?'hidden sm:flex':'flex'} flex-col items-center justify-center gap-0.5 h-14 rounded-2xl border transition active:scale-95 ${d.sel?'border-brand bg-brand/12 text-white shadow-[0_0_0_3px_rgb(var(--brand)/.10)]':'border-transparent text-mute hover:text-white hover:bg-white/5'}`}>
    <span className="text-[11px] font-semibold leading-none">{d.wd}</span>
    <span className={`text-base font-extrabold leading-none num ${d.sel?'text-white':''}`}>{d.num}</span>
    <span aria-hidden="true" className={`w-1 h-1 rounded-full ${d.today?'bg-brand':'bg-transparent'}`}/></button>)}</div>
  {arrow(1,'Next day')}</div>}
