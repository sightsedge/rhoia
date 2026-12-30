import {test} from 'node:test';
import assert from 'node:assert/strict';
import {combat as c,createCombatant,resetCombat,updateCombat,selectTarget,pressAttack,
 tickReflex,resolveReflex} from '../src/combat.js';
import {player} from '../src/player.js';
import {CLASS} from '../src/combatants.js';
import {valid,world} from '../src/world.js';
import {assessArmy,assessSites,operational} from '../src/logistics.js';
import {issueOrders,updateArmies} from '../src/army-command.js';
import {drawField,roadSide} from '../src/logistics-field.js';
import {LAB} from '../src/logistics-lab.js';

function start(){
 resetCombat('logistics','baseline');
 return c.logistics;
}
const at=(actor,site)=>Object.assign(actor,{x:site.x,z:site.z});
const site=id=>c.logistics.byId.get(id);
function command(t,clear=valid){
 c.clock=t;
 updateArmies(c,player,createCombatant,clear);
}
function clearSide(side){
 for(const e of c.enemies)if(e.allegiance===side)e.hp=0;
}

test('the greybox owns its bounds, restores arena props and never carries orders or reserves across restarts',()=>{
 const n=start();
 assert.equal(c.enemies.length,24);assert.equal(c.squadrons.length,4);
 assert.ok(valid(0,16));assert.equal(world.colliders.length,0);
 assert.equal(n.sites.length,8);assert.equal(n.roads.length,8);
 assert.ok(n.sites.every(s=>operational(s,s.owner)));
 assert.equal(selectTarget(c.squadrons[2].officer),false);
 assert.ok(selectTarget(c.squadrons[0].officer));
 n.armies.player.reserves=0;n.result={winner:'player'};
 resetCombat('duel','proving');
 assert.equal(c.logistics,null);assert.ok(!valid(0,16)&&world.colliders.length>0);
 assert.ok(world.dynamic.props.length);assert.equal(c.squadrons.length,0);
 const fresh=start();
 assert.equal(fresh.armies.player.reserves,LAB.armies.player.reserves);
 assert.equal(fresh.result,null);assert.equal(c.selectedTarget,null);
});

test('a contested junction cuts both branches and restores them once, independent of the frame clock',()=>{
 const n=start(),post=site('opposition-post'),camp=site('opposition-camp');
 const guard=c.enemies[1],old=at({},guard);
 at(guard,post);at(player,post);
 assert.ok(assessSites(n,c,player));
 assert.equal(post.state,'contested');assert.equal(post.owner,'opposition');
 assert.equal(roadSide(camp,post),null);
 assert.ok(!camp.supplied&&!site('opposition-fort').supplied);
 assert.ok(site('opposition-hq').supplied&&site('player-fort').supplied);
 const version=n.version;
 for(let i=0;i<100;i++)assert.equal(assessSites(n,c,player),false);
 assert.equal(n.version,version);
 Object.assign(player,LAB.start);assessSites(n,c,player);
 assert.equal(n.version,version+1);assert.equal(roadSide(camp,post),'opposition');
 at(guard,old);
});

test('officer death alone awards nothing, Exemplar clearance needs occupation and a counterattack can retake the site',()=>{
 const n=start(),fort=site('opposition-fort'),enemy=c.squadrons[0],allied=c.squadrons[2];
 enemy.officer.hp=0;assessSites(n,c,player);
 assert.equal(fort.owner,'opposition');
 at(player,fort);assessSites(n,c,player);assert.equal(fort.state,'contested');
 enemy.state='routed';assessSites(n,c,player);
 assert.equal(fort.state,'unsecured');assert.equal(fort.owner,null);
 const [a,b,hero]=allied.members;
 at(a,fort);at(b,fort);at(hero,fort);hero.classification=CLASS.exemplar;
 b.physics={points:{}};assessSites(n,c,player);
 assert.equal(fort.owner,null);
 b.physics=null;assessSites(n,c,player);assert.ok(operational(fort,'player'));
 enemy.state='formed';assessSites(n,c,player);
 assert.equal(fort.state,'contested');assert.equal(fort.supplied,false);
 allied.state='routed';Object.assign(player,LAB.start);
 assessSites(n,c,player);assert.ok(operational(fort,'opposition'));
});

test('supply matters to regrouping and withdrawal without changing the soldiers or Arnaga',()=>{
 const n=start(),s=c.squadrons[0],fort=site('opposition-fort');
 const stats=()=>s.members.map(e=>[e.hp,e.maxHP,e.loadout.regular.damage,e.v?.strain,e.vx,e.vz]);
 const before=stats();const strain=c.v.strain;
 command(1);assert.equal(s.fallback,fort);const recovery=s.recoveryFactor;
 at(player,site('opposition-post'));command(1.5);
 assert.equal(s.supplied,false);assert.ok(s.recoveryFactor<recovery);
 assert.equal(s.fallback,site('opposition-hq'));assert.deepEqual(stats(),before);
 assert.equal(c.v.strain,strain);assert.equal(n.armies.opposition.reserves,12);
 s.state='routed';issueOrders(n,c);
 assert.equal(s.mission.kind,'withdraw');assert.notEqual(s.mission.site,fort);
});

test('army priorities follow the local threat, while committed strikes keep their own clock',()=>{
 start();const enemy=c.squadrons[0],fort=site('opposition-fort');
 command(1);assert.equal(enemy.mission.kind,'attack');
 const attacker=c.squadrons[2].members[0];
 Object.assign(attacker,{x:fort.x,z:fort.z-4});
 command(2);assert.equal(enemy.mission.kind,'defend');
 const soldier=enemy.members[0];
 Object.assign(soldier,{mode:'windup',timer:.21,attackDir:{x:1,z:0}});
 at(player,fort);command(3);
 assert.equal(enemy.mission.kind,'relieve');
 assert.deepEqual(soldier.attackDir,{x:1,z:0});assert.equal(soldier.timer,.21);
 at(player,site('opposition-post'));command(4);
 assert.ok(c.squadrons.some(s=>s.mission.kind==='occupy'));
 start();
 for(const e of c.squadrons[1].members)e.z+=4;
 command(1);
 assert.equal(c.squadrons[1].mission.kind,'reinforce');
 assert.equal(c.squadrons[1].mission.site,site('opposition-camp'));
});

test('reserves deploy only as complete, spaced, funded squadrons, with cooldown and unique identities',()=>{
 const n=start(),a=n.armies.player;
 clearSide('player');command(1,()=>false);
 assert.equal(a.reserves,12);assert.equal(a.dispatched,0);assert.equal(c.enemies.length,24);
 command(2);
 assert.equal(a.reserves,6);assert.equal(a.dispatched,1);
 const wave=c.squadrons.at(-1);
 assert.equal(wave.members.length,6);assert.ok(wave.officer.v&&wave.bearer);
 assert.ok(wave.members.every(e=>e.squadId===4&&e.allegiance==='player'&&valid(e.x,e.z)));
 assert.equal(c.hostileCount,12);
 command(3);assert.equal(a.dispatched,1);
 clearSide('player');command(12);
 assert.equal(a.reserves,0);assert.equal(a.dispatched,2);
 assert.equal(new Set(c.enemies.map(e=>e.id)).size,36);
 clearSide('player');command(23);
 assert.equal(n.result.winner,'opposition');assert.equal(a.reserves,0);
 assert.equal(c.cleared,false);
});

test('a blocked or isolated reinforcement site cannot spend reserves or use the enemy port',()=>{
 const n=start();
 for(const e of c.squadrons[0].members)e.hp=0;
 const atPost=site('opposition-post');at(player,atPost);
 command(2);assert.equal(n.armies.opposition.dispatched,0);
 assert.equal(c.hostileCount,12);assert.equal(c.cleared,false);
 at(c.squadrons[1].members[0],atPost);at(c.squadrons[1].members[1],atPost);
 Object.assign(player,LAB.start);command(2.5);
 assert.equal(n.armies.opposition.dispatched,1);assert.equal(c.hostileCount,18);
});

test('an unsecured HQ suspends supply but victory requires an occupying force',()=>{
 const n=start(),head=site('opposition-hq');
 at(player,head);command(1);
 assert.ok(!site('opposition-camp').supplied);assert.equal(n.result,null);
 for(const e of c.squadrons[2].members.slice(0,2))at(e,head);
 command(1.25);
 assert.deepEqual(n.result,{winner:'player',reason:'Headquarters captured'});assert.ok(c.cleared);
 const clock=c.clock;updateCombat(.5);assert.equal(c.clock,clock);
});

test('a temporary rout can be rallied even while the forward network is cut',()=>{
 const n=start();
 for(const s of c.squadrons.slice(0,2))s.state='routed';
 at(player,site('opposition-post'));command(1);
 assert.equal(n.result,null);
 assert.ok(c.squadrons.slice(0,2).every(s=>s.mission.kind==='withdraw'&&s.fallback.source));
});

test('Momentum is computed from the army and cannot feed back into weapon stats',()=>{
 const n=start(),a=assessArmy(n,c.squadrons,'player'),initial=a.momentum;
 const squad=c.squadrons[2],power=squad.members[0].loadout.regular.damage;
 squad.officer.hp=0;squad.morale=.15;a.reserves=0;
 at(c.squadrons[0].members[0],site('player-post'));
 assessSites(n,c,player);assessArmy(n,c.squadrons,'player');
 assert.ok(a.momentum<initial&&a.factors.officers===.5&&a.factors.supply<a.factors.territory);
 assert.equal(a.factors.reserves,0);assert.equal(squad.members[0].loadout.regular.damage,power);
});

test('field markers use the capture bounds and rebuild only for a control change',()=>{
 const n=start(),draw=()=>{const objects=[];drawField({draw:a=>objects.push(a)},n);return objects;};
 const a=draw(),b=draw();
 assert.equal(a[0],b[0]);assert.ok(a.every(o=>Number.isFinite(o.x+o.y+o.z)));
 at(player,site('opposition-post'));assessSites(n,c,player);
 const changed=draw();assert.notEqual(a[0],changed[0]);
 assert.equal(a.length,changed.length);
 for(const {x,z,hx,hz} of n.sites)assert.ok(changed.some(o=>
  o.x===x&&o.z===z&&o.sx===hx*2&&o.sz===hz*2));
});

function simulate(hz,duration,intervene=false){
 const n=start(),idle={x:0,y:0},forward={x:-Math.SQRT1_2,y:Math.SQRT1_2};
 let advanced=false;
 for(let i=0;i<hz*duration&&!n.result&&!c.v.dead;i++){
  if(c.reflex){tickReflex(1/hz);if(c.reflex)resolveReflex(c.reflex.route.name);}
  if(intervene){
   if(player.z>7.5)advanced=true;
   if(advanced&&!c.attackHeld)pressAttack(idle);
  }
  updateCombat(1/hz,intervene&&!advanced?forward:idle);
 }
 return {winner:n.result?.winner,time:c.clock,reserves:Object.values(n.armies).map(a=>a.reserves),
  territory:n.sites.map(s=>s.owner),positions:c.enemies.map(e=>[e.id,e.x,e.z,e.hp])};
}
test('the same autonomous opening runs at 30 and 60 Hz, and intervening can reverse a loss',t=>{
 let seed=1;
 t.mock.method(Math,'random',()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/2**32));
 const opening=simulate(30,6);
 seed=1;assert.deepEqual(simulate(60,6),opening);
 seed=1;const watch=simulate(30,180);
 seed=1;const fight=simulate(30,180,true);
 assert.equal(watch.winner,'opposition');
 assert.equal(fight.winner,'player');
 assert.ok(fight.time<watch.time&&c.cleared&&!c.v.dead);
});
