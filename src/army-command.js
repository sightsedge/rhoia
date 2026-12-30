// Strategic orders use the last survey of the field. Instinct still decides
// whether a particular soldier can move, fire, evade, or finish an attack.
import {deploy,formations} from './cohesion.js';
import {reliefLine} from './logistics-lab.js';
import {announce,assessArmy,assessSites,canOccupy,distance,fit,inside,
 operational,opposite,sides} from './logistics.js';

const size=formations.line.length;
const live=s=>s.members.filter(e=>e.hp>0);
const centre=units=>({x:units.reduce((n,e)=>n+e.x,0)/units.length,
 z:units.reduce((n,e)=>n+e.z,0)/units.length});
const capacity=s=>s.members.filter(e=>e.hp>0&&canOccupy(e)).length;
// Fragments without command or enough ranks can still fight their way
// out, but a lone standard does not keep a defeated army in the field.
function broken(s,net){
 return capacity(s)<net.rules.occupation||!(s.officer?.hp>0||s.bearer?.hp>0);
}
function nearest(sites,p){
 let best=null,cost=Infinity;
 for(const site of sites){
  const d=distance(site,p);
  if(d<cost){cost=d;best=site;}
 }
 return best;
}
function safe(net,site,side,units){
 return operational(site,side)&&!units.some(e=>e.allegiance!==side&&distance(e,site)<net.rules.safety);
}

function objective(net,s,side,at,assigned,units){
 const enemy=opposite(side),advantage=net.armies[side].momentum-net.armies[enemy].momentum;
 const own=net.sites.filter(site=>site.owner===side);
 const retreat=nearest(own.filter(site=>safe(net,site,side,units)),at);
 const base=nearest(own,at);
 s.supplied=!!base&&operational(base,side);
 s.fallback=retreat;
 s.recoveryFactor=s.supplied?(inside(base,at)?base.rally??1:1):.35;
 if(s.state==='routed'||s.state==='disrupted'||broken(s,net)){
  if(retreat)return {kind:'withdraw',site:retreat};
 }
 let best=null,high=-Infinity;
 for(const site of net.sites){
  const d=distance(site,at),friendly=site.owner===side;
  const pressure=units.filter(e=>e.allegiance===enemy&&distance(e,site)<5).length;
  let kind,priority;
  if(friendly){
   if(site.state==='contested'){
    kind='relieve';priority=(site.source?65:34)+site.value;
   }else if(pressure){
    kind='defend';priority=(site.source?50:21)+Math.min(5,pressure)+(site.defence?3:0);
   }else if(assigned.size&&!site.presence[side]&&site.adjacent.some(n=>n.state==='contested'||n.owner===enemy)){
    kind='reinforce';priority=12+site.value-10*advantage;
   }else continue;
  }else if(!site.owner){
   kind='occupy';priority=32+site.value;
  }else{
   kind='attack';priority=21+site.value+10*advantage;
   // Taking the junction cuts off forward positions. Once the way is
   // open, push for headquarters before the line can be restored.
   if(site.type==='outpost'&&site.adjacent.some(a=>operational(a,side)))priority+=8;
   if(site.source&&site.adjacent.some(a=>a.owner===side))priority+=18;
  }
  const continuity=s.mission?.site===site?3:0;
  const score=priority+continuity-d-(assigned.get(site)||0)*9;
  if(score>high){high=score;best={kind,site};}
 }
 return best??{kind:'defend',site:retreat||nearest(net.sites,at)};
}

export function issueOrders(net,combat){
 const units=combat.enemies.filter(e=>fit(e)&&combat.squadrons[e.squadId]?.state!=='routed');
 for(const side of sides){
  const assigned=new Map();
  for(const squad of combat.squadrons){
   if(squad.members[0].allegiance!==side)continue;
   const troops=live(squad);
   if(!troops.length||squad.withdrawn)continue;
   const at=centre(troops);
   const mission=objective(net,squad,side,at,assigned,units);
   const target=mission.site;
   if(squad.mission?.site!==target||squad.mission.kind!==mission.kind){
    squad.objective={x:target.x,z:target.z};
    // Re-form at the unit's actual position after an engagement. Orders
    // move the anchor, never teleport or reorient committed soldiers.
    if(squad.state!=='routed'){
     squad.anchor=at;
     const d=distance(at,target);
     if(d>2)squad.forward={x:(target.x-at.x)/d,z:(target.z-at.z)/d};
    }
    for(const e of troops)e.thinkIn=0;
   }
   squad.mission=mission;
   assigned.set(target,(assigned.get(target)||0)+1);
  }
 }
}

function standDown(net,combat,player){
 // A fragment that has actually reached safety leaves the active roster.
 // It never replenishes reserves and does not count as a kill.
 const retired=new Set();
 for(const s of combat.squadrons){
  if(s.withdrawn||!s.fallback||!broken(s,net))continue;
  const units=live(s),base=s.fallback;
  if(!units.length||!operational(base,units[0].allegiance))continue;
  if(!units.every(e=>fit(e)&&!e.stagger&&e.mode==='guard'&&distance(e,base)<4.2))continue;
  if(player&&distance(player,base)<5)continue;
  if(!safe(net,base,units[0].allegiance,combat.enemies.filter(fit)))continue;
  s.withdrawn=true;s.state='withdrawn';
  for(const e of units)retired.add(e);
 }
 if(retired.size)combat.enemies=combat.enemies.filter(e=>!retired.has(e));
}

function dispatch(net,combat,side,player,makeActor,clear){
 const army=net.armies[side],rules=net.rules;
 if(army.reserves<size||army.field+size>rules.activeLimit||combat.clock<army.nextDispatch)return;
 const enemy=opposite(side),active=combat.enemies.filter(e=>e.hp>0);
 if(player&&!combat.v.dead)active.push(player);
 const candidates=net.sites.filter(s=>s.deploy&&safe(net,s,side,active));
 const need=net.sites.filter(s=>s.state==='contested'&&s.owner===side);
 const front=need.length?need:net.sites.filter(s=>s.owner===enemy);
 const cost=s=>front.length?distance(s,nearest(front,s)):0;
 candidates.sort((a,b)=>cost(a)-cost(b));
 for(const site of candidates){
  const leader=army.leaders[army.dispatched%army.leaders.length];
  const batch=reliefLine(site,leader);
  // Reserve the whole footprint first. A crowded base costs nothing.
  if(!batch.positions.every(([x,z])=>clear(x,z,.48)&&active.every(e=>Math.hypot(e.x-x,e.z-z)>1)))continue;
  const units=batch.types.map((type,i)=>makeActor(type,net.nextId+i,...batch.positions[i],batch.units[i]));
  const [s]=deploy(batch,units,combat.squadrons.length);
  s.last=s.next=combat.clock;s.seen=combat.eventId;
  combat.enemies.push(...units);combat.squadrons.push(s);
  net.nextId+=size;
  if(side==='opposition')combat.hostileCount+=size;
  army.reserves-=size;army.dispatched++;army.field+=size;
  army.nextDispatch=combat.clock+rules.dispatchInterval;
  announce(net,combat.clock,side,'Reinforcements · '+site.label);
  return;
 }
}

function outcome(net,combat){
 for(const s of net.sites){
  if(s.source&&s.owner&&s.owner!==s.side&&s.state==='controlled')
   return {winner:s.owner,reason:'Headquarters captured'};
 }
 const defeated=sides.filter(side=>{
  const army=net.armies[side];
  if(army.reserves>=size&&net.sites.some(s=>s.deploy&&operational(s,side)))return false;
  // A routed company can still rally at a functioning post. Breaking the
  // line briefly while an Exemplar cuts a junction is not army defeat.
  const refuge=net.sites.some(s=>operational(s,side)&&!s.presence[opposite(side)]);
  return !combat.squadrons.some(s=>s.members[0].allegiance===side&&
   !s.withdrawn&&!broken(s,net)&&(s.state!=='routed'||refuge));
 });
 if(defeated.length===2)return {winner:null,reason:'Both armies broken'};
 if(defeated.length)return {winner:opposite(defeated[0]),reason:'Army broken'};
 return null;
}

export function updateArmies(combat,player,makeActor,clear){
 const net=combat.logistics;
 if(!net||net.result||combat.clock+1e-8<net.next)return;
 net.next=combat.clock+net.rules.interval;
 const changed=assessSites(net,combat,player);
 // Retire only settled bodies, after their equipment has landed. Never
 // recycle an ID or an actor referenced by an in-flight combat action.
 combat.enemies=combat.enemies.filter(e=>{
  if(e.physics?.mode!=='corpse')return true;
  e.settledAt??=combat.clock;
  return combat.clock-e.settledAt<net.rules.retireAfter;
 });
 if(!changed&&combat.clock+1e-8<net.commandAt)return;
 net.commandAt=combat.clock+net.rules.commandInterval;
 standDown(net,combat,player);
 for(const side of sides)assessArmy(net,combat.squadrons,side);
 net.result=outcome(net,combat);
 if(net.result){
  combat.cleared=net.result.winner==='player';
  return;
 }
 for(const side of sides)dispatch(net,combat,side,player,makeActor,clear);
 issueOrders(net,combat);
}
