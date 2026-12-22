import {CAMERA_PITCH} from './control-math.js';
export function panOffset(dx,dy,height,halfHeight,max=6.5){
 const scale=2*halfHeight/Math.max(1,height),q=Math.SQRT1_2,vertical=dy*scale/Math.sin(CAMERA_PITCH),horizontal=dx*scale;
 let x=-(horizontal+vertical)*q,z=-(-horizontal+vertical)*q;
 const limit=Math.max(1,Math.hypot(x,z)/max);return {x:x/limit,z:z/limit};
}

export function easeToward(current,target,dt,speed=12){return target+(current-target)*Math.exp(-Math.max(0,dt)*speed);}

export function projectPoint(matrix,x,y,z,w,h){
 const m=matrix,xx=m[0]*x+m[4]*y+m[8]*z+m[12],yy=m[1]*x+m[5]*y+m[9]*z+m[13],ww=m[3]*x+m[7]*y+m[11]*z+m[15];
 return ww>1e-6?[(1+xx/ww)*w/2,(1-yy/ww)*h/2]:null;
}

export function textAnchor(entry){return entry.target?{x:entry.target.x,z:entry.target.z}:{x:entry.x,z:entry.z};}

export function swingAngle(t,windup,duration,sign=1){
 const p=t<=windup?Math.max(0,t/Math.max(.001,windup)):Math.min(1,(t-windup)/Math.max(.001,duration-windup));
 return sign*(t<=windup?-.55-1.05*p:1.35*(1-p)-.12*p);
}
