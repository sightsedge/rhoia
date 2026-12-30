import {createNetwork} from './logistics.js';
import {updateArmies} from './army-command.js';
import {deploy,updateSquadrons} from './cohesion.js';
import {drawEquipment,EQUIPMENT} from './infantry-visuals.js';
import {traceShot} from './weapon-contact.js';
import {ENGAGEMENT,engagementTarget,directionTo,RECOVERY,locked,lockRecovery,tickRecovery,swordContact,canParry,riposteSpec,facingEachOther,reachableTarget,lockableTarget} from './engagement.js';
import {WITNESS,newWitness,extendWitness,dominanceSample,dominanceSamples,dominanceHit,witnessVisuals} from './witness.js';
import {MOVEMENT_EPSILON} from './control-math.js';
import {BODY_MASS} from './anatomy.js';
import {enemyCharacterState} from './character-state.js';
import {applyImpulse,startDeath,stepPhysics,physicsBusy,applyContactImpulse,armQuickRecovery,applySweepImpulse} from './body-physics.js';
import {drawPhysicsProxy,drawPinnedProxy} from './physics-proxy.js';
import { player, updatePlayer } from './player.js';
import {startDischargeCinema} from './fluidity.js';
import {startStance,trackStance,moveStance} from './flow-steps.js';
import {bapProgress,stepDistance,strikeSample,strikeSteps,intersectsStrike} from './flow.js';
import { valid, obj, world,resetProps } from './world.js';
import {blastProps,strikeProps,stepProps,propBlocked,kickProp,damageProp} from './prop-physics.js';
import { SKILLS,PLAYER_SKILLS } from './skills.js';
import {sweepPhase,sweepContact,makeWayVisuals} from './make-way.js';
import {stayTarget,stayEligible,newJavelin,advanceJavelin,makePin,stayWindupVisual,STAY_IMPACT_CAMERA} from './stay.js';
import {ALMAR_BA_RADIUS,almarAttackSpec,fanOccluded,manifestationVisuals,newWeaponDrop,advanceWeaponDrop} from './manifestation.js';
import {PROPS} from './prop-definitions.js';
import { COMBO_WINDOW,nextStage } from './swordsmanship.js';
import { screenDirection,facing,shapeHit,sweptMove,newVitals,addStrain,damagePacket,receiveDamage,recover,tickVitals,canStart,skillTarget,strainLevel,arnagaPower,strainCost,channelRefocus } from './combat-math.js';
import { REFLEX,enemyAttack,directHP,reflexEligible,clockStep,enemyMotionStep,trackAngle,attackPhases,REFLEX_DIRECTIONS } from './instinct-math.js';
import { LEVELS } from './strain-config.js';
import {Neighbours,decide,signal,separation,attackLane} from './enemy-tactics.js';
import {enemyType,ENCOUNTERS,unitConfig,loadout,conventionalAttack} from './enemy-types.js';
import {CLASS,INSTINCT,hostileToPlayer,hostile,permits,reflexAttack} from './combatants.js';
import { M } from './geometry.js';
import {practitionerAttack,committedPractitionerAttack,wantsRefocus,focusDuration,playerThreat,escapeRoute,reactiveEvasion} from './practitioner.js';
import {attackContains} from './swordsmanship.js';
import {newRecovery,recoveryCorner,advanceRecoveryClock} from './recovery-math.js';
export const combat={encounter:'baseline',v:newVitals(100),cooldowns:{},action:null,witness:null,witnessEnd:null,baRecovery:null,attackHeld:false,fan:null,enemies:[],javelins:[],stayImpact:null,manifestationFade:null,effects:[],texts:[],kills:0,cleared:false,discharges:[],speech:null,speechSeq:0,voiceDelay:0,flash:0,refocusInterrupt:0,playerStagger:0,combo:0,comboTimer:0,swordImpact:null,dischargeCinema:null,dischargeAudio:null,hitstop:0,message:'',messageTime:0,grace:2,reflex:null,recovery:null,reflexTrail:null,hpReveal:0,tracers:[],observations:[],eventId:0,friendlyFire:INSTINCT.friendlyFire};
const spawns=[[-6,-4],[6,4],[-5,5],[5,-5]];
export function createCombatant(type,id,x,z,overrides={}){
 const config=unitConfig(type,overrides),spec=enemyType(config);
 const hp=overrides.hp??(config.arnaga?100:spec.hp);
 const v=config.arnaga?{...newVitals(),hp}:null;
 const yaw=Math.atan2(player.x-x,player.z-z);
 return {...config,x,z,id,v,hp,maxHP:hp,yaw,moveYaw:yaw,vx:0,vz:0,mode:'guard',timer:0,
  focusCD:0,focusDuration:0,collapseTime:0,committedAttack:null,skillCD:{},combo:0,comboTimer:0,
  threatTime:0,lastEvasionAction:null,attackOrigin:null,flash:0,stagger:0,staggerUntil:0,
  attackCD:overrides.attackCD??INSTINCT.readiness,side:id%2?1:-1,walkPhase:0,walkBlend:0,
  speech:null,barkDelay:0,barks:0,special:false,lungeRemaining:0,stepX:0,stepZ:0,attackCount:0,
  fear:0,intent:'observe',thinkIn:(id*.618%1)*(config.thinkInterval??INSTINCT.think),lastThought:0,
  opponent:null,plan:{intent:'observe'},ready:0,reload:0,rounds:config.loadout.rounds??0,near:[],visibleUnits:[]};
}
function spawnEncounter(){
 const lineup=ENCOUNTERS[combat.encounter];
 combat.enemies=lineup.types.map((type,i)=>{
  const [x,z]=lineup.positions?.[i]??(lineup.types.length===1?[0,4]:spawns[i]);
  return createCombatant(type,i,x,z,lineup.units?.[i]);
 });
 combat.squadrons=deploy(lineup,combat.enemies);
 combat.logistics=lineup.logistics?createNetwork(lineup.logistics,combat.enemies):null;
 combat.hostileCount=combat.enemies.filter(hostileToPlayer).length;
 combat.grace=1.8;
}
export function resetCombat(encounter='baseline',arena=encounter){
 player.staggerUntil=0;player.poisePending=false;player.baRadius=ALMAR_BA_RADIUS;player.manifestationHand=null;player.physics=null;player.rigPose=null;player.attackLock=0;player.recoil=null;player.pendingDischarge=null;
 Object.assign(combat,{reaction:null,encounter:Object.hasOwn(ENCOUNTERS,encounter)?encounter:'baseline',v:newVitals(100),cooldowns:Object.fromEntries(Object.keys(PLAYER_SKILLS).map(k=>[k,0])),action:null,witness:null,witnessEnd:null,baRecovery:null,attackHeld:false,fan:null,enemies:[],javelins:[],stayImpact:null,manifestationFade:null,effects:[],texts:[],kills:0,cleared:false,discharges:[],speech:null,speechSeq:0,voiceDelay:0,flash:0,refocusInterrupt:0,playerStagger:0,combo:0,comboTimer:0,swordImpact:null,dischargeCinema:null,dischargeAudio:null,hitstop:0,message:'',messageTime:0,grace:2,reflex:null,recovery:null,reflexTrail:null,hpReveal:0,tracers:[],observations:[],eventId:0,friendlyFire:INSTINCT.friendlyFire});Object.assign(combat,{selectedTarget:null,clock:0,riposte:null,riposteUntil:0,buffer:null,contacts:[]});combat.arena=arena==='proving'?'proving':'baseline';
 const field=ENCOUNTERS[combat.encounter].logistics;
 resetProps(combat.arena,field);
 if(field)Object.assign(player,field.start,{vx:0,vz:0,yaw:0});
 spawnEncounter();
}
function message(s){combat.message=s;combat.messageTime=1.7;}
function clear(x,z,tx,tz){const dx=tx-x,dz=tz-z,d=Math.hypot(dx,dz),n=Math.ceil(d/.2);for(let i=1;i<n;i++)if(!valid(x+dx*i/n,z+dz*i/n,.03))return false;return true;}
export function nextAttackStage(){return nextStage(combat.combo,combat.comboTimer);}
function validTarget(target){
 return lockableTarget(target)&&combat.enemies.includes(target);
}
function syncTarget(){
 if(combat.selectedTarget&&(combat.v.dead||!validTarget(combat.selectedTarget))){
  combat.selectedTarget=null;
  const a=combat.action;
  if(a?.aimMode==='lock'&&!a.hit){a.target=null;a.aimMode='soft';}
 }
}
export function selectTarget(target){
 if(combat.v.dead||!validTarget(target))return false;
 combat.selectedTarget=combat.selectedTarget===target?null:target;
 return true;
}
function stickDirection(input){
 return input&&Math.hypot(input.x,input.y)>=MOVEMENT_EPSILON?screenDirection(input.x,input.y):null;
}
export function attackPreview(input=null,scripted=null){
 const target=combat.selectedTarget;
 if(validTarget(target))return {dir:directionTo(player,target),target,mode:'lock'};
 const stick=stickDirection(input);
 if(stick)return {dir:stick,target:null,mode:'stick'};
 if(scripted)return {dir:scripted,target:null,mode:'scripted'};
 const nearby=engagementTarget(player,combat.enemies,clear);
 return {dir:nearby?directionTo(player,nearby):facing(player.yaw),target:nearby,mode:'soft'};
}
// Follow deliberate changes until commitment. Soft assistance belongs to
// this wind-up alone, so losing a target cannot switch to a bystander.
function orientWindup(a,input){
 const previous=a.dir;
 if(combat.selectedTarget){
  a.target=combat.selectedTarget;
  a.aimMode='lock';
 }else if(a.aimMode!=='scripted'){
  const stick=stickDirection(input);
  if(stick){
   a.target=null;
   a.dir=stick;
   a.aimMode='stick';
  }else if(a.aimMode!=='soft'){
   a.target=engagementTarget(player,combat.enemies,clear);
   a.aimMode='soft';
  }else if(a.target&&(!hostileToPlayer(a.target)||!combat.enemies.includes(a.target)||!reachableTarget(player,a.target,clear))){
   a.target=null;
  }
 }
 if(a.target)a.dir=directionTo(player,a.target);
 if(a.aimMode==='lock')trackStance(a.feet,previous,a.dir);
}
function resetCombo(){combat.combo=0;combat.comboTimer=0;combat.baRecovery=null;}
function finishAttack(stage,window=COMBO_WINDOW){
 combat.combo=stage%3;
 combat.comboTimer=window;
}
export function stayPreview(dir=null){
 const lock=validTarget(combat.selectedTarget)?combat.selectedTarget:null;
 const target=stayTarget(player,combat.enemies,dir,lock,SKILLS.stay.range,clear);
 return {target,dir:target?directionTo(player,target):dir||facing(player.yaw)};
}
export function aimDirection(id,input=null){
 if(id==='attack')return combat.witness?facing(player.yaw):attackPreview(input).dir;
 if(SKILLS[id]?.targeting==='self')return facing(player.yaw);
 if(id==='stay')return stayPreview().dir;
 if(validTarget(combat.selectedTarget))return directionTo(player,combat.selectedTarget);
 if(id==='dodge')return stickDirection(input)||facing(player.yaw);
 return skillTarget(SKILLS[id],player,combat.enemies,clear);
}
export function available(id){
 if(combat.witness)return (id==='attack'||id==='dominance')&&combat.witness.phase==='active'&&combat.witness.remaining>1e-8&&!combat.action&&!combat.v.dead;
 if(id==='dominance'||id==='witness'&&(strainLevel(combat.v)!==4||combat.v.collapsed||combat.dischargeCinema||player.pendingDischarge))return false;
 return !!PLAYER_SKILLS[id]&&(id!=='stay'||!!stayPreview().target)&&!combat.reflex&&!combat.recovery&&!locked(player)&&combat.playerStagger<=0&&(id!=='focus'||strainLevel(combat.v)>1)&&canStart(combat.v,id==='attack'?almarAttackSpec(nextAttackStage()):SKILLS[id],combat.cooldowns[id]||0,combat.action!==null);}
export function canBuffer(id){if(combat.witness){const w=combat.witness,a=combat.action;return (id==='attack'||id==='dominance')&&!w.queued&&w.remaining>1e-8&&(w.phase==='activation'||a?.id==='dominance'&&a.t+1e-8>=a.windup+a.spec.sweep);}
 if(id==='witness'||id==='dominance'||!PLAYER_SKILLS[id]||id==='focus'||id==='stay'&&!stayPreview().target)return false;
 const a=combat.action;
 if(combat.v.dead||combat.reflex||combat.recovery||locked(player)||player.pendingDischarge)return false;
 if(combat.playerStagger>0)return id==='attack'&&!combat.v.collapsed;
 if(!a)return false;
 if(id==='attack'&&a.id==='attack')return !combat.v.collapsed;
 return a.hit&&a.duration-a.t<=ENGAGEMENT.buffer&&!(combat.cooldowns[id]>ENGAGEMENT.buffer)&&(!combat.v.collapsed||!(id==='attack'?almarAttackSpec(nextAttackStage()):SKILLS[id])?.strain);
}
export function requestCast(id,dir,input={x:0,y:0}){
 if(combat.witness){if(id!=='attack'&&id!=='dominance')return false;if(startDominance())return true;if(canBuffer(id)){combat.witness.queued=true;return true;}return false;}
 // The BA button can only request a strike. Aim is resolved when it starts.
 if(id==='attack')dir=null;
 const target=id==='stay'?stayPreview(dir).target:null;
 if(id==='stay'&&!target)return false;
 if(cast(id,dir,input,target))return true;
 if(!canBuffer(id))return false;
 // A tap owns one following BAP. Never expire it halfway through a wind-up.
 const afterStagger=id==='attack'&&combat.playerStagger>0;
 const chain=id==='attack'&&combat.action?.id==='attack';
 combat.buffer={id,dir,target,input:{...input},afterStagger,expires:chain||afterStagger?Infinity:combat.clock+ENGAGEMENT.buffer+.06};
 return true;
}
export function pressAttack(input){
 if(combat.witness||combat.v.dead||combat.v.collapsed||combat.reflex||combat.recovery)return false;
 combat.attackHeld=true;
 return requestCast('attack',null,input);
}
export function releaseAttack(){combat.attackHeld=false;}
export function clearCombatBuffer(){combat.buffer=null;releaseAttack();if(combat.witness)combat.witness.queued=false;}
function setFacing(dir){player.yaw=Math.atan2(dir.x,dir.z);}
function effect(id,x,z,dir,stage=0){combat.effects.push({id,x,z,dir,stage,life:.27,max:.27});}
function damageText(target,kind,amount){if(amount>0)combat.texts.push({target,kind,value:String(Math.floor(amount)),life:.75,color:kind==='strain'?'#e5c58a':'#e99a8b'});}
function staggerAllowed(actor,duration){
 if(duration<=0||combat.clock+1e-8<(actor.staggerUntil??0))return false;
 if(actor===player){
  // Start the shared window only once control returns, including overlapping locks.
  if(player.poisePending)return false;
  player.poisePending=true;
 }else actor.staggerUntil=combat.clock+duration+(actor.staggerResistance??INSTINCT.staggerWindow);
 return true;
}
function damageEnemy(e,packet,stagger,attacker=player){
 if(e.hp<=0)return;
 const friendly=!hostile(attacker,e);
 if(attacker!==player&&friendly&&!combat.friendlyFire)return;
 const protectedAlly=attacker===player&&friendly;
 const wasFocus=e.mode==='focus',result=protectedAlly?{kind:'hp',amount:0,levels:[]}:receiveDamage(e.v,packet);
 const amount=Math.min(result.amount,e.v?Infinity:e.hp);
 if(!protectedAlly)e.hp=e.v?e.v.hp:Math.max(0,e.hp-amount);
 e.flash=.18;
 const duration=stagger*enemyType(e).stagger;
 if(e.hp===0||staggerAllowed(e,duration)){
  e.hitFrom=directionTo(e,attacker);
  if(e.hp===0)e.pin=null;
  stopStrike(e);e.stagger=Math.max(e.stagger,duration);
  if(e.pin)e.mode='pinned';
  e.attackCD=Math.max(e.attackCD,e.v?(e.v.collapsed?.15:.30):.65);
  if(e.v){e.combo=0;e.comboTimer=0;}
  if(wasFocus){e.focusCD=.7;combat.texts.push({target:e,value:'INTERRUPTED',life:.65,color:'#e1c4aa'});}
 }
 damageText(e,result.kind,amount);
 if(e.hp===0){
  if(e===combat.selectedTarget)syncTarget();
  signal(combat,e,'casualty');
  startDeath(e,e.type||'swordsman',directionTo(attacker,e));
  if(hostileToPlayer(e))combat.kills++;
  if(attacker===player&&extendWitness(combat.witness,e))combat.texts.push({target:player,value:'+2s',life:.9,color:'#ffe0a1'});
  combat.texts.push({target:e,value:'DEFEATED',life:.75,color:'#e1d0a7'});
 }
 if(result.levels.length)discharge(result.levels,e);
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
 if(own){combat.buffer=null;combat.riposte=null;resetCombo();if(combat.action?.id!=='reflex')combat.action=null;}
 else if(source.mode==='windup'){stopStrike(source);source.attackCD=Math.max(source.attackCD,.5);}
 for(const level of levels){
  // Resolve each threshold at the source's CURRENT position, after earlier pushes.
  const x=source.x,z=source.z,s=LEVELS[level-1];
  combat.dischargeCinema=startDischargeCinema([level],combat.dischargeCinema,source,{x,z});
  signal(combat,source,level===5?'collapse':'burst');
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
    combat.buffer=null;
    const wasFocus=combat.action?.id==='focus';
    combat.action=null;resetCombo();combat.playerStagger=Math.max(combat.playerStagger,s.stagger);
    if(wasFocus){combat.refocusInterrupt=.45;message('REFOCUS INTERRUPTED');}
   }else{
    const wasFocus=a.mode==='focus';
    a.lungeRemaining=0;a.stagger=Math.max(a.stagger,s.stagger*enemyType(a).stagger);
    stopStrike(a);a.threatTime=0;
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
function stopStrike(e){e.ready=0;e.plan=null;e.thinkIn=0;e.strikeTarget=null;e.mode='guard';e.timer=0;e.committedAttack=null;e.lungeRemaining=0;e.vx=e.vz=0;e.intent='observe';e.detour=null;}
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
  const guard=combat.enemies.find(e=>e.hp>0&&hostileToPlayer(e)&&permits(e,'parry')&&e.mode==='parry'&&facingEachOther(player,e,a.dir,facing(e.yaw))&&attackContains(s,player,a.dir,e)&&clear(player.x,player.z,e.x,e.z));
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
  if(e.hp<=0||!hits(e,enemyType(e).radius))continue;
  a.struck.add(e);
  damageEnemy(e,damagePacket(a.spec,a.power),a.spec.stagger||.13);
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
 // An explicit world direction is used by scripted strikes. Player BA
 // requests always come through the live stick and battlefield selection.
 const preview=id==='attack'?attackPreview(input,dir):null;
 if(preview)dir=preview.dir;
 const riposte=id==='attack'&&preview?.target===combat.riposte&&combat.riposte&&combat.clock<=combat.riposteUntil;const s=riposte?riposteSpec(almarAttackSpec(1)):base;if(riposte)combat.riposte=null;
 // Skills retain otherwise valid BA selection.
 combat.buffer=null;
 if(!dir)dir=aimDirection(id,input);
 const length=Math.hypot(dir.x,dir.z);if(!length)return false;dir={x:dir.x/length,z:dir.z/length};
 const visualYaw=player.yaw;
 // An aimed dodge displaces Almar in world space without turning his stance.
 if(id!=='focus'&&id!=='dodge')setFacing(dir);
 const entry=id==='attack'&&combat.comboTimer>0?{stage:combat.combo||3,recover:combat.baRecovery?combat.baRecovery.t/combat.baRecovery.duration:0}:null;
 if(id!=='attack'&&(id!=='dodge'||combat.baRecovery))resetCombo();
 combat.baRecovery=null;
 const focusTime=v.collapsed?2:1,level=strainLevel(v),power=s.strain?arnagaPower(level):1,recovery=s.strain&&id!=='attack'?[1,1.05,1.12,1.25][level-1]:1;
 combat.action={id,dir,entry,visualYaw,t:0,power,spec:s,riposte:!!riposte,duration:id==='focus'?focusTime:s.windup+(s.duration-s.windup)*recovery,windup:id==='focus'?focusTime:s.windup,hit:false,origin:{x:player.x,z:player.z},combo:riposte?1:stage,collapsed:v.collapsed,target:stay?stay.target:preview?.target??null,phase:id==='attack'?'windup':undefined,travelActual:0};
 if(id==='attack'){
  const stick=stickDirection(input);
  combat.action.feet=startStance(dir,stick);
  combat.action.aimMode=preview.mode;
 }
 if(!s.strain)combat.cooldowns[id]=s.cd;
 if(id!=='focus'){player.vx=0;player.vz=0;}
 if(id==='dodge')effect(id,player.x,player.z,dir);
 if(v.collapsed&&s.strain)message('ARNAGA COLLAPSE');
 return true;
}
export function stopRefocus(){if(combat.action?.id==='focus'){combat.action=null;combat.buffer=null;}}
function hitPlayer(packet,e,stagger=INSTINCT.staggerDuration){
 if(invulnerable()||combat.v.dead)return;
 if(combat.witness){const v=combat.v,amount=Math.min(v.hp,packet.hp*WITNESS.damageScale);directHP(v,amount);combat.hpReveal=3;damageText(player,'hp',amount);if(v.dead){combat.witness=null;combat.action=null;combat.buffer=null;player.vx=player.vz=0;startDeath(player,'almar',directionTo(e,player));message('ALMAR HAS FALLEN');}return;}
 const v=combat.v,was=v.collapsed,result=receiveDamage(v,packet),levels=result.levels;if(result.amount<=0)return;if(was)combat.hpReveal=3;
 const focusing=combat.action?.id==='focus';
 const committed=combat.action?.id==='attack'&&combat.action.phase==='bap';
 const interrupt=(!committed||!!e.v)&&staggerAllowed(player,stagger);
 // A conventional cut still hits the Arnaga defence. A hit alone
 // neither stops a manifestation nor grants immunity to the next hit.
 if(focusing){combat.refocusInterrupt=.45;message('REFOCUS INTERRUPTED');}
 if(interrupt||focusing||v.dead){
  combat.action=null;combat.buffer=null;resetCombo();
  if(interrupt){
   combat.playerStagger=Math.max(combat.playerStagger,stagger);
   combat.reaction={at:combat.clock,dir:directionTo(player,e)};
  }
 }
 discharge(levels);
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
 if(!reflexAttack(e,enemyAttack(e))||combat.witness||locked(player)||combat.recovery)return false;
 const routes=safeReflexRoutes(e);if(!routes.length)return false;
 combat.buffer=null;
 const route=routes[Math.floor(Math.random()*routes.length)];
 resetCombo();
 combat.reflex={attacker:e,route,damage,lead:REFLEX.lead,remaining:REFLEX.window};
 e.timer=0;e.vx=e.vz=0;e.lungeRemaining=0;player.vx=0;player.vz=0;return true;
}
export function resolveReflex(direction){
 const q=combat.reflex;if(!q||q.lead>0)return false;
 combat.reflex=null;const e=q.attacker;
 e.mode='recovery';e.timer=e.committedAttack?.recovery||enemyType(e).recovery;e.attackCD=e.v ? .22 : loadout(e).cooldown;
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
 const clearance=(o,min)=>{
  const dx=o.x-x,dz=o.z-z,next=dx*dx+dz*dz;
  return next>=min*min||Math.sqrt(next)>Math.hypot(o.x-e.x,o.z-e.z)+1e-7;
 };
 return valid(x,z,r)&&!propBlocked(world.dynamic,x,z,r)&&clearance(player,.49+r)&&(e.near??combat.enemies).every(o=>o===player||o===e||o.hp<=0||clearance(o,.12+r+enemyType(o).radius));
}
function tacticalClear(x,z,tx,tz){const n=Math.ceil(Math.hypot(tx-x,tz-z)/INSTINCT.visionStep);for(let i=1;i<n;i++){const a=x+(tx-x)*i/n,b=z+(tz-z)*i/n;if(!valid(a,b,.12)||propBlocked(world.dynamic,a,b,.12))return false;}return true;}
function animateEnemyStep(e,ox,oz,dt){
 const dx=e.x-ox,dz=e.z-oz,moved=Math.hypot(dx,dz);
 e.walkPhase+=moved*8;
 if(moved>1e-6){e.stepX=dx/moved;e.stepZ=dz/moved;e.walkBlend=Math.min(1,moved/Math.max(.001,dt)/1.65);}
 else e.walkBlend=Math.max(0,e.walkBlend-dt*8);
 return moved;
}
// Probe cheap local alternatives only when the direct path is blocked.
// Carry a deep sidestep long enough to clear a corner before turning back.
const detours=[0,30,-30,60,-60,90,-90,120,-120,150,-150,180]
 .map(angle=>[Math.cos(angle*Math.PI/180),Math.sin(angle*Math.PI/180)]);
function enemyMove(e,dx,dz,dt,speed=1.7,avoid=true){
 if(avoid&&['guard','commit','retreat'].includes(e.mode)){const sep=separation(e,e.near??combat.enemies),n=Math.hypot(dx,dz);if(Math.hypot(sep.x,sep.z)>.045){dx=(n>1e-6?dx/n:0)+sep.x*.70;dz=(n>1e-6?dz/n:0)+sep.z*.70;if(speed===0)speed=Math.min(1.35,Math.hypot(sep.x,sep.z)*1.4);}}
 if(e.v?.collapsed)speed*=.65;
 const d=Math.hypot(dx,dz);
 let ux=d>1e-6?dx/d:0,uz=d>1e-6?dz/d:0;
 const bypass=e.detour;
 if(bypass&&combat.clock<bypass.until&&e.intent===bypass.intent&&speed>0){
  ux=bypass.x;uz=bypass.z;
 }else e.detour=null;
 let ax=0,az=0,found=d<=1e-6;
 if(d>1e-6&&speed>0){
  const probe=Math.min(.55,Math.max(.18,speed*.25));
  for(const [cos,sin] of detours){
   const x=ux*cos-uz*sin*e.side,z=uz*cos+ux*sin*e.side;
   if(!enemyValid(e,e.x+x*probe,e.z+z*probe)||!enemyValid(e,e.x+x*.06,e.z+z*.06))continue;
   if(cos<-.1&&!e.detour&&e.intent==='approach'){
    e.detour={x,z,until:combat.clock+INSTINCT.detourTime,intent:e.intent};
   }
   ax=x;az=z;found=true;break;
  }
 }
 const ox=e.x,oz=e.z;
 Object.assign(e,enemyMotionStep(e,ax,az,dt,speed));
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
const grid=new Neighbours();
function planMovement(e,dt,scene){
 e.thinkIn-=dt;
 if(e.thinkIn>1e-8&&e.plan&&!(e.opponent?.hp<=0))return;
 // Thin only non-contact marching decisions. Keep the individual offsets
 // and restore the normal interval on contact or a change of orders.
 const march=e.classification===CLASS.infantry&&e.intent==='advance'&&e.order?.intent==='station'&&
  !e.near.some(o=>hostile(e,o))&&(!e.opponent||Math.hypot(e.x-e.opponent.x,e.z-e.opponent.z)>INSTINCT.marchDistance);
 const frequency=e.thinkInterval??(march?INSTINCT.marchThink:INSTINCT.think);
 const elapsed=Math.min(frequency*2,combat.clock-e.lastThought);
 const previous=e.opponent;
 e.plan=decide(e,grid.around(e,e.sight??INSTINCT.sight,e.visibleUnits),scene,elapsed);
 if(e.opponent!==previous)e.ready=0;
 e.intent=e.plan.intent;
 e.thinkIn=frequency;e.lastThought=combat.clock;
}
function beginStrike(e,target,attack){
 e.strikeTarget=target;e.attackDir=directionTo(e,target);e.yaw=Math.atan2(e.attackDir.x,e.attackDir.z);
 e.attackOrigin={x:e.x,z:e.z};e.mode='windup';e.intent='commit';
 e.special=e.v?!!attack.strain:!!attack.power;
 e.committedAttack=attack;e.attackCount++;e.timer=attack.windup;
 e.lungeRemaining=attack.lunge||0;e.vx=e.vz=e.ready=0;
 if(e.v){
  if(!attack.strain)e.skillCD[attack.id]=attack.cd;
  if(attack.id!=='attack'){e.combo=0;e.comboTimer=0;}
 }
}
function hitByUnit(attacker,target,spec){
 if(!hostile(attacker,target)&&!combat.friendlyFire)return;
 const packet=damagePacket(spec);
 // Two ordinary blade contacts between ranks. Shots, officers and
 // manifestations retain full force, as do hits on the player.
 if(!spec.shot&&attacker.classification===CLASS.infantry&&target.classification===CLASS.infantry)
  packet.hp=Math.ceil(packet.hp*.5);
 const protectedBody=target===player?!combat.v.collapsed:target.v&&!target.v.collapsed;
 const duration=spec.stagger??(attacker.classification===CLASS.infantry?loadout(attacker).regular.stagger??0:INSTINCT.staggerDuration);
 const stagger=permits(attacker,'stagger')?(protectedBody?duration:duration||INSTINCT.staggerDuration):0;
 if(target===player)hitPlayer(packet,attacker,stagger);
 else damageEnemy(target,packet,stagger,attacker);
}
function recoverStrike(e,attack){
 e.mode='recovery';e.intent='recover';e.timer=attack.recovery??enemyType(e).recovery;
}
function executeStrike(e,attack){
 const origin=enemyStrikeOrigin(e),dir=e.attackDir,shape={...attack,shape:attack.shape||'cone'};
 const nearby=grid.around(e,attack.range+(attack.lunge||0)+.6);
 if(attack.shot){
  const shot=traceShot(e,dir,attack,nearby,world.dynamic.props,valid);
  if(shot.blocked&&(!shot.body||!combat.friendlyFire)){
   stopStrike(e);e.attackCD=.25;
   return;
  }
  combat.tracers.push({x:e.x,z:e.z,yaw:e.yaw,visual:e.visual,endX:shot.x,endZ:shot.z,life:.14});
  if(attack.consumesRound)e.rounds--;
  else e.reload=loadout(e).reload;
  if(shot.body)hitByUnit(e,shot.body,attack);
 }else{
  if(e.v&&attack.strain){
   if(e.v.collapsed){stopStrike(e);return;}
   const base=SKILLS[attack.id]||attack;
   attack.strainDamage=Math.round((base.strainDamage??base.damage)*arnagaPower(strainLevel(e.v)));
   e.skillCD[attack.id]=attack.cd;
   deferDischarge(e,addStrain(e.v,attack.strain),e.committedAttack);
  }
  if(e.v&&attack.lunge)lungeEnemy(e,attack.lunge,0);
  e.lungeRemaining=0;
  if(e.v)combat.effects.push({id:attack.id,spec:shape,x:origin.x,z:origin.z,dir,stage:attack.stage,life:.27,max:.27});
  strikeProps(world.dynamic,shape,origin,dir,propContains,clear,attack.id||'attack');
  const contact=t=>enemyHits(shape,origin,dir,t)&&clear(origin.x,origin.z,t.x,t.z);
  if(hostileToPlayer(e)&&contact(player)){
   if(!combat.action?.hit&&mutualContact(e,combat.action,attack)){clash(e);return;}
   if(reflexAttack(e,attack)&&reflexEligible(strainLevel(combat.v),true,true,invulnerable())&&beginReflex(e,attack.damage))return;
   hitByUnit(e,player,attack);
  }else if(!hostileToPlayer(e)&&combat.friendlyFire&&contact(player))hitByUnit(e,player,attack);
  for(const target of nearby){
   if(target===player||target.hp<=0||target.physics?.points||!contact(target))continue;
   hitByUnit(e,target,attack);
  }
 }
 // A Discharge on contact has priority over the follow-through.
 if(e.mode!=='windup')return;
 e.attackCD=e.v ? .22 : loadout(e).cooldown;
 if(attack.execution>0){e.mode='execution';e.timer=attack.execution;}
 else recoverStrike(e,attack);
}
function advanceStrike(e,dt){
 const attack=enemyAttack(e);
 if(e.mode==='windup'){
  const target=e.strikeTarget||player,phases=attackPhases(attack,e.timer,dt);
  if(phases.trackDt>0&&target.hp!==0){
   const yaw=trackAngle(Math.atan2(e.attackDir.x,e.attackDir.z),Math.atan2(target.x-e.x,target.z-e.z),phases.trackDt,attack.turnRate);
   e.attackDir=facing(yaw);
  }
  e.yaw=Math.atan2(e.attackDir.x,e.attackDir.z);
  if(!e.v)lungeEnemy(e,phases.lungeDistance,dt);
  e.timer-=dt;
  if(e.timer<=1e-8)executeStrike(e,attack);
  return;
 }
 e.timer-=dt;
 if(e.timer>1e-8)return;
 if(e.mode==='execution'){recoverStrike(e,attack);return;}
 if(e.v){
  const stage=attack.id==='attack'?attack.stage:0;
  e.combo=stage===3?0:stage;e.comboTimer=e.combo?COMBO_WINDOW:0;
 }
 stopStrike(e);
 if(e.reload>0)e.mode='reload';
}
function tryEvasion(e,dt,d){
 if(!permits(e,'dodge')||!hostileToPlayer(e)||e.skillCD.dodge>0)return false;
 const a=combat.action,fit=!e.v||strainLevel(e.v)<=2;
 const danger=fit&&playerThreat(e,player,a)&&clear(e.x,e.z,player.x,player.z);
 e.threatTime=danger?e.threatTime+dt:0;
 const tactical=e.v&&((e.v.collapsed&&d<3.25)||(strainLevel(e.v)>=3&&!e.v.collapsed&&d<1.5&&e.v.strain>=85&&e.focusCD<=0&&!a));
 let react=false;
 if(danger&&e.lastEvasionAction!==a&&e.threatTime>=(e.v ? .075 : INSTINCT.officerReaction)){
  if(e.v)react=reactiveEvasion(e,a);
  else{
   e.lastEvasionAction=a;
   react=Math.random()<(e.dodgeChance??INSTINCT.dodgeChance);
  }
 }
 if(!react&&!tactical)return false;
 const distance=e.v?SKILLS.dodge.range:INSTINCT.dodgeDistance;
 const route=escapeRoute(e,player,react?a:null,(x,z,r)=>enemyValid(e,x,z,r),clear,distance);
 if(!route)return false;
 e.dodgeVisualYaw=e.yaw;e.mode='dodge';e.timer=SKILLS.dodge.duration;
 // Directional officer clips keep the original facing while travelling along attackDir.
 e.skillCD.dodge=SKILLS.dodge.cd;e.attackDir=route.dir;
 if(enemyType(e).classification!==CLASS.officer)e.yaw=Math.atan2(route.dir.x,route.dir.z);
 e.lungeRemaining=route.distance;e.vx=e.vz=e.ready=e.threatTime=0;e.committedAttack=null;
 return true;
}
function followPlan(e,dt,target,scene){
 const plan=e.plan,goal=plan.goal||plan.threat||target,profile=enemyType(e),kit=loadout(e);
 if(plan.intent!=='attack')e.ready=0;
 if(!goal){stopEnemy(e,dt);return;}
 const {x,z}=directionTo(e,goal),d=Math.hypot(goal.x-e.x,goal.z-e.z);
 const speed=profile.locomotion.maxSpeed;
 if(plan.goal){
  if(d<.3)stopEnemy(e,dt,!e.order?.point);else enemyMove(e,x,z,dt,speed,!e.order?.point);
  return;
 }
 switch(plan.intent){
  case 'withdraw':case 'retreat':
   enemyMove(e,-x,-z,dt,plan.intent==='retreat'?speed:profile.retreat);return;
  case 'reposition':
   if(!enemyMove(e,-z*plan.side+.18*x,x*plan.side+.18*z,dt,speed*.72))e.side*=-1;
   return;
  case 'approach':enemyMove(e,x,z,dt,speed);return;
  case 'attack':break;
  default:stopEnemy(e,dt);return;
 }
 const attack=e.v?practitionerAttack(e,target,target===player?combat.action:null,clear):conventionalAttack(e,d);
 if(!attack||d>attack.reach){
  e.ready=0;enemyMove(e,x,z,dt,speed);return;
 }
 if(d<kit.min||!scene.visible(e,target)||!attackLane(e,target,grid.around(e,d+.45),false)){
  e.ready=0;e.thinkIn=0;stopEnemy(e,dt);return;
 }
 stopEnemy(e,dt,false);
 if(Math.hypot(e.vx,e.vz)>.12||e.attackCD>0||e.reload>0)return;
 if(kit.ready&&(e.ready+=dt)<kit.ready){e.intent='ready';return;}
 beginStrike(e,target,e.v?committedPractitionerAttack(e,attack):attack);
}
function updateEnemies(dt,slowOnly=false){
 if(combat.logistics&&!slowOnly){
  updateArmies(combat,player,createCombatant,valid);
  if(combat.logistics.result)return;
 }
 grid.rebuild(combat.enemies,player);
 const scene={player,witness:!!combat.witness,events:combat.observations,time:combat.clock,
  exposed:!!(combat.playerStagger>0||player.physics||combat.action?.id==='focus'||combat.baRecovery),
  visible:(a,b)=>tacticalClear(a.x,a.z,b.x,b.z)};
 if(!slowOnly)updateSquadrons(combat,scene,grid);
 for(const e of combat.enemies){
  if(e.hp<=0||e===combat.reflex?.attacker||slowOnly&&e.mode!=='guard')continue;
  grid.around(e,INSTINCT.neighbourhood,e.near);
  e.parryCD=Math.max(0,(e.parryCD||0)-dt);e.walkBlend=Math.max(0,e.walkBlend-dt*7);
  e.flash=Math.max(0,e.flash-dt);e.attackCD=Math.max(0,e.attackCD-dt);
  if(!slowOnly){
   for(const id of Object.keys(e.skillCD))e.skillCD[id]=Math.max(0,e.skillCD[id]-dt);
   if(e.v){
    e.focusCD=Math.max(0,e.focusCD-dt);
    if(e.v.collapsed)e.collapseTime+=dt;
    if(e.mode!=='focus')tickVitals(e.v,dt);
    if(!['windup','execution','recovery','dodge'].includes(e.mode)){
     e.comboTimer=Math.max(0,e.comboTimer-dt);if(!e.comboTimer)e.combo=0;
    }
   }
  }
  if(e.pin){e.vx=e.vz=e.walkBlend=0;e.stagger=Math.max(0,e.stagger-dt);continue;}
  if(locked(e)||e.stagger>0){
   if(e.mode!=='guard')stopStrike(e);
   e.stagger=Math.max(0,e.stagger-dt);e.vx=e.vz=e.ready=0;
   continue;
  }
  if(slowOnly){stopEnemy(e,dt,false);continue;}
  if(e.mode==='windup'||e.mode==='execution'||e.mode==='recovery'){
   advanceStrike(e,dt);if(combat.reflex||combat.v.dead)return;
   continue;
  }
  if(e.mode==='dodge'){
   const step=e.lungeRemaining*Math.min(1,dt/Math.max(.001,e.timer));
   lungeEnemy(e,step,dt);e.timer-=dt;
   if(e.timer<=1e-8){stopStrike(e);e.threatTime=0;}
   continue;
  }
  if(e.reload>0){
   e.mode='reload';e.reload=Math.max(0,e.reload-dt);
   // Loading may overlap footwork, never the next ready or attack window.
   if(e.reload<=1e-8){e.reload=0;stopStrike(e);continue;}
  }
  if(e.mode==='parry'||e.mode==='counter'){
   stopEnemy(e,dt,false);e.timer-=dt;
   if(e.mode==='parry'){
    if(e.timer<=0||!combat.action){stopStrike(e);e.parryCD=.65;}
   }else if(e.timer<=0){
    if(Math.hypot(e.x-player.x,e.z-player.z)<=2.25&&scene.visible(e,player)&&attackLane(e,player,e.near)){
     const base=enemyType(e).regular;
     beginStrike(e,player,{...base,id:'attack',stage:1,windup:.62,range:Math.max(base.range,1.9),recovery:.64,tracking:.28,turnRate:Math.PI});
    }else stopStrike(e);
   }
   continue;
  }
  planMovement(e,dt,scene);
  const target=e.opponent;
  if(!target&&e.mode!=='focus'){followPlan(e,dt,null,scene);continue;}
  const dx=target?target.x-e.x:0,dz=target?target.z-e.z:0,d=target?Math.hypot(dx,dz):Infinity;
  const ux=dx/Math.max(.001,d),uz=dz/Math.max(.001,d),profile=enemyType(e);
  if(target&&d>.001)e.yaw=trackAngle(e.yaw,Math.atan2(dx,dz),dt,profile.faceRate);
  if(e.order?.intent==='rout'&&e.mode!=='focus'){followPlan(e,dt,target,scene);continue;}
  if(target===player&&canParry(e,player,combat.action,clear)){
   e.mode='parry';e.timer=combat.action.windup-combat.action.t+.18;e.vx=e.vz=0;
   e.lungeRemaining=0;e.committedAttack=null;continue;
  }
  if(target===player&&e.mode!=='focus'&&tryEvasion(e,dt,d))continue;
  if(e.v&&e.mode==='focus'){
   if(d<1.6)enemyMove(e,-ux,-uz,dt,3.6*(e.v.collapsed?.35/.65:.5));else stopEnemy(e,dt);
   e.timer-=dt;
   if(e.timer<=1e-8){
    recover(e.v);stopStrike(e);e.focusCD=5;e.attackCD=.8;e.collapseTime=0;
    combat.texts.push({target:e,value:'REFOCUSED',life:.8,color:'#a8dbb9'});
   }
   continue;
  }
  if(e.v&&wantsRefocus(e,d,!clear(e.x,e.z,target.x,target.z))){
   e.mode='focus';e.focusDuration=focusDuration(e);e.timer=e.focusDuration;e.vx=e.vz=0;e.committedAttack=null;
   combat.texts.push({target:e,value:'REFOCUSING',life:.6,color:'#a8dbb9'});continue;
  }
  if(e.v?.collapsed){
   e.mode='guard';enemyMove(e,-ux,-uz,dt,profile.locomotion.maxSpeed);continue;
  }
  followPlan(e,dt,target,scene);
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
 const candidates=()=>[...world.dynamic.props.filter(p=>!p.broken).map(target=>({target,prop:true,radius:PROPS[target.type].radius,height:PROPS[target.type].height})),...combat.enemies.filter(e=>e.hp>0&&!e.physics?.points).map(target=>({target,prop:false,radius:enemyType(target).radius,height:enemyType(target).head}))];
 return advanceJavelin(p,dt,valid,candidates,(shot,entry,reason)=>{
  combat.stayImpact={x:shot.x,z:shot.z,remaining:STAY_IMPACT_CAMERA};
  if(!entry||entry.prop)return;
  const e=entry.target,s=shot.spec;damageEnemy(e,damagePacket(s,shot.power),s.stagger);
  if(!hostileToPlayer(e)||e.hp<=0||e.physics||e.recoil)return;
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
  if(a.sweepHit.has(e)||!prop&&e.hp<=0||!sweepContact(a,e,r,previous,current)||!clear(o.x,o.z,e.x,e.z))continue;
  a.sweepHit.add(e);const dir=directionTo(o,e),d=Math.hypot(e.x-o.x,e.z-o.z);
  if(prop){kickProp(e,dir.x*48,dir.z*48,.22);damageProp(world.dynamic,e,15);continue;}
  const existing=e.physics;damageEnemy(e,damagePacket(s,a.power),s.stagger);
  // A threshold discharge owns the resulting physics, and can interrupt this cast.
  if(e.hp<=0||e.physics!==existing||combat.action!==a)continue;
  e.pin=null;e.recoil=null;stopStrike(e);
  if(applySweepImpulse(e,e.type||'swordsman',d>.001?dir:a.dir,s.knockback))lockRecovery(e,.30);
  a.connected=true;
 }
}
function tickPresentation(dt){
 for(let i=combat.tracers.length-1;i>=0;i--)if((combat.tracers[i].life-=dt)<=0)combat.tracers.splice(i,1);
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
 if(!world.dynamic.props.length&&!world.dynamic.debris.length)return;
 const actors=[player,...combat.enemies].filter(a=>a===player?!combat.v.dead||a.physics:a.hp>0||a.physics).map(a=>({actor:a,role:a===player?'almar':a.type||'swordsman',radius:a===player?.33:enemyType(a).radius,alive:a===player?!combat.v.dead:a.hp>0,immovable:a===player&&(!!combat.witness||combat.action?.id==='attack'),valid}));
 stepProps(world.dynamic,dt,world,actors,(entry,jx,jz)=>{
  const a=entry.actor;if(a===player&&(combat.reflex||combat.witness))return;if(!applyContactImpulse(a,entry.role,jx,jz))return;
  if(a===player){combat.buffer=null;if(combat.action?.id==='focus')combat.refocusInterrupt=.45;combat.action=null;resetCombo();combat.playerStagger=Math.max(combat.playerStagger,.25);}
  else{a.pin=null;stopStrike(a);a.stagger=Math.max(a.stagger,.25);a.attackCD=Math.max(a.attackCD,.35);a.combo=0;a.comboTimer=0;}
 });
}
// Slice strike boundaries, preserving fractional time across a chain.
export function updateCombat(dt,input={x:0,y:0}){
 const field=combat.logistics;
 if(!field||combat.v.dead)return advanceCombat(dt,input);
 // Both armies share one clock across refresh rates. Within each step
 // advanceCombat still splits on the exact strike and reload boundaries.
 field.remainder+=dt;
 while(field.remainder+1e-9>=field.rules.step&&!field.result&&!combat.v.dead){
  field.remainder-=field.rules.step;
  advanceCombat(field.rules.step,input);
 }
 if(combat.v.dead||field.result)field.remainder=0;
}
function advanceCombat(dt,input){
 do{
  if(combat.logistics?.result)return;
  const a=combat.action;
  const ticking=!combat.v.dead&&!combat.reflex&&(combat.hitstop<=0||combat.witness);
  let remaining=ticking&&a?.id==='attack'?(a.hit?a.duration:a.windup)-a.t:Infinity;
  // Simulation events keep their clocks independently of perception ticks.
  if(ticking&&combat.grace<=0)for(const e of combat.enemies){
   if(e.hp<=0||e.pin||locked(e)||e.stagger)continue;
   if(e.timer>1e-8&&['windup','execution','recovery'].includes(e.mode))remaining=Math.min(remaining,e.timer);
   else if(e.reload>1e-8&&e.mode!=='dodge')remaining=Math.min(remaining,e.reload);
  }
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
 combat.buffer=null;combat.riposte=null;resetCombo();combat.witnessEnd=null;combat.witness=newWitness();combat.hitstop=0;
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
 if(!hostileToPlayer(e)||!permits(e,'block')||e.pin||e.v?.collapsed||locked(e)||e.stagger>0)return false;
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
  if(e.hp<=0||a.sets[i].has(e))continue;
  const hit=dominanceHit(a,e,enemyType(e).radius,samples,i,clear);if(hit)hits.push({i,e,...hit});
 }
 hits.sort((x,y)=>x.t-y.t||x.i-y.i);
 for(const {i,e,origin} of hits){
  if(e.hp<=0||a.sets[i].has(e))continue;
  a.sets[i].add(e);const contact={...a,origin};
  if(blockDominance(e,contact)){combat.texts.push({target:e,value:'BLOCKED',life:.45,color:'#f0d7a1'});combat.contacts.push({x:e.x,z:e.z,y:1.1,dir:directionTo(origin,e),kind:'BLOCKED',life:.20,max:.20});continue;}
  damageEnemy(e,damagePacket(a.spec,1),a.spec.stagger);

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
 syncTarget();
 let enemiesUpdated=false;
 if(combat.hitstop>0&&!combat.v.dead&&!combat.reflex&&!combat.witness){combat.hitstop=Math.max(0,combat.hitstop-dt);return;}
 combat.clock+=dt;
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
 if(combat.witness){tickWitness(dt,input);if(combat.grace>0)combat.grace=Math.max(0,combat.grace-dt);else updateEnemies(dt);tickProps(dt);flushPending();if(!combat.logistics&&!combat.cleared&&combat.enemies.every(e=>e.hp<=0||!hostileToPlayer(e))){combat.cleared=true;message('ENCOUNTER CLEARED');}return;}
 const a=combat.action;
 if(combat.recovery||physicsBusy(player)||combat.playerStagger>0||locked(player)&&a?.id!=='reflex'){
  if(a||combat.baRecovery){combat.action=null;resetCombo();}
  if(!combat.buffer?.afterStagger||combat.recovery||locked(player))combat.buffer=null;
  combat.playerStagger=Math.max(0,combat.playerStagger-dt);
  player.vx=player.vz=0;
 }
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
   if(!a.hit)orientWindup(a,input);
   setFacing(a.dir);
  }else if(a.id==='stay'&&!a.hit){if(stayEligible(player,a.target,a.spec.range,clear))a.dir=directionTo(player,a.target);setFacing(a.dir);player.vx=player.vz=0;}
  else setFacing(a.dir);
  if(a.id!=='focus'&&!a.hit&&a.t+1e-8>=a.windup){
   // A due special must not vanish just because the player's update ran
   // first. The enemy path resolves a valid clash first, then Reflex, then
   // damage. Do not execute the player action if that path interrupted it.
   if((a.id==='attack'||a.id==='stay'||a.id==='makeWay')&&combat.grace<=0&&combat.enemies.some(e=>e.hp>0&&e.mode==='windup'&&e.timer<=dt+1e-8&&reflexAttack(e,enemyAttack(e))&&reflexEligible(strainLevel(combat.v),true,enemyHits({...enemyAttack(e),shape:enemyAttack(e).shape||'cone'},enemyStrikeOrigin(e),e.attackDir||facing(e.yaw),player),invulnerable()))){updateEnemies(dt);enemiesUpdated=true;}
   if(combat.action===a&&!combat.reflex){a.hit=true;impact(a);}
  }
  if(a.id==='makeWay'&&a.manifestationCommitted&&combat.action===a&&!combat.reflex)tickMakeWay(a);
  if(a.id==='attack'&&a.manifestationCommitted&&combat.action===a&&!combat.reflex)tickBap(a,input);
  if(a.id!=='focus'&&combat.action===a&&!combat.reflex&&a.t+1e-8>=a.duration){
   if(a.id==='attack')endBap(a,input);
   else combat.action=null;
  }
 }else {
  const m=combat.v.collapsed?.65:1;
  updatePlayer(dt,{x:input.x*m,y:input.y*m});
 }
 flushPending();
 if(player.poisePending&&!combat.v.dead&&!locked(player)&&combat.playerStagger<=0&&!combat.reflex&&!combat.recovery){
  player.poisePending=false;
  player.staggerUntil=combat.clock+INSTINCT.poiseWindow;
 }
 if(!combat.action&&!locked(player)&&combat.playerStagger<=0&&!combat.reflex){
  const b=combat.buffer;
  if(b){combat.buffer=null;cast(b.id,b.dir,b.id==='attack'?input:b.input,b.target);}
  else if(combat.attackHeld&&!combat.v.collapsed)cast('attack',null,input);
 }
 if(combat.action?.id!=='focus')tickVitals(combat.v,dt);
 if(combat.grace>0)combat.grace=Math.max(0,combat.grace-dt);else if(!enemiesUpdated)updateEnemies(dt);
 tickProps(dt);flushPending();syncTarget();
 if(!combat.logistics&&!combat.cleared&&combat.enemies.every(e=>e.hp<=0||!hostileToPlayer(e))){combat.cleared=true;message('ENCOUNTER CLEARED');}
}
function drawArchetype(r,e){
 const profile=enemyType(e),practitioner=!!e.v,heavy=profile.classification===CLASS.officer,scale=heavy?1.30:practitioner?1.10:.92,stride=Math.sin(e.walkPhase)*e.walkBlend,bob=Math.abs(stride)*.045,wind=e.mode==='windup'?Math.max(0,Math.min(1,1-e.timer/enemyAttack(e).windup)):0,follow=e.mode==='recovery'?e.timer/profile.recovery:0;
 const color=e.flash>0?'#f3d4b6':e.stagger>0?'#a28d70':heavy?'#62665c':practitioner?'#586365':'#75634b',root=M.trs(e.x,bob,e.z,scale,scale,scale,e.yaw,e.v?.collapsed?.20:wind*.09,0),d=(...args)=>r.draw(obj(...args),root);
 r.draw(obj('disc',e.x,.045,e.z,heavy?1.12:.68,.022,heavy?.91:.58,'#2b2724'));
 const forward=e.stepX*Math.sin(e.yaw)+e.stepZ*Math.cos(e.yaw),side=e.stepX*Math.cos(e.yaw)-e.stepZ*Math.sin(e.yaw);
 for(const s of [-1,1]){const k=stride*s*.17;d('cube',s*.18+k*side,.24+Math.max(0,k)*.3,k*forward,heavy?.24:.16,.43,.22,'#3c413c',0,k*forward,k*side);d('cube',s*.18+k*side,.085,k*forward+.06,heavy?.26:.18,.15,.30,'#303730');}
 d('taper',0,.70,0,heavy?.79:.52,.79,heavy?.55:.36,color,0,Math.PI);d('cube',0,.48,0,heavy?.78:.55,.12,.47,'#66543e');d('sphere',0,1.17,.02,.37,.42,.37,'#b39478');
 if(heavy){d('cube',0,1.30,0,.46,.28,.44,'#838778');d('cube',0,1.18,.20,.35,.09,.08,'#373d36');for(const s of [-1,1]){d('cube',s*.43,1.02,0,.38,.25,.45,'#858779',0,0,s*.15);d('cube',s*.38,.77,.11,.22,.38,.23,'#565d54',0,wind*.4);}}
 else if(practitioner){d('sphere',0,1.33,-.055,.43,.27,.39,'#4b453d');d('taper',0,.67,-.18,.63,.88,.22,'#425761',0,.14);d('cube',0,1.02,0,.68,.16,.4,'#a49d83');for(const s of [-1,1])d('cube',s*.34,.78,.08,.19,.38,.20,'#65716a',0,wind*.35);}
 else{d('cone',0,1.31,-.04,.46,.37,.43,'#454d3d');d('cube',0,1.12,.15,.35,.12,.10,'#5c5846');d('taper',0,.66,-.19,.58,.83,.18,'#56634e',0,.12);for(const s of [-1,1])d('cube',s*.31,.79,.08,.16,.38,.17,'#565443',0,wind*.3);}
 const swing=wind?-1.4*wind:follow?1.35*follow:0,hand=M.mul(root,M.trs(heavy?.38:.32,.79,.22,1,1,1,swing,heavy?1.12+wind*.55:.8+wind*.7,0));const weapon=(...args)=>r.draw(obj(...args),hand);
 if(EQUIPMENT[e.weaponVisual]?.replaceWeapon)return;
 if(heavy){weapon('cube',0,.38,0,.10,1.0,.10,'#584c3e');weapon('cube',0,.91,0,.52,.27,.30,'#a1a398');weapon('cube',0,.91,0,.21,.32,.33,'#777e73');}
 else if(practitioner){const glow=e.special&&e.mode==='windup'?.7:0;weapon('cube',0,.10,0,.075,.29,.075,'#514638');weapon('cube',0,.25,0,.29,.075,.09,'#c0a16b');weapon('cube',0,.75,0,.10,.91,.05,glow?LEVELS[strainLevel(e.v)-1].color:'#c4cbca',0,0,0,glow);weapon('cone',0,1.27,0,.10,.15,.06,'#d0d4c9');}
 else {weapon('cube',0,.06,0,.07,.20,.07,'#574838');weapon('cube',0,.17,0,.22,.06,.08,'#bbab86');weapon('cube',0,.43,0,.075,.48,.05,'#b9c1b7');weapon('cone',0,.71,0,.075,.10,.05,'#c9cfc2');}
}
export function drawEnemies(r,time,actors=combat.enemies){
 for(const e of actors){
  const rigged=r.drawCharacter?.(e,e.visual||e.type||'swordsman',enemyCharacterState(e,time),time);
  drawEquipment(r,e,rigged&&r.integratedEquipment?.(e));
  if(rigged){
   const large=enemyType(e).classification===CLASS.officer;
   if(e.hp>0)r.draw(obj('disc',e.x,.045,e.z,large?1.12:.79,.022,large?.91:.67,'#2b2724'));
   continue;
  }
  if(e.physics?.points){drawPhysicsProxy(r,e,e.type||'swordsman');continue;}
  if(e.hp<=0)continue;if(e.pin&&drawPinnedProxy(r,e,e.type||'swordsman'))continue;if(e.type&&e.type!=='swordsman'){drawArchetype(r,e);continue;}
  const c=e.flash>0?'#f3d4b6':e.mode==='windup'?'#bd6754':e.mode==='commit'?'#946053':e.mode==='retreat'?'#665953':'#774b42',body=e.stagger>0?'#a28d70':c;
  r.draw(obj('disc',e.x,.045,e.z,.79,.022,.67,'#2b2724'));
  const stride=Math.sin(e.walkPhase)*e.walkBlend,bob=Math.abs(stride)*.055,recoil=e.flash/.18*.12,wind=e.mode==='windup'?Math.max(0,Math.min(1,1-e.timer/enemyAttack(e).windup)):0,follow=e.mode==='recovery'?e.timer/.65:0;
  r.draw(obj('taper',e.x,.65+bob,e.z,.64,.83,.48,body,e.yaw,Math.PI-recoil+wind*.12));
  r.draw(obj('sphere',e.x,1.15+bob,e.z,.40,.43,.4,'#aa8a70'));
  r.draw(obj('cube',e.x,1.29+bob,e.z,.43,.22,.42,'#55443e',e.yaw));
  for(const s of [-1,1]){const x=e.x+Math.cos(e.yaw)*s*.18+e.stepX*stride*s*.16,z=e.z-Math.sin(e.yaw)*s*.18+e.stepZ*stride*s*.16,forward=e.stepX*Math.sin(e.yaw)+e.stepZ*Math.cos(e.yaw),sideways=e.stepX*Math.cos(e.yaw)-e.stepZ*Math.sin(e.yaw);r.draw(obj('cube',x,.24+Math.max(0,stride*s)*.06,z,.19,.43,.22,'#443c38',e.yaw,stride*s*.32*forward,stride*s*.24*sideways));}
  if(EQUIPMENT[e.weaponVisual]?.replaceWeapon)continue;
  const raised=['guard','windup','commit'].includes(e.mode);r.draw(obj('cube',e.x+Math.cos(e.yaw)*.36+Math.sin(e.yaw)*.19,.82+(raised?.14:0),e.z-Math.sin(e.yaw)*.36+Math.cos(e.yaw)*.19,.09,.7,.12,'#b6ada1',e.yaw+(wind?-.9*wind:follow?1.05*follow:0),raised?.9+wind*.6:follow?1.35:.35));
 }
}
export function playerPose(){const a=combat.action||combat.baRecovery;if(!a||locked(player)&&a.id!=='reflex')return null;return {progress:Math.min(1,a.t/a.duration),t:a.t,phase:a.phase,windup:a.windup,duration:a.duration,id:a.id==='reflex'?'dodge':a.id,combo:a.combo,riposte:a.riposte,dir:a.dir,visualYaw:a.visualYaw,key:a};}
resetCombat();
