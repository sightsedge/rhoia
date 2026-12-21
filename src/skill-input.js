import { AIMABLE, SKILLS } from './skills.js';
import { screenDirection } from './combat-math.js';
import { aimDirection, available, cast, nextAttackStage, setAttackAiming, beginGuard, endGuard } from './combat.js';
import { readInput } from './input.js';
export let aiming=null;
let enabled=false,guardPointer=null;
const guardButton=document.querySelector('#guardButton');
function releaseGuard(cancel=false){const pointer=guardPointer;guardPointer=null;endGuard(cancel);if(pointer!==null&&guardButton.hasPointerCapture(pointer))guardButton.releasePointerCapture(pointer);}
guardButton.addEventListener('pointerdown',e=>{if(!enabled||guardPointer!==null||(e.pointerType==='mouse'&&e.button!==0))return;e.preventDefault();cancelAim();if(beginGuard()){guardPointer=e.pointerId;guardButton.setPointerCapture(e.pointerId);}});
for(const event of ['pointerup','pointercancel','lostpointercapture'])guardButton.addEventListener(event,e=>{if(guardPointer===e.pointerId)releaseGuard(event!=='pointerup');});
window.addEventListener('blur',()=>releaseGuard(true));window.addEventListener('resize',()=>releaseGuard(true));document.addEventListener('visibilitychange',()=>{if(document.hidden)releaseGuard(true);});
const buttons=[...document.querySelectorAll('[data-skill]')],cancel=document.querySelector('#cancelAim'),stick=document.querySelector('#aimStick'),tip=document.querySelector('#aimTip');
export function enableSkills(value){enabled=value;if(!value){cancelAim();releaseGuard(true);}}
function overCancel(x,y){const b=cancel.getBoundingClientRect();return x>=b.left-12&&x<=b.right+12&&y>=b.top-12&&y<=b.bottom+12;}
function update(e){
 const a=aiming;if(!a)return;const dx=e.clientX-a.x,dy=e.clientY-a.y,d=Math.hypot(dx,dy),cap=a.radius;
 if(d>7){a.dragged=true;a.dir=screenDirection(dx,dy)||a.dir;}else if(a.dragged){a.dir=screenDirection(dx,dy)||a.dir;}
 a.cancel=overCancel(e.clientX,e.clientY);
 const k=Math.max(cap,d);stick.style.setProperty('--dx',dx/k*cap+'px');stick.style.setProperty('--dy',dy/k*cap+'px');cancel.classList.toggle('over',a.cancel);tip.textContent=a.cancel?'Release to cancel':'Release to cast · Drag to × to cancel';
}
export function cancelAim(){
 const a=aiming;aiming=null;setAttackAiming(false);cancel.hidden=true;stick.hidden=true;tip.hidden=true;cancel.classList.remove('over');
 if(a){a.button.classList.remove('aiming');if(a.button.hasPointerCapture(a.pointer))a.button.releasePointerCapture(a.pointer);}
}
for(const button of buttons){const id=button.dataset.skill;
 button.addEventListener('pointerdown',e=>{
  if(!enabled||aiming||!available(id)||(e.pointerType==='mouse'&&e.button!==0))return;
  e.preventDefault();
  if(!AIMABLE.includes(id)){cast(id,null,readInput());return;}
  const b=button.getBoundingClientRect();
  const radius=Math.max(30,b.width*.68);
  aiming={id,pointer:e.pointerId,button,x:e.clientX,y:e.clientY,radius,dir:id==='dodge'?(screenDirection(readInput().x,readInput().y)||null):aimDirection(id),dragged:false,cancel:false,stage:id==='attack'?nextAttackStage():0};
  if(id==='attack')setAttackAiming(true);
  stick.style.left=e.clientX+'px';stick.style.top=e.clientY+'px';stick.style.width=radius*2+'px';stick.style.setProperty('--dx','0px');stick.style.setProperty('--dy','0px');
  stick.hidden=false;cancel.hidden=false;tip.hidden=false;tip.textContent='Release to cast · Drag to × to cancel';button.classList.add('aiming');button.setPointerCapture(e.pointerId);
 });
 button.addEventListener('pointermove',e=>{if(aiming?.pointer===e.pointerId){update(e);e.preventDefault();}});
 button.addEventListener('pointerup',e=>{if(aiming?.pointer!==e.pointerId)return;update(e);const a=aiming,dir=a.dragged?a.dir:null;cancelAim();if(!a.cancel&&enabled)cast(a.id,dir,readInput());});
 for(const event of ['pointercancel','lostpointercapture'])button.addEventListener(event,e=>{if(aiming?.pointer===e.pointerId)cancelAim();});
}
window.addEventListener('blur',cancelAim);window.addEventListener('resize',cancelAim);document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelAim();});
