import { releaseCast, SKILLS } from './skills.js';
import { screenDirection } from './combat-math.js';
import { combat,aimDirection, available, cast, nextAttackStage, pressAttack, releaseAttack, aimAttack, cancelAttack, canBuffer, requestCast, clearCombatBuffer, stayPreview, stopRefocus } from './combat.js';
import { readInput } from './input.js';
export let aiming=null;
let enabled=false,focusPointer=null;
function releaseFocus(e){const f=focusPointer;if(!f||(e&&e.pointerId!==f.id))return;focusPointer=null;stopRefocus();if(f.button.hasPointerCapture(f.id))f.button.releasePointerCapture(f.id);}
const buttons=[...document.querySelectorAll('[data-skill]')],cancel=document.querySelector('#cancelAim'),stick=document.querySelector('#aimStick'),tip=document.querySelector('#aimTip');
export function enableSkills(value){enabled=value;if(!value){cancelAim();clearCombatBuffer();}}
function overCancel(x,y){const b=cancel.getBoundingClientRect();return x>=b.left-12&&x<=b.right+12&&y>=b.top-12&&y<=b.bottom+12;}
function update(e){
 const a=aiming;if(!a)return;const dx=e.clientX-a.x,dy=e.clientY-a.y,d=Math.hypot(dx,dy),cap=a.radius;
 if(d>7){a.dragged=true;if(SKILLS[a.id]?.targeting!=='self')a.dir=screenDirection(dx,dy)||a.dir;}else if(a.dragged&&a.id!=='dodge'&&SKILLS[a.id]?.targeting!=='self'){a.dir=screenDirection(dx,dy)||a.dir;}
 a.cancel=overCancel(e.clientX,e.clientY);
 if(a.id==='attack'&&a.dragged){
  a.highlight=a.cancel?null:aimAttack(a.dir,a.started,readInput());
 }
 if(a.id==='stay')a.highlight=stayPreview(a.dragged?a.dir:null).target;
 if(a.dragged)cancel.hidden=tip.hidden=false;
 const k=Math.max(cap,d);stick.style.setProperty('--dx',dx/k*cap+'px');stick.style.setProperty('--dy',dy/k*cap+'px');cancel.classList.toggle('over',a.cancel);tip.textContent=a.cancel?'Release to cancel':a.id==='attack'?(a.highlight?'Target locked':'Free aim'):a.id==='stay'?(a.highlight?'Release to throw':'No target in range'):'Release to cast · Drag to × to cancel';
}
export function cancelAim(){
 releaseFocus();const a=aiming;aiming=null;if(a?.id==='attack')releaseAttack();cancel.hidden=true;stick.hidden=true;tip.hidden=true;cancel.classList.remove('over');
 if(a){a.button.classList.remove('aiming');if(a.button.hasPointerCapture(a.pointer))a.button.releasePointerCapture(a.pointer);}
}
for(const button of buttons){const slot=button.dataset.skill;
 button.addEventListener('pointerdown',e=>{const id=slot==='attack'&&combat.witness?'dominance':slot;
  if(!enabled||aiming||focusPointer||(id!=='attack'&&id!=='stay'&&!(available(id)||canBuffer(id)))||(e.pointerType==='mouse'&&e.button!==0))return;
  e.preventDefault();
  if(id==='focus'){if(cast('focus',null,readInput())){focusPointer={id:e.pointerId,button};button.setPointerCapture(e.pointerId);}return;}
  if(!releaseCast(id)){requestCast(id,null,readInput());return;}
  const b=button.getBoundingClientRect();
  const radius=Math.max(30,b.width*.68);
  // Until a drag sets an explicit direction, the preview and release both
  // use the live movement stick, falling back to the actor's facing.
  aiming={id,pointer:e.pointerId,button,x:e.clientX,y:e.clientY,radius,dir:id==='dodge'?null:aimDirection(id),dragged:false,cancel:false,stage:id==='attack'?nextAttackStage():0};
  if(id==='attack'){
   // Start on press. Releasing this pointer must never synthesize a second tap.
   const previous=combat.action,buffer=combat.buffer;
   pressAttack(readInput());
   if(combat.action!==previous)aiming.started=combat.action;
   if(combat.buffer!==buffer)aiming.queued=combat.buffer;
  }
  stick.style.left=e.clientX+'px';stick.style.top=e.clientY+'px';stick.style.width=radius*2+'px';stick.style.setProperty('--dx','0px');stick.style.setProperty('--dy','0px');
  stick.hidden=id==='attack'||id==='stay'||SKILLS[id]?.targeting==='self';cancel.hidden=tip.hidden=id==='attack';tip.textContent=id==='attack'?'Drag to select target':id==='stay'?'Lock enemy · Release to throw':'Release to cast · Drag to × to cancel';button.classList.add('aiming');button.setPointerCapture(e.pointerId);
 });
 button.addEventListener('pointermove',e=>{if(aiming?.pointer===e.pointerId){update(e);e.preventDefault();}});
 button.addEventListener('pointerup',e=>{if(slot==='focus'){releaseFocus(e);return;}if(aiming?.pointer!==e.pointerId)return;update(e);const a=aiming,dir=a.dragged&&SKILLS[a.id]?.targeting!=='self'?a.dir:null;cancelAim();
  if(a.id==='attack'){if(a.cancel)cancelAttack(a.started,a.queued);return;}
  if(!a.cancel&&enabled)requestCast(a.id,dir,readInput());});
 for(const event of ['pointercancel','lostpointercapture'])button.addEventListener(event,e=>{if(slot==='focus')releaseFocus(e);else if(aiming?.pointer===e.pointerId){if(aiming.id==='attack'&&aiming.queued===combat.buffer)combat.buffer=null;cancelAim();}});
}
function cancelPending(){cancelAim();clearCombatBuffer();}
window.addEventListener('blur',cancelPending);window.addEventListener('resize',cancelPending);document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelPending();});
