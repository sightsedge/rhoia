// Squadron intent runs on a slower clock. Instinct owns all weapon and body clocks.
import {hostile,INSTINCT} from './combatants.js';
export const COHESION={interval:.25,march:1.22,contact:4.3,command:6,signal:8,
 rout:.22,shake:.44,rally:.52,minFlight:3,regroup:.67};
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const clamp=v=>Math.max(0,Math.min(1,v));
const active=e=>e?.hp>0&&!e.physics?.points;
const mean=(units,key)=>units.reduce((n,e)=>n+e[key],0)/units.length;
const centre=units=>({x:mean(units,'x'),z:mean(units,'z')});

// Pike front, sword on the flank, shot on the open wing, command behind.
// Offsets are lateral and forward metres in the squadron's frame.
export const formations={
 line:[[-1.12,1],[1.12,1],[-3.35,.6],[3.35,0],[0,-.55],[-1.9,-1.6]],
 column:[[-.9,1],[.9,1],[-.9,-.65],[.9,-.65],[.9,-2.3],[-.9,-2.3]]
};
export function station(s,index,anchor=s.anchor){
 const [side,ahead]=formations[s.formation][index],{x,z}=s.forward;
 return {x:anchor.x+side*z+ahead*x,z:anchor.z-side*x+ahead*z};
}
export function drill(){
 const types=[],positions=[],units={},squadrons=[];
 for(const direction of [-1,1]){
  const ally=direction===1,first=types.length;
  const s={first,formation:ally?'column':'line',deployAfter:1.2,
   forward:{x:0,z:direction},home:{x:0,z:ally?-5.45:6},
   objective:{x:0,z:3*direction},officer:4};
  squadrons.push(s);
  for(const [i,type] of ['pikeman','pikeman','swordsman','gunner','vanguard','swordsman'].entries()){
   const p=station(s,i,s.home),id=types.length;
   positions.push([p.x,p.z]);types.push(type);
   const team=ally?{allegiance:'player',tint:[.43,.96,.85]}:{};
   if(i===5)team.attachments=[{kind:'standard',field:ally?'#217978':'#94322e'}];
   if(Object.keys(team).length)units[id]=team;
  }
 }
 return {label:'Cohesion Drill',description:'Two opposing units · 6 per side',types,units,positions,squadrons};
}
export function deploy(lineup,actors,offset=0){
 return (lineup.squadrons||[]).map((spec,i)=>{
  const members=actors.slice(spec.first,spec.first+formations[spec.formation].length);
  const s={...spec,anchor:{...spec.home},members,officer:members[spec.officer],
   bearer:members.find(e=>e.attachments.some(a=>a.kind==='standard')),
   morale:.82,cohesion:1,state:'formed',seen:0,age:0,last:0,next:i*.08};
  for(const e of members){
   e.squadId=i+offset;e.yaw=e.moveYaw=Math.atan2(s.forward.x,s.forward.z);
   e.order={intent:'hold'};
  }
  return s;
 });
}
function observe(s,live,scene,dt,command,flag,nearby){
 const {player,visible,events,time}=scene;
 let shock=0;
 for(const cue of events){
  if(cue.id<=s.seen)continue;
  s.seen=cue.id;
  if(time-cue.time>INSTINCT.eventLifetime)continue;
  const own=s.members.includes(cue.source);
  if(!own&&!live.some(e=>gap(e,cue)<COHESION.signal&&visible(e,cue)))continue;
  const enemy=hostile(live[0],cue.source);
  if(cue.kind==='casualty'){
   if(own)shock-=cue.source===s.officer ? .32 : cue.source===s.bearer ? .28 : .15;
   else shock+=enemy ? .045 : -.05;
  }
  if(cue.kind==='burst')shock+=enemy?-.14:.06;
  if(cue.kind==='collapse')shock+=enemy ? .22 : -.24;
 }
 const fear=mean(live,'fear');
 const witness=scene.witness&&live.some(e=>gap(e,player)<COHESION.signal&&visible(e,player));
 // In a mixed fight both sides may manifest at once. Apply each side's
 // influence once, independently of the order in the spatial grid.
 let friendly=false,opposing=false;
 if(!witness)for(const o of nearby){
  if(!o.v||o.mode!=='windup'||!o.special||!live.some(e=>visible(e,o)))continue;
  if(hostile(live[0],o))opposing=true;else friendly=true;
 }
 const presence=witness?(hostile(live[0],player)?-.19:.13):
  (friendly ? .06 : 0)-(opposing ? .08 : 0);
 // Attrition limits how much confidence proximity alone can restore.
 const losses=1-live.length/s.members.length;
 const support=(command ? .022 : 0)+(flag ? .016 : 0);
 const strain=.017+fear*.085+(1-s.cohesion)*.05+losses*.07;
 const recovery=s.recoveryFactor??1;
 const change=support*recovery+presence-strain;
 // Once a depleted formation has successfully regrouped, its empty
 // files no longer cause a morale spiral on an uncontested march.
 const marching=s.mission&&s.state==='formed'&&s.supplied&&s.morale>=COHESION.shake;

 const atRest=change>0&&s.morale>=.87&&presence===0;
 s.morale=clamp(s.morale+shock+dt*(atRest?0:marching&&presence===0?Math.max(0,change):change));
 return witness&&hostile(live[0],player);
}
function issue(s,scene,grid,combat){
 const cfg=COHESION,live=s.members.filter(e=>e.hp>0);
 if(!live.length){s.state='destroyed';s.cohesion=0;return;}
 const dt=Math.min(scene.time-s.last,cfg.interval*2);
 s.last=scene.time;s.age+=dt;
 const middle=centre(live);
 const command=active(s.officer)&&!s.officer.stagger&&gap(s.officer,middle)<cfg.command;
 const flag=active(s.bearer)&&gap(s.bearer,middle)<cfg.command;
 // Infantry-only lines can carry out a prearranged march while their
 // standard is visible. Losing an officer never grants standing orders.
 const drilled=s.standingOrders&&!s.officer&&flag;
 // In the laboratory an army order can also reach a surviving
 // standard. Only a living local officer contributes command morale.
 const directed=command||drilled||!!s.mission&&flag;
 // Losing the last secure base forces a local retreat. Do not route
 // troops back into an isolated or enemy-held starting stronghold.
 const fallback=s.fallback??(s.mission?s.anchor:s.home);
 const recovery=s.recoveryFactor??1;
 const canRally=!s.mission||s.fallback&&gap(middle,s.fallback)<cfg.command;
 const nearby=grid.around(middle,cfg.signal);
 const contact=nearby.some(o=>hostile(live[0],o)&&
  live.some(e=>gap(e,o)<cfg.contact&&scene.visible(e,o)));
 // The commander opens the marching column into a fighting line.
 // Retain each soldier's identity and let the movement solver close the gap.
 if(command&&s.formation==='column'&&(contact||gap(s.anchor,s.home)>=s.deployAfter)){
  s.formation='line';
 }
 // Measure displacement from the moving ranks separately from willingness.
 let alignment=0;
 for(const [i,e] of s.members.entries()){
  if(!active(e))continue;
  alignment+=clamp(1-Math.max(0,gap(e,station(s,i))-.65)/3.8);
 }
 s.cohesion=alignment/live.length;
 const threatened=observe(s,live,scene,dt,command,flag,nearby);
 const old=s.state;
 // Closing files under cover of the standard is possible without an officer.
 // A scattered, leaderless group cannot initiate a fresh organised advance.
 const scattered=s.cohesion<.35;
 const shaken=s.morale<cfg.shake;
 const safe=canRally&&!contact&&(command||flag)&&!threatened;
 if(old==='routed'){
  if(safe&&s.age>=cfg.minFlight){
   s.morale=clamp(s.morale+dt*recovery*(command ? .18 : .11));
   if(s.morale>=cfg.rally){s.state='regrouping';s.anchor={x:fallback.x,z:fallback.z};}
  }
 }else if(s.morale<=cfg.rout)s.state='routed';
 else if(old==='regrouping'&&s.cohesion<cfg.regroup&&s.age<5)s.state='regrouping';
 else if(old==='disrupted'&&safe&&s.age>1.2){
  s.morale=clamp(s.morale+dt*recovery*.11);
  if(s.morale>=cfg.rally)s.state='regrouping';
 }else if(shaken||scattered||!command&&!flag)s.state='disrupted';
 else s.state=contact?'engaged':'formed';
 if(s.state!==old){
  s.age=0;
  const label={routed:'ROUT',regrouping:'RALLY',disrupted:'DISRUPTED'}[s.state];
  if(label)combat.texts.push({target:flag?s.bearer:command?s.officer:live[0],value:label,life:1.2,color:'#edc486'});
 }
 // Give the files time to reform after a rout before they close again.
 s.command=s.state==='routed'?'retreat':s.state==='regrouping'?'rally':
  !directed||s.state==='disrupted'?'hold':contact?'engage':'advance';
 if(s.state==='formed'&&directed&&s.cohesion>=(s.mission ? .5 : cfg.regroup)){
  const distance=gap(s.anchor,s.objective),step=Math.min(1,cfg.march*dt/Math.max(.001,distance));
  s.anchor.x+=(s.objective.x-s.anchor.x)*step;
  s.anchor.z+=(s.objective.z-s.anchor.z)*step;
 }
 const rally=flag?s.bearer:command?s.officer:middle;
 for(const [i,e] of s.members.entries()){
  if(e.hp<=0)continue;
  if(s.state!==old)e.thinkIn=0;
  const routed=s.state==='routed',broken=s.state==='disrupted';
  const bearer=e===s.bearer;
  const withdrawing=s.mission?.kind==='withdraw';
  const point=station(s,i,routed||withdrawing?fallback:s.anchor);
  if(s.mission&&live.length<=3){
   const origin=routed||withdrawing?fallback:s.anchor;
   point.x=origin.x+(point.x-origin.x)*.6;point.z=origin.z+(point.z-origin.z)*.6;
  }
  const hears=directed&&gap(e,command?s.officer:s.bearer)<=cfg.command;
  if(routed)e.order={intent:'rout',point};
  else if(withdrawing||s.state==='regrouping')e.order={intent:'regroup',point};
  else if(broken&&e!==rally&&gap(e,rally)>2.8)e.order={intent:'regroup',point:{x:rally.x,z:rally.z}};
  else if(broken)e.order={intent:'hold'};
  else if(!directed&&!contact)e.order={intent:'hold'};
  else if(bearer||s.state==='formed'||!hears||gap(e,point)>4)
   e.order={intent:'station',point,leash:bearer ? .9 : 1.8};
  else e.order={intent:'engage',station:point};
 }
}
export function updateSquadrons(combat,scene,grid){
 for(const s of combat.squadrons||[]){
  if(scene.time<s.next||s.state==='destroyed'||s.withdrawn)continue;
  s.next=scene.time+COHESION.interval;
  issue(s,scene,grid,combat);
 }
}
