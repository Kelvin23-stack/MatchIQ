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
// Layout: competition band, team names, form rings with the head-to-head tally between them, mirrored "Last 5 Matches", then previous meetings.
// The last-five requests use the same cache keys as the Form tab, so visiting both costs nothing extra.
const pctOf=f=>f&&f.rows.length?Math.round(f.rows.reduce((t,x)=>t+(x.result==='W'?3:x.result==='D'?1:0),0)/(3*f.rows.length)*100):null;   // points won / points available
function Ring({pct}){
 const r=34,c=2*Math.PI*r,col=pct==null?'#7A857E':pct>=60?'#A3FF12':pct>=30?'#F5C451':'#FF5A5F';
 return <div className="relative w-24 h-24 shrink-0" role="img" aria-label={pct==null?'Form unavailable':`Form ${pct} percent`}>
  <svg viewBox="0 0 80 80" className="w-full h-full -rotate-90" aria-hidden="true"><circle cx="40" cy="40" r={r} fill="none" strokeWidth="5" stroke="currentColor" className="text-line"/>{pct>0&&<circle cx="40" cy="40" r={r} fill="none" stroke={col} strokeWidth="5" strokeLinecap="round" strokeDasharray={`${c*pct/100} ${c}`}/>}</svg>
  <div className="absolute inset-0 grid place-items-center text-center"><div><p className="text-xl font-extrabold leading-none tabular-nums" style={{color:col}}>{pct==null?'–':pct+'%'}</p><p className="text-[10px] tracking-widest text-mute mt-1">FORM</p></div></div></div>}
const Band=({children,lime})=><div className={`truncate text-center text-[11px] sm:text-xs font-bold uppercase tracking-wider py-1.5 px-3 rounded-lg ${lime?'bg-lime text-ink':'bg-bg2 text-mute'}`}>{children}</div>;
function Last5Side({team,r,ok,right}){
 const f=useMemo(()=>r.data?normForm(r.data,team.id):null,[r.data,team.id]);
 let body;
 if(!ok)body=<p className="text-xs text-mute">Team id unavailable.</p>;
 else if(r.loading&&!r.data)body=<p className="text-xs text-mute">Loading…</p>;
 else if(r.error&&!r.data)body=<p className="text-xs text-mute">{isSoft(r.error)?'No completed matches.':'Could not load. '}{!isSoft(r.error)&&<button onClick={r.reload} className="text-sky font-semibold hover:underline">Retry</button>}</p>;
 else if(!f||!f.rows.length)body=<p className="text-xs text-mute">No completed matches.</p>;
 else body=<div className="space-y-2">{f.rows.map(x=><div key={x.id} className={`flex items-center gap-2 h-9 min-w-0 ${right?'flex-row-reverse text-right':''}`}>
   <span title={WORD[x.result]} className={`w-7 h-7 shrink-0 rounded-md grid place-items-center font-extrabold text-xs ${CHIP[x.result]}`}>{x.result}</span>
   <span className="text-[11px] text-mute w-3 text-center shrink-0" title={x.venue==='H'?'Home':'Away'}>{x.venue==='H'?'H':'@'}</span>
   <span className="flex-1 min-w-0 text-sm font-semibold truncate" title={`${x.opponent.name} · ${fmtDate(x.timestamp)} · ${x.leagueName||''}`}>{x.opponent.name}</span>
   <span className="text-sm tabular-nums shrink-0">{x.gf}:{x.ga}</span></div>)}</div>;
 return <div className="min-w-0">{body}</div>}

export function H2HSection({fx}){
 const ok=validId(fx.home.id)&&validId(fx.away.id)&&String(fx.home.id)!==String(fx.away.id);
 // Highlightly ignores the order of the two ids; sorting them makes A-vs-B and B-vs-A share one cache entry.
 const [a,b]=ok?[Number(fx.home.id),Number(fx.away.id)].sort((x,y)=>x-y):[];
 const r=useApi('h2h',{teamOne:a,teamTwo:b},{enabled:ok,ttl:21600000});
 const hOk=validId(fx.home.id),aOk=validId(fx.away.id);
 const rh=useApi('lastFive',{team:fx.home.id},{enabled:hOk,ttl:1800000}),ra=useApi('lastFive',{team:fx.away.id},{enabled:aOk,ttl:1800000});
 const d=useMemo(()=>r.data?normH2H(r.data,fx.home.id,fx.away.id):null,[r.data,fx.home.id,fx.away.id]);
 const fh=useMemo(()=>rh.data?normForm(rh.data,fx.home.id):null,[rh.data,fx.home.id]),fa=useMemo(()=>ra.data?normForm(ra.data,fx.away.id):null,[ra.data,fx.away.id]);
 const S=d&&d.meetings.length?d.summary:null,n=S?S.played:0,pl=(v,w)=>v===1?w:w+'s';
 let notice=null;
 if(!ok)notice=<Empty icon="info" title="Head-to-head unavailable" body="The provider did not return valid team ids for this match."/>;
 else if(r.loading&&!r.data)notice=<Skeleton label="Loading head-to-head…"/>;
 else if(r.error&&!r.data)notice=isSoft(r.error)?<Empty icon="clock" title="No head-to-head history" body="The provider has no previous meetings for these two teams."/>:<ErrorBox e={r.error} retry={r.reload}/>;
 else if(!S)notice=<Empty icon="clock" title="No completed meetings found" body={d&&d.received?'The provider returned matches, but none were completed meetings between these two teams with a readable score.':'The provider has no previous meetings for these two teams.'}/>;
 const banner=merge(r,rh,ra);
 const mid=[[S&&S.homeWins,C.win,S&&pl(S.homeWins,'win')],[S&&S.draws,C.draw,S&&pl(S.draws,'draw')],[S&&S.awayWins,C.away,S&&pl(S.awayWins,'win')]];
 return <div>
  {banner&&<DataBanner s={banner}/>}
  <div className="rounded-2xl border border-line bg-card p-4 sm:p-5">
   <Band lime>{[fx.leagueName,fx.round].filter(Boolean).join(' · ')||'Head to head'}</Band>
   <div className="flex items-center justify-between gap-3 mt-4 pb-3 border-b border-line text-sm font-bold"><span className="flex items-center gap-2 min-w-0"><TeamLogo t={fx.home} s={24}/><span className="truncate">{fx.home.name}</span></span><span className="flex items-center gap-2 min-w-0 flex-row-reverse text-right"><TeamLogo t={fx.away} s={24}/><span className="truncate">{fx.away.name}</span></span></div>
   <div className="flex items-center justify-between gap-2 mt-5">
    <Ring pct={pctOf(fh)}/>
    <div className="flex-1 min-w-0 text-center"><p className="text-[10px] tracking-widest text-mute mb-2">HEAD TO HEAD</p>
     <div className="grid grid-cols-3 gap-1">{mid.map(([v,c,l],i)=><div key={i}><p className="text-2xl font-extrabold tabular-nums leading-none" style={{color:c}}>{S?v:'–'}</p><p className="text-[10px] text-mute mt-1">{S?l:''}</p></div>)}</div>
     {S&&<div role="img" aria-label={`${fx.home.name} ${S.homeWins} wins, ${S.draws} draws, ${fx.away.name} ${S.awayWins} wins`} className="flex h-1.5 gap-0.5 rounded-full overflow-hidden mt-3">{[[S.homeWins,C.win],[S.draws,C.draw],[S.awayWins,C.away]].map(([v,c],i)=>v>0&&<div key={i} style={{width:v/n*100+'%',background:c}}/>)}</div>}
     {S&&<p className="text-[11px] text-mute mt-2 tabular-nums">Goals {S.homeGoals} – {S.awayGoals} · {n>=10?'last 10 meetings':`${n} meeting${n===1?'':'s'}`}</p>}</div>
    <Ring pct={pctOf(fa)}/></div>
   <div className="mt-6"><Band>Last 5 matches</Band>
    <div className="grid grid-cols-2 gap-x-4 mt-3"><Last5Side team={fx.home} r={rh} ok={hOk}/><Last5Side team={fx.away} r={ra} ok={aOk} right/></div>
    <p className="text-[10px] text-mute mt-3">Form = points won from these matches. Scores show each team's goals first; H = home, @ = away.</p></div></div>
  <div className="mt-4">{notice?notice:<>
   <Band>Previous meetings</Band>
   <div className="rounded-2xl border border-line bg-card divide-y divide-line mt-3">{d.meetings.map(m=><div key={m.id} className="px-4 py-3">
    <div className="flex items-center justify-between gap-3 text-[11px] text-mute"><span className="flex items-center gap-1.5 min-w-0">{m.leagueLogo&&<img src={m.leagueLogo} alt="" referrerPolicy="no-referrer" loading="lazy" className="w-4 h-4 object-contain shrink-0"/>}<span className="truncate">{m.leagueName||'Competition'}{m.round?` · ${m.round}`:''}</span></span><span className="shrink-0 flex items-center gap-2">{String(m.id)===String(fx.id)&&<span className="font-bold text-sky">This match</span>}{fmtDate(m.timestamp)}</span></div>
    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 mt-2 text-sm">
     <span className="flex items-center justify-end gap-2 min-w-0"><span className="truncate font-semibold text-right">{m.home.name}</span><TeamLogo t={m.home} s={24}/></span>
     <span className="text-center min-w-[3.5rem]"><b className="font-extrabold tabular-nums">{m.goals.home}–{m.goals.away}</b>{m.penalties&&<span className="block text-[10px] text-mute tabular-nums">pens {m.penalties[0]}–{m.penalties[1]}</span>}</span>
     <span className="flex items-center gap-2 min-w-0"><TeamLogo t={m.away} s={24}/><span className="truncate font-semibold">{m.away.name}</span></span></div></div>)}</div>
   {d.excluded>0&&<p className="text-[11px] text-mute mt-3">{d.excluded} returned match{d.excluded===1?'':'es'} left out (not completed, no readable score, or not between these two teams). Nothing is counted as 0–0.</p>}
   <p className="text-[11px] text-mute mt-3">Scores are the full-time result (before any penalty shoot-out, which counts as a draw). Wins are counted per team, whichever side hosted the match.</p></>}</div></div>}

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
