import React,{useMemo,useRef,useState,useEffect,useCallback} from 'react'
import {useApi} from './footballApi'
import {normH2H,normForm,normStandings} from './liveData'
import {TeamLogo,Skeleton,ErrorBox,DataBanner} from './LiveBits'
import {StandingsView} from './LiveMatches'
import {Empty} from './PlayerBits'

// Match details sections that need their own Highlightly data: H2H (/head-2-head), Form (/last-five-games) and Standings (/standings).
// Each section is mounted only while its tab is open, so nothing here is requested until the user opens it.
// The browser data layer (footballApi.js) caches and de-duplicates every request; the server proxy adds its own cache (api/football.js).

const validId=v=>/^\d+$/.test(String(v??''));
// A 404 / 400 from the provider means "nothing there for this query": an empty state, not a failure.
const isSoft=e=>!!e&&(e.code==='not_found'||e.code==='bad_request');
const fmtDate=ts=>ts?new Date(ts*1000).toLocaleDateString([], {day:'numeric',month:'short',year:'numeric'}):'Date unknown';
// One DataBanner for several requests (e.g. home + away form): oldest update time, stale if any is stale, refresh reloads all.
const merge=(...rs)=>{const ok=rs.filter(r=>r.updatedAt);if(!ok.length)return null;const bad=rs.find(r=>r.error&&r.stale);
 return{updatedAt:Math.min(...ok.map(r=>r.updatedAt)),fromCache:ok.every(r=>r.fromCache),stale:rs.some(r=>r.stale),error:bad?bad.error:null,meta:ok[ok.length-1].meta,reload:()=>rs.forEach(r=>r.reload())}};
const C={win:'#34D399',draw:'#F5C451',away:'#5AA9FF'};

// ---- navigation ------------------------------------------------------------------------------------------------------------------------
// Same underline tab style the match page already used. Adds: horizontal scrolling with edge fades on narrow screens, the active tab
// scrolled into view (also on deep links), and arrow-key / Home / End navigation.
export function MatchTabBar({tabs,value,onChange}){
 const ref=useRef(null),[edge,setEdge]=useState({l:false,r:false});
 const measure=useCallback(()=>{const el=ref.current;if(!el)return;setEdge({l:el.scrollLeft>4,r:el.scrollLeft+el.clientWidth<el.scrollWidth-4})},[]);
 useEffect(()=>{const el=ref.current;if(!el)return;measure();el.addEventListener('scroll',measure,{passive:true});addEventListener('resize',measure);return()=>{el.removeEventListener('scroll',measure);removeEventListener('resize',measure)}},[measure]);
 // Scrolls only the tab strip (never the page), so a deep link does not jump the page down.
 useEffect(()=>{const el=ref.current,b=el&&el.querySelector('[aria-selected="true"]');if(!b)return;const left=b.offsetLeft-(el.clientWidth-b.offsetWidth)/2;
  if(typeof el.scrollTo==='function')el.scrollTo({left:Math.max(0,left),behavior:'smooth'});else el.scrollLeft=Math.max(0,left)},[value]);
 const key=e=>{const i=tabs.findIndex(t=>t[0]===value);let j=i;
  if(e.key==='ArrowRight')j=(i+1)%tabs.length;else if(e.key==='ArrowLeft')j=(i-1+tabs.length)%tabs.length;else if(e.key==='Home')j=0;else if(e.key==='End')j=tabs.length-1;else return;
  e.preventDefault();onChange(tabs[j][0]);const btns=ref.current&&ref.current.querySelectorAll('[role="tab"]');if(btns&&btns[j])btns[j].focus()};
 const fade='pointer-events-none absolute inset-y-0 w-10 from-bg to-transparent transition-opacity duration-200 ';
 return <div className="relative mt-6 mb-6 border-b border-line">
  <div ref={ref} role="tablist" aria-label="Match sections" onKeyDown={key} className="relative flex gap-0.5 overflow-x-auto no-scrollbar scroll-smooth">{tabs.map(([k,l])=>{const on=value===k;
   return <button key={k} role="tab" id={`mtab-${k}`} aria-selected={on} aria-controls="mpanel" tabIndex={on?0:-1} onClick={()=>onChange(k)} className={`whitespace-nowrap shrink-0 px-3.5 sm:px-4 py-3 text-sm font-semibold border-b-[3px] -mb-px rounded-t-xl transition-colors duration-200 outline-none focus-visible:ring-2 focus-visible:ring-lime/60 ${on?'border-lime text-white bg-white/[.04]':'border-transparent text-mute hover:text-white hover:bg-white/[.03]'}`}>{l}</button>})}</div>
  <span aria-hidden="true" className={fade+'left-0 bg-gradient-to-r '+(edge.l?'opacity-100':'opacity-0')}/>
  <span aria-hidden="true" className={fade+'right-0 bg-gradient-to-l '+(edge.r?'opacity-100':'opacity-0')}/></div>}

// ---- H2H ----------------------------------------------------------------------------------------------------------------------------------
export function H2HSection({fx}){
 const ok=validId(fx.home.id)&&validId(fx.away.id)&&String(fx.home.id)!==String(fx.away.id);
 // Highlightly ignores the order of the two ids; sorting them makes A-vs-B and B-vs-A share one cache entry.
 const [a,b]=ok?[Number(fx.home.id),Number(fx.away.id)].sort((x,y)=>x-y):[];
 const r=useApi('h2h',{teamOne:a,teamTwo:b},{enabled:ok,ttl:21600000});
 const d=useMemo(()=>r.data?normH2H(r.data,fx.home.id,fx.away.id):null,[r.data,fx.home.id,fx.away.id]);
 if(!ok)return <Empty icon="info" title="Head-to-head unavailable" body="The provider did not return valid team ids for this match."/>;
 if(r.loading&&!r.data)return <Skeleton label="Loading head-to-head…"/>;
 if(r.error&&!r.data)return isSoft(r.error)?<Empty icon="clock" title="No head-to-head history" body="The provider has no previous meetings for these two teams."/>:<ErrorBox e={r.error} retry={r.reload}/>;
 if(!d||!d.meetings.length)return <><DataBanner s={r}/><Empty icon="clock" title="No completed meetings found" body={d&&d.received?'The provider returned matches, but none were completed meetings between these two teams with a readable score.':'The provider has no previous meetings for these two teams.'}/></>;
 const S=d.summary,n=S.played;
 const pl=(v,w)=>v===1?w:w+'s',cols=[[fx.home,S.homeWins,pl(S.homeWins,'win'),C.win],[null,S.draws,pl(S.draws,'draw'),C.draw],[fx.away,S.awayWins,pl(S.awayWins,'win'),C.away]];
 return <div>
  <DataBanner s={r}/>
  <div className="rounded-2xl border border-line bg-card p-5">
   <div className="flex flex-wrap items-center justify-between gap-2 mb-5"><p className="font-bold">Head-to-head</p><span className="text-xs text-mute">{n>=10?'Last 10 meetings (the most the provider returns)':`${n} meeting${n===1?'':'s'} available`}</span></div>
   <div className="grid grid-cols-3 gap-2 text-center">{cols.map(([t,v,l,c],i)=><div key={i} className="min-w-0 flex flex-col items-center gap-1.5">
    {t?<TeamLogo t={t} s={40}/>:<span className="w-10 h-10 rounded-full border border-line bg-bg2 grid place-items-center text-mute font-extrabold">=</span>}
    <p className="text-xs font-semibold text-mute truncate max-w-full">{t?t.name:'Level'}</p>
    <p className="text-3xl font-extrabold tabular-nums" style={{color:c}}>{v}</p><p className="text-[11px] text-mute -mt-1">{l}</p></div>)}</div>
   <div role="img" aria-label={`${fx.home.name} ${S.homeWins} wins, ${S.draws} draws, ${fx.away.name} ${S.awayWins} wins`} className="flex h-2 gap-1 rounded-full overflow-hidden mt-5">{[[S.homeWins,C.win],[S.draws,C.draw],[S.awayWins,C.away]].map(([v,c],i)=>v>0&&<div key={i} style={{width:v/n*100+'%',background:c}}/>)}</div>
   <div className="mt-5 pt-4 border-t border-line grid grid-cols-[1fr_auto_1fr] items-center text-center"><b className="text-2xl tabular-nums">{S.homeGoals}</b><span className="text-xs text-mute px-3">Goals scored in these {n} meeting{n===1?'':'s'}</span><b className="text-2xl tabular-nums">{S.awayGoals}</b></div>
   {d.excluded>0&&<p className="text-[11px] text-mute mt-4">{d.excluded} match{d.excluded===1?'':'es'} returned by the provider {d.excluded===1?'was':'were'} left out (not completed, no readable score, or not between these two teams). Nothing is counted as 0–0.</p>}</div>
  <div className="rounded-2xl border border-line bg-card divide-y divide-line mt-4">{d.meetings.map(m=><div key={m.id} className="px-4 py-3">
   <div className="flex items-center justify-between gap-3 text-[11px] text-mute"><span className="flex items-center gap-1.5 min-w-0">{m.leagueLogo&&<img src={m.leagueLogo} alt="" referrerPolicy="no-referrer" loading="lazy" className="w-4 h-4 object-contain shrink-0"/>}<span className="truncate">{m.leagueName||'Competition'}{m.round?` · ${m.round}`:''}</span></span><span className="shrink-0 flex items-center gap-2">{String(m.id)===String(fx.id)&&<span className="font-bold text-sky">This match</span>}{fmtDate(m.timestamp)}</span></div>
   <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 mt-2 text-sm">
    <span className="flex items-center justify-end gap-2 min-w-0"><span className="truncate font-semibold text-right">{m.home.name}</span><TeamLogo t={m.home} s={24}/></span>
    <span className="text-center min-w-[3.5rem]"><b className="font-extrabold tabular-nums">{m.goals.home}–{m.goals.away}</b>{m.penalties&&<span className="block text-[10px] text-mute tabular-nums">pens {m.penalties[0]}–{m.penalties[1]}</span>}</span>
    <span className="flex items-center gap-2 min-w-0"><TeamLogo t={m.away} s={24}/><span className="truncate font-semibold">{m.away.name}</span></span></div></div>)}</div>
  <p className="text-[11px] text-mute mt-4">Scores are the full-time result (before any penalty shoot-out, which is shown separately and counts as a draw). Wins are counted per team, whichever side hosted the match.</p></div>}

// ---- Form ---------------------------------------------------------------------------------------------------------------------------------
const CHIP={W:'bg-emerald-400 text-ink',D:'bg-yellow-400 text-ink',L:'bg-red-500 text-[#fff]'};
const WORD={W:'Win',D:'Draw',L:'Loss'};

function FormBody({f}){
 const seq=[...f.rows].reverse();                             // rows are newest first; the strip reads oldest -> latest, left to right
 const slots=[...Array(5-seq.length).fill(null),...seq];      // fewer than five matches leaves the OLDER slots empty, never invented
 const tally=['W','D','L'].map(k=>[k,f.rows.filter(x=>x.result===k).length]);
 return <>
  <div role="img" aria-label={`Form, oldest to latest: ${seq.map(x=>WORD[x.result]).join(', ')}`}>
   <div className="flex items-center gap-2">{slots.map((x,i)=>x?<span key={x.id} title={`${WORD[x.result]} ${x.gf}–${x.ga} ${x.venue==='H'?'vs':'at'} ${x.opponent.name}`} className={`w-9 h-9 rounded-full grid place-items-center font-extrabold text-sm ${CHIP[x.result]}`}>{x.result}</span>:<span key={'e'+i} className="w-9 h-9 rounded-full border border-dashed border-line grid place-items-center text-mute text-xs">–</span>)}
    <span className="ml-auto text-xs text-mute tabular-nums text-right">{tally.map(([k,v])=>`${v}${k}`).join(' · ')}</span></div>
   <div className="flex justify-between text-[10px] uppercase tracking-wider text-mute mt-1.5 w-[13.25rem]"><span>Oldest</span><span>Latest</span></div></div>
  {f.rows.length<5&&<p className="text-[11px] text-mute mt-3">Only {f.rows.length} completed match{f.rows.length===1?'':'es'} available from the provider.</p>}
  <div className="divide-y divide-line mt-4 border-t border-line">{f.rows.map(x=><div key={x.id} className="flex items-center gap-3 py-3">
   <span title={WORD[x.result]} className={`w-7 h-7 shrink-0 rounded-lg grid place-items-center font-extrabold text-xs ${CHIP[x.result]}`}>{x.result}</span>
   <TeamLogo t={x.opponent} s={28}/>
   <div className="min-w-0 flex-1"><p className="text-sm font-semibold truncate"><span className="text-mute font-normal">{x.venue==='H'?'vs':'at'}</span> {x.opponent.name}</p><p className="text-[11px] text-mute truncate">{fmtDate(x.timestamp)} · {x.leagueName||'Competition'}</p></div>
   <div className="text-right shrink-0"><b className="font-extrabold tabular-nums">{x.gf}–{x.ga}</b>{x.penalties&&<span className="block text-[10px] text-mute tabular-nums">pens {x.penalties[0]}–{x.penalties[1]}</span>}</div></div>)}</div></>}

function TeamForm({team,label,r,ok}){
 const f=useMemo(()=>r.data?normForm(r.data,team.id):null,[r.data,team.id]);
 let body;
 if(!ok)body=<p className="text-sm text-mute">The provider did not return a valid team id, so form can't be loaded.</p>;
 else if(r.loading&&!r.data)body=<Skeleton label="Loading form…"/>;
 else if(r.error&&!r.data)body=isSoft(r.error)?<p className="text-sm text-mute">The provider has no completed matches for this team.</p>:<ErrorBox e={r.error} retry={r.reload}/>;
 else if(!f||!f.rows.length)body=<p className="text-sm text-mute">{f&&f.received?'The provider returned matches, but none were completed matches with a readable score.':'The provider has no completed matches for this team.'}</p>;
 else body=<FormBody f={f}/>;
 return <div className="rounded-2xl border border-line bg-card p-5 min-w-0"><div className="flex items-center gap-3 mb-4"><TeamLogo t={team} s={36}/><div className="min-w-0"><p className="font-bold truncate">{team.name}</p><p className="text-[11px] text-mute">{label} team · last 5 completed matches</p></div></div>{body}</div>}

export function FormSection({fx}){
 const hOk=validId(fx.home.id),aOk=validId(fx.away.id);
 // Two independent requests: one failing (or being slow) never blanks the other team.
 const rh=useApi('lastFive',{team:fx.home.id},{enabled:hOk,ttl:1800000}),ra=useApi('lastFive',{team:fx.away.id},{enabled:aOk,ttl:1800000});
 const banner=merge(rh,ra);
 return <div>{banner&&<DataBanner s={banner}/>}
  <div className="grid lg:grid-cols-2 gap-4"><TeamForm team={fx.home} label="Home" r={rh} ok={hOk}/><TeamForm team={fx.away} label="Away" r={ra} ok={aOk}/></div>
  <p className="text-[11px] text-mute mt-4">Each team's last five completed matches in all competitions, as returned by the provider. Scores show this team's goals first; results use the score before any penalty shoot-out.</p></div>}

// ---- Standings ------------------------------------------------------------------------------------------------------------------------
export function StandingsSection({fx}){
 // The competition and season come from THIS match, never from the Match Centre filter or the season override in Settings.
 const ok=validId(fx.leagueId)&&/^(19|20)\d{2}$/.test(String(fx.season??''));
 const r=useApi('standings',{league:fx.leagueId,season:fx.season},{enabled:ok,ttl:3600000});
 const groups=useMemo(()=>{const d=r.data;return d?normStandings(Array.isArray(d)?d[0]:d):null},[r.data]);
 const comp=fx.leagueName||'This competition';
 const none=<Empty icon="info" title="Standings not available" body={`${comp} has no league table for this season from the provider. Cups, knockout rounds and some competitions don't have conventional standings.`}/>;
 if(!ok)return <Empty icon="info" title="Standings not available" body="The provider did not return a competition and season for this match, so the right table can't be chosen."/>;
 if(r.loading&&!r.data)return <Skeleton label="Loading standings…"/>;
 if(r.error&&!r.data)return isSoft(r.error)?none:<ErrorBox e={r.error} retry={r.reload}/>;
 if(!groups||!groups.some(g=>g.rows.length))return <><DataBanner s={r}/>{none}</>;
 const teams=[fx.home,fx.away],inTable=t=>groups.some(g=>g.rows.some(x=>String(x.teamId)===String(t.id))),missing=teams.filter(t=>!inTable(t));
 return <div>
  <DataBanner s={r}/>
  <div className="flex flex-wrap items-center justify-between gap-2 mb-4"><span className="flex items-center gap-2 font-bold min-w-0">{fx.leagueLogo&&<img src={fx.leagueLogo} alt="" referrerPolicy="no-referrer" className="w-6 h-6 object-contain shrink-0"/>}<span className="truncate">{comp}</span><span className="text-xs text-mute font-medium shrink-0">Season {fx.season}</span></span><span className="flex items-center gap-1.5 text-[11px] text-mute"><span className="w-3 h-3 rounded-sm bg-lime/20 border border-lime/60"/>Teams in this match</span></div>
  {missing.length>0&&<p className="text-xs text-amber-400 mb-3">{missing.length===2?'Neither team appears in this table. That is normal for knockout rounds and cup competitions.':`${missing[0].name} does not appear in this table.`}</p>}
  <StandingsView groups={groups} highlight={teams.map(t=>t.id)}/>
  <p className="text-[11px] text-mute mt-4">Goal difference is calculated from goals scored and conceded. Missing values show as –, never as 0.</p></div>}
