import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Neighbours,decide,signal} from '../src/enemy-tactics.js';
import {createCombatant} from '../src/combat.js';
const player={x:0,z:0,allegiance:'player'};
const scene={player,time:1,events:[],visible:()=>true};
test('nearby swordsmen with distinct lanes decide to attack concurrently',()=>{
 const units=Array.from({length:4},(_,i)=>createCombatant('swordsman',i,Math.sin(i*Math.PI/2)*1.24,Math.cos(i*Math.PI/2)*1.24,{attackCD:0}));
 for(const e of units)assert.equal(decide(e,[player,...units.filter(o=>o!==e)],scene,.1).intent,'attack');
});
test('spatial queries exclude dead and distant units, and update when bodies cross cells',()=>{
 const grid=new Neighbours(),e={x:0,z:0},a={x:1,z:1},b={x:6,z:-1};
 grid.rebuild([e,a,b]);assert.deepEqual(grid.around(e,2),[a]);
 a.hp=0;b.x=-1;grid.rebuild([e,a,b]);assert.deepEqual(grid.around(e,2),[b]);
});
test('hearing a casualty once raises fear locally, a visible Collapse creates an opening',()=>{
 const e=createCombatant('swordsman',1,0,1.2,{attackCD:0});
 const c={observations:[],eventId:0,clock:1},s={...scene,events:c.observations};
 signal(c,{x:1,z:2},'casualty');signal(c,{x:1,z:2},'casualty');
 assert.equal(decide(e,[player],s,.1).intent,'withdraw');const fear=e.fear;
 decide(e,[player],s,.1);assert.ok(e.fear-fear<.01);
 signal(c,player,'collapse');assert.equal(decide(e,[player],s,.1).intent,'attack');
 assert.ok(e.fear<fear);
});
