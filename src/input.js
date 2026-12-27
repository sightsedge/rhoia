import { joystickVector } from './control-math.js';

const input={x:0,y:0};
const keys=new Set();
const zone=document.querySelector('#moveZone'),stick=document.querySelector('#stick'),knob=document.querySelector('#knob');
let enabled=false;
let joyId=null,anchorX=0,anchorY=0,jx=0,jy=0,anchored=false;
function joy(e){
  if(!anchored){
    stick.style.setProperty('--stick-x',anchorX+'px');stick.style.setProperty('--stick-y',anchorY+'px');
    stick.classList.add('anchored','active');
    anchored=true;
  }
  const radius=stick.getBoundingClientRect().width*.33;
  const next=joystickVector(e.clientX-anchorX,e.clientY-anchorY,radius);
  jx=next.x;jy=next.y;
  const visual=joystickVector(e.clientX-anchorX,e.clientY-anchorY,radius,0);
  knob.style.transform='translate('+visual.x*radius+'px,'+visual.y*radius+'px)';
}
zone.addEventListener('pointerdown',e=>{
  if(!enabled||joyId!==null||(e.pointerType==='mouse'&&e.button!==0))return;
  joyId=e.pointerId;anchorX=e.clientX;anchorY=e.clientY;
  zone.setPointerCapture(e.pointerId);
  // A candidate battlefield tap defers the visual stick until it moves.
  if(!e.defaultPrevented)joy(e);
  e.preventDefault();
});
zone.addEventListener('pointermove',e=>{if(e.pointerId===joyId){joy(e);e.preventDefault();}});
function release(e){
  if(e&&e.pointerId!==joyId)return;
  const id=joyId;joyId=null;jx=jy=0;anchored=false;
  knob.style.transform='translate(0px,0px)';stick.classList.remove('active');
  if(id!==null&&zone.hasPointerCapture(id))zone.releasePointerCapture(id);
}
for(const ev of ['pointerup','pointercancel','lostpointercapture'])zone.addEventListener(ev,release);
function resetAnchor(){release();stick.classList.remove('anchored');}
window.addEventListener('blur',()=>{keys.clear();release();});
window.addEventListener('resize',resetAnchor);
document.addEventListener('visibilitychange',()=>{if(document.hidden){keys.clear();release();}});
// Keyboard controls remain available for internal desktop development, not advertised in the mobile HUD.
window.addEventListener('keydown',e=>{if(!enabled)return;let k=e.key.toLowerCase();if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(k)){keys.add(k);e.preventDefault();}});
window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
function readInput(){let x=jx+(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0),y=jy+(keys.has('s')||keys.has('arrowdown')?1:0)-(keys.has('w')||keys.has('arrowup')?1:0),n=Math.max(1,Math.hypot(x,y));input.x=x/n;input.y=y/n;return input;}
function enableMovement(value){enabled=value;if(!value){keys.clear();release();}}
export {keys,release,readInput,resetAnchor,enableMovement};
