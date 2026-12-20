// Provisional values. Skill behavior and tuning are intentionally separate from UI.
const rad=d=>d*Math.PI/180;
export const SKILLS={
 attack:{label:'Attack',shape:'cone',range:1.85,angle:rad(110),strain:0,cd:.38,windup:.12,duration:.34,damage:18,color:'#f4e5c3'},
 beat:{label:'Inside Beat',shape:'cone',range:2.05,angle:rad(85),strain:0,cd:4,windup:.10,duration:.34,damage:12,stagger:1.1,color:'#b7d9dc'},
 edge:{label:'Solid Edge',shape:'line',range:4.1,width:1.12,lunge:1.1,strain:12,cd:5,windup:.18,duration:.46,damage:38,stagger:.28,color:'#efbd6d'},
 arc:{label:'Fracture Arc',shape:'cone',range:4.2,angle:rad(150),strain:28,cd:8,windup:.30,duration:.65,damage:46,stagger:.4,color:'#ffc77b'},
 dodge:{label:'Dodge',shape:'line',range:2.5,width:.7,strain:0,cd:2.5,windup:0,duration:.25,damage:0,color:'#b2d4d1'},
 focus:{label:'Refocus',shape:'self',range:0,strain:0,cd:0,windup:1,duration:1,damage:0,color:'#a8dbb9'}
};
export const AIMABLE=['beat','edge','arc','dodge'];
