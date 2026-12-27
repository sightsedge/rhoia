import {ENGAGEMENT,engagementTarget,directionTo,RECOVERY,locked,lockRecovery,tickRecovery,swordContact,canParry,riposteSpec,facingEachOther,directionalTarget,reachableTarget,lockableTarget,ALMAR_LOCK_RADIUS} from './engagement.js';
import {WITNESS,newWitness,extendWitness,dominanceSample,dominanceSamples,dominanceHit,witnessVisuals} from './witness.js';
import {MOVEMENT_EPSILON} from './control-math.js';
import {BODY_MASS} from './anatomy.js';
import {enemyCharacterState} from './character-state.js';
import {applyImpulse,startDeath,stepPhysics,physicsBusy,applyContactImpulse,armQuickRecovery,applySweepImpulse} from './body-physics.js';
import {drawPhysicsProxy,drawPinnedProxy} from './physics-proxy.js';
import { player, updatePlayer } from './player.js';
import {startDischargeCinema} from './fluidity.js';
import {startStance,moveStance} from './flow-steps.js';
import {bapProgress,stepDistance,strikeSample,strikeSteps,intersectsStrike} from './flow.js';
import { valid, obj, world,resetProps } from './world.js';
import {blastProps,strikeProps,stepProps,propBlocked,kickProp,damageProp} from './prop-physics.js';
import { SKILLS,PLAYER_SKILLS } from './skills.js';
import {sweepPhase,sweepContact,makeWayVisuals} from './make-way.js';
import {stayTarget,stayEligible,newJavelin,advanceJavelin,makePin,stayWindupVisual,STAY_IMPACT_CAMERA} from './stay.js';
import {ALMAR_BA_RADIUS,almarAttackSpec,fanOccluded,manifestationVisuals,newWeaponDrop,advanceWeaponDrop} from './manifestation.js';
import {PROPS} from './prop-definitions.js';
import { COMBO_WINDOW,nextStage } from './swordsmanship.js';
import { screenDirection,facing,shapeHit,sweptMove,newVitals,addStrain,takeDamage,damagePacket,receiveDamage,recover,tickVitals,canStart,skillTarget,strainLevel,arnagaPower,strainCost,channelRefocus } from './combat-math.js';
import { REFLEX,enemyAttack,directHP,reflexEligible,clockStep,enemyMotionStep,trackAngle,attackPhases,REFLEX_DIRECTIONS } from './instinct-math.js';
import { LEVELS } from './strain-config.js';
import { preferredDistance,selectAttackers,opening,flankDirection,rearPosition,separation,attackLane,roomToStrike,tacticalPositions,movementClearance,SPACE } from './enemy-tactics.js';
import { enemyType,nextEnemySpecial,ENCOUNTERS } from './enemy-types.js';
import { M } from './geometry.js';
import {practitionerAttack,committedPractitionerAttack,wantsRefocus,focusDuration,playerThreat,escapeRoute,reactiveEvasion} from './practitioner.js';
import {attackContains} from './swordsmanship.js';
import {newRecovery,recoveryCorner,advanceRecoveryClock} from './recovery-math.js';
export const combat={encounter:'baseline',v:newVitals(100),cooldowns:{},action:null,witness:null,witnessEnd:null,baRecovery:null,attackHeld:false,fan:null,enemies:[],javelins:[],stayImpact:null,manifestationFade:null,effects:[],texts:[],kills:0,cleared:false,discharges:[],speech:null,speechSeq:0,voiceDelay:0,flash:0,refocusInterrupt:0,playerStagger:0,combo:0,comboTimer:0,swordImpact:null,dischargeCinema:null,dischargeAudio:null,hitstop:0,message:'',messageTime:0,grace:2,reflex:null,recovery:null,reflexTrail:null,hpReveal:0,attackSerial:0};
const spawns=[[-6,-4],[6,4],[-5,5],[5,-5]];
function spawnEncounter(){
 const types=ENCOUNTERS[combat.encounter].types;
 combat.enemies=types.map((type,i)=>{const [x,z]=types.length===1?[0,4]:spawns[i],hp=enemyType({type}).hp;return {x,z,type,id:i,v:type==='practitioner'?newVitals():null,focusCD:0,focusDuration:0,collapseTime:0,committedAttack:null,skillCD:{},combo:0,comboTimer:0,threatTime:0,lastEvasionAction:null,attackOrigin:null,yaw:Math.atan2(-x,-z),moveYaw:Math.atan2(-x,-z),vx:0,vz:0,hp,maxHP:hp,mode:'guard',timer:0,flash:0,stagger:0,attackCD:1.6+i*.65,wait:0,side:i%2?1:-1,orbitTime:0,walkPhase:0,walkBlend:0,speech:null,barkDelay:0,barks:0,special:false,lungeRemaining:0,stepX:0,stepZ:0,attackCount:0,openTime:0};});
 combat.grace=1.8;
}
export function resetCombat(encounter='baseline',arena=encounter){
 player.baRadius=ALMAR_BA_RADIUS;player.lockRadius=ALMAR_LOCK_RADIUS;player.manifestationHand=null;player.physics=null;player.rigPose=null;player.attackLock=0;player.recoil=null;player.pendingDischarge=null;
 Object.assign(combat,{reaction:null,encounter:Object.hasOwn(ENCOUNTERS,encounter)?encounter:'baseline',v:newVitals(100),cooldowns:Object.fromEntries(Object.keys(PLAYER_SKILLS).map(k=>[k,0])),action:null,witness:null,witnessEnd:null,baRecovery:null,attackHeld:false,fan:null,enemies:[],javelins:[],stayImpact:null,manifestationFade:null,effects:[],texts:[],kills:0,cleared:false,discharges:[],speech:null,speechSeq:0,voiceDelay:0,flash:0,refocusInterrupt:0,playerStagger:0,combo:0,comboTimer:0,swordImpact:null,dischargeCinema:null,dischargeAudio:null,hitstop:0,message:'',messageTime:0,grace:2,reflex:null,recovery:null,reflexTrail:null,hpReveal:0,attackSerial:0});Object.assign(combat,{engaged:null,selectedTarget:null,clock:0,riposte:null,riposteUntil:0,buffer:null,contacts:[],tacticalAt:0,tacticalCenter:null});combat.arena=arena==='proving'?'proving':'baseline';resetProps(combat.arena);spawnEncounter();
}
function message(s){combat.message=s;combat.messageTime=1.7;}
function clear(x,z,tx,tz){const dx=tx-x,dz=tz-z,d=Math.hypot(dx,dz),n=Math.ceil(d/.2);for(let i=1;i<n;i++)if(!valid(x+dx*i/n,z+dz*i/n,.03))return false;return true;}
export function nextAttackStage(){return nextStage(combat.combo,combat.comboTimer);}
export function highlightTarget(dir){return directionalTarget(player,combat.enemies,dir,clear);}
function releaseTarget(){combat.selectedTarget=combat.engaged=null;}
function validTarget(target){return lockableTarget(player,target,clear)&&combat.enemies.includes(target);}
function syncTarget(){
 if(combat.witness)return;
 if(!validTarget(combat.selectedTarget))releaseTarget();
 const a=combat.action;
 if(a?.id==='attack'&&a.target){
  const limit=a.target===combat.selectedTarget?player.lockRadius:player.baRadius;
  if(!reachableTarget(player,a.target,clear,limit))a.target=null;
 }
}
export function selectTarget(target){
 if(!validTarget(target))return false;
 combat.selectedTarget=combat.engaged=target;
 return true;
}
// An unlocked swing samples live intent once per wind-up. Only a deliberate
// selection survives into the next swing. A lock never moves the actor.
export function attackPreview(dir=null,input=null){
 const stick=input&&Math.hypot(input.x,input.y)>=MOVEMENT_EPSILON?screenDirection(input.x,input.y):null;
 const lock=validTarget(combat.selectedTarget)?combat.selectedTarget:null;
 const target=dir?highlightTarget(dir):lock||engagementTarget(player,combat.enemies,stick,null,clear,player.baRadius,.95);
 return {dir:target?directionTo(player,target):dir||stick||facing(player.yaw),target,reachable:reachableTarget(player,target,clear)};
}
function resetCombo(){combat.combo=0;combat.comboTimer=0;combat.baRecovery=null;}
function finishAttack(stage,window=COMBO_WINDOW){
 combat.combo=stage%3;
 combat.comboTimer=window;
}
export function stayPreview(dir=null){const target=stayTarget(player,combat.enemies,dir,combat.selectedTarget,SKILLS.stay.range,clear);return {target,dir:target?directionTo(player,target):dir||facing(player.yaw)};}
export function aimDirection(id){if(id==='witness'||id==='dominance'||combat.witness&&id==='attack')return facing(player.yaw);return id==='attack'?attackPreview().dir:id==='stay'?stayPreview().dir:skillTarget(SKILLS[id],player,combat.enemies,clear);}
export function available(id){
 if(combat.witness)return (id==='attack'||id==='dominance')&&combat.witness.phase==='active'&&combat.witness.remaining>1e-8&&!combat.action&&!combat.v.dead;
 if(id==='dominance'||id==='witness'&&(strainLevel(combat.v)!==4||combat.v.collapsed||combat.dischargeCinema||player.pendingDischarge))return false;
 return !!PLAYER_SKILLS[id]&&(id!=='stay'||!!stayPreview().target)&&!combat.reflex&&!combat.recovery&&!locked(player)&&combat.playerStagger<=0&&(id!=='focus'||strainLevel(combat.v)>1)&&canStart(combat.v,id==='attack'?almarAttackSpec(nextAttackStage()):SKILLS[id],combat.cooldowns[id]||0,combat.action!==null);}
export function canBuffer(id){if(combat.witness){const w=combat.witness,a=combat.action;return (id==='attack'||id==='dominance')&&!w.queued&&w.remaining>1e-8&&(w.phase==='activation'||a?.id==='dominance'&&a.t+1e-8>=a.windup+a.spec.sweep);}
 if(id==='witness'||id==='dominance'||!PLAYER_SKILLS[id]||id==='focus'||id==='stay'&&!stayPreview().target)return false;
 const a=combat.action;
 if(!a||combat.v.dead||combat.reflex||combat.recovery||locked(player)||combat.playerStagger>0||player.pendingDischarge)return false;
 if(id==='attack'&&a.id==='attack')return !combat.v.collapsed;
 return a.hit&&a.duration-a.t<=ENGAGEMENT.buffer&&!(combat.cooldowns[id]>ENGAGEMENT.buffer)&&(!combat.v.collapsed||!(id==='attack'?almarAttackSpec(nextAttackStage()):SKILLS[id])?.strain);
}
export function requestCast(id,dir,input={x:0,y:0}){
 if(combat.witness){if(id!=='attack'&&id!=='dominance')return false;if(startDominance())return true;if(canBuffer(id)){combat.witness.queued=true;return true;}return false;}
 if(id==='attack'&&dir){
  // Dragging onto empty ground unlocks. A live stick still has priority.
  if(aimAttack(dir)||Math.hypot(input.x,input.y)>=MOVEMENT_EPSILON)dir=null;
 }
 const target=id==='stay'?stayPreview(dir).target:null;
 if(id==='stay'&&!target)return false;
 if(cast(id,dir,input,target))return true;
 if(!canBuffer(id))return false;
 // A tap owns one following BAP. Never expire it halfway through a wind-up.
 const chain=id==='attack'&&combat.action.id==='attack';
 combat.buffer={id,dir,target,input:{...input},expires:chain?Infinity:combat.clock+ENGAGEMENT.buffer+.06};
 return true;
}
export function pressAttack(input){
 if(combat.witness||combat.v.dead||combat.v.collapsed||combat.reflex||combat.recovery)return false;
 combat.attackHeld=true;
 return requestCast('attack',null,input);
}
export function releaseAttack(){combat.attackHeld=false;}
export function aimAttack(dir,started=null,input=null){
 const target=highlightTarget(dir);
 if(!selectTarget(target))releaseTarget();
 if(started&&started===combat.action&&started.id==='attack'&&!started.hit){
  const stick=input&&Math.hypot(input.x,input.y)>=MOVEMENT_EPSILON;
  const preview=!target&&stick?attackPreview(null,input):null;
  started.target=target||preview?.target||null;
  started.stick=preview?screenDirection(input.x,input.y):null;
  started.dir=target?directionTo(player,target):preview?.dir||dir;
  setFacing(started.dir);
 }
 return target;
}
export function cancelAttack(started,queued){
 releaseAttack();
 if(queued&&queued===combat.buffer)combat.buffer=null;
 if(started&&started===combat.action&&!started.hit){
  combat.action=null;resetCombo();
 }
}
export function clearCombatBuffer(){combat.buffer=null;releaseAttack();if(combat.witness)combat.witness.queued=false;}
function setFacing(dir){player.yaw=Math.atan2(dir.x,dir.z);}
function effect(id,x,z,dir,stage=0){combat.effects.push({id,x,z,dir,stage,life:.27,max:.27});}
function damageText(target,kind,amount){if(amount>0)combat.texts.push({target,kind,value:String(Math.floor(amount)),life:.75,color:kind==='strain'?'#e5c58a':'#e99a8b'});}
function damageEnemy(e,packet,stagger,color,source='skill',committed=false){
 if(e.hp<=0||e.mode==='dodge')return;
 const wasFocus=e.mode==='focus',result=receiveDamage(e.v,packet),levels=result.levels;
 const amount=Math.min(result.amount,e.v?Infinity:e.hp);
 e.hp=e.v?e.v.hp:Math.max(0,e.hp-amount);e.flash=.18;
 if(amount>0||e.hp===0){
  if(e.hp===0)e.pin=null;
  e.vx=e.vz=0;e.lungeRemaining=0;e.stagger=Math.max(e.stagger,stagger*enemyType(e).stagger);e.mode=e.pin?'pinned':'guard';e.committedAttack=null;e.timer=0;e.wait=0;e.attackCD=Math.max(e.attackCD,e.v?(e.v.collapsed?.15:.30):.65);if(e.v){e.combo=0;e.comboTimer=0;}
 }
 damageText(e,result.kind,amount);
 if(wasFocus&&amount>0){e.focusCD=.7;combat.texts.push({target:e,value:'INTERRUPTED',life:.65,color:'#e1c4aa'});}
 if(e.hp===0){const dx=e.x-player.x,dz=e.z-player.z,n=Math.hypot(dx,dz)||1;startDeath(e,e.type||'swordsman',{x:dx/n,z:dz/n});combat.kills++;if(extendWitness(combat.witness,e))combat.texts.push({target:player,value:'+2s',life:.9,color:'#ffe0a1'});combat.texts.push({target:e,value:'DEFEATED',life:.75,color:'#e1d0a7'});}
 if(levels.length)discharge(levels,e);
}
// Threshold crossings retain their cinematic sequence, but pure-force
// Discharges cannot generate new threshold crossings by themselves.
const dischargeQueue=[];let processingDischarge=false;
function discharge(levels,source=player){
 if(source.pendingDischarge){levels=[...source.pendingDischarge.levels,...levels];source.pendingDischarge=null;}
 if(!levels.length)return;
 dischargeQueue.push({levels,source});
 if(processingDischarge)return;
 processingDischarge=true;
 try{while(dischargeQueue.length)processDischarge(dischargeQueue.shift());}
 finally{processingDischarge=false;dischargeQueue.length=0;}
}
function deferDischarge(source,levels,action){if(!levels.length)return;source.pendingDischarge={levels:[...(source.pendingDischarge?.levels||[]),...levels],action};}
// Flush once the action has finished OR has been interrupted after execution.
// A burst may interrupt another paid action, so drain until stable.
function flushPending(){for(let pass=0;pass<=combat.enemies.length;pass++){let changed=false;for(const a of [player,...combat.enemies]){const p=a.pendingDischarge;if(!p)continue;const active=a===player?combat.action===p.action&&!combat.v.dead: a.hp>0&&a.committedAttack===p.action&&['windup','recovery'].includes(a.mode);if(!active){discharge([],a);changed=true;}}if(!changed)break;}}
function processDischarge({levels,source}){
 if(source===player&&combat.witness)return;
 const own=source===player,highest=Math.max(...levels);
 lockRecovery(source,RECOVERY[highest]);
 if(own){combat.buffer=null;releaseTarget();combat.riposte=null;resetCombo();if(combat.action?.id!=='reflex')combat.action=null;}
 else if(source.mode==='windup'){stopStrike(source);source.attackCD=Math.max(source.attackCD,.5);}
 for(const level of levels){
  // Resolve each threshold at the source's CURRENT position, after earlier pushes.
  const x=source.x,z=source.z,s=LEVELS[level-1];
  combat.dischargeCinema=startDischargeCinema([level],combat.dischargeCinema,source,{x,z});
  combat.discharges.push({level,x,z,life:.64,max:.64,radius:s.radius,color:s.color,source,cinematic:true});
  if(own)combat.flash=Math.max(combat.flash,level===5?.55:.26);
  if(level===5){
   if(own)message('ARNAGA COLLAPSE');
   else {source.collapseTime=0;combat.texts.push({target:source,value:'COLLAPSE',life:1,color:s.color});}
   continue;
  }
  applyDischargeForce(source,x,z,level,s);
  if(own)message('STRAIN '+s.roman+' · DISCHARGE');
  else combat.texts.push({target:source,value:'DISCHARGE '+s.roman,life:.75,color:s.color});
 }
 const s=LEVELS[highest-1];
 if(own){
  if(combat.voiceDelay<=0||highest===5){combat.speech={target:player,id:++combat.speechSeq,text:s.lines[(combat.speechSeq-1)%s.lines.length],level:highest,life:2.3};combat.voiceDelay=2.5;}
  try{navigator.vibrate?.(highest>=4?[35,35,50]:25);}catch{}
 }else if(source.barkDelay<=0||highest===5){source.speech={target:source,id:++combat.speechSeq,text:s.lines[(combat.speechSeq-1)%s.lines.length],level:highest,life:2.3};source.barkDelay=2.5;}
}
function applyDischargeForce(source,x,z,level,s,dispel=false){
  blastProps(world.dynamic,x,z,level,s.radius,clear,!dispel);
  // Apply momentum, not position. The fixed-step body solver integrates it
  // on subsequent simulation steps. Corpses are movable too.
  const actors=[player,...combat.enemies].filter(a=>a!==source&&(a===player?!combat.witness&&(!combat.v.dead||!!a.physics):a.hp>0||!!a.physics));
  const affected=actors.map(a=>({a,dx:a.x-x,dz:a.z-z,d:Math.hypot(a.x-x,a.z-z)}))
   .filter(t=>t.d<=s.radius+.3&&clear(x,z,t.a.x,t.a.z));
  for(const {a,dx,dz,d} of affected){
   const dir=d>1e-5?{x:dx/d,z:dz/d}:facing(a.yaw||0);
   a.pin=null;a.recoil=null;const body=applyImpulse(a,a===player?'almar':a.type||'swordsman',level,dir,d,s.radius,a===player?combat.v.dead:a.hp<=0);if(a===player&&body?.mode==='ragdoll'&&!body.recoveryBurst)body.recoveryBurst=combat.dischargeCinema.bursts.at(-1);lockRecovery(a,RECOVERY[level]);
  }
  // Pure impulse: no HP/Strain changes, damage numbers, or damage callbacks.
  // Even a wall-blocked target feels the shock and loses its committed action.
  for(const {a} of affected){
   if(a===player?combat.v.dead:a.hp<=0)continue;
   if(a===player){
    combat.buffer=null;releaseTarget();
    const wasFocus=combat.action?.id==='focus';
    combat.action=null;resetCombo();combat.playerStagger=Math.max(combat.playerStagger,s.stagger);
    if(wasFocus){combat.refocusInterrupt=.45;message('REFOCUS INTERRUPTED');}
   }else{
    const wasFocus=a.mode==='focus';
    a.lungeRemaining=0;a.stagger=Math.max(a.stagger,s.stagger*enemyType(a).stagger);
    a.mode='guard';a.committedAttack=null;a.timer=0;a.wait=0;a.threatTime=0;
    a.attackCD=Math.max(a.attackCD,a.v?(a.v.collapsed?.15:.30):.65);
    if(a.v){a.combo=0;a.comboTimer=0;}
    if(wasFocus){a.focusCD=.7;combat.texts.push({target:a,value:'INTERRUPTED',life:.65,color:'#e1c4aa'});}
   }
  }
}
export function tickWitnessDispel(){
 const end=combat.witnessEnd;if(!end?.pendingForce)return false;
 const b=end.burst;if(end.cinema===combat.dischargeCinema&&b&&end.cinema.elapsed+1e-8<b.start+b.duration*.40625)return false;
 end.pendingForce=false;const o=b?.origin||player;applyDischargeForce(player,o.x,o.z,4,LEVELS[3],true);return true;
}
export function debugDischarge(level){
 if(combat.arena!=='proving'||combat.v.dead||combat.reflex||combat.witness||!Number.isInteger(level)||level<2||level>4)return false;
 discharge([level],player);return true;
}
function propContains(s,o,d,p,r){return s.shape==='corridor'?Math.hypot(p.x-o.x,p.z-o.z)<=s.range+r&&(p.x-o.x)*d.x+(p.z-o.z)*d.z>=-r&&Math.abs((p.x-o.x)*d.z-(p.z-o.z)*d.x)<=s.radius+r:shapeHit(s,o.x,o.z,d,p.x,p.z,r);}
function bladeContact(e,kind){
 combat.reaction={at:combat.clock,parry:true};
 const d=directionTo(player,e);combat.contacts.push({x:(player.x+e.x)/2,z:(player.z+e.z)/2,y:1.0,dir:d,kind,life:.25,max:.25});combat.swordImpact={stage:2,count:1,metal:true};combat.hitstop=Math.max(combat.hitstop,.075);
 combat.texts.push({target:e,value:kind,life:.65,color:'#f0d7a1'});
 try{navigator.vibrate?.(22);}catch{}
}
function stopStrike(e){e.mode='guard';e.timer=0;e.committedAttack=null;e.lungeRemaining=0;e.vx=e.vz=0;}
function clash(e){
 const d=directionTo(player,e);player.recoil={dir:{x:-d.x,z:-d.z},distance:.44,remaining:.24};e.recoil={dir:d,distance:.44*BODY_MASS.almar/BODY_MASS[e.type],remaining:.24};player.vx=player.vz=0;
 bladeContact(e,'CLASH');combat.action=null;combat.buffer=null;resetCombo();combat.playerStagger=Math.max(combat.playerStagger,.30);
 stopStrike(e);e.stagger=Math.max(e.stagger,.32);e.attackCD=.42;e.parryCD=Math.max(e.parryCD||0,.65);
}
function enemyParry(e,a){
 // A paid, ordinarily parried strike still completes its combo stage.
 // Mutual clashes and damage interruptions retain their existing resets.
 bladeContact(e,'PARRIED');combat.action=null;combat.buffer=null;finishAttack(a.combo);combat.playerStagger=Math.max(combat.playerStagger,.22);
 e.mode='counter';e.timer=.16;e.committedAttack=null;e.vx=e.vz=0;e.lungeRemaining=0;e.parryCD=2.1;e.attackCD=0;
}
function mutualContact(e,a,attack){
 const o=enemyStrikeOrigin(e),d=e.attackDir||facing(e.yaw);
 return !!a&&swordContact(player,e,a,attack,clear)&&enemyHits({...attack,shape:attack.shape||'cone'},o,d,player)&&clear(o.x,o.z,player.x,player.z)&&attackContains(a.spec||almarAttackSpec(a.combo),player,a.dir,e);
}
function impact(a){
 const s=a.spec||(a.id==='attack'?almarAttackSpec(a.combo):SKILLS[a.id]),v=combat.v;
 if(a.id==='focus'||a.id==='dodge'||a.id==='reflex')return;
 if(a.id==='stay'){
  // Revalidate the exact originally locked enemy, never retarget at release.
  if(!stayEligible(player,a.target,s.range,clear)||v.collapsed){combat.action=null;message('TARGET LOST');return;}
  a.dir=directionTo(player,a.target);setFacing(a.dir);a.origin={x:player.x,z:player.z};a.power=arnagaPower(strainLevel(v));
  combat.cooldowns.stay=s.cd;deferDischarge(player,addStrain(v,strainCost(v,s.strain)),a);a.manifestationCommitted=true;
  const shot=newJavelin(a.origin,a.target,a.dir,s,a.power);if(advanceStay(shot,0))combat.javelins.push(shot);return;
 }
 if(a.id==='makeWay'){
  if(v.collapsed){combat.action=null;return;}
  a.power=arnagaPower(strainLevel(v));combat.cooldowns.makeWay=s.cd;deferDischarge(player,addStrain(v,strainCost(v,s.strain)),a);a.manifestationCommitted=true;a.sweepHit=new Set();a.sweepPhase=0;
  return;
 }
 if(a.id!=='attack')return;
 // Resolve mutual contact before payment, including a missed Reflex fallback.
 const blade=s.manifestation!=='projectile';
 if(blade&&combat.grace<=0){
  const opponent=combat.enemies.find(e=>e.hp>0&&mutualContact(e,a,enemyAttack(e)));
  if(opponent){clash(opponent);return;}
 }
 if(v.collapsed){combat.action=null;resetCombo();return;}
 a.phase='bap';
 a.power=arnagaPower(strainLevel(v));
 combat.cooldowns.attack=s.cd;
 deferDischarge(player,addStrain(v,strainCost(v,s.strain)),a);
 a.manifestationCommitted=true;
 a.struck=new Set();
 if(!blade){a.cover=[];combat.fan=a;}
 if(a.combo>=2)a.trail=[];
 a.u=0;a.localX=0;a.localZ=0;
 // A raised guard still interrupts a paid blade, including a sweep.
 if(blade&&combat.grace<=0&&!a.riposte){
  const guard=combat.enemies.find(e=>e.hp>0&&e.mode==='parry'&&facingEachOther(player,e,a.dir,facing(e.yaw))&&attackContains(s,player,a.dir,e)&&clear(player.x,player.z,e.x,e.z));
  if(guard)enemyParry(guard,a);
 }
}
function strikeContacts(a,sample){
 const owner=combat.action;
 let count=0;
 const hits=(target,r)=>!a.struck.has(target)&&intersectsStrike(sample,target,r)
  &&!fanOccluded(a,sample,target.x,target.z)&&clear(sample.x,sample.z,target.x,target.z);
 for(const prop of world.dynamic.props){
  if(prop.broken||!hits(prop,PROPS[prop.type].radius))continue;
  a.struck.add(prop);
  if(a.cover)a.cover.push({x:prop.x,z:prop.z,radius:PROPS[prop.type].radius});
  kickProp(prop,sample.dir.x*22,sample.dir.z*22,.22);
  damageProp(world.dynamic,prop,14);count++;
 }
 for(const e of combat.enemies){
  if(e.hp<=0||e.mode==='dodge'||!hits(e,enemyType(e).radius))continue;
  a.struck.add(e);
  damageEnemy(e,damagePacket(a.spec,a.power),a.spec.stagger||.13,a.spec.color,'attack',true);
  count++;
  if(combat.action!==owner)break; // A practitioner's Discharge can interrupt the BAP.
 }
 if(!count)return;
 if(!a.connected){
  combat.hitstop=Math.max(combat.hitstop,a.spec.hitstop);
  combat.swordImpact={stage:a.combo,count};
  try{navigator.vibrate?.(12+a.combo*9);}catch{}
 }
 a.connected=true;
}
function sampleStrike(a,origin,u){
 const sample=strikeSample(a,origin,u);
 // Keep a short, bounded history in world space so changes in movement
 // direction cannot tow the whole trail around behind the new heading.
 if(a.trail&&sample.active&&(!a.trail.length||u-a.trail.at(-1).u>=.019)){
  a.trail.push(sample);
  if(a.trail.length>18)a.trail.shift();
 }
 strikeContacts(a,sample);
}
function tickBap(a,input){
 const from=a.u,to=bapProgress(a),steps=strikeSteps(a,from,to);
 const magnitude=Math.min(1,Math.hypot(input.x,input.y));
 const move=magnitude>=MOVEMENT_EPSILON?screenDirection(input.x,input.y):null;
 const x=player.x,z=player.z;
 for(let i=1;i<=steps&&combat.action===a;i++){
  const u=from+(to-from)*i/steps;
  if(move){
   const distance=(stepDistance(a.spec,u)-stepDistance(a.spec,a.u))*magnitude;
   const moved=sweptMove(player,move,distance,reflexSpace);
   player.phase+=moved*8;player.distance+=moved;a.travelActual+=moved;
   const dx=moved*(move.x*a.dir.z-move.z*a.dir.x),dz=moved*(move.x*a.dir.x+move.z*a.dir.z);
   a.localX+=dx;a.localZ+=dz;
   moveStance(a.feet,a.spec,dx,dz,a.travelActual);
   if(!a.lead&&moved>0)a.lead=Math.sign(Math.abs(a.localX)>Math.abs(a.localZ)?a.localX:a.localZ);
  }
  a.u=u;
  a.origin.x=player.x;a.origin.z=player.z;
  sampleStrike(a,player,u);
 }
 if(combat.action!==a)return;
 const dt=(to-from)*(a.duration-a.windup);
 player.vx=dt>1e-8?(player.x-x)/dt:0;
 player.vz=dt>1e-8?(player.z-z)/dt:0;
}
// Once released, Impale can outlive an interruption. Finish the same fan
// from the last legal origin, retaining its original BAP clock and hit set.
function tickDetachedFan(dt){
 const a=combat.fan;
 if(!a||combat.action===a)return;
 a.t=Math.min(a.duration,a.t+dt);
 const from=a.u,to=bapProgress(a),steps=strikeSteps(a,from,to);
 for(let i=1;i<=steps;i++){
  a.u=from+(to-from)*i/steps;
  sampleStrike(a,a.origin,a.u);
 }
 if(to>=1-1e-8)combat.fan=null;
}
function endBap(a,input){
 if(combat.fan===a)combat.fan=null;
 combat.action=null;
 finishAttack(a.combo,a.spec.recovery);
 // A threshold belongs to this strike. It gets priority over the hold and
 // the one-slot input queue, even if the player never releases Attack.
 flushPending();
 if(locked(player)||combat.v.collapsed||combat.v.dead)return;
 if(combat.buffer?.id==='attack'||!combat.buffer&&combat.attackHeld){
  if(cast('attack',combat.buffer?.dir||null,input)){
   const next=combat.action;
   next.feet=startStance(next.dir,null,a);
   next.linked=true;
   return;
  }
 }
 combat.baRecovery={id:'attack',phase:'recovery',combo:a.combo,riposte:a.riposte,feet:a.feet,
   spec:a.spec,dir:a.dir,t:0,duration:a.spec.recovery,windup:0,hit:true};
}
export function cast(id,dir,input={x:0,y:0},lockedTarget=null){
 if(combat.witness)return (id==='attack'||id==='dominance')&&startDominance();
 if(!available(id))return false;
 if(id==='witness'){startWitness();return true;}
 const stay=id==='stay'?(lockedTarget?{target:stayEligible(player,lockedTarget,SKILLS.stay.range,clear)?lockedTarget:null,dir:directionTo(player,lockedTarget)}:stayPreview(dir)):null;if(stay&&!stay.target)return false;
 if(stay)dir=stay.dir;
 if(id==='makeWay')dir=facing(player.yaw);
 const stage=id==='attack'?nextAttackStage():0,base=id==='attack'?almarAttackSpec(stage):SKILLS[id],v=combat.v;
 const preview=id==='attack'&&!dir?attackPreview(null,input):null;
 if(preview)dir=preview.dir;
 const riposte=id==='attack'&&preview?.target===combat.riposte&&combat.riposte&&combat.clock<=combat.riposteUntil;const s=riposte?riposteSpec(almarAttackSpec(1)):base;if(riposte)combat.riposte=null;
 // Skills retain otherwise valid BA selection.
 combat.buffer=null;
 if(!dir)dir=id==='dodge'?(screenDirection(input.x,input.y)||facing(player.yaw)):id==='focus'?facing(player.yaw):aimDirection(id);
 const length=Math.hypot(dir.x,dir.z);if(!length)return false;dir={x:dir.x/length,z:dir.z/length};
 const visualYaw=player.yaw;
 // An aimed dodge displaces Almar in world space without turning his stance.
 if(id!=='focus'&&id!=='dodge')setFacing(dir);
 const entry=id==='attack'&&combat.comboTimer>0?{stage:combat.combo||3,recover:combat.baRecovery?combat.baRecovery.t/combat.baRecovery.duration:0}:null;
 if(id!=='attack'&&(id!=='dodge'||combat.baRecovery))resetCombo();
 combat.baRecovery=null;
 const focusTime=v.collapsed?2:1,level=strainLevel(v),power=s.strain?arnagaPower(level):1,recovery=s.strain&&id!=='attack'?[1,1.05,1.12,1.25][level-1]:1;
 combat.action={id,dir,entry,visualYaw,t:0,power,spec:s,riposte:!!riposte,duration:id==='focus'?focusTime:s.windup+(s.duration-s.windup)*recovery,windup:id==='focus'?focusTime:s.windup,hit:false,origin:{x:player.x,z:player.z},combo:riposte?1:stage,collapsed:v.collapsed,target:stay?stay.target:preview?.target??null,phase:id==='attack'?'windup':undefined,travelActual:0};
 if(id==='attack')combat.action.feet=startStance(dir,screenDirection(input.x,input.y));
 if(preview?.target&&preview.target!==combat.selectedTarget&&Math.hypot(input.x,input.y)>=MOVEMENT_EPSILON)combat.action.stick=screenDirection(input.x,input.y);
 if(!s.strain)combat.cooldowns[id]=s.cd;
 if(id!=='focus'){player.vx=0;player.vz=0;}
 if(id==='dodge')effect(id,player.x,player.z,dir);
 if(v.collapsed&&s.strain)message('ARNAGA COLLAPSE');
 return true;
}
export function stopRefocus(){if(combat.action?.id==='focus'){combat.action=null;combat.buffer=null;}}
function hitPlayer(packet,e){
 if(invulnerable()||combat.v.dead)return;
 if(combat.witness){const v=combat.v,amount=Math.min(v.hp,packet.hp*WITNESS.damageScale);directHP(v,amount);combat.hpReveal=3;damageText(player,'hp',amount);if(v.dead){combat.witness=null;combat.action=null;combat.buffer=null;player.vx=player.vz=0;startDeath(player,'almar',directionTo(e,player));message('ALMAR HAS FALLEN');}return;}
 const v=combat.v,was=v.collapsed,result=receiveDamage(v,packet),levels=result.levels;if(result.amount<=0)return;if(was)combat.hpReveal=3;
 if(combat.action?.id==='focus'){combat.refocusInterrupt=.45;message('REFOCUS INTERRUPTED');}
 combat.action=null;combat.buffer=null;resetCombo();combat.playerStagger=Math.max(combat.playerStagger,.22);
 discharge(levels);
 combat.reaction={at:combat.clock,dir:directionTo(player,e)};
 if(!was&&v.collapsed)message('ARNAGA COLLAPSE');
 damageText(player,result.kind,result.amount);
 if(v.dead){combat.action=null;const dx=player.x-e.x,dz=player.z-e.z,n=Math.hypot(dx,dz)||1;startDeath(player,'almar',{x:dx/n,z:dz/n});message('ALMAR HAS FALLEN');}
}
function invulnerable(){const a=combat.action;return !!a&&((a.id==='dodge'&&a.t<.25)||a.id==='reflex');}
export function reflexSpace(x,z,r=.33){
 if(!valid(x,z,r)||propBlocked(world.dynamic,x,z,r))return false;
 return combat.enemies.every(e=>e.hp<=0||Math.hypot(e.x-x,e.z-z)>=r+enemyType(e).radius);
}
export function safeReflexRoutes(e){
 const attack=enemyAttack(e),shape={...attack,shape:attack.shape||'cone'},origin=enemyStrikeOrigin(e),result=[];
 for(const [name,sx,sy] of REFLEX_DIRECTIONS){
  const dir=screenDirection(sx,sy),p={x:player.x,z:player.z},distance=sweptMove(p,dir,REFLEX.distance,reflexSpace);
  if(distance>=REFLEX.distance-.001&&!enemyHits(shape,origin,e.attackDir||facing(e.yaw),p))result.push({name,dir,distance});
 }
 return result;
}
function beginReflex(e,damage){
 if(combat.witness||locked(player)||combat.recovery)return false;
 const routes=safeReflexRoutes(e);if(!routes.length)return false;
 combat.buffer=null;releaseTarget();
 const route=routes[Math.floor(Math.random()*routes.length)];
 resetCombo();
 combat.reflex={attacker:e,route,damage,lead:REFLEX.lead,remaining:REFLEX.window};
 e.timer=0;e.vx=e.vz=0;e.lungeRemaining=0;player.vx=0;player.vz=0;return true;
}
export function resolveReflex(direction){
 const q=combat.reflex;if(!q||q.lead>0)return false;
 combat.reflex=null;const e=q.attacker;
 e.mode='recovery';e.timer=e.committedAttack?.recovery||enemyType(e).recovery;e.attackCD=e.v?.22:enemyType(e).cooldown;
 const succeeded=direction===q.route.name,wasFocus=combat.action?.id==='focus';
 combat.action=null;player.vx=0;player.vz=0;
 if(!succeeded)resetCombo();
 if(succeeded){
  const {dir,distance}=q.route,visualYaw=player.yaw;setFacing(dir);
  combat.action={id:'reflex',dir,distance,visualYaw,t:0,duration:REFLEX.duration,windup:0,hit:true,origin:{x:player.x,z:player.z}};
  combat.reflexTrail={x:player.x,z:player.z,dir,distance,life:.48,max:.48};
  deferDischarge(player,addStrain(combat.v,strainCost(combat.v,REFLEX.cost)),combat.action);message('ARNAGA REFLEX');
  combat.texts.push({target:player,value:'EVADED',life:.75,color:'#bde5db'});
  try{navigator.vibrate?.(22);}catch{}
 }else{
  if(wasFocus)combat.refocusInterrupt=.45;
  combat.reaction={at:combat.clock,dir:directionTo(player,e)};
  const amount=Math.min(combat.v.hp,q.damage);directHP(combat.v,amount);if(amount>0)combat.playerStagger=Math.max(combat.playerStagger,.22);combat.hpReveal=3;
  damageText(player,'hp',amount);
  if(combat.v.dead){const dx=player.x-e.x,dz=player.z-e.z,n=Math.hypot(dx,dz)||1;startDeath(player,'almar',{x:dx/n,z:dz/n});}
  message(combat.v.dead?'ALMAR HAS FALLEN':'DIRECT HIT');
  combat.hitstop=.07;try{navigator.vibrate?.([50,25,30]);}catch{}
 }
 flushPending();return succeeded;
}
export function tickReflex(realDt){const q=combat.reflex;if(q&&clockStep(q,realDt))resolveReflex(null);}
// Called from the real-time frame clock, not the fixed-step combat simulation.
// This keeps headless physics deterministic and allows explicit cinematic tests.
export function tickRecoveryQTE(realDt){
 const body=player.physics;let q=combat.recovery;
 if(q&&(combat.v.dead||body!==q.body||body?.mode!=='ragdoll')){
  combat.recovery=null;return;
 }
 if(!q&&!combat.v.dead&&!combat.reflex&&!combat.witness&&body?.mode==='ragdoll'&&body.forceRecovery&&!body.recoveryOffered){
  body.recoveryOffered=true;
  if(combat.dischargeCinema?.recoveryOffered)return;
  if(combat.dischargeCinema)combat.dischargeCinema.recoveryOffered=true;
  q=combat.recovery=newRecovery(body,combat.dischargeCinema);
 }
 if(!q)return;
 const result=advanceRecoveryClock(q,realDt,combat.dischargeCinema);
 if(q.cinema&&(q.burstAt===null||q.cinema.elapsed+1e-8>=q.burstAt||combat.dischargeCinema!==q.cinema))q.cinema.recoveryHandoff=true;
 if(result===false)resolveRecovery(false);
}
export function resolveRecovery(success){
 const q=combat.recovery;
 if(!q||q.phase!=='input')return false;
 q.result=!!success&&armQuickRecovery(q.body);q.phase='result';q.feedback=0;
 return q.result;
}
export function traceRecoveryCorner(index){
 const q=combat.recovery;if(!q)return null;
 const result=recoveryCorner(q,index);if(result!==null)resolveRecovery(result);return result;
}
function enemyValid(e,x,z,r=enemyType(e).radius){
 // Allow escape from already compressed spacing, never deepen overlap.
 const clearance=(o,min)=>{const next=Math.hypot(o.x-x,o.z-z),now=Math.hypot(o.x-e.x,o.z-e.z);return next>=min||next>now+1e-7;};
 return valid(x,z,r)&&!propBlocked(world.dynamic,x,z,r)&&clearance(player,.49+r)&&combat.enemies.every(o=>o===e||o.hp<=0||clearance(o,.28+r+enemyType(o).radius));
}
function tacticalMove(e,dt,speed){
 const goal=e.tacticalGoal;if(!goal){stopEnemy(e,dt);return;}
 const dx=goal.x-e.x,dz=goal.z-e.z,d=Math.hypot(dx,dz);
 if(d<SPACE.settle){stopEnemy(e,dt);return;}
 enemyMove(e,dx,dz,dt,Math.min(speed,Math.max(.35,d*2.5)));
}
function tacticalClear(x,z,tx,tz){const n=Math.ceil(Math.hypot(tx-x,tz-z)/.3);for(let i=1;i<n;i++){const a=x+(tx-x)*i/n,b=z+(tz-z)*i/n;if(!valid(a,b,.12)||propBlocked(world.dynamic,a,b,.12))return false;}return true;}
function animateEnemyStep(e,ox,oz,dt){
 const dx=e.x-ox,dz=e.z-oz,moved=Math.hypot(dx,dz);
 e.walkPhase+=moved*8;
 if(moved>1e-6){e.stepX=dx/moved;e.stepZ=dz/moved;e.walkBlend=Math.min(1,moved/Math.max(.001,dt)/1.65);}
 else e.walkBlend=Math.max(0,e.walkBlend-dt*8);
 return moved;
}
function enemyMove(e,dx,dz,dt,speed=1.7,avoid=true){
 if(avoid&&['guard','commit','retreat'].includes(e.mode)){const sep=separation(e,combat.enemies),n=Math.hypot(dx,dz);if(Math.hypot(sep.x,sep.z)>.045){dx=(n>1e-6?dx/n:0)+sep.x*.70;dz=(n>1e-6?dz/n:0)+sep.z*.70;if(speed===0)speed=Math.min(1.35,Math.hypot(sep.x,sep.z)*1.4);}}
 if(e.v?.collapsed)speed*=.65;
 const d=Math.hypot(dx,dz),ux=d>1e-6?dx/d:0,uz=d>1e-6?dz/d:0;
 const candidates=[[ux,uz],[ux*.866-uz*.5,uz*.866+ux*.5],[ux*.866+uz*.5,uz*.866-ux*.5],[ux*.5-uz*.866,uz*.5+ux*.866],[ux*.5+uz*.866,uz*.5-ux*.866],[-uz,ux],[uz,-ux],[-ux,-uz]];
 let desired=[0,0],found=d<=1e-6,best=Infinity;
 if(d>1e-6&&speed>0)for(const [x,z] of candidates){
  const probe=Math.min(.55,Math.max(.18,speed*.25));
  if(!enemyValid(e,e.x+x*probe,e.z+z*probe))continue;
  const cost=1.8*(1-x*ux-z*uz)+(avoid?movementClearance(e,e.x+x*probe,e.z+z*probe,combat.enemies):0);
  if(cost<best){best=cost;desired=[x,z];found=true;}
 }
 const ox=e.x,oz=e.z;
 Object.assign(e,enemyMotionStep(e,desired[0],desired[1],dt,speed));
 const nx=e.x+e.vx*dt,nz=e.z+e.vz*dt;
 if(enemyValid(e,nx,nz)){e.x=nx;e.z=nz;}
 else{
  if(enemyValid(e,nx,e.z))e.x=nx;else e.vx=0;
  if(enemyValid(e,e.x,nz))e.z=nz;else e.vz=0;
 }
 animateEnemyStep(e,ox,oz,dt);
 return found;
}
function stopEnemy(e,dt,avoid=true){enemyMove(e,0,0,dt,0,avoid);}
function lungeEnemy(e,distance,dt){
 if(distance<=0)return;
 const ox=e.x,oz=e.z;
 sweptMove(e,e.attackDir,distance,(x,z,r)=>enemyValid(e,x,z,r),enemyType(e).radius);
 e.lungeRemaining=Math.max(0,e.lungeRemaining-distance);
 animateEnemyStep(e,ox,oz,dt);
}
// Predict the same collision-clamped final strike origin used by the lunge.
function enemyHits(s,o,dir,target){return s.shape==='corridor'?attackContains(s,o,dir,target):shapeHit(s,o.x,o.z,dir,target.x,target.z,.18);}
export function enemyStrikeOrigin(e){
 if(e.v&&e.committedAttack?.id==='edge'&&e.attackOrigin)return {...e.attackOrigin};
 const p={x:e.x,z:e.z};
 if(e.special&&e.attackDir&&e.lungeRemaining>0)sweptMove(p,e.attackDir,e.lungeRemaining,(x,z,r)=>enemyValid(e,x,z,r),enemyType(e).radius);
 return p;
}
function updateEnemies(dt,slowOnly=false){
 const level=strainLevel(combat.v),selected=selectAttackers(combat.enemies,player,level,clear,combat.action);
 const center=combat.tacticalCenter,group=combat.enemies.filter(e=>e.hp>0).length>1,key=[...selected].sort().join(',')+':'+level;
 if(group&&(!center||combat.clock>=combat.tacticalAt||Math.hypot(center.x-player.x,center.z-player.z)>.45||center.key!==key)){
  const goals=tacticalPositions(combat.enemies,player,level,selected,(e,x,z)=>valid(x,z,enemyType(e).radius)&&!propBlocked(world.dynamic,x,z,enemyType(e).radius),tacticalClear);
  for(const e of combat.enemies)e.tacticalGoal=goals.get(e.id)||null;
  combat.tacticalAt=combat.clock+SPACE.replan;combat.tacticalCenter={x:player.x,z:player.z,key};
 }
 if(!group)for(const e of combat.enemies)e.tacticalGoal=null;
 for(const e of combat.enemies){
  if(e.hp<=0||e===combat.reflex?.attacker||(slowOnly&&e.mode!=='guard'))continue;e.parryCD=Math.max(0,(e.parryCD||0)-dt);e.walkBlend=Math.max(0,e.walkBlend-dt*7);e.flash=Math.max(0,e.flash-dt);e.attackCD=Math.max(0,e.attackCD-dt);
  if(e.v&&!slowOnly){e.focusCD=Math.max(0,e.focusCD-dt);for(const id of Object.keys(e.skillCD))e.skillCD[id]=Math.max(0,e.skillCD[id]-dt);if(e.v.collapsed)e.collapseTime+=dt;if(e.mode!=='focus')tickVitals(e.v,dt);if(!['windup','recovery','dodge'].includes(e.mode)){e.comboTimer=Math.max(0,e.comboTimer-dt);if(!e.comboTimer)e.combo=0;}}
  if(e.pin){e.vx=e.vz=0;e.walkBlend=0;e.openTime=0;e.stagger=Math.max(0,e.stagger-dt);continue;}
  if(locked(e)||e.stagger>0){if(['windup','recovery','parry','counter'].includes(e.mode))stopStrike(e);e.stagger=Math.max(0,e.stagger-dt);e.vx=e.vz=0;e.openTime=0;continue;}
  const profile=enemyType(e),desired=preferredDistance(level,e);
  const dx=player.x-e.x,dz=player.z-e.z,d=Math.hypot(dx,dz),ux=dx/Math.max(.001,d),uz=dz/Math.max(.001,d);
  if(e.mode!=='windup'&&e.mode!=='dodge'&&d>.001)e.yaw=trackAngle(e.yaw,Math.atan2(dx,dz),dt,profile.faceRate);
  if(e.mode==='parry'){
   stopEnemy(e,dt);e.timer-=dt;if(e.timer<=0||!combat.action){e.mode='guard';e.timer=0;e.parryCD=.65;}continue;
  }
  if(e.mode==='counter'){
   stopEnemy(e,dt);e.timer-=dt;if(e.timer<=0){if(d<=2.25&&clear(e.x,e.z,player.x,player.z)&&attackLane(e,player,combat.enemies)&&roomToStrike(e,combat.enemies)){e.mode='windup';e.special=false;e.attackCount++;e.committedAttack={...profile.regular,id:'attack',windup:.62,range:Math.max(profile.regular.range,1.9),recovery:.64,tracking:.28,turnRate:Math.PI};e.timer=e.committedAttack.windup;e.attackDir={x:ux,z:uz};e.attackOrigin={x:e.x,z:e.z};}else{e.mode='guard';e.timer=0;}}continue;
  }
  if(!slowOnly&&canParry(e,player,combat.action,clear)){e.mode='parry';e.timer=combat.action.windup-combat.action.t+.18;e.vx=e.vz=0;e.lungeRemaining=0;e.committedAttack=null;continue;}
  if(e.v&&e.mode==='dodge'){
   if(slowOnly)continue;
   const step=SKILLS.dodge.range*Math.min(dt,e.timer)/SKILLS.dodge.duration;
   lungeEnemy(e,step,dt);e.timer-=dt;
   if(e.timer<=1e-8){e.mode='guard';e.timer=0;e.lungeRemaining=0;e.threatTime=0;}
   continue;
  }
  if(e.v&&!slowOnly&&['guard','commit','retreat'].includes(e.mode)){
   const danger=strainLevel(e.v)<=2&&playerThreat(e,player,combat.action);
   e.threatTime=danger?e.threatTime+dt:0;
   const tactical=!(e.skillCD.dodge>0)&&((e.v.collapsed&&d<3.25)||(strainLevel(e.v)>=3&&!e.v.collapsed&&d<1.5&&e.v.strain>=85&&e.focusCD<=0&&!combat.action));
   const reactive=e.threatTime>=.075&&combat.action?.id!=='attack'&&reactiveEvasion(e,combat.action)&&!(e.skillCD.dodge>0);
   if(reactive||tactical){
    const route=escapeRoute(e,player,reactive?combat.action:null,(x,z,r)=>enemyValid(e,x,z,r),clear);
    if(route){e.dodgeVisualYaw=e.yaw;e.mode='dodge';e.timer=SKILLS.dodge.duration;e.skillCD.dodge=SKILLS.dodge.cd;e.attackDir=route.dir;e.yaw=Math.atan2(route.dir.x,route.dir.z);e.lungeRemaining=route.distance;e.vx=e.vz=0;e.committedAttack=null;e.threatTime=0;combat.texts.push({target:e,value:'EVADED',life:.45,color:'#bde5db'});continue;}
   }
  }
  if(e.v&&e.mode==='focus'){
   if(slowOnly)continue;
   if(d<1.6)enemyMove(e,-ux,-uz,dt,3.6*(e.v.collapsed?.35/.65:.5));else stopEnemy(e,dt);
   e.timer-=dt;if(e.timer<=1e-8){recover(e.v);e.mode='guard';e.timer=0;e.focusCD=5;e.attackCD=.8;e.collapseTime=0;combat.texts.push({target:e,value:'REFOCUSED',life:.8,color:'#a8dbb9'});}
   continue;
  }
  if(e.v&&e.mode!=='windup'&&e.mode!=='recovery'&&!slowOnly&&(e.v.collapsed||wantsRefocus(e,d,!clear(e.x,e.z,player.x,player.z)))){
   if(wantsRefocus(e,d,!clear(e.x,e.z,player.x,player.z))){e.mode='focus';e.focusDuration=focusDuration(e);e.timer=e.focusDuration;e.vx=e.vz=0;e.committedAttack=null;combat.texts.push({target:e,value:'REFOCUSING',life:.6,color:'#a8dbb9'});}
   else if(e.v.collapsed){e.mode='guard';const route=escapeRoute(e,player,null,(x,z,r)=>enemyValid(e,x,z,r),clear,.85);enemyMove(e,route?.dir.x??-ux,route?.dir.z??-uz,dt,profile.locomotion.maxSpeed);}
   continue;
  }
  if(e.mode==='windup'){
   const attack=enemyAttack(e),phases=attackPhases(attack,e.timer,dt);
   if(phases.trackDt>0&&d>.001){const yaw=trackAngle(Math.atan2(e.attackDir.x,e.attackDir.z),Math.atan2(dx,dz),phases.trackDt,attack.turnRate);e.attackDir=facing(yaw);}
   e.yaw=Math.atan2(e.attackDir.x,e.attackDir.z);
   if(!e.v)lungeEnemy(e,phases.lungeDistance,dt);
   e.timer-=dt;
   if(e.timer<=1e-8){
    const origin=enemyStrikeOrigin(e),shape={...attack,shape:attack.shape||'cone'};
    if(e.v&&attack.strain){if(e.v.collapsed){stopStrike(e);continue;}const base=SKILLS[attack.id]||attack;attack.strainDamage=Math.round((base.strainDamage??base.damage)*arnagaPower(strainLevel(e.v)));e.skillCD[attack.id]=attack.cd;deferDischarge(e,addStrain(e.v,attack.strain),e.committedAttack);}
    if(e.v&&attack.lunge)lungeEnemy(e,attack.lunge,dt);e.lungeRemaining=0;
    if(e.v)combat.effects.push({id:attack.id,spec:shape,x:origin.x,z:origin.z,dir:e.attackDir,stage:attack.stage,life:.27,max:.27});
    strikeProps(world.dynamic,shape,origin,e.attackDir||{x:ux,z:uz},propContains,clear,attack.id||'attack');
    const landed=enemyHits(shape,origin,e.attackDir||{x:ux,z:uz},player)&&clear(origin.x,origin.z,player.x,player.z);
    if(landed&&!combat.action?.hit&&mutualContact(e,combat.action,attack)){clash(e);continue;}
    if(reflexEligible(strainLevel(combat.v),e.special,landed,invulnerable())&&beginReflex(e,attack.damage))return;
    e.mode='recovery';e.timer=attack.recovery||profile.recovery;e.attackCD=e.v?.22:level===5?profile.collapseCD:profile.cooldown;
    if(landed)hitPlayer(damagePacket(attack),e);
   }
   continue;
  }
  if(e.mode==='recovery'){stopEnemy(e,dt);e.timer-=dt;if(e.timer<=0){if(e.v){const a=e.committedAttack;if(a?.id==='attack'){e.combo=a.stage===3?0:a.stage;e.comboTimer=a.stage===3?0:COMBO_WINDOW;}else{e.combo=0;e.comboTimer=0;}e.mode='guard';e.committedAttack=null;e.timer=0;}else if(e.type==='skirmisher'){e.mode='retreat';e.timer=profile.retreatTime;}else{e.mode='guard';e.timer=0;e.committedAttack=null;}}continue;}
  if(e.mode==='retreat'){e.timer-=dt;if(d>=desired-.18||e.timer<=0){stopEnemy(e,dt);e.mode='guard';e.wait=0;}else enemyMove(e,-ux,-uz,dt,profile.retreat);continue;}
  if(e.mode==='commit'){
   e.timer-=dt;
   const choice=e.v?practitionerAttack(e,player,combat.action,clear):null,nextSpecial=e.v?!!choice?.strain:nextEnemySpecial(e,combat.attackSerial),reach=(choice||profile[nextSpecial?'special':'regular']).reach;
   if(e.type==='skirmisher'&&level===4){stopEnemy(e,dt);e.mode='retreat';e.timer=profile.retreatTime;e.attackCD=.7;continue;}
   if(e.timer<=0||d>desired+2.8){stopEnemy(e,dt);e.mode='retreat';e.timer=.8;e.attackCD=.9;}
   else if((!e.v||choice)&&d<=reach&&clear(e.x,e.z,player.x,player.z)&&attackLane(e,player,combat.enemies)&&roomToStrike(e,combat.enemies)){
    stopEnemy(e,dt,false);
    if(Math.hypot(e.vx,e.vz)<=.12){
     e.vx=e.vz=0;e.mode='windup';e.special=nextSpecial;e.committedAttack=choice?committedPractitionerAttack(e,choice):null;e.attackCount++;if(e.type==='swordsman')combat.attackSerial++;const a=enemyAttack(e);e.timer=a.windup;e.lungeRemaining=a.lunge||0;e.attackOrigin={x:e.x,z:e.z};if(e.v){if(!a.strain)e.skillCD[a.id]=a.cd;if(a.id!=='attack'){e.combo=0;e.comboTimer=0;}}
     const tx=player.x-e.x,tz=player.z-e.z,n=Math.hypot(tx,tz);e.attackDir=n>.001?{x:tx/n,z:tz/n}:facing(e.yaw);e.yaw=Math.atan2(e.attackDir.x,e.attackDir.z);
    }
   }else if(group&&(!attackLane(e,player,combat.enemies)||!roomToStrike(e,combat.enemies)))tacticalMove(e,dt,profile.locomotion.maxSpeed);
   else enemyMove(e,dx,dz,dt,profile.locomotion.maxSpeed);
   continue;
  }
  e.mode='guard';e.wait+=dt;
  if(e.type==='skirmisher')e.openTime=opening(e,player,combat.action,level)?Math.min(.4,e.openTime+dt):0;
  if(!slowOnly&&selected.has(e.id)){e.mode='commit';e.timer=e.type==='vanguard'?3.2:e.v?2.8:level===4?2.4:2.0;e.wait=0;e.openTime=0;if(e.barkDelay<=0&&(e.barks===0||level===5)){const lines=level===5?['Now!','He is exposed!']:['Die, you dog!','On your guard!','Face me!'];e.speech={target:e,id:++combat.speechSeq,text:lines[(e.id+e.barks)%lines.length],level:1,life:1.8};e.barks++;e.barkDelay=9;}if(group&&(!attackLane(e,player,combat.enemies)||!roomToStrike(e,combat.enemies)))tacticalMove(e,dt,profile.locomotion.maxSpeed);else enemyMove(e,dx,dz,dt,profile.locomotion.maxSpeed);continue;}
  if(group){tacticalMove(e,dt,Math.max(profile.approach,profile.orbit));continue;}
  if(e.type==='skirmisher'){
   if(d<desired-.35)enemyMove(e,-ux,-uz,dt,profile.retreat);
   else if(d>desired+.45)enemyMove(e,dx,dz,dt,profile.approach);
   else if(rearPosition(e,player)&&level<4)stopEnemy(e,dt);
   else {const flank=flankDirection(e,player);if(!enemyMove(e,flank.x,flank.z,dt,profile.orbit))e.side*=-1;}
  }else if(d>desired+.35)enemyMove(e,dx,dz,dt,profile.approach);
  else if(d<desired-.45)enemyMove(e,-ux,-uz,dt,.65);
  else if(e.type==='vanguard'||e===combat.engaged||d<1.9)stopEnemy(e,dt);
  else {e.orbitTime+=dt;if(!enemyMove(e,-uz*e.side,ux*e.side,dt,profile.orbit)){e.side*=-1;e.orbitTime=0;}if(e.orbitTime>3.1+e.id*.4){e.side*=-1;e.orbitTime=0;}}
 }
}
function tickStay(dt){
 if(combat.stayImpact){combat.stayImpact.remaining-=dt;if(combat.stayImpact.remaining<=1e-8)combat.stayImpact=null;}
 for(const e of combat.enemies){if(!e.pin)continue;const p=e.pin;p.remaining-=dt;
  if(e.hp<=0||e.physics||e.recoil||Math.hypot(e.x-p.x,e.z-p.z)>.025||p.remaining<=1e-8){e.pin=null;if(e.mode==='pinned')e.mode='guard';continue;}
  e.mode='pinned';e.vx=e.vz=0;e.lungeRemaining=0;
 }
 combat.javelins=combat.javelins.filter(p=>advanceStay(p,dt));
}
function advanceStay(p,dt){
 const candidates=()=>[...world.dynamic.props.filter(p=>!p.broken).map(target=>({target,prop:true,radius:PROPS[target.type].radius,height:PROPS[target.type].height})),...combat.enemies.filter(e=>e.hp>0&&e.mode!=='dodge'&&!e.physics?.points).map(target=>({target,prop:false,radius:enemyType(target).radius,height:enemyType(target).head}))];
 return advanceJavelin(p,dt,valid,candidates,(shot,entry,reason)=>{
  combat.stayImpact={x:shot.x,z:shot.z,remaining:STAY_IMPACT_CAMERA};
  if(!entry||entry.prop)return;
  const e=entry.target,s=shot.spec;damageEnemy(e,damagePacket(s,shot.power),s.stagger,s.color,'stay',true);
  if(e.hp<=0||e.physics||e.recoil)return;
  stopStrike(e);e.pin=makePin(e,shot.dir,s.pin);e.mode='pinned';e.stagger=0;e.vx=e.vz=0;e.walkBlend=0;e.threatTime=0;e.attackCD=Math.max(e.attackCD,.25);
  combat.texts.push({target:e,value:'PINNED',life:.9,color:s.color});combat.hitstop=Math.max(combat.hitstop,.045);
 });
}
function tickMakeWay(a){
 const current=sweepPhase(a.t,a.windup,a.spec.sweep),previous=a.sweepPhase,s=a.spec,o=a.origin;
 if(previous>=1)return;
 a.sweepPhase=current;
 const candidates=[...combat.enemies.map(target=>({target,prop:false,r:enemyType(target).radius})),...world.dynamic.props.filter(p=>!p.broken).map(target=>({target,prop:true,r:PROPS[target.type].radius}))];
 for(const {target:e,prop,r} of candidates){
  if(combat.action!==a||combat.v.dead||combat.reflex)break;
  if(a.sweepHit.has(e)||!prop&&(e.hp<=0||e.mode==='dodge')||!sweepContact(a,e,r,previous,current)||!clear(o.x,o.z,e.x,e.z))continue;
  a.sweepHit.add(e);const dir=directionTo(o,e),d=Math.hypot(e.x-o.x,e.z-o.z);
  if(prop){kickProp(e,dir.x*48,dir.z*48,.22);damageProp(world.dynamic,e,15);continue;}
  const existing=e.physics;damageEnemy(e,damagePacket(s,a.power),s.stagger,s.color,'makeWay',true);
  // A threshold discharge owns the resulting physics, and can interrupt this cast.
  if(e.hp<=0||e.physics!==existing||combat.action!==a)continue;
  e.pin=null;e.recoil=null;stopStrike(e);
  if(applySweepImpulse(e,e.type||'swordsman',d>.001?dir:a.dir,s.knockback))lockRecovery(e,.30);
  a.connected=true;
 }
}
function tickPresentation(dt){
 combat.hpReveal=Math.max(0,combat.hpReveal-dt);if(combat.reflexTrail){combat.reflexTrail.life-=dt;if(combat.reflexTrail.life<=0)combat.reflexTrail=null;}
 if(combat.speech)combat.speech.life=Math.max(0,combat.speech.life-dt);
 for(const e of combat.enemies){e.barkDelay=Math.max(0,e.barkDelay-dt);if(e.speech)e.speech.life=Math.max(0,e.speech.life-dt);}
 for(const f of combat.discharges)f.life-=dt;combat.discharges=combat.discharges.filter(f=>f.life>0);
 for(const f of combat.contacts)f.life-=dt;combat.contacts=combat.contacts.filter(f=>f.life>0);
 for(const f of combat.effects)f.life-=dt;combat.effects=combat.effects.filter(f=>f.life>0);
 for(const t of combat.texts)t.life-=dt;combat.texts=combat.texts.filter(t=>t.life>0);
}
function physicsValid(a,x,z){
 const r=a===player?.33:enemyType(a).radius;
 if(!valid(x,z,r)||((a.physics?.mode!=='impulse'||a.physics?.sweep)&&propBlocked(world.dynamic,x,z,r)))return false;
 return [player,...combat.enemies].every(o=>o===a||(o===player?combat.v.dead:o.hp<=0)||Math.hypot(o.x-x,o.z-z)>=r+(o===player?.33:enemyType(o).radius));
}
function tickBodies(dt){
 for(const a of [player,...combat.enemies]){
  const previous=a.physics;if(previous){a.recoil=null;const q=a===player?combat.recovery:null;const awaitingBurst=q&&q.cinema===combat.dischargeCinema&&q.cinema&&q.burstAt!==null&&q.cinema.elapsed+1e-8<q.burstAt&&q.phase==='ease';if(!awaitingBurst)stepPhysics(a,dt,world,physicsValid);}else if(a.recoil){const r=a.recoil,t=Math.min(dt,r.remaining),amount=r.distance*t/Math.max(.001,r.remaining);sweptMove(a,r.dir,amount,(x,z)=>physicsValid(a,x,z),a===player?.33:enemyType(a).radius);r.remaining-=t;r.distance-=amount;if(r.remaining<=1e-8)a.recoil=null;}if(a===player&&previous?.quickLanded){a.attackLock=0;combat.playerStagger=0;combat.recovery=null;}else tickRecovery(a,dt,previous);
 }
}
function tickProps(dt){
 const actors=[player,...combat.enemies].filter(a=>a===player?!combat.v.dead||a.physics:a.hp>0||a.physics).map(a=>({actor:a,role:a===player?'almar':a.type||'swordsman',radius:a===player?.33:enemyType(a).radius,alive:a===player?!combat.v.dead:a.hp>0,immovable:a===player&&(!!combat.witness||combat.action?.id==='attack'),valid}));
 stepProps(world.dynamic,dt,world,actors,(entry,jx,jz)=>{
  const a=entry.actor;if(a===player&&(combat.reflex||combat.witness))return;if(!applyContactImpulse(a,entry.role,jx,jz))return;
  if(a===player){combat.buffer=null;releaseTarget();if(combat.action?.id==='focus')combat.refocusInterrupt=.45;combat.action=null;resetCombo();combat.playerStagger=Math.max(combat.playerStagger,.25);}
  else{a.pin=null;a.mode='guard';a.timer=0;a.lungeRemaining=0;a.committedAttack=null;a.stagger=Math.max(a.stagger,.25);a.attackCD=Math.max(a.attackCD,.35);a.combo=0;a.comboTimer=0;}
 });
}
// Slice only BA boundaries, preserving fractional time across a chain.
export function updateCombat(dt,input={x:0,y:0}){
 do{
  const a=combat.action;
  const remaining=a?.id==='attack'?(a.hit?a.duration:a.windup)-a.t:Infinity;
  const slice=remaining>1e-8?Math.min(dt,remaining):dt;
  updateCombatSlice(slice,input);dt-=slice;
 }while(dt>1e-8);
}
function updateCombatSlice(dt,input){
 const before=combat.action,dropping=before?.id==='makeWay'&&before.t<before.duration-1e-8||before?.id==='stay'&&!before.manifestationCommitted||before?.id==='attack'&&(!before.hit||before.spec?.manifestation!=='projectile');
 const snapshot=dropping?{...before,origin:{...before.origin}}:null;
 const oldPlayer=dropping?{x:player.x,z:player.z,rigPose:player.rigPose,manifestationHand:player.manifestationHand}:null;
 if(combat.manifestationFade&&!advanceWeaponDrop(combat.manifestationFade,dt,(x,z,r)=>valid(x,z,r)&&!propBlocked(world.dynamic,x,z,r)))combat.manifestationFade=null;
 updateCombatStep(dt,input);
 if(dropping&&combat.action!==before&&(!before.manifestationCommitted||['attack','makeWay'].includes(before.id)&&before.spec?.manifestation!=='projectile'&&before.t<before.duration-1e-8)){const poses=before.id==='makeWay'?makeWayVisuals(snapshot):before.id==='stay'?stayWindupVisual(oldPlayer,snapshot):manifestationVisuals(oldPlayer,snapshot);if(poses.length)combat.manifestationFade=newWeaponDrop(poses,snapshot.dir);}
}
function startWitness(){
 releaseTarget();combat.buffer=null;combat.riposte=null;resetCombo();combat.witnessEnd=null;combat.witness=newWitness();combat.hitstop=0;
 player.vx=player.vz=0;player.pendingDischarge=null;player.recoil=null;player.attackLock=0;combat.playerStagger=0;combat.refocusInterrupt=0;
 combat.action={id:'witness',t:0,windup:1,duration:1,dir:facing(player.yaw),origin:{x:player.x,z:player.z},hit:true,spec:SKILLS.witness};message('WITNESS');
}
function startDominance(){
 const w=combat.witness;if(!w||w.phase!=='active'||combat.action||combat.v.dead||w.remaining<=1e-8)return false;
 const s=SKILLS.dominance,sign=w.used++%2===0?1:-1;w.queued=false;
 combat.action={id:'dominance',spec:s,t:0,windup:s.windup,duration:s.duration,dir:facing(player.yaw),origin:{x:player.x,z:player.z},sign,clock:w.clock,hit:false,trail:[],sets:Array.from({length:4},()=>new Set())};return true;
}
function blockDominance(e,a){
 // Existing sword-parry classes can raise a short directional guard; each
 // contact is checked individually. A block never staggers the caster.
 if(!['swordsman','practitioner'].includes(e.type)||e.pin||e.v?.collapsed||locked(e)||e.stagger>0)return false;
 const d=directionTo(e,a.origin),f=facing(e.yaw);
 if(d.x*f.x+d.z*f.z<.5)return false;
 if(e.mode==='parry'&&e.timer>0)return true;
 if(!['guard','commit'].includes(e.mode)||(e.parryCD||0)>0)return false;
 e.mode='parry';e.timer=.18;e.parryCD=2.1;e.committedAttack=null;e.lungeRemaining=0;e.vx=e.vz=0;return true;
}
function tickDominance(a,previous){
 const samples=dominanceSamples(a,previous);
 // Preserve world-space blade history during live steering.
 a.trail=[...(a.trail||[]),...(a.trail?.length?samples.slice(1):samples)].filter(p=>p.t>=a.t-.15).slice(-40);
 if(!samples.length)return;a.hit=true;
 const hits=[];
 for(const i of [0,1,2,3])for(const e of combat.enemies){
  if(e.hp<=0||e.mode==='dodge'||a.sets[i].has(e))continue;
  const hit=dominanceHit(a,e,enemyType(e).radius,samples,i,clear);if(hit)hits.push({i,e,...hit});
 }
 hits.sort((x,y)=>x.t-y.t||x.i-y.i);
 for(const {i,e,origin} of hits){
  if(e.hp<=0||e.mode==='dodge'||a.sets[i].has(e))continue;
  a.sets[i].add(e);const contact={...a,origin};
  if(blockDominance(e,contact)){combat.texts.push({target:e,value:'BLOCKED',life:.45,color:'#f0d7a1'});combat.contacts.push({x:e.x,z:e.z,y:1.1,dir:directionTo(origin,e),kind:'BLOCKED',life:.20,max:.20});continue;}
  damageEnemy(e,damagePacket(a.spec,1),a.spec.stagger,a.spec.color,'dominance',true);
  if(e.hp>0)e.stagger=Math.max(e.stagger,a.spec.stagger);
 }
}
function expireWitness(){
 const w=combat.witness;if(!w)return;
 const poses=witnessVisuals(player,w,combat.action);combat.witness=null;combat.action=null;combat.buffer=null;player.vx=player.vz=0;combat.cooldowns.witness=SKILLS.witness.cd;
 // Collapse owns a complete cinematic even if an enemy burst was in progress.
 combat.hitstop=0;combat.dischargeCinema=null;const levels=addStrain(combat.v,400);discharge(levels.length?levels:[5],player);
 const burst=combat.dischargeCinema?.bursts.at(-1);if(burst){burst.dispel=true;burst.radius=LEVELS[3].radius;}
 combat.witnessEnd={poses,cinema:combat.dischargeCinema,burst,pendingForce:true};
}
function tickWitness(dt,input){
 const w=combat.witness;combat.hitstop=0;let left=dt;
 // Consume time in exact phase slices so buffered attacks fit
 // precisely, even if a render frame straddles a boundary.
 if(w.phase==='activation'){
  const n=Math.min(left,WITNESS.activation-w.activation);w.activation+=n;w.clock+=n;left-=n;combat.action.t=w.activation;
  if(w.activation+1e-8<WITNESS.activation)return;
  w.phase='active';combat.action=null;if(w.queued)startDominance();
 }
 while(left>1e-9&&w.remaining>1e-9&&!combat.v.dead){
  const a=combat.action,n=Math.min(left,w.remaining,a?.id==='dominance'?Math.max(0,a.duration-a.t):Infinity);
  const previous=a?.id==='dominance'?dominanceSample(a):null;
  updatePlayer(n,input,{speedScale:WITNESS.speed,valid:reflexSpace,witness:true});w.clock+=n;
  if(a?.id==='dominance'){a.origin={x:player.x,z:player.z};a.dir=facing(player.yaw);a.clock=w.clock;a.t+=n;tickDominance(a,previous);if(a.t+1e-8>=a.duration){combat.action=null;if(w.queued&&w.remaining-n>1e-8)startDominance();}}
  w.remaining=Math.max(0,w.remaining-n);left-=n;
  if(n<1e-9&&!a)break;
 }
 if(w.remaining<=1e-8&&!combat.v.dead)expireWitness();
}
function updateCombatStep(dt,input){
 tickWitnessDispel();
 let enemiesUpdated=false;
 if(combat.hitstop>0&&!combat.v.dead&&!combat.reflex&&!combat.witness){combat.hitstop=Math.max(0,combat.hitstop-dt);return;}
 combat.clock+=dt;
 syncTarget();
 if(combat.buffer&&combat.clock>combat.buffer.expires)combat.buffer=null;
 if(combat.riposte&&(combat.clock>combat.riposteUntil||combat.riposte.hp<=0))combat.riposte=null;
 tickBodies(dt);tickStay(dt);tickDetachedFan(dt);syncTarget();
 if(combat.v.dead){tickProps(dt);flushPending();tickPresentation(dt);return;}
 if(combat.reflex){tickPresentation(dt);updateEnemies(dt,true);tickProps(dt);flushPending();syncTarget();return;}
 for(const id of Object.keys(PLAYER_SKILLS))combat.cooldowns[id]=Math.max(0,(combat.cooldowns[id]||0)-dt);
 if(combat.baRecovery){
  const settle=combat.baRecovery;
  settle.t+=dt;combat.comboTimer=Math.max(0,settle.duration-settle.t);
  if(combat.comboTimer<1e-8)resetCombo();
 }else if(!['attack','dodge','reflex'].includes(combat.action?.id)){
  combat.comboTimer=Math.max(0,combat.comboTimer-dt);if(combat.comboTimer<=0)resetCombo();
 }
 combat.messageTime=Math.max(0,combat.messageTime-dt);
 combat.voiceDelay=Math.max(0,combat.voiceDelay-dt);combat.flash=Math.max(0,combat.flash-dt);combat.refocusInterrupt=Math.max(0,combat.refocusInterrupt-dt);
 tickPresentation(dt);
 if(combat.witness){tickWitness(dt,input);if(combat.grace>0)combat.grace=Math.max(0,combat.grace-dt);else updateEnemies(dt);tickProps(dt);flushPending();if(!combat.cleared&&combat.enemies.every(e=>e.hp<=0)){combat.cleared=true;message('ENCOUNTER CLEARED');}return;}
 const a=combat.action;
 if(combat.recovery||physicsBusy(player)||combat.playerStagger>0||locked(player)&&a?.id!=='reflex'){if(a||combat.baRecovery){combat.action=null;resetCombo();}combat.buffer=null;if(locked(player))releaseTarget();combat.playerStagger=Math.max(0,combat.playerStagger-dt);player.vx=player.vz=0;}
 else if(a){
  a.t+=dt;
  if(a.id==='dodge'){
   // Sample cumulative travel so push-off and braking are independent of frame rate.
   const travel=t=>{const u=Math.max(0,Math.min(1,t/a.duration));return u*u*(3-2*u);};
   player.distance+=sweptMove(player,a.dir,a.spec.range*(travel(a.t)-travel(a.t-dt)),valid);
  }else if(a.id==='reflex'){
   setFacing(a.dir);
   player.distance+=sweptMove(player,a.dir,a.distance*Math.min(dt,Math.max(0,a.duration-(a.t-dt)))/a.duration,reflexSpace);
  }
  else if(a.id==='focus'){const m=combat.v.collapsed?.35:.5;updatePlayer(dt,{x:input.x*m,y:input.y*m});if(channelRefocus(combat.v,a,dt)){combat.action=null;message('REFOCUSED');}}
  else if(a.id==='attack'){
   player.vx=player.vz=0;
   if(!a.hit&&a.target){
    // Joystick-assisted aim cannot drag the wind-up away from that heading.
    const d=directionTo(player,a.target);
    if(a.stick&&a.stick.x*d.x+a.stick.z*d.z<.95)a.target=null;
    else a.dir=d;
   }
   setFacing(a.dir);
  }else if(a.id==='stay'&&!a.hit){if(stayEligible(player,a.target,a.spec.range,clear))a.dir=directionTo(player,a.target);setFacing(a.dir);player.vx=player.vz=0;}
  else setFacing(a.dir);
  if(a.id!=='focus'&&!a.hit&&a.t+1e-8>=a.windup){
   // A due special must not vanish just because the player's update ran
   // first. The enemy path resolves a valid clash first, then Reflex, then
   // damage. Do not execute the player action if that path interrupted it.
   if((a.id==='attack'||a.id==='stay'||a.id==='makeWay')&&combat.grace<=0&&combat.enemies.some(e=>e.hp>0&&e.mode==='windup'&&e.timer<=dt+1e-8&&e.special&&reflexEligible(strainLevel(combat.v),true,enemyHits({...enemyAttack(e),shape:enemyAttack(e).shape||'cone'},enemyStrikeOrigin(e),e.attackDir||facing(e.yaw),player),invulnerable()))){updateEnemies(dt);enemiesUpdated=true;}
   if(combat.action===a&&!combat.reflex){a.hit=true;impact(a);}
  }
  if(a.id==='makeWay'&&a.manifestationCommitted&&combat.action===a&&!combat.reflex)tickMakeWay(a);
  if(a.id==='attack'&&a.manifestationCommitted&&combat.action===a&&!combat.reflex)tickBap(a,input);
  if(a.id!=='focus'&&combat.action===a&&!combat.reflex&&a.t+1e-8>=a.duration){
   if(a.id==='attack')endBap(a,input);
   else combat.action=null;
  }
 }else {
  const m=combat.v.collapsed?.65:1,target=combat.engaged;
  updatePlayer(dt,{x:input.x*m,y:input.y*m},target?{lockYaw:Math.atan2(target.x-player.x,target.z-player.z)}:{});
 }
 flushPending();
 if(!combat.action&&!locked(player)&&combat.playerStagger<=0&&!combat.reflex){
  const b=combat.buffer;
  if(b){combat.buffer=null;cast(b.id,b.dir,b.id==='attack'?input:b.input,b.target);}
  else if(combat.attackHeld&&!combat.v.collapsed)cast('attack',null,input);
 }
 if(combat.action?.id!=='focus')tickVitals(combat.v,dt);
 if(combat.grace>0)combat.grace=Math.max(0,combat.grace-dt);else if(!enemiesUpdated)updateEnemies(dt);
 tickProps(dt);flushPending();syncTarget();
 if(!combat.cleared&&combat.enemies.every(e=>e.hp<=0)){combat.cleared=true;message('ENCOUNTER CLEARED');}
}
function drawArchetype(r,e){
 const practitioner=!!e.v,heavy=e.type==='vanguard',scale=heavy?1.30:practitioner?1.10:.92,profile=enemyType(e),stride=Math.sin(e.walkPhase)*e.walkBlend,bob=Math.abs(stride)*.045,wind=e.mode==='windup'?Math.max(0,Math.min(1,1-e.timer/enemyAttack(e).windup)):0,follow=e.mode==='recovery'?e.timer/profile.recovery:0;
 const color=e.flash>0?'#f3d4b6':e.stagger>0?'#a28d70':heavy?'#62665c':practitioner?'#586365':'#75634b',root=M.trs(e.x,bob,e.z,scale,scale,scale,e.yaw,e.v?.collapsed?.20:wind*.09,0),d=(...args)=>r.draw(obj(...args),root);
 r.draw(obj('disc',e.x,.045,e.z,heavy?1.12:.68,.022,heavy?.91:.58,'#2b2724'));
 const forward=e.stepX*Math.sin(e.yaw)+e.stepZ*Math.cos(e.yaw),side=e.stepX*Math.cos(e.yaw)-e.stepZ*Math.sin(e.yaw);
 for(const s of [-1,1]){const k=stride*s*.17;d('cube',s*.18+k*side,.24+Math.max(0,k)*.3,k*forward,heavy?.24:.16,.43,.22,'#3c413c',0,k*forward,k*side);d('cube',s*.18+k*side,.085,k*forward+.06,heavy?.26:.18,.15,.30,'#303730');}
 d('taper',0,.70,0,heavy?.79:.52,.79,heavy?.55:.36,color,0,Math.PI);d('cube',0,.48,0,heavy?.78:.55,.12,.47,'#66543e');d('sphere',0,1.17,.02,.37,.42,.37,'#b39478');
 if(heavy){d('cube',0,1.30,0,.46,.28,.44,'#838778');d('cube',0,1.18,.20,.35,.09,.08,'#373d36');for(const s of [-1,1]){d('cube',s*.43,1.02,0,.38,.25,.45,'#858779',0,0,s*.15);d('cube',s*.38,.77,.11,.22,.38,.23,'#565d54',0,wind*.4);}}
 else if(practitioner){d('sphere',0,1.33,-.055,.43,.27,.39,'#4b453d');d('taper',0,.67,-.18,.63,.88,.22,'#425761',0,.14);d('cube',0,1.02,0,.68,.16,.4,'#a49d83');for(const s of [-1,1])d('cube',s*.34,.78,.08,.19,.38,.20,'#65716a',0,wind*.35);}
 else{d('cone',0,1.31,-.04,.46,.37,.43,'#454d3d');d('cube',0,1.12,.15,.35,.12,.10,'#5c5846');d('taper',0,.66,-.19,.58,.83,.18,'#56634e',0,.12);for(const s of [-1,1])d('cube',s*.31,.79,.08,.16,.38,.17,'#565443',0,wind*.3);}
 const swing=wind?-1.4*wind:follow?1.35*follow:0,hand=M.mul(root,M.trs(heavy?.38:.32,.79,.22,1,1,1,swing,heavy?1.12+wind*.55:.8+wind*.7,0));const weapon=(...args)=>r.draw(obj(...args),hand);
 if(heavy){weapon('cube',0,.38,0,.10,1.0,.10,'#584c3e');weapon('cube',0,.91,0,.52,.27,.30,'#a1a398');weapon('cube',0,.91,0,.21,.32,.33,'#777e73');}
 else if(practitioner){const glow=e.special&&e.mode==='windup'?.7:0;weapon('cube',0,.10,0,.075,.29,.075,'#514638');weapon('cube',0,.25,0,.29,.075,.09,'#c0a16b');weapon('cube',0,.75,0,.10,.91,.05,glow?LEVELS[strainLevel(e.v)-1].color:'#c4cbca',0,0,0,glow);weapon('cone',0,1.27,0,.10,.15,.06,'#d0d4c9');}
 else {weapon('cube',0,.06,0,.07,.20,.07,'#574838');weapon('cube',0,.17,0,.22,.06,.08,'#bbab86');weapon('cube',0,.43,0,.075,.48,.05,'#b9c1b7');weapon('cone',0,.71,0,.075,.10,.05,'#c9cfc2');}
}
export function drawEnemies(r,time,actors=combat.enemies){
 for(const e of actors){
  if(r.drawCharacter?.(e,e.type||'swordsman',enemyCharacterState(e,time),time)){if(e.hp>0)r.draw(obj('disc',e.x,.045,e.z,e.type==='vanguard'?1.12:.79,.022,e.type==='vanguard'?.91:.67,'#2b2724'));continue;}
  if(e.physics?.points){drawPhysicsProxy(r,e,e.type||'swordsman');continue;}
  if(e.hp<=0)continue;if(e.pin&&drawPinnedProxy(r,e,e.type||'swordsman'))continue;if(e.type&&e.type!=='swordsman'){drawArchetype(r,e);continue;}
  const c=e.flash>0?'#f3d4b6':e.mode==='windup'?'#bd6754':e.mode==='commit'?'#946053':e.mode==='retreat'?'#665953':'#774b42',body=e.stagger>0?'#a28d70':c;
  r.draw(obj('disc',e.x,.045,e.z,.79,.022,.67,'#2b2724'));
  const stride=Math.sin(e.walkPhase)*e.walkBlend,bob=Math.abs(stride)*.055,recoil=e.flash/.18*.12,wind=e.mode==='windup'?Math.max(0,Math.min(1,1-e.timer/enemyAttack(e).windup)):0,follow=e.mode==='recovery'?e.timer/.65:0;
  r.draw(obj('taper',e.x,.65+bob,e.z,.64,.83,.48,body,e.yaw,Math.PI-recoil+wind*.12));
  r.draw(obj('sphere',e.x,1.15+bob,e.z,.40,.43,.4,'#aa8a70'));
  r.draw(obj('cube',e.x,1.29+bob,e.z,.43,.22,.42,'#55443e',e.yaw));
  for(const s of [-1,1]){const x=e.x+Math.cos(e.yaw)*s*.18+e.stepX*stride*s*.16,z=e.z-Math.sin(e.yaw)*s*.18+e.stepZ*stride*s*.16,forward=e.stepX*Math.sin(e.yaw)+e.stepZ*Math.cos(e.yaw),sideways=e.stepX*Math.cos(e.yaw)-e.stepZ*Math.sin(e.yaw);r.draw(obj('cube',x,.24+Math.max(0,stride*s)*.06,z,.19,.43,.22,'#443c38',e.yaw,stride*s*.32*forward,stride*s*.24*sideways));}
  const raised=['guard','windup','commit'].includes(e.mode);r.draw(obj('cube',e.x+Math.cos(e.yaw)*.36+Math.sin(e.yaw)*.19,.82+(raised?.14:0),e.z-Math.sin(e.yaw)*.36+Math.cos(e.yaw)*.19,.09,.7,.12,'#b6ada1',e.yaw+(wind?-.9*wind:follow?1.05*follow:0),raised?.9+wind*.6:follow?1.35:.35));
 }
}
export function playerPose(){const a=combat.action||combat.baRecovery;if(!a||locked(player)&&a.id!=='reflex')return null;return {progress:Math.min(1,a.t/a.duration),t:a.t,phase:a.phase,windup:a.windup,duration:a.duration,id:a.id==='reflex'?'dodge':a.id,combo:a.combo,riposte:a.riposte,dir:a.dir,visualYaw:a.visualYaw,key:a};}
resetCombat();
