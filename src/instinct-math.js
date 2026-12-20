export const REFLEX={lead:.18,window:.9,slow:.15,distance:2.5,cost:8,duration:.20};
export const ENEMY_ATTACKS={regular:{windup:.40,range:1.65,angle:Math.PI*.66,damage:18},special:{windup:.45,range:2.4,angle:Math.PI*2/3,damage:18,tracking:.25,turnRate:Math.PI,lunge:.6}};
export function enemyAttack(e){return ENEMY_ATTACKS[e.special?'special':'regular'];}
export function angleDelta(goal,heading){return Math.atan2(Math.sin(goal-heading),Math.cos(goal-heading));}
function approach(value,target,amount){return value<target?Math.min(target,value+amount):Math.max(target,value-amount);}
export function turnFactor(angle){const d=Math.abs(angle)*180/Math.PI;return d<=30?1:d<=90?1-.45*(d-30)/60:Math.max(.08,.55-.47*(d-90)/90);}
export function motionStep(p,input,dt,maxSpeed=3.6){
 const mag=Math.min(1,Math.hypot(input.x,input.y)),speed=Math.hypot(p.vx,p.vz);
 if(mag<.015){const s=approach(speed,0,9.5*dt),f=speed>1e-8?s/speed:0;return {vx:p.vx*f,vz:p.vz*f,yaw:p.yaw};}
 const q=Math.SQRT1_2,goal=Math.atan2((input.x+input.y)*q,(-input.x+input.y)*q),heading=speed>.08?Math.atan2(p.vx,p.vz):p.yaw,delta=angleDelta(goal,heading);
 const hard=Math.abs(delta)>Math.PI/2,hold=hard&&speed>1.4;
 const turn=hold?0:Math.min(Math.abs(delta),(9-4.5*Math.min(1,speed/maxSpeed))*dt);
 const yaw=speed<=.08?goal:heading+Math.sign(delta)*turn;
 const target=Math.min(maxSpeed*mag*turnFactor(delta),hard?1.25:maxSpeed),next=approach(speed,target,(target<speed?12:6.8)*dt);
 return {vx:Math.sin(yaw)*next,vz:Math.cos(yaw)*next,yaw};
}
export function swipeDirection(dx,dy,min=35){if(Math.hypot(dx,dy)<min)return null;return Math.abs(dx)>Math.abs(dy)?(dx<0?'left':'right'):(dy>0?'down':'up');}
export function directHP(v,damage){if(v.dead||damage<=0)return;v.hp=Math.max(0,v.hp-damage);v.dead=v.hp===0;v.quiet=0;}
export function reflexEligible(level,special,landed,invulnerable){return special&&landed&&!invulnerable&&(level===1||level===2);}
export function clockStep(q,dt){if(q.lead>0){const used=Math.min(q.lead,dt);q.lead=Math.max(0,q.lead-used);dt-=used;}if(q.lead<=0)q.remaining=Math.max(0,q.remaining-dt);return q.remaining<=0;}

// Same momentum solver, with world-space goals and independent visual facing.
export function enemyMotionStep(e,dx,dz,dt,speed=3.4){
 const d=Math.hypot(dx,dz),q=Math.SQRT1_2,mag=Math.min(1,Math.max(0,speed)/3.4);
 const input=d>1e-6?{x:(dx-dz)*q/d*mag,y:(dx+dz)*q/d*mag}:{x:0,y:0};
 const next=motionStep({vx:e.vx,vz:e.vz,yaw:e.moveYaw},input,dt,3.4);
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
