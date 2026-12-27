// Almar's melee clock. Distances are metres at full stick. Wind-up and BAP
// own the action. The separate settle clock runs only when a chain ends.
export const FLOW = [
  {windup:.40, bap:.32, step:.72, drive:.64},
  {windup:.45, bap:.40, step:.56, drive:.86},
  {windup:.50, bap:.36, step:.46, drive:.74}
];
export const REAVE_ARC = 200 * Math.PI / 180;
export const IMPALE_ARC = Math.PI / 5;
export const clamp01 = x => Math.min(1, Math.max(0, x));
const ease = x => x*x*(3-2*x);
export const bapProgress = a => clamp01((a.t-a.windup)/(a.duration-a.windup));

// A little linear travel preserves response at both ends of the drive.
// Integrate differences only. Released or collision-blocked travel is lost.
export function stepDistance(spec, u) {
  const t = clamp01(u/spec.drive);
  return spec.step * (.75*ease(t) + .25*u);
}

export function reaveAngle(u) {
  // Keep the crest and the low finish readable, with a faster centre cut.
  const t=clamp01(u/.94);
  return REAVE_ARC * (.5-t*t*t*(10+t*(6*t-15)));
}
export const thrustReach = (range,u) => 1.85+(range-1.85)*ease(clamp01(u/.56));
// The crown gathers through the first seven frames of the throw. The
// daggers are paid for and committed at BAP entry, then accelerate away.
export const THROW=.31;
export const fanProgress=u=>clamp01((u-THROW)/(.96-THROW));
export const fanReach=(range,u)=>.48+(range-.48)*fanProgress(u);
export function rotateDirection(dir, angle) {
  const c=Math.cos(angle), s=Math.sin(angle);
  return {x:dir.x*c+dir.z*s, z:dir.z*c-dir.x*s};
}

// Use the same radial segments as the rendered weapons. The fan is a
// moving arc, including the gaps between the three dagger heads.
export function strikeSample(a, origin, u) {
  const {dir,spec:s,combo=s.stage}=a;
  const sweep=combo===2, fan=combo===3;
  return {
    x:origin.x,z:origin.z,u,active:!fan||u>=THROW,
    y:sweep?1.88-1.49*ease(clamp01(u/.92)):
      fan?1.51-.55*fanProgress(u):1.025-.08*ease(u),
    dir:sweep?rotateDirection(dir,reaveAngle(u)):dir,
    reach:fan?fanReach(s.range,u):sweep?s.range:thrustReach(s.range,u),
    half:fan?s.angle/2:0, width:fan?.16:sweep?.12:s.radius
  };
}

export function intersectsStrike(sample, target, radius) {
  if(sample.active===false)return false;
  const {x,z,dir,reach,half,width}=sample;
  const dx=target.x-x, dz=target.z-z, r=radius+width;
  const f=dx*dir.x+dz*dir.z, side=Math.abs(dx*dir.z-dz*dir.x);
  if (f < -r || dx*dx+dz*dz > (reach+r)**2) return false;
  if (half) {
    if (side<=f*Math.tan(half)) return Math.abs(Math.hypot(dx,dz)-reach)<=r;
    return (f-reach*Math.cos(half))**2+(side-reach*Math.sin(half))**2<=r*r;
  }
  return f>=0 && side*side+Math.max(0,f-reach)**2<=r*r;
}

// Upper bound on blade-tip travel per substep, even when a mobile frame
// straddles the fastest part of the swing. The same slices move the actor.
export function strikeSteps(a,from,to) {
  const s=a.spec;
  const path=a.combo===2 ? s.range*REAVE_ARC*1.875/.94 : a.combo===3 ? (s.range-.48)/(.96-THROW) : 4;
  return Math.max(1, Math.ceil((to-from)*(path+2)/.15));
}

// Local leg targets use collision-resolved travel. One boot supports the
// transfer while the other steps, reversing the lead for backward steps.
export function stepOffset(action,side) {
  if(!action?.travelActual||action.phase!=='bap')return [0,0,0];
  const p=stepDistance(action.spec,action.u)/action.spec.step;
  const lead=side===action.lead;
  const foot=clamp01(2*p-(lead?0:1));
  const factor=(foot-p)/Math.max(.001,p);
  const height=.11*Math.sin(Math.PI*foot)*Math.min(1,action.travelActual/.08);
  return [action.localX*factor,height,action.localZ*factor];
}
