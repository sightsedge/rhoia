import {test} from 'node:test';
import assert from 'node:assert/strict';
import {player,updatePlayer} from '../src/player.js';
import {valid,world} from '../src/world.js';
import {motionStep} from '../src/instinct-math.js';
function reset(){Object.assign(player,{x:0,z:0,yaw:0,vx:0,vz:0,phase:0,distance:0});}
test('spawn and markers reachable',()=>{assert.ok(valid(0,0));assert.equal(world.markers.length,3);for(const m of world.markers)assert.ok(valid(m.x,m.z));});
test('boundaries and pillars block movement',()=>{assert.ok(!valid(12,0));assert.ok(!valid(0,9));assert.ok(!valid(-3.5,-2.5));});
test('screen right accelerates gradually to 3.6m/s',()=>{reset();updatePlayer(1/60,{x:1,y:0});assert.ok(Math.hypot(player.vx,player.vz)<.2);for(let i=0;i<60;i++)updatePlayer(1/60,{x:1,y:0});assert.ok(player.x>0&&player.z<0);assert.ok(Math.abs(player.x+player.z)<1e-8);assert.ok(Math.abs(Math.hypot(player.vx,player.vz)-3.6)<.01);});
test('hard reversal brakes, pivots and accelerates',()=>{let p={vx:0,vz:3.6,yaw:0};const i={x:Math.SQRT1_2,y:-Math.SQRT1_2};p=motionStep(p,i,1/60);assert.ok(p.vz>0&&p.vz<3.6);assert.ok(Math.abs(p.yaw)<.001);let min=4;for(let n=0;n<90;n++){p=motionStep(p,i,1/60);min=Math.min(min,Math.hypot(p.vx,p.vz));}assert.ok(min<1.5);assert.ok(p.vz<-3.4);});
test('neutral decelerates and stops within bounds',()=>{reset();for(let i=0;i<120;i++)updatePlayer(1/60,{x:1,y:0});for(let i=0;i<60;i++)updatePlayer(1/60,{x:0,y:0});assert.ok(Math.hypot(player.vx,player.vz)<.001);assert.ok(valid(player.x,player.z));});
test('cannot cross outer wall',()=>{reset();for(let i=0;i<900;i++)updatePlayer(1/60,{x:Math.SQRT1_2,y:Math.SQRT1_2});assert.ok(valid(player.x,player.z));assert.ok(player.x<=world.bounds.x-.33);});
