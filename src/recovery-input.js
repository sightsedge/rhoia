import {combat,resolveRecovery,traceRecoveryCorner} from './combat.js';
import {CORNERS,crossedCorners,RECOVERY_QTE} from './recovery-math.js';
const $=s=>document.querySelector(s),cover=$('#recoveryCover'),trace=$('#recoveryTrace'),example=$('#recoveryExample'),status=$('#recoveryStatus'),timer=$('#recoveryTimer');
let active=null,gesture=null,enabled=false;
function clearGesture(){const g=gesture;gesture=null;if(g&&trace.hasPointerCapture(g.id))trace.releasePointerCapture(g.id);}
function abortGesture(){if(gesture){clearGesture();resolveRecovery(false);}}
function path(order){return order.map(i=>CORNERS[i].join(',')).join(' ');}
function renderNodes(svg,order,numbered,tail=null){
 svg.querySelector('polyline').setAttribute('points',path(order)+(order.length&&tail?' '+tail.join(','):''));
 for(const [i,node] of [...svg.querySelectorAll('g[data-corner]')].entries()){
  const idx=order.indexOf(i);node.classList.toggle('connected',idx>=0);
  node.querySelector('text').textContent=idx>=0&&(numbered||svg===trace)?String(idx+1):'';
 }
}
export function updateRecoveryUI(allowed){
 const q=combat.recovery,visible=!!q&&allowed&&['preview','input','result'].includes(q.phase);
 if(!allowed&&q===active&&q?.phase==='input')abortGesture();
 if(q!==active||!visible){clearGesture();active=q;}
 enabled=visible&&q.phase==='input';
 if(!enabled)clearGesture();
 cover.hidden=!visible;document.body.classList.toggle('recoveryActive',visible);
 if(!visible)return;
 cover.dataset.result=q.result===null?'pending':q.result?'success':'failure';
 const shown=q.phase==='preview'?Math.max(1,Math.min(4,Math.ceil(q.preview/RECOVERY_QTE.preview*4))):4;
 renderNodes(example,q.pattern.slice(0,shown),true);renderNodes(trace,q.entered,false,gesture?.last);
 status.textContent=q.phase==='preview'?'WATCH THE PATTERN':q.result===true?'RECOVERED':q.result===false?'FAILED':'TRACE THE PATTERN';
 timer.style.width=(100*(q.phase==='preview'?Math.min(1,q.preview/RECOVERY_QTE.preview):q.remaining/RECOVERY_QTE.window))+'%';
 trace.setAttribute('aria-label','Trace the four corners in the example order');
}
function point(e){const r=trace.getBoundingClientRect();return [(e.clientX-r.left)/r.width*100,(e.clientY-r.top)/r.height*100];}
function sample(p){
 const g=gesture;if(!g||!enabled)return;
 for(const i of crossedCorners(g.last,p)){
  const result=traceRecoveryCorner(i);if(result!==null){clearGesture();updateRecoveryUI(true);return;}
 }
 g.last=p;updateRecoveryUI(true);
}
trace.addEventListener('pointerdown',e=>{
 if(!enabled||gesture||(e.pointerType==='mouse'&&e.button!==0))return;
 e.preventDefault();const p=point(e);gesture={id:e.pointerId,last:p};trace.setPointerCapture(e.pointerId);sample(p);
});
trace.addEventListener('pointermove',e=>{if(gesture?.id!==e.pointerId)return;e.preventDefault();for(const ev of (e.getCoalescedEvents?.()||[])){if(!gesture)break;sample(point(ev));}if(gesture)sample(point(e));});
trace.addEventListener('pointerup',e=>{if(gesture?.id!==e.pointerId)return;sample(point(e));if(gesture){clearGesture();resolveRecovery(false);updateRecoveryUI(true);}});
for(const event of ['pointercancel','lostpointercapture'])trace.addEventListener(event,e=>{if(gesture?.id===e.pointerId){clearGesture();resolveRecovery(false);updateRecoveryUI(true);}});
window.addEventListener('blur',abortGesture);window.addEventListener('resize',abortGesture);
