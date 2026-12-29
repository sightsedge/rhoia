import {test} from 'node:test';
import assert from 'node:assert/strict';
import {enemyType,ENCOUNTERS} from '../src/enemy-types.js';
import {enemyMotionStep,enemyAttack,LOCOMOTION_SCALE} from '../src/instinct-math.js';
import {combat,resetCombat,cast,updateCombat} from '../src/combat.js';
import {player} from '../src/player.js';
const idle={x:0,y:0},forward={x:0,z:1};
function setup(key){resetCombat(key);Object.assign(player,{x:0,z:0,yaw:0,vx:0,vz:0,phase:0,distance:0});combat.grace=100;return combat.enemies[0];}
test('encounters have correct composition and health',()=>{for(const [key,s] of Object.entries(ENCOUNTERS)){setup(key);assert.deepEqual(combat.enemies.map(e=>e.type),s.types);assert.ok(combat.enemies.every(e=>e.hp===enemyType(e).hp));}});
test('archetypes share momentum with distinct speed and acceleration',()=>{for(const type of ['swordsman','vanguard','skirmisher']){const e={type,vx:0,vz:0,moveYaw:0};for(let i=0;i<120;i++)Object.assign(e,enemyMotionStep(e,0,1,1/60,10));assert.ok(Math.abs(e.vz-enemyType(e).locomotion.maxSpeed*LOCOMOTION_SCALE)<.001);}});
test('heavy attacks stagger on sword damage; Stay interrupts and pins without displacement',()=>{let e=setup('wall');Object.assign(e,{x:0,z:1.2,mode:'windup',timer:.7,attackDir:forward});cast('attack',forward);for(let i=0;i<74;i++)updateCombat(1/120,idle);assert.equal(e.hp,e.maxHP-18);assert.equal(e.mode,'guard');assert.ok(e.stagger>0);e=setup('wall');Object.assign(e,{x:0,z:1.2,mode:'windup',timer:.7});cast('stay',forward);for(let i=0;i<74;i++)updateCombat(1/120,idle);assert.equal(e.hp,e.maxHP-24);assert.equal(e.mode,'pinned');assert.ok(e.pin.remaining>1.8);assert.equal(e.z,1.2);});
