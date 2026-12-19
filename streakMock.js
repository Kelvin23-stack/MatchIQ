// MOCK STREAK SOURCE. This is the only file that knows today's streak data is fake. It implements the small "source" contract the store uses:
//
//   source.id          string
//   source.persistent  false here: data lives in THIS browser only (localStorage). It is not stored in an account and not synced across devices.
//   source.load(userId, today)  -> data  (or a Promise of data)
//   source.save(userId, data)   -> void  (or a Promise)
//   source.reset(userId)        -> void   (mock/demo only)
//
// To connect a real backend later, write another object with the same members (load = select the user's activity rows, save = upsert today's
// row) and call setStreakSource(thatObject) from streakStore.js. No component, rule or screen has to change.
import {ME,WEEKS,RECENT} from './compData'
import {addDays} from './streakLogic'

const key=uid=>`matchiq.streak.mock.v1:${uid||'anon'}`;

// First-run data comes from the app's existing mock profile (ME.streak, ME.longest, WEEKS, RECENT), so the numbers match the rest of the app.
// `ME.streak` consecutive days are laid down ending YESTERDAY, so the user still has today's activity to complete.
function seed(today){
 const n=Math.max(0,ME.streak|0);
 return{v:1,activeDates:Array.from({length:n},(_,i)=>addDays(today,-(n-i))),longestEver:Math.max(ME.longest|0,n),history:{weeks:WEEKS,recent:RECENT}}}

const valid=d=>d&&d.v===1&&Array.isArray(d.activeDates)&&typeof d.longestEver==='number';

export const mockStreakSource={
 id:'mock',persistent:false,
 load(uid,today){try{const d=JSON.parse(localStorage.getItem(key(uid)));if(valid(d))return d}catch(e){}return seed(today)},
 save(uid,data){try{localStorage.setItem(key(uid),JSON.stringify(data))}catch(e){}},
 reset(uid){try{localStorage.removeItem(key(uid))}catch(e){}},
 // Demo/test helper: build a state with a given current streak ending yesterday and a given best run.
 build(today,{current=0,longest=0}={}){const n=Math.max(0,current|0);return{v:1,activeDates:Array.from({length:n},(_,i)=>addDays(today,-(n-i))),longestEver:Math.max(longest|0,n),history:{weeks:WEEKS,recent:RECENT}}}
};
