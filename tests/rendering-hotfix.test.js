import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BabylonEffects,EffectGeometry} from '../src/babylon-effects.js';
import {emitWorldEffects} from '../src/world-effects.js';
import {AIMABLE,SKILLS} from '../src/skills.js';
import {almarAttackSpec,manifestationVisuals,newWeaponDrop,advanceWeaponDrop} from '../src/manifestation.js';
function mock(fault={}){
 class Mesh{constructor(){this.buffers={};this.enabled=false;}setEnabled(v){this.enabled=v;}isEnabled(){return this.enabled;}updateVerticesData(k,a){if(fault.update)throw Error('update fault');assert.equal(a.length,this.buffers[k].length);this.buffers[k]=a.slice();}dispose(){}}
 class VertexData{applyToMesh(m){if(fault.allocate)throw Error('allocation fault');assert.equal(this.indices.length%3,0);m.buffers.position=this.positions.slice();m.buffers.color=this.colors.slice();m.indices=this.indices;}}
 class Shader{dispose(){}}
 return {Mesh,VertexData,ShaderMaterial:Shader,Engine:{ALPHA_COMBINE:2},VertexBuffer:{PositionKind:'position',ColorKind:'color'}};
}
const eye=[10,16,10],player={x:0,z:0,yaw:0},combat={v:{strain:0,dead:false},enemies:[],effects:[],discharges:[],action:null,dischargeCinema:null};
const emit=(g,aiming,overrides={})=>emitWorldEffects(g,{combat,player,aiming,elapsed:1,readInput:()=>({x:0,y:0}),aimDirection:()=>({x:0,z:1}),enemyStrikeOrigin:e=>e,...overrides});
test('aimed skills support drag, cancel, release and repeated switching',()=>{
 const g=new BabylonEffects(mock(),{});
 for(let loop=0;loop<6;loop++)for(const id of AIMABLE){
  for(const a of [{id,dir:null,dragged:false},{id,dir:{x:1,z:0},dragged:true},{id,dir:{x:-1,z:0},dragged:true,cancel:true}]){
   g.begin(eye);assert.equal(g.collect(s=>emit(s,a)),true);
   assert.ok(g.positions.length>0);assert.ok(g.positions.every(Number.isFinite));
   assert.equal(g.flush(),true);assert.equal(g.mesh.enabled,true);
  }
  g.begin(eye);emit(g,null);assert.equal(g.flush(),true);assert.equal(g.mesh.enabled,false);
  g.begin(eye);emit(g,null,{combat:{...combat,effects:[{id,stage:0,spec:SKILLS[id],x:0,z:0,dir:{x:0,z:1},life:.1,max:.2}]}});
  assert.equal(g.flush(),true);
 }
 assert.equal(g.failed,false);
});
test('empty startup then effect allocation and growth then shrink keep valid triangle data',()=>{const g=new BabylonEffects(mock(),{});g.begin(eye);assert.equal(g.flush(),true);g.begin(eye);emit(g,{id:'edge',stage:0,dir:{x:0,z:1}});assert.equal(g.flush(),true);const old=g.capacity;g.begin(eye);for(let i=0;i<20;i++)emit(g,{id:'arc',stage:0,dir:{x:0,z:1}});assert.equal(g.flush(),true);assert.ok(g.capacity>old);g.begin(eye);g.line([0,0,0],[1,0,0],'#fff000');assert.equal(g.flush(),true);assert.ok(g.mesh.buffers.color.slice(g.colors.length).every(x=>x===0));});
test('allocation failure disables effects without throwing or blocking scene rendering',()=>{const g=new BabylonEffects(mock({allocate:true}),{});g.begin(eye);emit(g,{id:'edge',stage:0});assert.equal(g.flush(),false);assert.equal(g.failed,true);assert.equal(g.mesh.enabled,false);let rendered=0;g.renderScene(()=>rendered++);assert.equal(rendered,1);assert.equal(g.collect(()=>{throw Error('must not run');}),false);});
test('update failure and emitter failure are isolated',()=>{const fault={},g=new BabylonEffects(mock(fault),{});g.begin(eye);emit(g,{id:'edge',stage:0});assert.equal(g.flush(),true);fault.update=true;g.begin(eye);emit(g,{id:'edge',stage:0});assert.equal(g.flush(),false);assert.equal(g.mesh.enabled,false);const e=new BabylonEffects(mock(),{});assert.equal(e.collect(()=>{throw Error('emit fault');}),false);assert.equal(e.failed,true);});
test('scene submission failure retries once without effects and preserves other errors',()=>{const g=new BabylonEffects(mock(),{});g.begin(eye);emit(g,{id:'arc',stage:0});g.flush();let calls=0;g.renderScene(()=>{calls++;if(g.mesh.enabled)throw Error('submission fault');});assert.equal(calls,2);assert.equal(g.failed,true);let threw=false;try{g.renderScene(()=>{throw Error('unrelated');});}catch{threw=true;}assert.equal(threw,true);});
test('shader error disables effect mesh; malformed aim does not emit invalid vertices',()=>{const g=new BabylonEffects(mock(),{});g.begin(eye);emit(g,{id:'unknown',stage:0});assert.equal(g.positions.length,0);g.material.onError(null,'compile fault');assert.equal(g.failed,true);assert.equal(g.mesh.enabled,false);const e=new EffectGeometry();e.begin(eye);e.triangle([NaN,0,0],[1,0,0],[0,1,0],[1,1,1,1]);assert.equal(e.positions.length,0);});
test('shader callback followed by scene exception still retries without effects',()=>{const g=new BabylonEffects(mock(),{});g.begin(eye);emit(g,{id:'arc',stage:0});g.flush();let calls=0;g.renderScene(()=>{if(++calls===1){g.material.onError(null,'compile fault');throw Error('compile fault');}});assert.equal(calls,2);assert.equal(g.failed,true);});

test('blade contact sparks are finite depth-tested world geometry',()=>{const g=new BabylonEffects(mock(),{});g.begin(eye);emit(g,null,{combat:{...combat,contacts:[{x:0,z:1,y:1,kind:'CLASH',life:.12,max:.25}]}});assert.ok(g.positions.length>0&&g.positions.every(Number.isFinite));assert.ok(g.colors.every(Number.isFinite));assert.equal(g.flush(),true);assert.equal(g.mesh.enabled,true);});

test('Attack emits no range circles, direction line or drag reticle, even with stale drag state',()=>{
 const g=new BabylonEffects(mock(),{}),target={x:1,z:2,hp:95,type:'vanguard'};
 assert.ok(!AIMABLE.includes('attack'));
 for(const dragged of [true,false]){
  g.begin(eye);emit(g,{id:'attack',dragged,dir:{x:0,z:1}},{combat:{...combat,selectedTarget:target}});
  assert.equal(g.positions.length,0);assert.equal(g.flush(),true);
 }
});
test('ordinary enemy windup telegraph is restored',()=>{const g=new BabylonEffects(mock(),{});g.begin(eye);emit(g,null,{combat:{...combat,enemies:[{x:0,z:2,hp:95,type:'swordsman',mode:'windup',timer:.3,attackDir:{x:0,z:-1}}]}});assert.ok(g.positions.length>0&&g.positions.every(Number.isFinite));assert.equal(g.flush(),true);});

test('manifested spear and glaive appear during windup then disappear',()=>{const g=new BabylonEffects(mock(),{});for(const i of [1,2]){const s=almarAttackSpec(i),action={id:'attack',spec:s,dir:{x:0,z:1},t:s.windup-.05,windup:s.windup,duration:s.duration,hit:false};g.begin(eye);emit(g,null,{combat:{...combat,action}});assert.ok(g.positions.length>0&&g.positions.every(Number.isFinite));action.hit=true;action.t=s.windup+.03;g.begin(eye);emit(g,null,{combat:{...combat,action}});assert.ok(g.positions.length>0&&g.positions.every(Number.isFinite));assert.equal(g.flush(),true);g.begin(eye);emit(g,null);assert.equal(g.flush(),true);assert.equal(g.mesh.enabled,false);}});
test('three projectile manifestations produce finite world geometry',()=>{const g=new BabylonEffects(mock(),{}),s=almarAttackSpec(3),action={id:'attack',combo:3,spec:s,hit:true,dir:{x:0,z:1},windup:s.windup,duration:s.duration,t:s.windup+.13};g.begin(eye);emit(g,null,{combat:{...combat,action}});assert.ok(g.positions.length>0&&g.positions.every(Number.isFinite));assert.ok(g.colors.every(Number.isFinite));assert.equal(g.flush(),true);});

test('all three manifestation phases and a falling blade produce finite geometry',()=>{const g=new EffectGeometry(),dir={x:0,z:1};for(const i of [1,2,3]){const s=almarAttackSpec(i);for(let n=0;n<120;n++){const t=s.duration*n/120,action={id:'attack',spec:s,dir,t,windup:s.windup,duration:s.duration,hit:t>=s.windup,origin:player};g.begin(eye);emit(g,null,{combat:{...combat,action}});assert.ok(g.positions.every(Number.isFinite));assert.ok(g.colors.every(Number.isFinite));assert.equal(g.positions.length/3,g.colors.length/4);}}const s=almarAttackSpec(1),action={id:'attack',spec:s,dir,t:.3,windup:s.windup,duration:s.duration,hit:false},drop=newWeaponDrop(manifestationVisuals(player,action),dir);let landed=false;for(let i=0;i<137;i++){advanceWeaponDrop(drop,1/120,()=>true);g.begin(eye);emit(g,null,{combat:{...combat,manifestationFade:drop}});assert.ok(g.positions.every(Number.isFinite));assert.ok(g.colors.every(Number.isFinite));landed||=drop.poses[0].grounded;}assert.ok(landed);});

test('Stay aim preview, in-flight and ground-embedded javelins emit finite geometry',()=>{const g=new EffectGeometry(),target={x:0,z:5,hp:95,type:'swordsman'},spec=SKILLS.stay,dir={x:0,z:1};g.begin(eye);emit(g,{id:'stay',dragged:false},{stayPreview:()=>({target,dir})});assert.ok(g.positions.length>0&&g.positions.every(Number.isFinite));for(let i=0;i<60;i++){g.begin(eye);emit(g,null,{combat:{...combat,action:{id:'stay',t:spec.windup*i/60,windup:spec.windup,duration:spec.duration,dir,target,spec}}});assert.ok(g.positions.length>0&&g.positions.every(Number.isFinite));}g.begin(eye);emit(g,null,{combat:{...combat,javelins:[{x:0,z:2,origin:{x:0,z:0},dir,distance:5,travel:2,spec}],enemies:[{...target,pin:{x:0,z:5,dir,remaining:1,duration:2}}]}});assert.ok(g.positions.length>0&&g.positions.every(Number.isFinite)&&g.colors.every(Number.isFinite));});

test('three sabres and their curved slash trails produce finite geometry',()=>{const g=new EffectGeometry(),spec=SKILLS.makeWay;for(let i=0;i<141;i++){g.begin(eye);emit(g,null,{combat:{...combat,action:{id:'makeWay',t:i/100,windup:spec.windup,duration:spec.duration,spec,dir:{x:0,z:1},origin:{x:0,z:0}}}});assert.ok(g.positions.every(Number.isFinite)&&g.colors.every(Number.isFinite));assert.equal(g.positions.length/3,g.colors.length/4);if(i<140)assert.ok(g.positions.length>0);}});

test('self-cast preview only emits range ring and no spokes during sweep',()=>{const lines=[],polys=[],sink={line:(a,b)=>lines.push([a,b]),polygon:p=>polys.push(p)};emit(sink,{id:'makeWay',dragged:true,dir:{x:1,z:0}});assert.equal(lines.length,0);assert.equal(polys.length,1);lines.length=polys.length=0;const spec=SKILLS.makeWay;emit(sink,null,{combat:{...combat,action:{id:'makeWay',t:.8,windup:spec.windup,duration:spec.duration,spec,dir:{x:0,z:1},origin:{x:0,z:0}}}});assert.ok(lines.length>0&&polys.length>3);assert.ok(lines.flat().every(p=>Math.hypot(p[0],p[2])>1.2));assert.ok(polys.flat().every(p=>Math.hypot(p[0],p[2])>1.2));});

test('persistent montantes, immediate unfolding flourish and moving blades emit finite geometry',()=>{const g=new EffectGeometry(),spec=SKILLS.dominance,witness={phase:'active',activation:1,remaining:10};for(const sign of [1,-1])for(let i=0;i<=150;i++){g.begin(eye);emit(g,null,{combat:{...combat,witness,action:{id:'dominance',spec,t:i/100,windup:spec.windup,duration:spec.duration,dir:{x:0,z:1},origin:{x:0,z:0},sign}}});assert.ok(g.positions.length>0&&g.positions.every(Number.isFinite)&&g.colors.every(Number.isFinite));assert.equal(g.positions.length/3,g.colors.length/4);}g.begin(eye);emit(g,{id:'dominance',dragged:true},{combat:{...combat,witness}});assert.ok(g.positions.length>0&&g.positions.every(Number.isFinite));});
