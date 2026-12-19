import React,{useState,useEffect,useMemo,useRef} from 'react'
import {motion} from 'framer-motion'
import {T} from './data'
import {Ctx} from './context'
import {useStored} from './hooks'
import {snap,rehydrate} from './liveMatch'
import {AuthProvider,useAuth,saveReturn,peekReturn} from './AuthContext'
import {initStreak,completeToday} from './streakStore'
import {StreakCelebrationHost} from './StreakCelebration'
import {SocialProvider} from './SocialContext'
import {Landing} from './Landing'
import {Shell,TABS} from './Dashboard'
import {SignUp,Login,Forgot,Reset} from './Auth'
import {Onboarding} from './Onboarding'
import {Toasts} from './Overlays'
import {PredictionModal} from './PredictionModal'
import {ShareModal} from './ShareModal'
import {UserModal} from './UserModal'

const KEY='matchiq.predictions'
// Predictions are keyed by real match id and carry a snapshot of the match (.m). Entries without one are leftovers from the old demo dataset and are dropped.
const load=()=>{try{const o=JSON.parse(localStorage.getItem(KEY))||{},r={};Object.entries(o).forEach(([k,v])=>{if(v&&v.m){rehydrate(v.m);r[k]=v}});return r}catch(e){return {}}}
const SHELL=TABS.map(t=>t[0]),AUTH=['signup','login','forgot','reset'],VALID=[...SHELL,...AUTH,'landing','onboarding','lplayer','lmatch'],
// Open to everyone, no account needed. Everything else in the shell needs an account (it uses the saved profile, messages, predictions, ...).
PUBLIC=['overview','matches','players','lmatch','lplayer'],HOME='matches',tabOf=r=>{const b=r.split('/')[0];return b==='lplayer'?'players':b==='lmatch'?'matches':b};

function Router({view}){
 const {user}=useAuth();let r=view;
 const base=view.split('/')[0];
 if(!user){if(view==='onboarding'||(SHELL.includes(base)&&!PUBLIC.includes(base)))r='login'}
 else if(!user.onboarded){if(view!=='landing')r='onboarding'}
 else if(AUTH.includes(view)||view==='onboarding')r=peekReturn()||HOME;
 useEffect(()=>{if(r!==view){if(!user&&r==='login'&&view!=='onboarding')saveReturn(view);location.replace('#'+r)}},[r,view]);
 const grp=r==='landing'?'l':AUTH.includes(r)?'a'+r:r==='onboarding'?'o':'d';
 const C={signup:SignUp,login:Login,forgot:Forgot,reset:Reset}[r];
 return <motion.div key={grp} initial={{opacity:0}} animate={{opacity:1}} transition={{duration:.3}}>{r==='landing'?<Landing/>:C?<C/>:r==='onboarding'?<Onboarding/>:<Shell tab={tabOf(r)} route={r}/>}</motion.div>}

function UserSync({r}){const {user}=useAuth();r.current=user;const id=user?user.id:null;useEffect(()=>{initStreak(id)},[id]);return null}

export default function App(){
 const get=()=>{const h=location.hash.slice(1);return VALID.includes(h.split('/')[0])?h:HOME};
 const[view,setView]=useState(get),[store,setStore]=useState(load),[points]=useState(2450),[modal,setModal]=useState(null),[toasts,setToasts]=useState([]),[theme,setTheme]=useStored('matchiq.theme','dark'),[favs,setFavs]=useStored('matchiq.favourites',{});
 useMemo(()=>{Object.values(favs).forEach(rehydrate)},[favs]);   // team names/logos must be registered before any child renders a favourite
 useEffect(()=>{const f=()=>{setView(get());window.scrollTo(0,0)};addEventListener('hashchange',f);return()=>removeEventListener('hashchange',f)},[]);
 useEffect(()=>{try{localStorage.setItem(KEY,JSON.stringify(store))}catch(e){}},[store]);
 useEffect(()=>{const k=e=>{if(e.key==='Escape')setModal(null)};addEventListener('keydown',k);return()=>removeEventListener('keydown',k)},[]);
 useEffect(()=>{const mq=matchMedia('(prefers-color-scheme: light)');const apply=()=>{document.documentElement.dataset.theme=theme==='system'?(mq.matches?'light':'dark'):theme};apply();mq.addEventListener('change',apply);return()=>mq.removeEventListener('change',apply)},[theme]);
 const uref=useRef(null);   // current user, kept by <UserSync/> so context helpers can check it
 const nav=v=>{location.hash=v;setView(VALID.includes(v.split('/')[0])?v:HOME)};
 const toast=m=>{const id=Date.now()+Math.random();setToasts(t=>[...t,{id,m}]);setTimeout(()=>setToasts(t=>t.filter(x=>x.id!==id)),3200)};
 // Predicting needs an account. A guest is sent to Log in and returns to this page afterwards.
 const openPick=m=>{if(m&&!uref.current){toast('Log in to make a prediction');saveReturn(location.hash.slice(1)||HOME);location.hash='login';return}setModal(m)};
 const setDetail=m=>{if(m)nav('lmatch/'+m.id+'/overview')};
 // Saving a prediction is the daily streak activity. completeToday() only counts (and celebrates) the first one each day.
 const save=(m,p,edit)=>{setStore(s=>({...s,[m.id]:{...p,at:Date.now(),m:snap(m)}}));toast(`${edit?'Prediction updated':'Prediction locked'}: ${T[m.h][0]} vs ${T[m.a][0]}`);if(!edit&&uref.current)completeToday()};   // only a NEW prediction counts; editing an old one must not be a way to keep a streak alive
 const toggleFav=m=>{const on=!!favs[m.id];setFavs(f=>{const n={...f};if(n[m.id])delete n[m.id];else n[m.id]=snap(m);return n});toast(`${on?'Removed from favourites':'Added to favourites'}: ${T[m.h][0]} vs ${T[m.a][0]}`)};
 const preds=Object.fromEntries(Object.keys(store).map(k=>[k,store[k].result||'X']));
 return <Ctx.Provider value={{nav,toast,preds,points,store,save,modal,setModal,openPick,detail:null,setDetail,favs,toggleFav,toasts,theme,setTheme}}><AuthProvider><UserSync r={uref}/><SocialProvider>
  <Router view={view}/><PredictionModal/><ShareModal/><UserModal/><Toasts/><StreakCelebrationHost/></SocialProvider></AuthProvider></Ctx.Provider>}
