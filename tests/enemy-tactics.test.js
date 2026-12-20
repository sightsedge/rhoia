import {test} from 'node:test';
import assert from 'node:assert/strict';
import {preferredDistance,attackSlots,selectAttackers} from '../src/enemy-tactics.js';
test('higher levels increase spacing and Collapse reduces it',()=>{assert.ok(preferredDistance(4)>preferredDistance(1));assert.ok(preferredDistance(5)<preferredDistance(1));assert.equal(attackSlots(1),1);assert.equal(attackSlots(5),2);});
test('attack slots favor waiting enemies and preserve commitments',()=>{const e=[0,1,2].map(id=>({id,hp:70,x:2,z:0,mode:'guard',stagger:0,attackCD:0,wait:id})),p={x:0,z:0};assert.deepEqual([...selectAttackers(e,p,1,()=>true)],[2]);assert.equal(selectAttackers(e,p,5,()=>true).size,2);e[0].mode='windup';assert.deepEqual([...selectAttackers(e,p,1,()=>true)],[0]);});
