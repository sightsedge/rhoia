// Strongholds own territory. Cohesion owns the fighting state of each
// squadron. Only an effective change of control invalidates the supply graph.
import {CLASS,PLAYER_SIDE} from './combatants.js';

export const STRONGHOLDS={
 outpost:{label:'Outpost',hx:2.25,hz:2.1,value:1},
 encampment:{label:'Encampment',hx:3.0,hz:2.45,value:2,deploy:true,rally:1.45},
 fort:{label:'Fort',hx:3.1,hz:2.6,value:3,deploy:true,rally:1.15,defence:true},
 headquarters:{label:'Headquarters',hx:3.3,hz:2.7,value:4,source:true,rally:1.25}
};
export const sides=[PLAYER_SIDE,'opposition'];
export const opposite=side=>side===PLAYER_SIDE?'opposition':PLAYER_SIDE;
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const inside=(site,unit)=>Math.abs(site.x-unit.x)<=site.hx&&Math.abs(site.z-unit.z)<=site.hz;
export const operational=(site,side)=>site.state==='controlled'&&site.owner===side&&site.supplied;
export const fit=e=>e.hp>0&&!e.physics?.points;
export const canOccupy=e=>e.classification!==CLASS.exemplar&&e.occupier!==false;

export function createNetwork(config,units){
 const sites=config.sites.map(spec=>({...STRONGHOLDS[spec.type],...spec,owner:spec.side??null,
  state:spec.side?'controlled':'unsecured',supplied:false,adjacent:[],presence:{}}));
 const byId=new Map(sites.map(s=>[s.id,s]));
 const roads=config.links.map(([from,to])=>{
  const a=byId.get(from),b=byId.get(to);
  a.adjacent.push(b);b.adjacent.push(a);
  return [a,b];
 });
 const armies={};
 for(const side of sides){
  const {reserves,leaders}=config.armies[side];
  armies[side]={side,reserves,initialReserves:reserves,leaders,dispatched:0,
   nextDispatch:0,momentum:0,field:units.filter(e=>e.allegiance===side).length};
 }
 const net={bounds:config.bounds,sites,byId,roads,armies,rules:{...config.rules},version:0,next:0,commandAt:0,remainder:0,
  nextId:units.length,notice:null,result:null,overview:true};
 connect(net);
 return net;
}

function connect(net){
 net.version++;
 const queue=[];
 for(const s of net.sites){
  s.supplied=!!(s.source&&s.side===s.owner&&s.state==='controlled');
  if(s.supplied)queue.push(s);
 }
 for(let i=0;i<queue.length;i++){
  const s=queue[i];
  for(const next of s.adjacent){
   if(next.supplied||next.owner!==s.owner||next.state!=='controlled')continue;
   next.supplied=true;queue.push(next);
  }
 }
}

export function announce(net,time,side,text){
 net.notice={side,text,until:time+2.6};
}

// An uncontested flag persists when its garrison marches on. After contact,
// the defenders must still hold the ground or the flag is struck. An
// Exemplar can contest and clear a site but never provides occupation.
export function assessSites(net,combat,player){
 const present=combat.enemies.filter(e=>fit(e)&&combat.squadrons[e.squadId]?.state!=='routed');
 let dirty=false;
 for(const s of net.sites){
  const before=s.state,owner=s.owner;
  const presence=s.presence={player:0,opposition:0};
  const ranks={player:0,opposition:0};
  for(const e of present){
   if(!inside(s,e))continue;
   presence[e.allegiance]++;
   if(canOccupy(e))ranks[e.allegiance]++;
  }
  if(player&&!combat.v.dead&&!player.physics?.points&&inside(s,player))presence.player++;
  if(presence.player&&presence.opposition){
   s.state='contested';
  }else{
   const side=presence.player?PLAYER_SIDE:presence.opposition?'opposition':null;
   if(side&&ranks[side]>=net.rules.occupation)s.owner=side;
   else if(side&&side!==owner||!side&&before==='contested')s.owner=null;
   s.state=s.owner?'controlled':'unsecured';
  }
  if(before!==s.state||owner!==s.owner){
   dirty=true;
   const verb=s.state==='contested'?'contested':!s.owner?'unsecured':s.owner===owner?'held':'secured';
   announce(net,combat.clock,s.state==='controlled'?s.owner:null,s.label+' '+verb);
  }
 }
 if(dirty)connect(net);
 return dirty;
}

// Momentum is an assessment, recomputed from the current army. No combat
// damage, speed, stamina, or Arnaga calculation consumes this value.
export function assessArmy(net,squads,side){
 const a=net.armies[side];
 let strength=0,morale=0,officers=0,territory=0,total=0,supply=0,formations=0;
 for(const s of squads){
  if(s.withdrawn||s.members[0].allegiance!==side)continue;
  const live=s.members.filter(e=>e.hp>0).length;
  strength+=live;morale+=live*s.morale;
  if(live)formations++;
  if(s.officer&&fit(s.officer))officers++;
 }
 for(const s of net.sites){
  total+=s.value;
  if(s.owner!==side||s.state!=='controlled')continue;
  territory+=s.value;
  if(s.supplied)supply+=s.value;
 }
 a.field=strength;
 a.factors={territory:territory/total,strength:Math.min(1,strength/net.rules.activeLimit),
  morale:strength?morale/strength:0,reserves:a.initialReserves?a.reserves/a.initialReserves:0,
  supply:supply/total,officers:formations?officers/formations:0};
 const f=a.factors;
 a.momentum=.20*f.territory+.25*f.strength+.15*f.morale+.10*f.reserves+.20*f.supply+.10*f.officers;
 return a;
}
