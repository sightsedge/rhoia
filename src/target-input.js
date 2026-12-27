import {lockableTarget,targetAlive} from './engagement.js';
import {enemyType} from './enemy-types.js';

// Pick in CSS pixels through the same camera projection as the health bars.
// A silhouette includes the body and its existing HP or Strain display.
// Resolve overlaps before checking eligibility so a tap on infantry never
// passes through to a less direct match.
export function pickEnemy(x,y,enemies,project,height,viewHeight){
 let best=null,score=Infinity,depth=-Infinity;
 for(const enemy of enemies){
  if(!targetAlive(enemy))continue;
  const type=enemyType(enemy);
  const head=project(enemy.x,height(enemy)??type.head,enemy.z);
  const foot=project(enemy.x,0,enemy.z);
  if(!head||!foot)continue;
  const dx=foot[0]-head[0],dy=foot[1]-head[1];
  const t=Math.max(0,Math.min(1,((x-head[0])*dx+(y-head[1])*dy)/Math.max(1,dx*dx+dy*dy)));
  const distance=Math.hypot(x-head[0]-dx*t,y-head[1]-dy*t);
  const radius=Math.max(19,Math.min(44,Math.hypot(dx,dy)*type.radius*.95+6));
  const labelHeight=enemy.v?Math.max(12,Math.min(18,viewHeight*.046))*2+4:enemy.type==='swordsman'?10:22;
  const label=y<head[1]&&y>=head[1]-labelHeight&&Math.abs(x-head[0])<=22;
  if(!label&&distance>radius)continue;
  const error=label?0:distance;
  if(error<score||error===score&&foot[1]>depth){
   best=enemy;score=error;depth=foot[1];
  }
 }
 return lockableTarget(best)?best:null;
}

const battlefield=new Set(['scene','gameplay','panZone','moveZone']);
const tapSlop=8,tapTime=300;
export function bindTargetTaps(pick,select){
 let enabled=false;
 const pending=new Map();
 const cancel=e=>pending.delete(e.pointerId);
 const reset=()=>pending.clear();
 function within(tap,e){
  return e.timeStamp-tap.time<=tapTime&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<=tapSlop;
 }
 // Observe the original contact before joystick or camera capture. Those
 // controls still own their pointers, including when Attack is held.
 document.addEventListener('pointerdown',e=>{
  if(!enabled||!battlefield.has(e.target.id)||e.pointerType==='mouse'&&e.button!==0)return;
  const target=pick(e.clientX,e.clientY);
  if(!target)return;
  // Keep the movement stick at its last anchor for taps on the left.
  // The movement zone still captures the contact and can promote it to a drag.
  e.preventDefault();
  pending.set(e.pointerId,{target,x:e.clientX,y:e.clientY,time:e.timeStamp});
 },true);
 document.addEventListener('pointermove',e=>{
  const tap=pending.get(e.pointerId);
  if(!tap)return;
  if(!within(tap,e)||e.getCoalescedEvents?.().some(point=>!within(tap,point))){
   cancel(e);
   return;
  }
  // Ignore finger jitter until this contact unambiguously becomes a drag.
  e.stopPropagation();
 },true);
 document.addEventListener('pointerup',e=>{
  const tap=pending.get(e.pointerId);
  cancel(e);
  if(tap&&within(tap,e))select(tap.target);
 },true);
 for(const event of ['pointercancel','lostpointercapture'])document.addEventListener(event,cancel,true);
 for(const event of ['blur','resize'])window.addEventListener(event,reset);
 document.addEventListener('visibilitychange',reset);
 return value=>{enabled=value;reset();};
}
