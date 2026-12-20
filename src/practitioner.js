import {strainLevel,levelProgress,arnagaPower} from './combat-math.js';
import {enemyType} from './enemy-types.js';
export function practitionerAttack(e){
 const p=enemyType(e),level=strainLevel(e.v),count=e.attackCount||0;
 if(e.v.collapsed||level===1&&count%4!==3)return p.regular;
 if(level>=3&&count%3===2)return p.arc;
 if(level>=2&&count%2===1||level===1&&count%4===3||level===4)return p.special;
 return p.regular;
}
export function committedPractitionerAttack(e,attack){
 const level=strainLevel(e.v);
 return {...attack,damage:Math.round(attack.damage*(attack.strain?arnagaPower(level):1)),recovery:enemyType(e).recovery*(attack.strain?[1,1.05,1.12,1.25][Math.min(3,level-1)]:1)};
}
export function wantsRefocus(e,d){
 const level=strainLevel(e.v);
 return e.v.collapsed?(d>=2.6||e.collapseTime>=2.4):e.focusCD<=0&&((level===3&&d>=3.6)||(level===4&&d>=2.8));
}
export function focusDuration(e){return e.v.collapsed?2:1;}
export function practitionerIndicator(e){
 const v=e.v,level=strainLevel(v);
 return {level,collapsed:v.collapsed,progress:v.collapsed?v.hp/e.maxHP:levelProgress(v),focus:e.mode==='focus'?Math.max(0,Math.min(1,1-e.timer/e.focusDuration)):null};
}
