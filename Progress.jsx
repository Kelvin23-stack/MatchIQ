import React,{useState} from 'react'
import {ME,levelInfo,SCORING,XP_RULES} from './compData'
import {I} from './Icon'
import {StreakExperience} from './StreakExperience'

export function XpCard(){const L=levelInfo(ME.xp);return <div className="rounded-2xl bg-card border border-line p-5">
 <div className="flex items-center gap-4"><div className="w-20 h-20 rounded-full grid place-items-center shrink-0" style={{background:`conic-gradient(#5AA9FF ${L.pct}%,rgb(var(--line)) 0)`}}><div className="w-[68px] h-[68px] rounded-full bg-card grid place-items-center text-center"><div><p className="text-[10px] text-mute leading-none">LEVEL</p><p className="text-2xl font-extrabold leading-tight">{L.level}</p></div></div></div>
  <div><p className="font-bold text-lg">{L.title}</p><p className="text-xs text-mute">{L.need} XP to level {L.level+1}</p></div></div>
 <div className="h-2 rounded-full bg-bg2 mt-4 overflow-hidden"><div className="h-full rounded-full bg-sky" style={{width:L.pct+'%'}}/></div>
 <div className="flex justify-between text-[11px] text-mute mt-1.5"><span>{L.cur.toLocaleString()} XP</span><span>{L.nxt.toLocaleString()} XP</span></div>
 <div className="grid grid-cols-2 gap-3 mt-4"><div className="rounded-xl bg-bg2 border border-line p-3"><p className="text-[11px] text-mute flex items-center gap-1.5"><I n="trophy" s={12} c="text-gold"/>Points</p><p className="text-xl font-extrabold mt-1">{ME.points.toLocaleString()}</p></div><div className="rounded-xl bg-bg2 border border-line p-3"><p className="text-[11px] text-mute flex items-center gap-1.5"><I n="bolt" s={12} c="text-sky"/>XP</p><p className="text-xl font-extrabold mt-1">{ME.xp.toLocaleString()}</p></div></div>
 <p className="text-[11px] text-mute mt-3">Points decide your rank. XP decides your level.</p></div>}

export function PointsXp(){return <div className="grid lg:grid-cols-5 gap-4">
 <div className="lg:col-span-2 space-y-4">
  <div className="rounded-2xl bg-card border border-line p-5"><p className="font-bold flex items-center gap-2"><span className="text-gold"><I n="trophy" s={16}/></span>Competitive points</p><p className="text-xs text-mute mt-1">Used for every leaderboard.</p>
   <div className="mt-3 divide-y divide-line">{SCORING.map(r=><div key={r[0]} className="py-2.5 flex justify-between gap-3"><div><p className="text-sm font-semibold">{r[0]}</p><p className="text-[11px] text-mute">{r[2]}</p></div><span className="text-sm font-extrabold whitespace-nowrap text-gold">{r[1]}</span></div>)}</div></div>
  <div className="rounded-2xl bg-card border border-line p-5"><p className="font-bold flex items-center gap-2"><span className="text-sky"><I n="bolt" s={16}/></span>Experience (XP)</p><p className="text-xs text-mute mt-1">Used for levels and progression.</p>
   <div className="mt-3 divide-y divide-line">{XP_RULES.map(r=><div key={r[0]} className="py-2.5 flex justify-between text-sm"><span className="font-semibold">{r[0]}</span><span className="font-extrabold text-sky">{r[1]}</span></div>)}</div></div></div>
 <div className="lg:col-span-3 rounded-2xl bg-card border border-line p-5"><p className="font-bold">Recent point transactions</p><div className="mt-4 rounded-xl border border-dashed border-line p-8 text-center text-sm text-mute"><I n="clock" s={24} c="mx-auto mb-2"/>No settled predictions yet.<p className="text-xs mt-1">Points and XP are awarded when finished matches are scored. That arrives in Phase 2.</p></div></div></div>}

// The streak UI now lives in StreakExperience.jsx (data layer: streakLogic / streakMock / streakStore). Kept as an export so Competition keeps working.
export const Streaks=()=><StreakExperience/>
