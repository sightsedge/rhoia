// Headless CPU benchmark. Run on an idle machine, without the test suite.
// Frame costs exclude Babylon, the browser compositor and touch handling.
import {performance} from 'node:perf_hooks';
import {combat,createCombatant,pressAttack,resetCombat,resolveReflex,tickReflex,updateCombat} from '../src/combat.js';
import {player} from '../src/player.js';
import {startDeath} from '../src/body-physics.js';

const dt=1/60,idle={x:0,y:0};
function reset(name){
 Object.assign(player,{x:0,z:0,vx:0,vz:0,yaw:0,phase:0,distance:0});
 resetCombat(name,'baseline');
 combat.grace=0;
}
function run(frames,fight){
 const samples=[];
 for(let i=0;i<frames;i++){
  const t=performance.now();
  if(fight){
   if(combat.reflex){
    tickReflex(dt);
    if(combat.reflex)resolveReflex(combat.reflex.route.name);
   }
   if(!combat.attackHeld)pressAttack(idle);
  }
  updateCombat(dt,idle);
  samples.push(performance.now()-t);
 }
 return samples;
}
function report(label,samples){
 samples.sort((a,b)=>a-b);
 const {enemies}=combat;
 return {label,NPCs:enemies.length,steps:samples.length,
  mean_ms:(samples.reduce((a,b)=>a+b,0)/samples.length).toFixed(3),
  p95_ms:samples[Math.ceil(.95*samples.length)-1].toFixed(3),
  attacks:enemies.reduce((sum,e)=>sum+e.attackCount,0),
  settled:enemies.filter(e=>e.physics?.mode==='corpse').length};
}
// Fix only the benchmark's dodge and Reflex choices. Restart with the
// same seed so every run follows the same encounter on the same engine.
function fight(name){
 let seed=73;
 Math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/2**32);
 reset(name);
 return report(name,run(600,true));
}
function falls(n){
 reset('duel');
 combat.enemies=Array.from({length:n},(_,i)=>{
  const e=createCombatant('swordsman',i,2*(i%6)-5,2*Math.floor(i/6)-3);
  e.hp=0;startDeath(e,e.type);
  return e;
 });
 const result=report('falls',run(120,false));
 if(result.settled!==n)throw Error('Unsettled bodies: '+(n-result.settled));
 return result;
}
const random=Math.random;
try{
 fight('asymmetry'); // warm up hot paths
 const rows=['duel','infantryLine','pincer','relief','asymmetry'].map(fight);
 console.table([...rows,...[2,6,12,24].map(falls)]);
}finally{Math.random=random;}
