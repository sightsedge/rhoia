import {strainLevel,levelProgress,arnagaPower,shapeHit,facing,sweptMove} from './combat-math.js';
import {enemyType} from './enemy-types.js';
import {SKILLS} from './skills.js';
import {almarAttackSpec} from './manifestation.js';
import {attackSpec,attackContains,nextStage} from './swordsmanship.js';
export function practitionerAttack(e,p,action=null,clear=()=>true){
 const level=strainLevel(e.v),d=Math.hypot(p.x-e.x,p.z-e.z),visible=clear(e.x,e.z,p.x,p.z);
 const stage=nextStage(e.combo||0,e.comboTimer||0),basic=attackSpec(stage),candidates=[];
 const exposed=action?.id==='focus'||(action?.hit&&['attack','beat','stay','makeWay','dominance','edge','arc'].includes(action.id));
 const winding=action&&!action.hit&&['attack','beat','stay','makeWay','dominance','edge','arc'].includes(action.id)&&action.t>=.10;
 const add=(id,s,score)=>{if((e.skillCD?.[id]||0)>0||e.v.collapsed&&s.strain||!visible||d>s.range+.18)return;
 const risk=Math.max(0,e.v.strain+s.strain-82)*.32;
 candidates.push({...s,id,reach:s.range+.10,score:score-risk});};
 add('attack',basic,8+(stage-1)*1.5+(d<1.6?3:0));
 add('beat',SKILLS.beat,4+(winding||action?.id==='focus'?12:0)+(d<1.6?2:0));
 add('edge',SKILLS.edge,6+(d>2.0?6:0)+(exposed?3:0)+(level>=2?2:0));
 add('arc',SKILLS.arc,4+(d>2.1?3:0)+(exposed?6:0)+(level>=3?7:0));
 candidates.sort((a,b)=>b.score-a.score);
 return candidates[0]||null;
}
export function committedPractitionerAttack(e,attack){
 const level=strainLevel(e.v),mult=attack.strain?[1,1.05,1.12,1.25][Math.min(3,level-1)]:1;
 return {...attack,reflex:attack.id==='edge'||attack.id==='arc',strainDamage:Math.round((attack.strainDamage??attack.damage)*(attack.strain?arnagaPower(level):1)),recovery:(attack.duration-attack.windup)*mult};
}
export function wantsRefocus(e,d,occluded=false){
 const level=strainLevel(e.v);
 if(e.focusCD>0)return false;
 return e.v.collapsed?(d>=4.7||occluded&&d>=2.2||e.collapseTime>5&&d>=3.3):((level===3&&d>=4.3)||(level===4&&d>=3.6)||level>=3&&occluded&&d>=2.3);
}
export function focusDuration(e){return e.v.collapsed?2:1;}
export function playerThreat(e,p,a){
 if(!a||a.hit||a.t<.10||!['attack','beat','stay','makeWay','dominance','edge','arc'].includes(a.id))return false;
 if(a.id==='stay')return a.target===e;
 const s=a.spec||(a.id==='attack'?almarAttackSpec(a.combo):SKILLS[a.id]),o=a.origin||p;
 return a.id==='attack'?attackContains(s,o,a.dir,e):shapeHit(s,o.x,o.z,a.dir,e.x,e.z,enemyType(e).radius);
}
export function escapeRoute(e,p,a,valid,clear,distance=SKILLS.dodge.range){
 const away=Math.atan2(e.x-p.x,e.z-p.z),s=a?.spec||(a?.id==='attack'?almarAttackSpec(a.combo):SKILLS[a?.id]),origin=a?.origin||p;
 let best=null;
 for(const angle of [0,Math.PI/4,-Math.PI/4,Math.PI/2,-Math.PI/2,Math.PI*.75,-Math.PI*.75,Math.PI]){
  const dir=facing(away+angle),end={x:e.x,z:e.z},moved=sweptMove(end,dir,distance,valid,enemyType(e).radius);
  if(moved<distance-.02)continue;
  const exposed=s&&a?.dir&&!a.hit&&(a.id==='attack'?attackContains(s,origin,a.dir,{...e,...end}):shapeHit(s,origin.x,origin.z,a.dir,end.x,end.z,enemyType(e).radius));
  if(exposed)continue;
  const d=Math.hypot(end.x-p.x,end.z-p.z),score=d+(!clear(end.x,end.z,p.x,p.z)?1.8:0);
  if(!best||score>best.score)best={dir,end,distance:moved,score};
 }
 return best;
}
export function practitionerIndicator(e){
 const v=e.v,level=strainLevel(v);
 return {level,collapsed:v.collapsed,progress:v.collapsed?v.hp/e.maxHP:levelProgress(v),focus:e.mode==='focus'?Math.max(0,Math.min(1,1-e.timer/e.focusDuration)):null};
}

// Sample at most once per observed committed action, never per frame.
export function reactiveEvasion(e,action,random=Math.random){
 if(!action||e.lastEvasionAction===action||strainLevel(e.v)>2)return false;
 e.lastEvasionAction=action;
 return random()<(strainLevel(e.v)===1?.65:.35);
}
