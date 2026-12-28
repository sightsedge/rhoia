import {test} from 'node:test';
import assert from 'node:assert/strict';
import {combat as c,createCombatant,resetCombat,updateCombat,selectTarget,attackPreview,
 cast,debugDischarge,resolveReflex} from '../src/combat.js';
import {player} from '../src/player.js';
import {CLASS,permits,reflexAttack,relationship,RELATIONS} from '../src/combatants.js';
import {conventionalAttack,loadout,ENCOUNTERS} from '../src/enemy-types.js';
import {committedPractitionerAttack} from '../src/practitioner.js';
import {SKILLS} from '../src/skills.js';
import {decide,signal} from '../src/enemy-tactics.js';
import {traceShot} from '../src/weapon-contact.js';
import {newProp} from '../src/prop-definitions.js';
import {canLock} from '../src/engagement.js';

const forward={x:0,z:1};
const place=(e,x,z)=>Object.assign(e,{x,z,yaw:Math.atan2(-x,-z)});
function start(name='duel',freeze=false,arena='baseline'){
 Object.assign(player,{x:0,z:0,yaw:0,vx:0,vz:0,distance:0,phase:0});
 resetCombat(name,arena);c.grace=freeze?100:0;
 return c.enemies;
}
function tick(t,hz=60){
 for(let left=t;left>1e-8;left-=1/hz)updateCombat(Math.min(left,1/hz));
}
function windup(e,t,a=conventionalAttack(e)){
 Object.assign(e,{mode:'windup',strikeTarget:player,timer:t,attackDir:{x:0,z:-1},
  attackOrigin:{x:e.x,z:e.z},committedAttack:a,special:!!(a.power||a.strain),lungeRemaining:0});
}
function attack(stage=1){
 c.combo=stage-1;c.comboTimer=stage>1?1:0;
 assert.ok(cast('attack',forward));
}
function witness(){
 c.v.strain=320;assert.ok(cast('witness',null));tick(1.01);
}
test('classification bounds each reaction independently of affiliation, visual kit and standard',()=>{
 const abilities=['focus','dodge','parry','block','clash','reflex','stagger'];
 for(const [classification,bits] of [[CLASS.infantry,'0000001'],[CLASS.officer,'1100001'],
   [CLASS.endowed,'1111111'],[CLASS.exemplar,'1111111']]){
  const e=createCombatant('swordsman',0,0,2,{classification,weapon:'gun',visual:'vanguard',
   faction:'test',attachments:[{kind:'standard'}],tuning:{reload:4,regular:{damage:32}}});
  assert.equal(abilities.map(a=>Number(permits(e,a))).join(''),bits);
  assert.equal(!!e.v,classification===CLASS.endowed||classification===CLASS.exemplar);
  assert.equal(e.weaponVisual,'gun');assert.equal(loadout(e).reload,4);
  assert.equal(loadout(e).regular.damage,32);assert.equal(loadout(e).regular.range,10);
  assert.equal(canLock(e),classification!==CLASS.infantry);
  e.permissions={focus:false,stagger:false};assert.ok(!canLock(e)&&!permits(e,'reflex')&&!permits(e,'stagger'));
  assert.equal(permits(e,'parry'),!!e.v);
 }
 assert.equal(loadout({type:'gunner'}).reload,3.6);
});
test('Focus excludes ordinary infantry and allies, including allied officers',()=>{
 const [s,p,g,v,m,ally]=start('instinct');
 assert.equal(c.hostileCount,5);
 for(const e of [s,p,g,ally])assert.equal(selectTarget(e),false);
 assert.ok(selectTarget(v));assert.ok(selectTarget(m));assert.equal(c.selectedTarget,m);
 m.allegiance='player';tick(.01);assert.equal(c.selectedTarget,null);assert.ok(!selectTarget(m));
 assert.equal(relationship(s,ally),'hostile');
 RELATIONS.guest={player:'allied'};
 try{v.allegiance='guest';assert.equal(canLock(v),false);}
 finally{delete RELATIONS.guest;}
});
test('only designated, Focus-eligible practitioner strikes can open Reflex',()=>{
 const [e]=start('practitioner');place(e,0,1.7);
 const special=committedPractitionerAttack(e,{...SKILLS.edge,id:'edge'});
 windup(e,.01,special);
 assert.ok(reflexAttack(e,special));assert.ok(!reflexAttack(e,{...special,reflex:false}));
 e.permissions.reflex=false;assert.ok(canLock(e)&&!reflexAttack(e,special));
 e.permissions.reflex=true;e.targetable=false;assert.ok(!reflexAttack(e,special));
 e.targetable=true;tick(.02);assert.equal(c.reflex?.attacker,e);
});
for(const [index,label] of ['Pierce','Reave','Impale'].entries()){
 test(label+' defeats three infantry in its path for one Arnaga cost',()=>{
  for(const hz of [30,60,120]){
   const [s,other,p,g]=start('infantry',true);
   place(s,0,1.1);place(p,0,1.95);place(g,0,2.8);place(other,0,-2);
   attack(index+1);tick(1.12,hz);
   assert.deepEqual([s.hp,p.hp,g.hp,other.hp],[0,0,0,14]);
   assert.equal(c.kills,3);assert.equal(c.v.strain,[3,5,8][index]);
   assert.equal(c.observations.filter(a=>a.kind==='casualty').length,3);
  }
 });
}
test('Make Way and Dominance cut through a group and protect the ally in the sweep',()=>{
 for(const skill of ['makeWay','dominance']){
  const [s,p,g,v,m,ally]=start('instinct',true);
  place(s,0,1.55);place(p,1.65,0);place(g,-1.55,0);place(ally,0,-1.7);
  if(skill==='dominance'){witness();assert.ok(cast('attack',null));}
  else assert.ok(cast(skill,null));
  tick(1.55);
  assert.deepEqual([s.hp,p.hp,g.hp,ally.hp],[0,0,0,ally.maxHP]);
  assert.equal(c.kills,3);assert.ok(!c.cleared);
  if(skill==='makeWay')assert.ok(ally.z< -1.7);
  assert.ok(v.hp===v.maxHP&&m.v.strain===0);
 }
});
test('PC contact staggers allied practitioners without draining HP or Arnaga, and still hits through them',()=>{
 const [s]=start('duel',true);
 const ally=createCombatant('practitioner',1,0,1.2,{allegiance:'player'});
 c.enemies.push(ally);place(s,0,2.15);
 assert.equal(attackPreview().target,s);attack();tick(.6);
 assert.ok(ally.stagger>0);assert.deepEqual([ally.hp,ally.v.hp,ally.v.strain],[100,100,0]);
 tick(.35);assert.equal(s.hp,0);assert.ok(c.cleared);assert.equal(c.kills,1);
});
test('Stay aimed through an ally cannot damage or pin the ally',()=>{
 const [v]=start('wall',true);
 const ally=createCombatant('swordsman',1,0,2,{allegiance:'player'});
 c.enemies.push(ally);assert.ok(selectTarget(v));assert.ok(cast('stay',forward));tick(1);
 assert.equal(ally.hp,ally.maxHP);assert.ok(!ally.pin);assert.equal(v.hp,v.maxHP);
});
test('simultaneous sword blows resolve normally, even a power cut cannot clash or force Reflex',()=>{
 for(const count of [0,1])for(const delta of [-.005,0,.005]){
  const [e]=start();place(e,0,1.25);e.attackCount=count;
  attack();windup(e,c.action.windup+delta);
  // Already inside Pierce at BAP entry. Only a cut that lands before that
  // contact gets through, even when both boundaries are in the same frame.
  tick(.42,30);
  assert.ok(!c.reflex&&!c.contacts.length);assert.equal(c.v.strain,delta<0?21:3);
  assert.equal(c.playerStagger,0);assert.ok(c.action?.hit);
  tick(.5);assert.equal(e.hp,0);
 }
});
test('thrust, shot and conventional officer interrupt an unpaid wind-up unless stagger is disabled',()=>{
 for(const type of ['pike','gun','wall']){
  for(const stagger of [true,false]){
   const [e]=start(type);place(e,0,type==='gun'?5:1.6);e.permissions.stagger=stagger;
   attack();windup(e,.05);tick(.1);
   assert.equal(c.v.strain,loadout(e).regular.damage);assert.ok(!c.reflex);
   assert.equal(c.playerStagger>0,stagger);assert.equal(c.action===null,stagger);
  }
 }
});
test('stagger resistance suppresses interruption but never absorbs a second hit',()=>{
 const [e]=start('pike');place(e,0,2);
 windup(e,.02);tick(.29);assert.equal(c.playerStagger,0);
 attack();windup(e,.02);tick(.06);
 assert.ok(c.action);assert.equal(c.v.strain,34);assert.equal(c.playerStagger,0);
 tick(.48);assert.equal(c.v.strain,37);
});
test('a nonlethal Pierce cancels a conventional wind-up before contact',()=>{
 const [e]=start('wall');place(e,0,1.5);
 windup(e,.78);attack();tick(.95);
 assert.equal(e.hp,e.maxHP-18);assert.equal(c.v.strain,3);assert.ok(!e.committedAttack);
});
test('Discharge repels without killing and interrupts a pikeman winding up',()=>{
 const [e]=start('pike',false,'proving');place(e,-1.7,0);windup(e,.3);
 assert.ok(debugDischarge(4));assert.ok(e.physics);assert.ok(!e.committedAttack);
 assert.equal(e.hp,e.maxHP);assert.ok(c.observations.some(a=>a.kind==='burst'));
});
test('a moving officer must actually leave Pierce, a dodge pose alone provides no protection',()=>{
 const [still]=start('wall',true);place(still,0,2.5);still.mode='dodge';attack();tick(1);
 assert.equal(still.hp,still.maxHP-18);
 const [mobile]=start('wall');place(mobile,0,2.5);mobile.dodgeChance=1;mobile.attackCD=8;
 attack();tick(.32);assert.equal(mobile.mode,'dodge');tick(.46);
 assert.ok(mobile.z>3.2);assert.equal(mobile.hp,mobile.maxHP);
});
test('three open melee lanes allow three concurrent wind-ups and hits without attack tokens',()=>{
 const units=start('baseline');place(units[0],0,1.22);place(units[1],1.22,0);place(units[2],-1.22,0);
 for(const e of units)e.attackCD=0;
 tick(.02);assert.equal(units.filter(e=>e.mode==='windup').length,1);
 tick(.18);assert.ok(units.every(e=>e.mode==='windup'));
 tick(.63);assert.equal(c.v.strain,54);
});
test('gunners ready, commit, fire once, recover, reload, then raise their weapon again',()=>{
 const [e]=start('gun');e.attackCD=0;
 tick(.3);assert.equal(e.intent,'ready');assert.equal(e.attackCount,0);
 tick(.3);assert.equal(e.mode,'windup');
 tick(.73);assert.equal(c.v.strain,22);assert.ok(c.tracers.length);assert.equal(e.mode,'execution');
 tick(.2);assert.equal(e.mode,'recovery');
 tick(.3);assert.equal(e.mode,'reload');assert.ok(e.reload>2);
 tick(3.45);assert.equal(e.attackCount,1);tick(.8);assert.equal(e.attackCount,2);assert.equal(e.mode,'windup');
});
test('a last-moment sidestep can evade the committed shot or thrust',()=>{
 for(const type of ['gun','pike']){
  const [e]=start(type);place(e,0,type==='gun'?6:2.5);
  windup(e,.1);tick(.05);player.x=1.1;tick(.07);
  assert.equal(c.v.strain,0);assert.ok(Math.abs(e.attackDir.x)<1e-6);
  assert.equal(e.mode,'execution');
  if(type==='gun'){assert.ok(c.tracers.length);assert.equal(e.reload,3.6);}
 }
});
test('fire checks the first body, hard cover and a friendly stepping into the lane late',()=>{
 const [gun]=start('gun'),dir={x:0,z:-1},shot=conventionalAttack(gun);
 const friend=createCombatant('pikeman',1,0,4);
 const trace=(actors,props=[],valid=()=>true)=>traceShot(gun,dir,shot,actors,props,valid);
 assert.equal(trace([player]).body,player);
 assert.equal(trace([player,friend]).body,friend);assert.ok(trace([friend,player]).blocked);
 assert.equal(trace([player],[newProp('crate',0,2)]).body,null);
 assert.equal(trace([player],[],(x,z)=>z>2).body,null);
 c.enemies.push(friend);
 for(const enabled of [false,true]){
  c.friendlyFire=enabled;windup(gun,.01);tick(.02);
  assert.equal(friend.hp,enabled?0:friend.maxHP);assert.equal(c.v.strain,0);
  assert.equal(gun.reload>0,enabled);
 }
});
test('pikes and guns yield ground at close range, and a blocked gun moves to a new lane',()=>{
 for(const name of ['pike','gun']){
  const [e]=start(name);place(e,0,1.1);e.attackCD=0;tick(.27);
  assert.equal(e.intent,'withdraw');assert.ok(e.z>1.18);
 }
 const [e]=start('gun');c.enemies.push(createCombatant('swordsman',1,0,4));
 tick(.26);assert.equal(e.intent,'reposition');assert.ok(Math.abs(e.x)>.04);
});
test('the Vanguard can clear the crate and pot gap on the Proving Grounds',()=>{
 const [e]=start('wall',false,'proving');tick(9);
 assert.ok(e.attackCount>0&&c.v.strain>0);
});
test('individual decisions respond to visible Witness and Collapse independently of HUD Strain',()=>{
 for(const strain of [0,317]){
  const [e]=start();c.v.strain=strain;tick(.13);assert.equal(e.intent,'approach');
 }
 const [e]=start();c.v.strain=320;assert.ok(cast('witness',null));tick(.6);
 assert.equal(e.intent,'retreat');assert.ok(e.z>4&&e.fear>0);
 tick(.42);c.witness.remaining=.015;tick(.25);
 assert.ok(c.v.collapsed&&e.opportunity>c.clock);assert.equal(e.intent,'approach');
});
test('fear is local and attenuated by courage and nearby officers, and orders may supply a destination',()=>{
 start();
 const observed=(courage,visible,officer=false,d=2)=>{
  const e=createCombatant('swordsman',0,0,d,{courage});
  const others=officer?[player,createCombatant('vanguard',1,1,d)]:[player];
  const scene={player,time:0,visible:()=>visible,events:c.observations};
  decide(e,others,scene,.12);return e.fear;
 };
 signal(c,player,'burst');
 assert.ok(observed(.1,true)>observed(.9,true));
 assert.ok(observed(.5,true)>observed(.5,true,true));
 assert.equal(observed(.5,false),0);assert.equal(observed(.5,true,false,8),0);
 const [e]=c.enemies;e.order={intent:'regroup',point:{x:3,z:4}};tick(.32);
 assert.equal(e.intent,'regroup');assert.ok(e.x>0);
});
test('all Free Play lineups initialize on both maps, with finite local simulation at 30 and 60 Hz',()=>{
 for(const key of Object.keys(ENCOUNTERS))for(const arena of ['baseline','proving']){
  for(const hz of [30,60]){
   const units=start(key,false,arena);
   for(let i=0;i<hz*5;i++){
    updateCombat(1/hz);
    if(c.reflex){c.reflex.lead=0;resolveReflex(c.reflex.route.name);}
   }
   assert.ok(units.every(e=>Number.isFinite(e.x+e.z+e.yaw+e.hp+e.fear)),key);
   assert.ok(!c.v.dead&&c.kills<=c.hostileCount);
  }
 }
});
test('an aware swordsman cannot reactively evade, guard or retaliate after a killing blow',()=>{
 const [e]=start();place(e,0,1.18);e.attackCD=0;e.dodgeChance=1;
 attack();tick(.32);
 assert.equal(e.mode,'windup');assert.ok(!c.contacts.length);
 tick(.64);assert.equal(e.hp,0);assert.equal(c.v.strain,3);assert.equal(c.playerStagger,0);
});
test('a wounded opening can draw a swordsman to a nearby opponent only when visible',()=>{
 const [e]=start();place(e,0,1.2);
 const ally=createCombatant('swordsman',1,1.6,1.2,{allegiance:'player'});ally.stagger=.2;
 const scene={player,time:0,events:[],visible:(a,b)=>b!==ally};
 decide(e,[ally,player],scene,.12);assert.equal(e.opponent,player);
 scene.visible=()=>true;decide(e,[ally,player],scene,.12);assert.equal(e.opponent,ally);
});
test('infrequent tactical decisions cannot stretch the committed weapon clock',()=>{
 for(const hz of [30,120]){
  const [e]=start('pike');place(e,0,2.4);e.thinkInterval=5;e.attackCD=0;
  tick(1/hz,hz);assert.equal(e.mode,'windup');
  const {windup,execution,recovery}=e.committedAttack;
  tick(windup-.001,hz);assert.equal(c.v.strain,0);
  tick(.001,hz);assert.equal(c.v.strain,17);assert.equal(e.mode,'execution');
  tick(execution,hz);assert.equal(e.mode,'recovery');
  tick(recovery,hz);assert.equal(e.mode,'guard');assert.equal(c.v.strain,17);
 }
});
