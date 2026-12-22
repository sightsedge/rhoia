import {test} from 'node:test';
import assert from 'node:assert/strict';
import {enemyType,ENCOUNTERS,resistsInterrupt} from '../src/enemy-types.js';
import {enemyMotionStep,enemyAttack,LOCOMOTION_SCALE} from '../src/instinct-math.js';
import {preferredDistance,opening,selectAttackers,attackSlots} from '../src/enemy-tactics.js';
import {combat,resetCombat,cast,updateCombat} from '../src/combat.js';
import {player} from '../src/player.js';
const idle={x:0,y:0},forward={x:0,z:1};
function setup(key){resetCombat(key);Object.assign(player,{x:0,z:0,yaw:0,vx:0,vz:0,phase:0,distance:0});combat.grace=100;return combat.enemies[0];}
test('encounters have correct composition and health',()=>{for(const [key,s] of Object.entries(ENCOUNTERS)){setup(key);assert.deepEqual(combat.enemies.map(e=>e.type),s.types);assert.ok(combat.enemies.every(e=>e.hp===enemyType(e).hp));}});
test('archetypes share momentum with distinct speed and acceleration',()=>{for(const type of ['swordsman','vanguard','skirmisher']){const e={type,vx:0,vz:0,moveYaw:0};for(let i=0;i<120;i++)Object.assign(e,enemyMotionStep(e,0,1,1/60,10));assert.ok(Math.abs(e.vz-enemyType(e).locomotion.maxSpeed*LOCOMOTION_SCALE)<.001);}});
test('heavy attacks stagger on sword damage; Stay interrupts and pins without displacement',()=>{let e=setup('wall');Object.assign(e,{x:0,z:1.2,mode:'windup',timer:.7,attackDir:forward});cast('attack',forward);for(let i=0;i<74;i++)updateCombat(1/120,idle);assert.equal(e.hp,142);assert.equal(e.mode,'guard');assert.ok(e.stagger>0);e=setup('wall');Object.assign(e,{x:0,z:1.2,mode:'windup',timer:.7});cast('stay',forward);for(let i=0;i<74;i++)updateCombat(1/120,idle);assert.equal(e.hp,136);assert.equal(e.mode,'pinned');assert.ok(e.pin.remaining>1.8);assert.equal(e.z,1.2);});
test('skirmisher seeks openings, retreats at IV, attacks in Collapse',()=>{const e=setup('opportunist');e.z=-3;e.x=0;assert.ok(opening(e,player,{id:'focus'},2));assert.ok(!opening(e,player,{id:'focus'},4));assert.ok(opening(e,player,null,5));assert.ok(preferredDistance(4,e)>preferredDistance(1,e));});
test('coordination retains one slot or two in Collapse',()=>{setup('hunt');for(const e of combat.enemies){const a=e.id*2*Math.PI/3;e.x=2*Math.sin(a);e.z=2*Math.cos(a);e.attackCD=0;e.openTime=.3;}assert.equal(selectAttackers(combat.enemies,player,1,()=>true,{id:'focus'}).size,1);assert.equal(selectAttackers(combat.enemies,player,5,()=>true).size,2);});
