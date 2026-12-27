import {enemyType} from './enemy-types.js';
import {segmentCircle} from './manifestation.js';
import {hostile,INSTINCT} from './combatants.js';
import {PROPS} from './prop-definitions.js';

// Instantaneous conventional shot. Test the *committed* line, including
// bodies that stepped into it after the gunner began to raise the weapon.
export function traceShot(origin,dir,attack,actors,props,valid){
 const {x,z}=origin,dx=dir.x*attack.range,dz=dir.z*attack.range,r=attack.width/2;
 let first=1,body=null,blocked=false;
 const steps=Math.ceil(attack.range/INSTINCT.shotStep);
 for(let i=1;i<=steps;i++){
  if(!valid(x+dx*i/steps,z+dz*i/steps,r)){first=i/steps;blocked=true;break;}
 }
 for(const prop of props){
  if(prop.broken)continue;
  const t=segmentCircle(x,z,dx,dz,prop.x,prop.z,PROPS[prop.type].radius+r);
  if(t!==null&&t<=first){first=t;blocked=true;}
 }
 for(const unit of actors){
  if(unit===origin||unit.hp<=0||unit.physics?.points)continue;
  const t=segmentCircle(x,z,dx,dz,unit.x,unit.z,enemyType(unit).radius+r);
  if(t!==null&&t<=first){first=t;body=unit;blocked=!hostile(origin,unit);}
 }
 return {body,blocked,x:x+dx*first,z:z+dz*first};
}
