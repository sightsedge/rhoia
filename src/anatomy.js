// Stable anatomical contract. Native bone names/axes are an asset concern;
// gameplay and physics use these semantic joint names, in world metres.
export const BODY_MASS={almar:65,swordsman:85,vanguard:120,skirmisher:58,practitioner:75};
export const BODY_HEIGHT={almar:1.74,swordsman:1.80,vanguard:2,skirmisher:1.65,practitioner:1.82};
export const ANATOMY={
 pelvis:['Pelvis','hips'],spine:['Spine','spine'],chest:['Chest','chest'],head:['Head','head'],
 shoulderL:['UpperArm_L','upperarm.l'],elbowL:['Forearm_L','lowerarm.l'],handL:['Hand_L','hand.l'],
 shoulderR:['UpperArm_R','upperarm.r'],elbowR:['Forearm_R','lowerarm.r'],handR:['Hand_R','hand.r'],
 hipL:['Thigh_L','upperleg.l'],kneeL:['Shin_L','lowerleg.l'],ankleL:['Foot_L','foot.l'],toeL:['Toe_L','toes.l'],
 hipR:['Thigh_R','upperleg.r'],kneeR:['Shin_R','lowerleg.r'],ankleR:['Foot_R','foot.r'],toeR:['Toe_R','toes.r']
};
export const ATTACHMENTS={root:['Root','root'],neck:['Neck','neck'],weaponR:['handslot.r','Hand_R','hand.r'],weaponL:['handslot.l','Hand_L','hand.l'],scarf:['Scarf_01'],cape:['chest','Chest']};
export const JOINTS=[...Object.keys(ANATOMY),'headTip'];
export const SEGMENTS=[
 ['pelvis','spine'],['spine','chest'],['chest','head'],['head','headTip'],
 ['chest','shoulderL'],['shoulderL','elbowL'],['elbowL','handL'],
 ['chest','shoulderR'],['shoulderR','elbowR'],['elbowR','handR'],
 ['pelvis','hipL'],['hipL','kneeL'],['kneeL','ankleL'],['ankleL','toeL'],
 ['pelvis','hipR'],['hipR','kneeR'],['kneeR','ankleR'],['ankleR','toeR']
];
export const HINGES=[['hipL','kneeL','ankleL',145],['hipR','kneeR','ankleR',145],['shoulderL','elbowL','handL',150],['shoulderR','elbowR','handR',150]];
export const BRACES=[['hipL','hipR'],['shoulderL','shoulderR'],['pelvis','chest'],['spine','hipL'],['spine','hipR'],['spine','shoulderL'],['spine','shoulderR'],['hipL','chest'],['hipR','chest'],['pelvis','shoulderL'],['pelvis','shoulderR']];
export const AIM_CHILD={pelvis:'spine',spine:'chest',chest:'head',head:'headTip',shoulderL:'elbowL',elbowL:'handL',shoulderR:'elbowR',elbowR:'handR',hipL:'kneeL',kneeL:'ankleL',ankleL:'toeL',hipR:'kneeR',kneeR:'ankleR',ankleR:'toeR'};
const fraction={pelvis:.18,spine:.12,chest:.20,head:.055,headTip:.025,shoulderL:.025,elbowL:.018,handL:.012,shoulderR:.025,elbowR:.018,handR:.012,hipL:.065,kneeL:.045,ankleL:.025,toeL:.015,hipR:.065,kneeR:.045,ankleR:.025,toeR:.015};
const radius={pelvis:.105,spine:.08,chest:.12,head:.045,headTip:.065,shoulderL:.045,shoulderR:.045,elbowL:.035,elbowR:.035,handL:.035,handR:.035,hipL:.055,hipR:.055,kneeL:.045,kneeR:.045,ankleL:.032,ankleR:.032,toeL:.025,toeR:.025};
export const jointMass=(name,role)=>BODY_MASS[role]*fraction[name]/Object.values(fraction).reduce((a,b)=>a+b,0);
export const jointRadius=(name,role)=>radius[name]*BODY_HEIGHT[role];
export function mapAnatomy(names){
 const byName=new Map(names.map(n=>[n.split('|').at(-1).toLowerCase(),n]));
 const resolve=aliases=>aliases.map(n=>byName.get(n.toLowerCase())).find(Boolean);
 const joints=Object.fromEntries(Object.entries(ANATOMY).map(([k,a])=>[k,resolve(a)]));
 const missing=Object.keys(joints).filter(k=>!joints[k]);
 return {joints,attachments:Object.fromEntries(Object.entries(ATTACHMENTS).map(([k,a])=>[k,resolve(a)])),missing,valid:!missing.length};
}
// Headless/fallback reference only. Loaded rigs supply the actual animated joint
// world positions, so no dependence on these approximate proportions in Babylon.
export function anatomicalPose(actor,role){
 const h=BODY_HEIGHT[role]||1.74,sgn=role==='almar'?-1:1;
 const local={pelvis:[0,.51,0],spine:[0,.61,0],chest:[0,.72,0],head:[0,.86,0],headTip:[0,.95,0]};
 for(const [side,s] of [['L',sgn],['R',-sgn]]){
  Object.assign(local,{['shoulder'+side]:[s*.115,.73,0],['elbow'+side]:[s*.16,.58,.025],['hand'+side]:[s*.17,.44,.05],['hip'+side]:[s*.052,.505,0],['knee'+side]:[s*.058,.28,.012],['ankle'+side]:[s*.06,.06,0],['toe'+side]:[s*.06,.025,.065]});
 }
 const c=Math.cos(actor.yaw||0),s=Math.sin(actor.yaw||0);
 return Object.fromEntries(Object.entries(local).map(([k,[x,y,z]])=>[k,[actor.x+(x*c+z*s)*h,y*h,actor.z+(-x*s+z*c)*h]]));
}
