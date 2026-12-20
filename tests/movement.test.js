import { test } from 'node:test';
import assert from 'node:assert/strict';
import { player, updatePlayer } from '../src/player.js';
import { valid, world } from '../src/world.js';
function reset(){Object.assign(player,{x:0,z:0,yaw:0,vx:0,vz:0,phase:0,distance:0});}
test('spawn and three beacons are reachable positions',()=>{assert.ok(valid(0,0));assert.equal(world.markers.length,3);for(const m of world.markers)assert.ok(valid(m.x,m.z));});
test('boundaries and pillar centers block movement',()=>{assert.ok(!valid(12,0));assert.ok(!valid(0,9));assert.ok(!valid(-3.5,-2.5));});
test('screen-right input moves +X and -Z at original speed',()=>{reset();for(let i=0;i<30;i++)updatePlayer(1/60,{x:1,y:0});assert.ok(player.x>0&&player.z<0);assert.ok(Math.abs(player.x+player.z)<1e-8);assert.ok(player.distance>1&&player.distance<2.3);assert.ok(Math.abs(Math.hypot(player.vx,player.vz)-4.6)<.01);});
test('neutral input decelerates and stays within bounds',()=>{reset();for(let i=0;i<120;i++)updatePlayer(1/60,{x:1,y:0});for(let i=0;i<60;i++)updatePlayer(1/60,{x:0,y:0});assert.ok(Math.hypot(player.vx,player.vz)<.001);assert.ok(valid(player.x,player.z));});
test('player cannot cross outer wall',()=>{reset();for(let i=0;i<900;i++)updatePlayer(1/60,{x:Math.SQRT1_2,y:Math.SQRT1_2});assert.ok(valid(player.x,player.z));assert.ok(player.x<=world.bounds.x-.33);});
