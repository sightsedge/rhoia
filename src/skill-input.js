import { releaseCast, SKILLS } from './skills.js';
import { screenDirection } from './combat-math.js';
import { combat,aimDirection,available,cast,pressAttack,releaseAttack,canBuffer,requestCast,clearCombatBuffer,stayPreview,stopRefocus } from './combat.js';
import { readInput } from './input.js';

export let aiming=null;
let enabled=false,focusPointer=null,attackPointer=null;
const buttons=[...document.querySelectorAll('[data-skill]')];
const cancel=document.querySelector('#cancelAim'),stick=document.querySelector('#aimStick'),tip=document.querySelector('#aimTip');

function releaseCapture({button,pointer}){
 if(button.hasPointerCapture(pointer))button.releasePointerCapture(pointer);
}
function releaseFocus(e){
 const f=focusPointer;
 if(!f||(e&&e.pointerId!==f.pointer))return;
 focusPointer=null;
 stopRefocus();
 releaseCapture(f);
}
function endAttack(e,canceled=false){
 const press=attackPointer;
 if(!press||(e&&e.pointerId!==press.pointer))return;
 attackPointer=null;
 releaseAttack();
 if(canceled&&press.queued===combat.buffer)combat.buffer=null;
 press.button.classList.remove('held');
 releaseCapture(press);
}

export function enableSkills(value){
 enabled=value;
 if(!value)cancelPending();
}
function overCancel(x,y){
 const b=cancel.getBoundingClientRect();
 return x>=b.left-12&&x<=b.right+12&&y>=b.top-12&&y<=b.bottom+12;
}
function update(e){
 const a=aiming;
 const dx=e.clientX-a.x,dy=e.clientY-a.y,d=Math.hypot(dx,dy),cap=a.radius;
 if(d>7)a.dragged=true;
 if(a.dragged&&(d>7||a.id!=='dodge')&&SKILLS[a.id]?.targeting!=='self'){
  a.dir=screenDirection(dx,dy)||a.dir;
 }
 a.cancel=overCancel(e.clientX,e.clientY);
 if(a.id==='stay')a.highlight=stayPreview(a.dragged?a.dir:null).target;
 if(a.dragged)cancel.hidden=tip.hidden=false;
 const k=Math.max(cap,d);
 stick.style.setProperty('--dx',dx/k*cap+'px');
 stick.style.setProperty('--dy',dy/k*cap+'px');
 cancel.classList.toggle('over',a.cancel);
 tip.textContent=a.cancel?'Release to cancel':a.id==='stay'?(a.highlight?'Release to throw':'No target in range'):'Release to cast · Drag to × to cancel';
}
export function cancelAim(){
 releaseFocus();
 endAttack(null,true);
 const a=aiming;
 aiming=null;
 cancel.hidden=stick.hidden=tip.hidden=true;
 cancel.classList.remove('over');
 if(a){
  a.button.classList.remove('aiming');
  releaseCapture(a);
 }
}
for(const button of buttons){
 const slot=button.dataset.skill;
 button.addEventListener('pointerdown',e=>{
  const id=slot==='attack'&&combat.witness?'dominance':slot;
  if(!enabled||aiming||focusPointer||attackPointer||(e.pointerType==='mouse'&&e.button!==0))return;
  if(id!=='attack'&&id!=='stay'&&!(available(id)||canBuffer(id)))return;
  e.preventDefault();
  const pointer=e.pointerId;
  if(id==='attack'){
   // Only press and release matter. Pointer capture keeps a wandering thumb
   // on the button without opening the aim stick or the cancel zone.
   const prior=combat.buffer;
   pressAttack(readInput());
   attackPointer={pointer,button,queued:prior!==combat.buffer?combat.buffer:null};
   button.classList.add('held');
   button.setPointerCapture(pointer);
   return;
  }
  if(id==='focus'){
   if(cast('focus',null,readInput())){focusPointer={pointer,button};button.setPointerCapture(pointer);}
   return;
  }
  if(!releaseCast(id)){requestCast(id,null,readInput());return;}
  const radius=Math.max(30,button.getBoundingClientRect().width*.68);
  aiming={id,pointer,button,x:e.clientX,y:e.clientY,radius,dir:id==='dodge'?null:aimDirection(id),dragged:false,cancel:false};
  stick.style.left=e.clientX+'px';stick.style.top=e.clientY+'px';stick.style.width=radius*2+'px';
  stick.style.setProperty('--dx','0px');stick.style.setProperty('--dy','0px');
  stick.hidden=id==='stay'||SKILLS[id]?.targeting==='self';
  cancel.hidden=tip.hidden=false;
  tip.textContent=id==='stay'?'Aim at an enemy · Release to throw':'Release to cast · Drag to × to cancel';
  button.classList.add('aiming');
  button.setPointerCapture(pointer);
 });
 button.addEventListener('pointermove',e=>{
  if(aiming?.pointer===e.pointerId){update(e);e.preventDefault();}
 });
 button.addEventListener('pointerup',e=>{
  if(slot==='focus'){releaseFocus(e);return;}
  if(attackPointer?.pointer===e.pointerId){endAttack(e);return;}
  if(aiming?.pointer!==e.pointerId)return;
  update(e);
  const a=aiming,dir=a.dragged&&SKILLS[a.id]?.targeting!=='self'?a.dir:null;
  cancelAim();
  if(!a.cancel&&enabled)requestCast(a.id,dir,readInput());
 });
 for(const event of ['pointercancel','lostpointercapture'])button.addEventListener(event,e=>{
  if(slot==='focus')releaseFocus(e);
  else if(attackPointer?.pointer===e.pointerId)endAttack(e,true);
  else if(aiming?.pointer===e.pointerId)cancelAim();
 });
}
function cancelPending(){cancelAim();clearCombatBuffer();}
window.addEventListener('blur',cancelPending);
window.addEventListener('resize',cancelPending);
document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelPending();});
