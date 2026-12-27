// Ankle goals are in the committed attack frame, relative to the collision
// capsule. Only sweptMove's accepted distance can advance either footprint.
import {clamp01} from './flow.js';
const smooth=x=>{x=clamp01(x);return x*x*(3-2*x);};

export function startStance(direction,stick,previous){
 const forward=stick&&stick.x*direction.x+stick.z*direction.z>.65;
 if(previous?.feet){
  const {feet,dir}=previous;
  const c=dir.x*direction.x+dir.z*direction.z,s=dir.x*direction.z-dir.z*direction.x;
  // Preserve the plant across a tracked turn. For a full pivot, turn the
  // stance with the body instead of crossing the knees.
  const turn=c>.45;
  return {advancing:feet.advancing,steps:feet.steps.map(({x,z})=>
    ({x:turn?x*c+z*s:x,z:turn?z*c-x*s:z,lift:0}))};
 }
 const steps=forward?[[.203,-.29],[-.176,.081]]:[[.29,.23],[-.29,-.225]];
 return {advancing:forward?1:0,steps:steps.map(([x,z])=>({x,z,lift:0}))};
}

// Keep both ankle goals on the floor as a moving opponent turns the
// wind-up. Bound the counter-rotation so a wide pivot turns the legs
// with the hips instead of twisting the knees across one another.
export function trackStance(feet,from,to){
 const s=from.x*to.z-from.z*to.x,c=from.x*to.x+from.z*to.z;
 if(Math.abs(s)<1e-9||c<=.45)return;
 const prior=feet.turn??0;
 feet.turn=Math.max(-.35,Math.min(.35,prior+Math.atan2(s,c)));
 const delta=feet.turn-prior;
 if(!delta)return;
 const cos=Math.cos(delta),sin=Math.sin(delta);
 for(const foot of feet.steps){
  const {x,z}=foot;
  foot.x=x*cos+z*sin;
  foot.z=z*cos-x*sin;
 }
}

export function moveStance(feet,spec,dx,dz,travel){
 const delta=Math.hypot(dx,dz);
 if(delta<1e-10)return;
 // Aim the free boot along the displacement that actually happened.
 // An instant stick reversal near landing must not teleport a raised boot.
 feet.x=(feet.x??0)+dx;feet.z=(feet.z??0)+dz;
 const x=feet.x/travel,z=feet.z/travel,distance=spec.step;
 if(feet.lead==null){
  const [l,r]=feet.steps;
  const lateral=Math.abs(x)>.60;
  // Push off the front foot, passing it with the rear foot. When strafing,
  // lead into open space with the outside boot.
  feet.lead=lateral?(x>0?0:1):((l.z-r.z)*z<0?0:1);
  feet.contact=lateral?.49:[.79,.69,.63][spec.stage-1];
  feet.swing=0;
  feet.startAdvance=feet.advancing;
 }
 const p=clamp01(travel/distance),from=clamp01((travel-delta)/distance);
 feet.advancing=feet.startAdvance+(1-feet.startAdvance)*smooth(p/.5);
 const reach=[.40,.215,.365][spec.stage-1];
 for(const foot of feet.steps){foot.x-=dx;foot.z-=dz;}
 // A reversal can leave the supporting boot on the wrong side of the
 // body. Land the free foot sooner, without changing its phase abruptly.
 const support=feet.steps[1-feet.lead],before=feet.swing;
 const hurry=1+2.2*smooth((Math.hypot(support.x,support.z)-.43)/.17);
 feet.swing=clamp01(before+(p-from)*hurry/feet.contact);
 if(before<1&&feet.swing===1)feet.landed=from+(1-before)*feet.contact/hurry;
 for(let i=0;i<2;i++){
  const foot=feet.steps[i],lead=i===feet.lead;
  const land=feet.landed??1;
  const a=lead?smooth(before):land<1?smooth((from-land)/(1-land)):0;
  const b=lead?smooth(feet.swing):land<1?smooth((p-land)/(1-land)):0;
  // A planted boot exactly cancels actual capsule travel. Update only the
  // airborne foot's destination if the joystick turns in mid-stride.
  if(b>a){
   const weight=(b-a)/(1-a),sign=i===0?1:-1;
   const remaining=distance*(1-p);
   const goalX=sign*(.188+.08*Math.abs(x))+x*remaining;
   const projected=(lead?1:-1)*reach*z+z*remaining+sign*.12*Math.abs(x);
   const goalZ=Math.max(-.44,Math.min(.57,projected));
   // Keep the stance within a two-leg span, including diagonals or a
   // reversal on an already wide plant inherited from the last strike.
   const support=feet.steps[1-i],rx=goalX-support.x,rz=goalZ-support.z;
   const span=Math.max(1,Math.hypot(rx/.82,rz/(.86+.18*smooth(z))));
   foot.x+=(support.x+rx/span-foot.x)*weight;
   foot.z+=(support.z+rz/span-foot.z)*weight;
  }
  foot.lift=(lead?.164:.072)*Math.sin(Math.PI*b);
 }
}
