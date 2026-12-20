import {cameraFrame} from './control-math.js';
import {panOffset,easeToward} from './presentation-math.js';
import {aiming} from './skill-input.js';
const zone=document.querySelector('#panZone');
let enabled=false,drag=null,offset={x:0,z:0},target={x:0,z:0},zoom=1,base={x:0,z:0};
export function enablePan(value){enabled=value;if(!value)cancelPan();}
export function cancelPan(){const d=drag;drag=null;target={x:0,z:0};if(d&&zone.hasPointerCapture(d.id))zone.releasePointerCapture(d.id);}
export function resetCamera(){cancelPan();offset={x:0,z:0};base={x:0,z:0};zoom=1;}
zone.addEventListener('pointerdown',e=>{
 if(!enabled||drag||aiming||(e.pointerType==='mouse'&&e.button!==0))return;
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
 if(aiming&&drag)cancelPan();
 base.x=easeToward(base.x,player.x,dt,7);base.z=easeToward(base.z,player.z,dt,7);
 offset.x=easeToward(offset.x,target.x,dt,drag?24:11);offset.z=easeToward(offset.z,target.z,dt,drag?24:11);
 let desired=1,shake=0;
 const near=combat.enemies.some(e=>e.hp>0&&Math.hypot(e.x-player.x,e.z-player.z)<3.4);
 if(near&&!aiming&&!drag)desired=.94;
 const strongest=combat.discharges.reduce((n,f)=>Math.max(n,f.level<5?f.level:4),0);
 if(strongest&&!aiming&&!drag){desired=strongest===4?1.09:strongest===3?1.05:1.02;shake=(strongest===4?.075:strongest===3?.035:.012)*Math.min(1,combat.flash/.26);}
 if(combat.v.collapsed&&!aiming&&!drag&&!strongest)desired=.97;
 if(aiming||drag)desired=1;
 if(combat.reflex){const e=combat.reflex.attacker;desired=.65;shake=0;base.x=easeToward(base.x,player.x*.68+e.x*.32,dt,16);base.z=easeToward(base.z,player.z*.68+e.z*.32,dt,16);offset.x=easeToward(offset.x,0,dt,20);offset.z=easeToward(offset.z,0,dt,20);}
 zoom=easeToward(zoom,desired,dt,combat.reflex?18:6);
 return {x:base.x+offset.x+Math.sin(elapsed*47)*shake,z:base.z+offset.z+Math.cos(elapsed*39)*shake,zoom};
}
