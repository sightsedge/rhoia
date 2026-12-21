import {combat,resolveReflex} from './combat.js';
import {REFLEX,swipeDirection} from './instinct-math.js';
const cover=document.querySelector('#reflexCover'),prompt=document.querySelector('#reflexPrompt'),arrow=document.querySelector('#reflexArrow'),label=document.querySelector('#reflexLabel'),timer=document.querySelector('#reflexTimer');
let enabled=false,gesture=null,active=null;
function clearGesture(){const g=gesture;gesture=null;if(g&&cover.hasPointerCapture(g.id))cover.releasePointerCapture(g.id);}
export function updateReflexUI(allowed){
 const q=combat.reflex;enabled=!!q&&allowed;
 if(q!==active||!enabled){clearGesture();active=q;}
 cover.hidden=!enabled;if(!enabled)return;
 const ready=q.lead<=0;prompt.hidden=!ready;
 if(ready){arrow.textContent={left:'←',right:'→',down:'↓',up:'↑','up-left':'↖','up-right':'↗','down-left':'↙','down-right':'↘'}[q.route.name];label.textContent='SWIPE '+q.route.name.toUpperCase();timer.style.width=(100*q.remaining/REFLEX.window)+'%';}
}
cover.addEventListener('pointerdown',e=>{
 if(!enabled||combat.reflex?.lead>0||gesture||(e.pointerType==='mouse'&&e.button!==0))return;
 e.preventDefault();gesture={id:e.pointerId,x:e.clientX,y:e.clientY};cover.setPointerCapture(e.pointerId);
});
function move(e){
 if(gesture?.id!==e.pointerId||!enabled)return;
 const direction=swipeDirection(e.clientX-gesture.x,e.clientY-gesture.y,Math.max(28,Math.min(44,innerHeight*.095)));
 if(direction){clearGesture();resolveReflex(direction);updateReflexUI(true);}
}
cover.addEventListener('pointermove',move);
cover.addEventListener('pointerup',e=>{if(gesture?.id===e.pointerId){move(e);clearGesture();}});
for(const event of ['pointercancel','lostpointercapture'])cover.addEventListener(event,e=>{if(gesture?.id===e.pointerId)clearGesture();});
window.addEventListener('blur',clearGesture);window.addEventListener('resize',clearGesture);
