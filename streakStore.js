// STREAK STATE. A tiny external store (no Provider, no extra dependency) that sits between the data source and the screens:
//   source (streakMock.js, later a real backend)  ->  rules (streakLogic.js)  ->  this store  ->  useStreak()  ->  components
// Components only ever call useStreak() and the few actions below.
import {useSyncExternalStore,useMemo} from 'react'
import {mockStreakSource} from './streakMock'
import {isoDay,summarise,completeDay} from './streakLogic'

let source=mockStreakSource,uid=null;
let S={status:'loading',data:null,celebration:null,error:null},req=0;   // req: only the newest load may write state (a slow, older response must not overwrite a newer one)
const subs=new Set(),emit=patch=>{S={...S,...patch};subs.forEach(f=>f())},subscribe=f=>{subs.add(f);return()=>subs.delete(f)},snap=()=>S;
const persist=data=>{try{const r=source.save(uid,data);if(r&&r.catch)r.catch(e=>emit({error:String(e&&e.message||e)}))}catch(e){emit({error:String(e&&e.message||e)})}};

/** Swap the data source (e.g. a Supabase-backed one). Reloads immediately. */
export function setStreakSource(next){source=next;initStreak(uid)}
export const getStreakSource=()=>source;

/** (Re)load the streak for a user. Works with a synchronous source (mock: no loading flash) and an async one (a Promise). */
export function initStreak(userId){
 uid=userId||null;const today=isoDay(),mine=++req;let r;
 try{r=source.load(uid,today)}catch(e){emit({status:'error',error:String(e&&e.message||e)});return}
 if(r&&typeof r.then==='function'){emit({status:'loading',celebration:null});r.then(d=>{if(mine===req)emit({status:'ready',data:d,error:null})},e=>{if(mine===req)emit({status:'error',error:String(e&&e.message||e)})})}
 else emit({status:'ready',data:r,celebration:null,error:null})}

/** Today's activity is done (called when the user saves a prediction). Safe to call repeatedly: only the first call per day counts and celebrates. */
export function completeToday(){
 if(S.status!=='ready'||!S.data)return null;
 const res=completeDay(S.data,isoDay());if(!res.changed)return null;
 persist(res.data);emit({data:res.data,celebration:{current:res.current,milestone:res.milestone,at:Date.now()}});return res}
export const dismissCelebration=()=>emit({celebration:null});

// Demo helpers: only meaningful for the mock source (a real backend would not expose them). Used by the demo panel and the tests.
export function demoSet(opts){if(!source.build)return;const d=source.build(isoDay(),opts);persist(d);emit({status:'ready',data:d,celebration:null})}
export function demoReset(){if(!source.reset)return;source.reset(uid);initStreak(uid)}

/** The one hook screens use. Returns derived, presentation-ready values plus the actions. */
export function useStreak(){
 const s=useSyncExternalStore(subscribe,snap),today=isoDay();
 return useMemo(()=>({status:s.status,loading:s.status==='loading',error:s.error,celebration:s.celebration,source:{id:source.id,persistent:!!source.persistent},
  ...(s.data?summarise(s.data,today):{current:0,longest:0,todayDone:false,week:[],next:null,achievements:[],history:{weeks:[],recent:[]}}),
  completeToday,dismissCelebration,demoSet,demoReset}),[s,today])}
