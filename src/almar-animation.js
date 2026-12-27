// Presentation only. Combat owns position, facing, interrupts and every hit.
import {flowFrame, bindFlowPose} from './almar-flow.js';
import { bindAlmarCollapse, createAlmarSampler } from './almar-collapse.js';
import { bindAlmarMotion } from './almar-secondary.js';
import { physicalState } from './body-physics.js';
import { PLAYER_MAX_SPEED } from './instinct-math.js';
import { WITNESS } from './witness.js';
import { captureRigPose, renderRagdoll, captureLocalPose, resetLocalPose, blendLocalPose } from './rig-physics.js';

const clamp = x => Math.max(0, Math.min(1, x));
function ease(x) { x = clamp(x); return x * x * (3 - 2 * x); }
const directions = ['Forward','Forward_Left','Left','Back_Left','Back','Back_Right','Right','Forward_Right'];
const impacts = ['Front','Left','Back','Right'];
function sector(yaw, dir, count) {
  if (!dir) return 0;
  const relative = Math.atan2(dir.x, dir.z) - yaw;
  return (Math.round(relative * count / (2 * Math.PI)) % count + count) % count;
}
// This right-handed glTF faces +Z. Positive local X is Almar's anatomical left.
export const dodgeName = (yaw, dir) => 'Dodge_' + directions[sector(yaw, dir, 8)];

function retime(t, contact, duration, marker, end) {
  return t <= contact ? marker * clamp(t / Math.max(.001, contact))
    : marker + (end - marker) * clamp((t - contact) / Math.max(.001, duration - contact));
}

export function actionSample(pose) {
  const {id,t,duration,windup,key,progress,visualYaw,dir} = pose;
  if (id === 'reflex' || key?.id === 'reflex') return ['Reflex_Dodge', 6 * progress];
  // Keep the landing visible through the last tick. Locomotion blends out
  // of that loaded stance as soon as the existing evasion window closes.
  if (id === 'dodge') return [dodgeName(visualYaw ?? 0, dir), Math.max(1,retime(progress,.5,1,4,6.8))];
  if (id === 'makeWay') {
    const sweep = key?.spec?.sweep ?? .6;
    return ['Make_Way', t <= windup ? 15 * clamp(t / windup)
      : 15 + retime(t - windup, sweep, duration - windup, 18, 27)];
  }
  if (id === 'dominance') return [key?.sign < 0 ? 'Dominance_CCW' : 'Dominance_CW',
    retime(t, key?.spec?.sweep ?? 1.15, duration, 35, 45)];
  if (id === 'witness') return ['Witness_Enter', progress * 30];
  if (id === 'attack') return flowFrame(pose);
  return id === 'stay' ? ['Stay',retime(t,windup,duration,15,28)] : null;
}

export function createAlmarAnimator(B, item) {
  const groups = [...item.groups.values()];
  const bank = createAlmarSampler(groups, true);
  const {sample, blend, frames, write, mask, buffer, leftArm, layer} = bank;
  const support = mask.filter(i => !leftArm.includes(i));
  const result = buffer(), scratch = buffer(), previous = buffer(), source = buffer();
  const flowPose = bindFlowPose(bank);
  const legs = buffer();
  const collapse = bindAlmarCollapse(groups, bank, result);
  const secondary = bindAlmarMotion(B, item.root);
  let phase = 0, mode = '', age = 0, fade = 0, elapsed = 0, cycle = 0, activeKey = null;
  let clock = null, distance = 0, lastX, lastZ, moving = false, stopTime = 0, stagger = 0;
  let collapsed = false, weight = 0;
  let dodgeFacing = null;
  const root = item.root;
  function reset() {
    phase = age = fade = elapsed = cycle = stopTime = weight = stagger = 0;
    moving = collapsed = false;
    dodgeFacing = null;
    activeKey = clock = null;
    mode = '';
    collapse.reset();
    secondary.reset();
    item.recoveryPose = item.ragReference = item.physicsSource = null;
    item.wasRagdoll = false;
    item.visualYaw = null;
    resetLocalPose(item);
  }
  function change(name, dt, duration = .12, key = name) {
    if (mode !== name || activeKey !== key) {
      source.set(previous);
      fade = mode ? duration : 0;
      elapsed = age = 0;
      mode = name;
      activeKey = key;
    }
    elapsed += dt;
    age += dt;
  }
  function loop(name) {
    sample(result, name, (age * 30) % frames[name]);
    item.clip = name;
  }
  function gait(speed, travel) {
    const run = ease((speed - 1.35) / .95);
    phase = (phase + travel / (1.36 + .44 * run)) % 1;
    sample(result, 'Walk', phase * 34);
    if (run > 0) {
      sample(scratch, 'Run', phase * 20);
      blend(result, result, scratch, run);
    }
    item.clip = run > .5 ? 'Run' : 'Walk';
  }
  function locomotion(c, dt, speed, travel, movingNow) {
    if (movingNow) {
      if (!moving && mode.startsWith('Idle')) {
        change('Move_Start', dt, .065);
        phase = 0;
      } else if (mode !== 'Move_Start' || age >= .26) change('stride', dt, .07);
      else change('Move_Start', dt);
      if (mode === 'Move_Start') {
        sample(result, 'Move_Start', age * 13 / .26);
        item.clip = mode;
      } else gait(speed, travel);
    } else {
      // Use the authored right-foot brake only near its matching contact.
      if (moving && mode === 'stride' && Math.abs(phase - .5) < .13) stopTime = .36;
      if (stopTime > 0) {
        change('Move_Stop', dt, .075);
        sample(result, mode, age * 14 / .36);
        stopTime -= dt;
      } else {
        const idle = c.level === 4 ? 'Idle_Strain_IV' : c.level === 3 ? 'Idle_Strain_III' : 'Idle';
        change(idle, dt, .17);
        loop(idle);
      }
      item.clip = mode;
    }
    if (movingNow) stopTime = 0;
  }
  function upper(name, frame) {
    sample(scratch, name, frame);
    layer(result, scratch, mask);
  }
  function witnessPose(w, action, speed, dt) {
    if (w.phase === 'activation' && action) {
      change('Witness_Enter', dt, .065, w);
      sample(result, ...action);
      sample(scratch, 'Dominance_CW', 0);
      layer(result, scratch, leftArm, ease((w.activation / WITNESS.activation - .62) / .38));
      item.clip = mode;
      return;
    }
    // The legs and pelvis stay on one continuous flight clock, even across
    // chained casts. The same raised hand links both directions of the cut.
    change('flight', dt, .08, w);
    const glide = ease(speed / (PLAYER_MAX_SPEED * WITNESS.speed));
    const tick = (w.clock - WITNESS.activation) * 30;
    sample(result, 'Witness_Hover', tick % frames.Witness_Hover);
    if (glide > 0) {
      sample(scratch, 'Witness_Glide', tick % frames.Witness_Glide);
      blend(result, result, scratch, glide);
    }
    const [clip,frame] = action || ['Dominance_CW',0];
    sample(scratch, clip, frame);
    layer(result, scratch, leftArm);
    if (action) layer(result, scratch, support, ease(Math.min(frame,frames[clip]-frame) / 9));
    item.clip = action ? clip : glide > .5 ? 'Witness_Glide' : 'Witness_Hover';
  }
  function draw(actor, {pose, condition:c}, time) {
    const now = c.clock ?? time;
    const odometer = (actor.phase ?? 0) / 8;
    if (clock !== null && (now < clock || time < item.lastTime || odometer < distance ||
        Math.hypot(actor.x - lastX, actor.z - lastZ) > 2)) reset();
    const dt = clock === null ? 0 : Math.min(.1, Math.max(0, now - clock));
    const travel = clock === null ? 0 : Math.max(0, odometer - distance);
    distance = odometer;
    lastX = actor.x;
    lastZ = actor.z;
    clock = now;
    item.lastTime = time;
    root.setEnabled(true);
    root.position.set(actor.x, c.witnessLift || 0, actor.z);
    const body = physicalState(actor);
    const speed = Math.hypot(actor.vx || 0, actor.vz || 0);
    const step = speed > (moving ? .035 : .08);
    const focus = pose?.id === 'focus';
    const attacking = pose?.id === 'attack', settling = attacking && pose.phase === 'recovery';
    const evading = pose?.id === 'dodge' && pose.key?.id !== 'reflex';
    const free = !body && !c.witness && !c.dead && !c.reflex && (!pose || focus);
    // Recovery follows travel. During a strike the torso stays on the hit
    // path and the legs solve their own steps in that local frame.
    // Target lock can put the actor's logical facing at an angle to his
    // visible stride. Choose the clip relative to the pose seen at release.
    if (!evading) dodgeFacing = null;
    else if (dodgeFacing === null) dodgeFacing = item.visualYaw ?? pose.visualYaw ?? actor.yaw;
    const yaw = evading ? dodgeFacing : (free || settling) && step ?
      Math.atan2(actor.vx, actor.vz) : actor.yaw;
    const preparing = attacking && pose.t < pose.windup;
    const turning = free || settling || preparing;
    if (!turning || item.visualYaw == null) item.visualYaw = yaw;
    else {
      const angle = Math.atan2(Math.sin(yaw - item.visualYaw), Math.cos(yaw - item.visualYaw));
      // A late target transfer can leave less than a full turn's worth
      // of wind-up. Spread that turn over the remaining preparation frames.
      const turnStep = preparing ? Math.abs(angle) * dt / (pose.windup - pose.t + dt) : 0;
      item.visualYaw += Math.sign(angle) * Math.min(Math.abs(angle), Math.max(dt * 18, turnStep));
    }
    root.rotation.set(0, item.visualYaw, 0);
    const pulse = c.discharge == null ? 0 : Math.max(0, 1 - Math.abs(c.discharge - .45) / .15);
    const held = focus ? pose.key?.held ?? pose.t ?? 0 : null;
    const landing = c.landing != null && !c.witness && !pose && !body && !c.dead && !step;
    const burst = c.level === 5 && c.discharge != null && !focus && !step && !collapsed;
    const inCollapse = free && !landing && !burst && (c.level === 5 || collapsed);
    const action = pose && !focus && actionSample(evading ? {...pose,visualYaw:dodgeFacing} : pose);
    if (!inCollapse && collapsed) { collapse.reset(); collapsed = false; }
    if (!body && item.wasRagdoll) {
      resetLocalPose(item);
      item.wasRagdoll = false;
    }
    if (!free || focus || inCollapse || c.aimingStay) stopTime = 0;
    if (body?.ragdoll) {
      if (renderRagdoll(B, item, body.physical)) {
        item.wasRagdoll = true;
        item.clip = 'Ragdoll';
        mode = '';
        moving = false;
        secondary.update(dt);
        return true;
      }
      // A force may arrive before the very first pose has been captured.
      change(c.dead ? 'Defeat' : 'Knockdown', dt, .05);
      sample(result, mode, age * 30);
      item.clip = mode;
    } else if (body?.recover) {
      if (item.wasRagdoll) {
        renderRagdoll(B, item, body.physical);
        item.recoveryPose = captureLocalPose(item);
        item.wasRagdoll = false;
        resetLocalPose(item);
      }
      change('Recovery', dt, 0);
      sample(result, mode, body.progress * 44);
      item.clip = mode;
    } else if (c.dead) {
      change('Defeat', dt, .07);
      sample(result, mode, age * 30);
      item.clip = mode;
    } else if (c.witness) {
      witnessPose(c.witness, action, speed, dt);
    } else if (landing) {
      // Keep the drop and impact aligned to the real-time cinematic, even at 5% speed.
      change('Witness_Collapse', dt, 0);
      const p = c.discharge ?? 0;
      const frame = c.landing === 0 ? 6 * clamp(p / .40625) :
        c.landing < 1 ? 6 + 8 * c.landing : 14 + 18 * clamp((p - .61625) / .38375);
      sample(result, mode, frame);
      if (frame < 6) layer(result, source, leftArm, 1-ease(frame/6));
      item.clip = mode;
    } else if (c.reflex) {
      change('Reflex_Ready', dt, .055);
      loop(mode);
    } else if (inCollapse) {
      const state = collapse.update(dt, {collapsed:c.level === 5, speed, distance:travel,
        moving:step && (c.moveInput ?? true), held, phase});
      change('collapse', dt, .13);
      phase = state.phase;
      collapsed = state.active;
      weight = state.weight;
      item.clip = ({entry:'Strain_Collapse',kneel:'Collapse_Hold',kneelFocus:'Refocus_Collapse',
        rise:'Collapse_Move_Start',brake:'Collapse_Move_Stop',sink:'Collapse_Move_Stop',
        stand:'Collapse_Stand_Idle',walk:weight > 0 ? 'Collapse_Walk_Refocus' : 'Collapse_Walk',
        return:'Return'})[state.mode];
      // An interrupted channel keeps its leg pose, including a planted knee.
      if (c.stagger > 0 && c.reaction?.dir && now - c.reaction.at <= .3) {
        const hit = 'Hit_' + impacts[sector(actor.yaw, c.reaction.dir, 4)];
        upper(hit, frames[hit] * clamp((now - c.reaction.at) / .22));
      }
      if (state.finished) {
        mode = activeKey = step ? 'stride' : 'Idle_Strain_IV';
        age = step ? 0 : .26;
        fade = 0;
      }
    } else if (body || c.stagger > 0) {
      const reaction = c.reaction && now - c.reaction.at <= .35 ? c.reaction : null;
      const dir = reaction?.dir;
      const clip = body ? 'Stagger' : reaction?.parry ? 'Parry' :
        dir ? 'Hit_' + impacts[sector(actor.yaw, dir, 4)] : 'Stagger';
      const key = body?.physical || reaction || clip;
      if (activeKey !== key || c.stagger > stagger + 1e-5) cycle = c.stagger || .32;
      change(clip, dt, .045, key);
      const p = body ? body.progress : clamp(1 - c.stagger / cycle);
      sample(result, clip, p * frames[clip]);
      item.clip = clip;
    } else if (action && attacking) {
      const [name,frame] = action;
      // Direct links share an actual endpoint. Only blend if arriving from
      // locomotion, an interrupted settle, or a different action.
      const linked=pose.key?.linked&&!pose.riposte&&mode!== 'Riposte';
      change(settling?'settle':name,dt,settling||linked?0:.12,pose.key);
      flowPose(result,pose,frame);
      if (settling && step) {
        legs.set(result);
        gait(speed, travel);
        layer(result,legs,mask);
        blend(result,legs,result,ease(age/.09));
      }
      item.clip = name;
    } else if (action) {
      const [name, frame] = action;
      change(name, dt, name.includes('Dodge') ? .035 : .075, pose.key);
      sample(result, name, frame);
      item.clip = name;
    } else if (c.aimingDodge) {
      change('evadeReady',dt,.1);
      // All eight clips share frame 1. Dragging through a sector boundary
      // must never change the lead foot or flip the arms before release.
      if (step) {
        gait(speed,travel);
        sample(scratch,'Dodge_Forward',1);
        blend(result,result,scratch,1-ease(speed/.85));
        layer(result,scratch,mask);
      } else sample(result,'Dodge_Forward',1);
      item.clip = 'Dodge_Ready';
    } else if (focus || c.aimingStay || c.discharge != null) {
      const name = focus ? 'Refocus' : c.aimingStay ? 'Stay_Aim' : 'Discharge';
      change(name, dt, name === 'Discharge' ? .03 : .1, pose?.key);
      const frame = focus ? held * 30 : c.aimingStay ? age * 30 % 48
        : retime(c.discharge, .40625, 1, 15, 32);
      gait(speed, travel);
      if (step) upper(name, frame);
      else sample(result, name, frame);
      item.clip = name;
    } else locomotion(c, dt, speed, travel, step);

    if (fade && elapsed < fade) blend(result, source, result, ease(elapsed / fade));
    previous.set(result);
    write(result);
    if (body?.recover && item.recoveryPose) {
      blendLocalPose(B, item.recoveryPose, Math.min(1, body.progress / .72));
    } else if (!body?.ragdoll) {
      item.recoveryPose = item.ragReference = item.physicsSource = null;
      item.wasRagdoll = false;
      captureRigPose(B, item, actor);
      if(attacking&&!settling&&item.anatomy){
        const m=item.anatomy.joints.handL.getWorldMatrix().m;
        // The authored grip is in the palm, 9 cm past the wrist pivot.
        actor.manifestationHand=[0,1,2].map(i=>m[12+i]-.0071*m[i]+.092*m[4+i]+.0092*m[8+i]);
      }
    }
    secondary.update(dt, {refocus:focus ? 1 : inCollapse ? weight : 0,
      witness:clamp((c.witnessLift || 0) / .9), discharge:pulse, groundY:0});
    moving = step && (free || settling);
    stagger = c.stagger || 0;
    return true;
  }
  return {draw,reset,get phase(){return phase;},get mode(){return mode;}};
}
