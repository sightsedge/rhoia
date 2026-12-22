// Almar-specific weapon geometry and resource configuration. Enemy sword specs
// are intentionally unchanged. Costs are expressed in the existing 25-unit
// base scale so the live 100-unit player round pays exactly 3 / 5 / 8.
import {ATTACKS} from './skills.js';
export const ALMAR_BA_RADIUS=4.5;
export const ALMAR_ATTACKS=[
 {...ATTACKS[0],label:'Pierce',manifestation:'spear',range:3.2,strain:.75,single:true,stop:2.8,color:'#efc77c'},
 {...ATTACKS[1],label:'Reave',manifestation:'glaive',shape:'cone',angle:Math.PI*2/3,range:3.2,strain:1.25,stop:2.8,color:'#efc77c'},
 {...ATTACKS[2],label:'Impale',manifestation:'projectile',shape:'cone',angle:Math.PI/5,range:4.5,strain:2,stop:4.5,color:'#efc77c'}
];
export const almarAttackSpec=stage=>ALMAR_ATTACKS[Math.max(0,Math.min(2,stage-1))];
export const SPEARHEAD_SPEED=14;
export const SPEARHEAD_RADIUS=.12;
export const SPREAD_ANGLES=[-Math.PI/10,0,Math.PI/10];
export function newSpearheads(origin,dir,spec){
 const volley={hit:new Set(),spec};
 return SPREAD_ANGLES.map(angle=>{
  const c=Math.cos(angle),s=Math.sin(angle),d={x:dir.x*c+dir.z*s,z:dir.z*c-dir.x*s};
  return {x:origin.x,z:origin.z,dir:d,remaining:spec.range,volley};
 });
}
// Exact first contact against a circular actor/prop along a short swept segment.
export function segmentCircle(x,z,dx,dz,cx,cz,r){
 const ax=x-cx,az=z-cz,a=dx*dx+dz*dz,c=ax*ax+az*az-r*r;
 if(c<=0)return 0;if(a<1e-12)return null;
 const b=ax*dx+az*dz,d=b*b-a*c;if(d<0)return null;
 const t=(-b-Math.sqrt(d))/a;return t>=0&&t<=1?t:null;
}
// Fixed maximum substep plus swept circle intersections avoid frame-rate
// tunnelling. Static geometry is tested before advancing each segment.
export function advanceSpearhead(p,dt,valid,candidates,onHit){
 let distance=Math.min(p.remaining,Math.max(0,dt)*SPEARHEAD_SPEED);
 while(distance>1e-8){
  const step=Math.min(.06,distance),dx=p.dir.x*step,dz=p.dir.z*step;
  let first=null,t=1;
  for(const entry of candidates()){
   const q=segmentCircle(p.x,p.z,dx,dz,entry.target.x,entry.target.z,entry.radius+SPEARHEAD_RADIUS);
   if(q!==null&&(first===null||q<t)){first=entry;t=q;}
  }
  // Conservative wall priority if contact lies in an obstructed substep.
  if(!valid(p.x+dx*t,p.z+dz*t,SPEARHEAD_RADIUS))return false;
  p.x+=dx*t;p.z+=dz*t;p.remaining-=step*t;
  if(first){if(!p.volley.hit.has(first.target)){p.volley.hit.add(first.target);onHit(p,first);}return false;}
  distance-=step;
 }
 return p.remaining>1e-8;
}
export function manifestationMeshHidden(role,model,name){
 if(role!=='almar')return false;
 const n=name.split('|').at(-1).toLowerCase();
 return model==='Almar'?/^weapon(?:_skinned)?(?:[._-].*)?$/.test(n):/^1h_sword(?:[._-].*)?$/.test(n);
}
// Renderer-independent hand anchor. A sampled rig hand is preferred; fallback
// presentation is a deterministic approximation, never gameplay collision.
export function manifestationPose(player,action){
 if(action?.id!=='attack'||!action.hit||!action.spec?.manifestation||action.spec.manifestation==='projectile')return null;
 const s=action.spec,t=Math.max(0,Math.min(1,(action.t-action.windup)/Math.max(.001,action.duration-action.windup)));
 const angle=Math.atan2(action.dir.x,action.dir.z)+(s.manifestation==='glaive'?(-Math.PI/3+2*Math.PI/3*Math.min(1,t/.42)):0);
 const d={x:Math.sin(angle),z:Math.cos(angle)};
 const hand=player.rigPose?.points?.handR;
 const base=hand&&Math.hypot(hand[0]-player.x,hand[2]-player.z)<1.25?hand:[player.x+action.dir.z*.30+action.dir.x*.35,1.08,player.z-action.dir.x*.30+action.dir.z*.35];
 return {base,dir:d,kind:s.manifestation,reach:Math.max(1.1,s.range-.45),alpha:Math.min(1,(1-t)*4)};
}
