import {cameraFrame} from './control-math.js';
import {panOffset,easeToward} from './presentation-math.js';
import {aiming} from './skill-input.js';
import {panBoundary,panStartAllowed,cinemaSample} from './fluidity.js';
const zone=document.querySelector('#panZone'),cluster=document.querySelector('#skillCluster');
function clusterTop(){return cluster.getBoundingClientRect().top;}
function resizePan(){zone.style.setProperty('--pan-height',panBoundary(clusterTop(),innerHeight)+'px');}
resizePan();if(typeof ResizeObserver!=='undefined')new ResizeObserver(resizePan).observe(cluster);
window.addEventListener('resize',resizePan);
let enabled=false,drag=null,offset={x:0,z:0},target={x:0,z:0},zoom=1,base={x:0,z:0};
export function enablePan(value){enabled=value;if(!value)cancelPan();}
export function cancelPan(){const d=drag;drag=null;target={x:0,z:0};if(d&&zone.hasPointerCapture(d.id))zone.releasePointerCapture(d.id);}
export function resetCamera(){cancelPan();offset={x:0,z:0};base={x:0,z:0};zoom=1;}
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
 base.x=easeToward(base.x,player.x,dt,7);base.z=easeToward(base.z,player.z,dt,7);
 offset.x=easeToward(offset.x,target.x,dt,drag?24:11);offset.z=easeToward(offset.z,target.z,dt,drag?24:11);
 let desired=1,shake=0;
 const near=combat.enemies.some(e=>e.hp>0&&Math.hypot(e.x-player.x,e.z-player.z)<3.4);
 if(near&&!aiming&&!drag)desired=.94;
 if(combat.engaged?.hp>0&&!aiming&&!drag&&!combat.dischargeCinema&&!combat.reflex){desired=.80;base.x=easeToward(base.x,player.x*.68+combat.engaged.x*.32,dt,9);base.z=easeToward(base.z,player.z*.68+combat.engaged.z*.32,dt,9);}
 const cinematic=combat.dischargeCinema,sample=cinemaSample(cinematic);
 if(combat.v.collapsed&&!aiming&&!drag&&!cinematic)desired=.97;
 if(aiming||drag)desired=1;
 if(cinematic&&!combat.reflex){
  desired*=sample.zoom;shake=sample.shake;
  const sources=[...new Set(cinematic.bursts.map(b=>b.source).filter(Boolean))],actors=[...new Set([player,...sources])];const x=actors.reduce((n,a)=>n+a.x,0)/actors.length,z=actors.reduce((n,a)=>n+a.z,0)/actors.length;
  const span=Math.max(...actors.map(a=>Math.hypot(a.x-x,a.z-z)));desired=Math.max(desired,Math.min(1,span/3.5));
  base.x=easeToward(base.x,x,dt,12);base.z=easeToward(base.z,z,dt,12);
 }
 if(combat.reflex){const e=combat.reflex.attacker;desired=.65;shake=0;base.x=easeToward(base.x,player.x*.68+e.x*.32,dt,16);base.z=easeToward(base.z,player.z*.68+e.z*.32,dt,16);offset.x=easeToward(offset.x,0,dt,20);offset.z=easeToward(offset.z,0,dt,20);}
 zoom=easeToward(zoom,desired,dt,combat.reflex?18:cinematic?20:7);
 const panBlend=combat.reflex?1:1-.8*sample.energy,shakeTime=cinematic&&!combat.reflex?cinematic.elapsed:elapsed;
 return {x:base.x+offset.x*panBlend+Math.sin(shakeTime*65)*shake,z:base.z+offset.z*panBlend+Math.cos(shakeTime*57)*shake,zoom};
}
