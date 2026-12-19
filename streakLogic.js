// STREAK RULES. Pure functions only: no React, no storage, no network. They take plain data in and return plain data out, so the exact same code
// works with today's mock data and with a real backend later. Nothing here knows where the data came from.
//
// Data shape (what any streak source must provide):
//   { v:1, activeDates:['YYYY-MM-DD', ...],   // every local day on which the daily activity (saving a prediction) was completed
//     longestEver:number,                      // the best run ever reached, kept separately because old dates may be trimmed
//     history:{ weeks:[[label,longestRun],...], recent:[1|0,...] } }   // optional extras shown as "history"

// Milestones are rules, not user data. Whether one is unlocked is always computed from `longestEver`, never stored, so it cannot drift or be faked.
export const MILESTONES=[
 {id:'first',  days:1,   name:'First Spark',    blurb:'Complete your first day'},
 {id:'warm',   days:3,   name:'Warm-Up',        blurb:'Three days in a row'},
 {id:'week',   days:7,   name:'Week Warrior',   blurb:'A full week without missing a day'},
 {id:'fort',   days:14,  name:'Fortnight Form', blurb:'Two weeks of consistency'},
 {id:'month',  days:30,  name:'Monthly Master', blurb:'Thirty days. This is a habit now'},
 {id:'century',days:100, name:'Century Club',   blurb:'One hundred days. Legendary'}
];

const pad=n=>String(n).padStart(2,'0');
/** Local calendar day as YYYY-MM-DD (the user's own midnight, not UTC). */
export const isoDay=(d=new Date())=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const utc=s=>{const[y,m,d]=s.split('-').map(Number);return Date.UTC(y,m-1,d)};
export const diffDays=(a,b)=>Math.round((utc(b)-utc(a))/864e5);
export const addDays=(iso,n)=>{const[y,m,d]=iso.split('-').map(Number);return isoDay(new Date(y,m-1,d+n))};
const dow=iso=>{const[y,m,d]=iso.split('-').map(Number);return new Date(y,m-1,d).getDay()};   // 0 = Sunday

/** Consecutive days ending today. If today is not done yet the streak is still alive when yesterday was done (the user has until midnight). */
export function currentStreak(dates,today){
 const set=new Set(dates);let day=set.has(today)?today:set.has(addDays(today,-1))?addDays(today,-1):null;if(!day)return 0;
 let n=0;while(set.has(day)){n++;day=addDays(day,-1)}return n}

/** Longest run of consecutive days inside `dates`. */
export function longestRun(dates){
 const u=[...new Set(dates)].sort();let best=0,run=0,prev=null;
 for(const d of u){run=prev&&diffDays(prev,d)===1?run+1:1;prev=d;if(run>best)best=run}return best}

/** The Sunday-to-Saturday week that contains `today`: 7 entries, each {iso,label,name,done,isToday,future,missed}. */
export function weekDays(dates,today){
 const set=new Set(dates),start=addDays(today,-dow(today)),L='SMTWTFS',N=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
 return Array.from({length:7},(_,i)=>{const iso=addDays(start,i),done=set.has(iso);return{iso,label:L[i],name:N[i],done,isToday:iso===today,future:iso>today,missed:!done&&iso<today}})}

/** The first milestone above `reached` (null once every milestone has been passed). Pass the BEST run: the next goal is the next one not yet earned,
 *  so the goal never contradicts the achievements grid (a milestone already unlocked is never shown as the thing to aim for). */
export const nextMilestone=reached=>MILESTONES.find(m=>m.days>reached)||null;

/** Every milestone with its live state. `unlocked` comes from the best run ever; `progress` (0..1) tracks the CURRENT run towards it. */
export function achievements({current,longest}){
 const next=nextMilestone(longest);
 return MILESTONES.map(m=>({...m,unlocked:longest>=m.days,progress:Math.min(1,current/m.days),remaining:Math.max(0,m.days-current),isNext:!!next&&next.id===m.id}))}

/**
 * Record today's activity. Returns { data, changed, current, milestone }.
 *  - changed:false when today was already completed (calling it twice is harmless, which is what makes it safe to wire to an event).
 *  - milestone: the highest milestone that this completion unlocked for the FIRST time (null otherwise).
 */
export function completeDay(data,today){
 if(data.activeDates.includes(today))return{data,changed:false,current:currentStreak(data.activeDates,today),milestone:null};
 const dates=[...data.activeDates,today].sort().slice(-400),current=currentStreak(dates,today),prevBest=Math.max(data.longestEver||0,longestRun(data.activeDates)),best=Math.max(prevBest,current);
 const milestone=[...MILESTONES].reverse().find(m=>prevBest<m.days&&best>=m.days)||null;
 return{data:{...data,activeDates:dates,longestEver:best},changed:true,current,milestone}}

/** Everything a screen needs, derived in one place so components stay presentation-only. */
export function summarise(data,today){
 const dates=data.activeDates,current=currentStreak(dates,today),longest=Math.max(data.longestEver||0,longestRun(dates),current);
 return{current,longest,todayDone:dates.includes(today),week:weekDays(dates,today),next:nextMilestone(longest),achievements:achievements({current,longest}),history:data.history||{weeks:[],recent:[]}}}
