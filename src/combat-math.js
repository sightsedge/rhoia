export function screenDirection(x,y){const n=Math.hypot(x,y);if(n<1e-8)return null;return {x:(x+y)*Math.SQRT1_2/n,z:(-x+y)*Math.SQRT1_2/n};}

export function facing(yaw){return {x:Math.sin(yaw),z:Math.cos(yaw)};}

export function shapeHit(s,x,z,dir,tx,tz,r=0){
 const dx=tx-x,dz=tz-z,d=Math.hypot(dx,dz),forward=dx*dir.x+dz*dir.z,lateral=Math.abs(dx*dir.z-dz*dir.x);
 if(s.shape==='line')return forward>=-r&&forward<=s.range+r&&lateral<=s.width/2+r;
 if(s.shape==='circle')return d<=s.range+r;
 if(d<=r)return true;
 return d<=s.range+r&&forward/d>=Math.cos(s.angle/2+Math.asin(Math.min(1,r/d)));
}

export function sweptMove(p,dir,distance,valid,r=.33){
 let moved=0;const steps=Math.max(1,Math.ceil(distance/.12)),step=distance/steps;
 for(let i=0;i<steps;i++){const x=p.x+dir.x*step,z=p.z+dir.z*step;if(!valid(x,z,r))break;p.x=x;p.z=z;moved+=step;}
 return moved;
}

export function newVitals(){return {strain:0,hp:100,collapsed:false,dead:false,quiet:0};}

export function addStrain(v,n){if(v.dead||v.collapsed)return;v.strain=Math.min(100,v.strain+Math.max(0,n));v.quiet=0;if(v.strain>=100)v.collapsed=true;}

export function takeDamage(v,n){if(v.dead)return;if(v.collapsed){v.hp=Math.max(0,v.hp-n);if(v.hp===0)v.dead=true;}else addStrain(v,n);v.quiet=0;}

export function recover(v){if(v.dead)return;if(v.collapsed){v.collapsed=false;v.strain=65;}else v.strain=Math.max(0,v.strain-35);v.quiet=0;}

export function tickVitals(v,dt){if(v.dead||v.collapsed)return;v.quiet+=dt;if(v.quiet>2)v.strain=Math.max(0,v.strain-5*dt);}

export function canStart(v,s,cd,busy){return !v.dead&&!busy&&cd<=0&&!(v.collapsed&&s.strain>0);}

export function skillTarget(s,p,enemies,clear){let best=null,dist=Infinity;for(const e of enemies){if(e.hp<=0)continue;const d=Math.hypot(e.x-p.x,e.z-p.z);if(d<dist&&d<=s.range+(s.lunge||0)+.4&&clear(p.x,p.z,e.x,e.z)){dist=d;best=e;}}return best&&dist>1e-6?{x:(best.x-p.x)/dist,z:(best.z-p.z)/dist}:facing(p.yaw);}
