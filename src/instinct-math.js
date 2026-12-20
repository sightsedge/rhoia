export const REFLEX={lead:.18,window:.9,slow:.15,distance:2,cost:8,duration:.20};
export const ENEMY_ATTACKS={regular:{windup:.40,range:1.65,angle:Math.PI*.66,damage:18},special:{windup:.55,range:1.8,angle:Math.PI*.58,damage:18}};
export function enemyAttack(e){return ENEMY_ATTACKS[e.special?'special':'regular'];}
export function angleDelta(goal,heading){return Math.atan2(Math.sin(goal-heading),Math.cos(goal-heading));}
function approach(value,target,amount){return value<target?Math.min(target,value+amount):Math.max(target,value-amount);}
export function turnFactor(angle){const d=Math.abs(angle)*180/Math.PI;return d<=30?1:d<=90?1-.45*(d-30)/60:Math.max(.08,.55-.47*(d-90)/90);}
export function motionStep(p,input,dt){
 const mag=Math.min(1,Math.hypot(input.x,input.y)),speed=Math.hypot(p.vx,p.vz);
 if(mag<.015){const s=approach(speed,0,9.5*dt),f=speed>1e-8?s/speed:0;return {vx:p.vx*f,vz:p.vz*f,yaw:p.yaw};}
 const q=Math.SQRT1_2,goal=Math.atan2((input.x+input.y)*q,(-input.x+input.y)*q),heading=speed>.08?Math.atan2(p.vx,p.vz):p.yaw,delta=angleDelta(goal,heading);
 const hard=Math.abs(delta)>Math.PI/2,hold=hard&&speed>1.4;
 const turn=hold?0:Math.min(Math.abs(delta),(9-4.5*Math.min(1,speed/3.6))*dt);
 const yaw=speed<=.08?goal:heading+Math.sign(delta)*turn;
 const target=Math.min(3.6*mag*turnFactor(delta),hard?1.25:3.6),next=approach(speed,target,(target<speed?12:6.8)*dt);
 return {vx:Math.sin(yaw)*next,vz:Math.cos(yaw)*next,yaw};
}
export function swipeDirection(dx,dy,min=35){if(Math.hypot(dx,dy)<min)return null;return Math.abs(dx)>Math.abs(dy)?(dx<0?'left':'right'):(dy>0?'down':'up');}
export function directHP(v,damage){if(v.dead||damage<=0)return;v.hp=Math.max(0,v.hp-damage);v.dead=v.hp===0;v.quiet=0;}
export function reflexEligible(level,special,landed,invulnerable){return special&&landed&&!invulnerable&&(level===1||level===2);}
export function clockStep(q,dt){if(q.lead>0){const used=Math.min(q.lead,dt);q.lead=Math.max(0,q.lead-used);dt-=used;}if(q.lead<=0)q.remaining=Math.max(0,q.remaining-dt);return q.remaining<=0;}
