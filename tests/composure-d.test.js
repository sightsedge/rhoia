import {test} from 'node:test';
import assert from 'node:assert/strict';
import {combat,resetCombat,cast,requestCast,updateCombat,highlightTarget,selectTarget,stopRefocus} from '../src/combat.js';
import {player} from '../src/player.js';
import {world} from '../src/world.js';
import {newPropWorld} from '../src/prop-definitions.js';
import {newVitals,strainCapacity,strainCost,strainLevel,addStrain,receiveDamage,tickVitals,channelRefocus} from '../src/combat-math.js';
import {personalDistance,standbyDistance} from '../src/enemy-tactics.js';
const idle={x:0,y:0};
function setup(key='duel'){Object.assign(player,{x:0,z:0,yaw:0,vx:0,vz:0,phase:0,distance:0,baRadius:3.2});resetCombat(key);combat.grace=100;return combat.enemies[0];}
function step(t,input=idle){for(let i=0;i<Math.round(t*120);i++)updateCombat(1/120,input);}
test('player has four 100-unit rounds; NPCs retain 25-unit rounds and damage is absolute',()=>{const e=setup('practitioner');assert.equal(strainCapacity(combat.v),400);assert.equal(strainCapacity(e.v),100);assert.equal(strainCost(combat.v,10),40);assert.equal(strainCost(e.v,10),10);assert.equal(receiveDamage(combat.v,{hp:18,strain:18}).amount,18);assert.equal(combat.v.strain,18);assert.equal(strainLevel(combat.v),1);combat.v.strain=95;assert.deepEqual(addStrain(combat.v,5),[2]);});
test('passive recovery scaled but cannot cross a round boundary',()=>{const v=newVitals(100);v.strain=225;tickVitals(v,3);assert.ok(Math.abs(v.strain-(225-40/3))<1e-8);tickVitals(v,3);assert.equal(v.strain,200);});
test('Refocus completion removes exactly one level and preserves progress; release grants nothing',()=>{setup();combat.v.strain=265;assert.ok(cast('focus',null));step(.8);assert.equal(combat.v.strain,265);stopRefocus();assert.equal(combat.v.strain,265);assert.ok(cast('focus',null));step(1.2);assert.equal(combat.v.strain,165);assert.equal(strainLevel(combat.v),2);assert.equal(combat.action,null);step(.5);assert.equal(combat.v.strain,165);});
test('Collapse requires a fresh uninterrupted two-second hold',()=>{const v=newVitals(100),a={};v.strain=400;v.collapsed=true;assert.equal(channelRefocus(v,a,1.9),false);assert.equal(v.strain,400);assert.equal(channelRefocus(v,{},.2),false);assert.equal(v.strain,400);assert.equal(channelRefocus(v,a,.1),true);assert.equal(v.strain,300);assert.equal(v.collapsed,false);assert.equal(channelRefocus(v,{},.5),false);assert.equal(v.strain,300);});
test('a breakable pot can be struck without replacing an officer lock',()=>{
 const e=setup();e.z=2;e.rank='officer';
 world.dynamic=newPropWorld([['pot',1,0],['stone',-1,0]]);
 const [pot,stone]=world.dynamic.props;
 assert.equal(highlightTarget({x:1,z:0}),null);
 assert.equal(selectTarget(stone),false);
 assert.ok(selectTarget(e));assert.equal(selectTarget(pot),false);
 combat.combo=1;combat.comboTimer=1;
 assert.ok(cast('attack',null));step(.95);
 assert.ok(pot.broken);assert.equal(combat.selectedTarget,e);
 assert.equal(selectTarget(pot),false);
});
test('a pot takes a free-directed Pierce without any nearby enemy',()=>{
 setup().z=7;world.dynamic=newPropWorld([['pot',1,0]]);
 assert.ok(cast('attack',{x:1,z:0}));step(.8);
 assert.ok(world.dynamic.props[0].broken);assert.equal(combat.selectedTarget,null);
});
test('a moving targetless attack accepts a follow-up and keeps the joystick live',()=>{
 setup().z=7;player.vx=2;
 const right={x:Math.SQRT1_2,y:Math.SQRT1_2};
 assert.ok(requestCast('attack',null,right));assert.equal(player.vx,0);
 assert.equal(combat.action.target,null);
 step(.3,right);assert.equal(player.x,0);
 assert.ok(requestCast('attack',null,idle));assert.equal(combat.buffer.id,'attack');
 step(.5,right);assert.equal(combat.buffer,null);
 assert.equal(combat.action.combo,2);assert.ok(player.x>.7);
 assert.ok(combat.action.dir.x>.99);
});
test('a stationary targetless buffered follow-up still executes Reave',()=>{
 setup().z=7;
 assert.ok(requestCast('attack',null,idle));
 step(.65);
 assert.ok(requestCast('attack',null,idle));
 step(.2);
 assert.equal(combat.action.combo,2);
});
test('positive damage interrupts Vanguard windup; enemy strike numbers unchanged',()=>{const e=setup('wall');Object.assign(e,{x:0,z:1.4,mode:'windup',timer:1.02,attackDir:{x:0,z:-1}});assert.ok(cast('attack',{x:0,z:1}));step(.62);assert.equal(e.hp,142);assert.equal(e.mode,'guard');assert.ok(e.stagger>0);});
test('incoming damage cancels held Refocus and floors fractional damage display',()=>{const e=setup();combat.grace=0;Object.assign(combat.v,{strain:400,collapsed:true});Object.assign(e,{x:0,z:1.2,mode:'windup',timer:.01,special:false,attackDir:{x:0,z:-1},committedAttack:{id:'attack',damage:18.75,windup:.6,range:1.65,angle:Math.PI*.66,recovery:.82}});cast('focus',null);step(.03);assert.equal(combat.action,null);assert.ok(combat.playerStagger>0);assert.equal(combat.v.hp,81.25);assert.ok(combat.texts.some(t=>t.target===player&&t.kind==='hp'&&t.value==='18'));step(.5);assert.equal(combat.action,null);});
test('larger spacing targets reserve standby space without changing active attack reach',()=>{const a={type:'swordsman'},b={type:'vanguard'};assert.ok(Math.abs(personalDistance(a,a)-2.12)<1e-9);assert.ok(personalDistance(a,b)>2.3);assert.ok(standbyDistance(1,a)>=2.3);assert.ok(standbyDistance(4,a)>=2.6);});
