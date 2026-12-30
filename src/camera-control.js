import {cameraFrame} from './control-math.js';
import {panOffset,easeToward} from './presentation-math.js';
import {aiming} from './skill-input.js';
import {panBoundary,panStartAllowed,cinemaSample,normalCameraTarget} from './fluidity.js';
import {witnessCamera,dominanceShake} from './witness.js';
import {makeWayCamera} from './make-way.js';
import {stayCamera} from './stay.js';
import {RECOVERY_QTE} from './recovery-math.js';
const zone=document.querySelector('#panZone'),cluster=document.querySelector('#skillCluster');
function clusterTop(){return cluster.getBoundingClientRect().top;}
function resizePan(){zone.style.setProperty('--pan-height',panBoundary(clusterTop(),innerHeight)+'px');}
resizePan();if(typeof ResizeObserver!=='undefined')new ResizeObserver(resizePan).observe(cluster);
window.addEventListener('resize',resizePan);
let survey=0,enabled=false,drag=null,offset={x:0,z:0},target={x:0,z:0},zoom=1,base={x:0,z:0};
export function enablePan(value){enabled=value;if(!value)cancelPan();}
export function cancelPan(){const d=drag;drag=null;target={x:0,z:0};if(d&&zone.hasPointerCapture(d.id))zone.releasePointerCapture(d.id);}
export function resetCamera(field=false){survey=field?1:0;cancelPan();offset={x:0,z:0};base={x:0,z:0};zoom=1;}
zone.addEventListener('pointerdown',e=>{
 if(!enabled||drag||aiming||!panStartAllowed(e.clientX,e.clientY,innerWidth,clusterTop(),innerHeight)||(e.pointerType==='mouse'&&e.button!==0))return;
 e.preventDefault();drag={id:e.pointerId,x:e.clientX,y:e.clientY,start:{...offset},halfHeight:cameraFrame({x:0,z:0,zoom},innerWidth/Math.max(1,innerHeight)).halfHeight};target={...offset};zone.setPointerCapture(e.pointerId);
});
zone.addEventListener('pointermove',e=>{
 if(drag?.id!==e.pointerId)return;e.preventDefault();
 const p=panOffset(e.clientX-drag.x,e.clientY-drag.y,innerHeight,drag.halfHeight);
 const x=p.x+drag.start.x,z=p.z+drag.start.z,n=Math.max(1,Math.hypot(x,z)/6.5);target={x:x/n,z:z/n};
});
for(const ev of ['pointerup','pointercancel','lostpointercapture'])zone.addEventListener(ev,e=>{if(drag?.id===e.pointerId)cancelPan();});
window.addEventListener('blur',cancelPan);window.addEventListener('resize',cancelPan);
document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelPan();});
export function updateCamera(dt,player,combat,elapsed){
 // Captured gestures retain their purpose until release.
 const net=combat.logistics;
 if(net?.overview&&(drag||aiming||combat.selectedTarget||combat.action||combat.witness||
   combat.reflex||combat.playerStagger||player.physics||Math.hypot(player.vx,player.vz)>.01))
  net.overview=false;
 survey=net?.overview?1:Math.max(0,survey-dt*3);
 const normal=normalCameraTarget(player);base.x=easeToward(base.x,normal.x,dt,7);base.z=easeToward(base.z,normal.z,dt,7);
 offset.x=easeToward(offset.x,target.x,dt,drag?24:11);offset.z=easeToward(offset.z,target.z,dt,drag?24:11);
 let desired=normal.zoom,shake=0;
 const stay=witnessCamera(player,combat)||makeWayCamera(player,combat)||stayCamera(player,combat);if(stay){desired=stay.zoom;shake=stay.shake||0;base.x=easeToward(base.x,stay.x,dt,12);base.z=easeToward(base.z,stay.z,dt,12);offset.x=easeToward(offset.x,0,dt,15);offset.z=easeToward(offset.z,0,dt,15);}
 const cinematic=combat.dischargeCinema,sample=cinemaSample(cinematic);
 if(cinematic&&!combat.reflex&&!cinematic.recoveryHandoff){
  desired*=sample.zoom;shake=sample.shake;
  const sources=[...new Set(cinematic.bursts.map(b=>b.source).filter(Boolean))],actors=[...new Set([player,...sources])];const x=actors.reduce((n,a)=>n+a.x,0)/actors.length,z=actors.reduce((n,a)=>n+a.z,0)/actors.length;
  const span=Math.max(...actors.map(a=>Math.hypot(a.x-x,a.z-z)));desired=Math.max(desired,Math.min(1,span/3.5));
  base.x=easeToward(base.x,x,dt,12);base.z=easeToward(base.z,z,dt,12);
 }
 if(combat.reflex){const e=combat.reflex.attacker;desired=.65;shake=0;base.x=easeToward(base.x,player.x*.68+e.x*.32,dt,16);base.z=easeToward(base.z,player.z*.68+e.z*.32,dt,16);offset.x=easeToward(offset.x,0,dt,20);offset.z=easeToward(offset.z,0,dt,20);}
 const q=combat.recovery,tracking=q&&(!q.cinema||q.burstAt===null||q.cinema.elapsed+1e-8>=q.burstAt||cinematic!==q.cinema);
 if(tracking){const p=q.phase==='result'||q.phase==='landing'?Math.min(1,q.feedback/RECOVERY_QTE.release):0,f=p*p*(3-2*p);desired=RECOVERY_QTE.zoom+(1-RECOVERY_QTE.zoom)*f;shake=0;base.x=easeToward(base.x,player.x,dt,q.phase==='ease'?5:12);base.z=easeToward(base.z,player.z,dt,q.phase==='ease'?5:12);offset.x=easeToward(offset.x,0,dt,20);offset.z=easeToward(offset.z,0,dt,20);}
 zoom=easeToward(zoom,desired,dt,combat.reflex?18:tracking?(q.phase==='ease'?4.5:8):cinematic&&!cinematic.recoveryHandoff?20:combat.witness?.phase==='activation'?15:7);
 const panBlend=combat.reflex?1:tracking||stay?0:1-.8*sample.energy,shakeTime=cinematic&&!combat.reflex?cinematic.elapsed:elapsed;
 const weight=dominanceShake(combat);return {survey,x:base.x+offset.x*panBlend+Math.sin(shakeTime*65)*shake+weight.x,z:base.z+offset.z*panBlend+Math.cos(shakeTime*57)*shake+weight.z,zoom};
}
