import {enemyType,ENEMY_TYPES} from './enemy-types.js';
export const REFLEX={lead:.18,window:.9,slow:.15,distance:2.5,cost:8,duration:.20};
export const ENEMY_ATTACKS={regular:ENEMY_TYPES.swordsman.regular,special:ENEMY_TYPES.swordsman.special};
export function enemyAttack(e){return e.committedAttack||enemyType(e)[e.special?'special':'regular'];}
export function angleDelta(goal,heading){return Math.atan2(Math.sin(goal-heading),Math.cos(goal-heading));}
function approach(value,target,amount){return value<target?Math.min(target,value+amount):Math.max(target,value-amount);}
export function turnFactor(angle){const d=Math.abs(angle)*180/Math.PI;return d<=30?1:d<=90?1-.45*(d-30)/60:Math.max(.08,.55-.47*(d-90)/90);}
export const LOCOMOTION_SCALE=.75, PLAYER_MAX_SPEED=3.6*LOCOMOTION_SCALE;
export function motionStep(p,input,dt,maxSpeed=PLAYER_MAX_SPEED,accel=6.8*LOCOMOTION_SCALE,brake=12*LOCOMOTION_SCALE,turnRate=1){
 const mag=Math.min(1,Math.hypot(input.x,input.y)),speed=Math.hypot(p.vx,p.vz);
 if(mag<.015){const s=approach(speed,0,9.5*(brake/12)*dt),f=speed>1e-8?s/speed:0;return {vx:p.vx*f,vz:p.vz*f,yaw:p.yaw};}
 const q=Math.SQRT1_2,goal=Math.atan2((input.x+input.y)*q,(-input.x+input.y)*q),heading=speed>.08?Math.atan2(p.vx,p.vz):p.yaw,delta=angleDelta(goal,heading);
 const hard=Math.abs(delta)>Math.PI/2,hold=hard&&speed>1.4;
 const turn=hold?0:Math.min(Math.abs(delta),(9-4.5*Math.min(1,speed/maxSpeed))*turnRate*dt);
 const yaw=speed<=.08?goal:heading+Math.sign(delta)*turn;
 const target=Math.min(maxSpeed*mag*turnFactor(delta),hard?1.25:maxSpeed),next=approach(speed,target,(target<speed?brake:accel)*dt);
 return {vx:Math.sin(yaw)*next,vz:Math.cos(yaw)*next,yaw};
}
export const REFLEX_DIRECTIONS=[['right',1,0],['down-right',1,1],['down',0,1],['down-left',-1,1],['left',-1,0],['up-left',-1,-1],['up',0,-1],['up-right',1,-1]];
export function swipeDirection(dx,dy,min=35){if(Math.hypot(dx,dy)<min)return null;const i=(Math.round(Math.atan2(dy,dx)/(Math.PI/4))+8)%8;return REFLEX_DIRECTIONS[i][0];}
export function directHP(v,damage){if(v.dead||damage<=0)return;v.hp=Math.max(0,v.hp-damage);v.dead=v.hp===0;v.quiet=0;}
export function reflexEligible(level,special,landed,invulnerable){return special&&landed&&!invulnerable&&(level===1||level===2);}
export function clockStep(q,dt){if(q.lead>0){const used=Math.min(q.lead,dt);q.lead=Math.max(0,q.lead-used);dt-=used;}if(q.lead<=0)q.remaining=Math.max(0,q.remaining-dt);return q.remaining<=0;}

// Same momentum solver, with world-space goals and independent visual facing.
export function enemyMotionStep(e,dx,dz,dt,speed=3.4){
 const profile=enemyType(e).locomotion,maxSpeed=profile.maxSpeed*LOCOMOTION_SCALE,accel=profile.accel*LOCOMOTION_SCALE,brake=profile.brake*LOCOMOTION_SCALE,turn=profile.turn,d=Math.hypot(dx,dz),q=Math.SQRT1_2,mag=Math.min(1,Math.max(0,speed*LOCOMOTION_SCALE)/maxSpeed);
 const input=d>1e-6?{x:(dx-dz)*q/d*mag,y:(dx+dz)*q/d*mag}:{x:0,y:0};
 const next=motionStep({vx:e.vx,vz:e.vz,yaw:e.moveYaw},input,dt,maxSpeed,accel,brake,turn);
 return {vx:next.vx,vz:next.vz,moveYaw:next.yaw};
}
export function trackAngle(current,goal,dt,rate){
 const delta=angleDelta(goal,current);return current+Math.sign(delta)*Math.min(Math.abs(delta),rate*Math.max(0,dt));
}
// Tracking and lunge occupy disjoint portions of the windup, even across a long frame.
export function attackPhases(attack,before,dt){
 const start=Math.max(0,attack.windup-before),end=Math.min(attack.windup,start+dt),track=attack.tracking||0;
 return {trackDt:Math.max(0,Math.min(end,track)-Math.min(start,track)),lungeDistance:attack.lunge?attack.lunge*Math.max(0,end-Math.max(start,track))/(attack.windup-track):0};
}
