import {test} from 'node:test';
import assert from 'node:assert/strict';
import {combat,resetCombat,cast,requestCast,updateCombat,available,canBuffer,debugDischarge,playerPose,resolveReflex} from '../src/combat.js';
import {player} from '../src/player.js';
import {locked,RECOVERY,engagementTarget} from '../src/engagement.js';
import {enemyType,loadout} from '../src/enemy-types.js';
const dt=1/120,idle={x:0,y:0};
function setup(type='duel',z=1.5){Object.assign(player,{x:0,z:0,yaw:0,vx:0,vz:0,phase:0,distance:0});resetCombat(type);const e=combat.enemies[0];Object.assign(e,{x:0,z,yaw:Math.PI,moveYaw:Math.PI,vx:0,vz:0,attackCD:0});combat.grace=0;return e;}
function step(t){for(let i=0;i<Math.round(t*120);i++)updateCombat(dt,idle);}
function incoming(e,t=.12){Object.assign(e,{mode:'windup',timer:t,attackDir:{x:0,z:-1},special:false,attackCount:1,lungeRemaining:0,attackOrigin:{x:e.x,z:e.z}});}
test('continuous basic attack spam produces real exchanges, not a flawless 3.8s kill',()=>{const e=setup('practitioner');let seen=new Set(),contacts={};for(let i=0;i<1200&&e.hp>0&&!combat.v.dead;i++){if(combat.reflex){combat.reflex.lead=0;resolveReflex(null);}if(i%12===0)requestCast('attack',null,idle);updateCombat(dt,idle);for(const t of combat.texts)if(!seen.has(t)){seen.add(t);contacts[t.value]=(contacts[t.value]||0)+1;}}assert.ok(contacts.PARRIED||contacts.CLASH);assert.ok(e.hp>0||combat.v.strain>0||combat.v.hp<100);});
test('opposing sword strikes clash with no HP or Strain loss',()=>{const e=setup('practitioner');e.parryCD=100;cast('attack',null);combat.action.t=combat.action.windup-.12;incoming(e,.12);step(.45);assert.ok(combat.texts.some(t=>t.value==='CLASH'));assert.equal(e.hp,100);assert.equal(combat.v.strain,0);});
test('Almar no longer casts NPC Inside Beat; Stay requires an enemy lock',()=>{const e=setup('wall');assert.equal(cast('beat',{x:0,z:1}),false);e.z=7;assert.equal(cast('stay',null),false);assert.equal(combat.v.strain,0);});
test('late attack input is buffered into the next combo stage',()=>{setup();combat.grace=100;cast('attack',null);step(.63);assert.ok(canBuffer('attack'));assert.ok(requestCast('attack',null,idle));step(.35);assert.equal(combat.action.combo,2);});
test('threshold caster pays once and is locked at the end of BAP',()=>{const e=setup('practitioner');combat.grace=100;e.v.strain=49;combat.v.strain=98;assert.ok(cast('attack',{x:0,z:-1}));assert.equal(combat.v.strain,98);step(combat.action.windup-.05);assert.equal(combat.v.strain,98);step(.05);assert.equal(combat.v.strain,101);assert.ok(player.pendingDischarge);assert.equal(combat.discharges.length,0);step(.4);assert.ok(player.attackLock>0&&!available('attack')&&playerPose()===null);assert.equal(e.v.strain,49);});
test('Almar cannot cast during ragdoll or the additional recovery after standing',()=>{const e=setup('practitioner');combat.grace=100;combat.v.strain=196;e.v.strain=74;cast('attack',{x:0,z:1});step(.62);assert.equal(player.physics.mode,'ragdoll');let elapsed=0;while(player.physics&&elapsed<8){step(dt);elapsed+=dt;assert.equal(available('attack'),false);}assert.equal(player.physics,null);assert.ok(player.attackLock>=RECOVERY[4]-.001);step(.5);assert.equal(available('attack'),false);step(.5);assert.ok(available('attack'));});
test('enemy ragdoll recovery lock outlasts physics and prevents attack selection',()=>{const e=setup('practitioner');combat.grace=100;combat.v.strain=298;cast('attack',{x:0,z:-1});step(1);assert.equal(e.physics.mode,'ragdoll');let elapsed=0;while(e.physics&&elapsed<8){step(dt);elapsed+=dt;}assert.equal(e.physics,null);assert.ok(e.attackLock>=.94);step(.5);assert.ok(locked(e));step(.6);assert.equal(locked(e),false);});
test('reset clears attack lock, engagement and buffer',()=>{setup();player.attackLock=1;combat.buffer={id:'attack'};resetCombat('duel');assert.equal(locked(player),false);assert.equal(combat.buffer,null);assert.equal(combat.selectedTarget,null);});
test('tap attacks reach the boundary and a targetless strike stays planted',()=>{let e=setup('duel',3.2);combat.grace=100;cast('attack',null);step(1.13);assert.ok(Math.abs(player.z)<1e-8);assert.equal(e.hp,0);e=setup('duel',3.2);combat.grace=100;cast('attack',{x:1,z:0});step(1.13);assert.equal(player.z,0);assert.ok(Math.abs(player.x)<1e-8);assert.equal(e.hp,e.maxHP);});
test('neutral assistance respects line of sight and chooses the nearest eligible body',()=>{
 const p={x:0,z:0,yaw:0},a={id:0,hp:100,x:0,z:1},b={id:1,hp:100,x:2,z:0};
 assert.equal(engagementTarget(p,[b,a],()=>true),a);
 assert.equal(engagementTarget(p,[a,b],(_x,_z,x)=>x!==0),b);
 assert.equal(engagementTarget(p,[a,b],()=>false),null);
});
test('skirmishers retain faster footwork and quicker recovery than swordsmen',()=>{
 const sword={type:'swordsman'},skirmisher={type:'skirmisher'};
 assert.ok(enemyType(sword).locomotion.maxSpeed<enemyType(skirmisher).locomotion.maxSpeed);
 assert.ok(loadout(sword).recovery>loadout(skirmisher).recovery);
});
