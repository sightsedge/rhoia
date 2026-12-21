// The gesture clock is real-time; the ragdoll clock remains simulation time.
export const RECOVERY_QTE={preview:.4,window:2,slow:.10,zoom:.65,feedback:.35,release:.50};
export const CORNERS=[[50,10],[90,50],[50,90],[10,50]];
export function recoveryPattern(random=Math.random){
 const a=[0,1,2,3];
 for(let i=3;i>0;i--){const j=Math.min(i,Math.floor(random()*(i+1)));[a[i],a[j]]=[a[j],a[i]];}
 return a;
}
export function newRecovery(body,cinema=null,random=Math.random){
 const burst=body.recoveryBurst||cinema?.bursts?.at(-1),burstAt=burst?burst.start+burst.duration*.40625:null;
 return {body,cinema,burstAt,phase:cinema&&burstAt!==null&&cinema.elapsed<burstAt-RECOVERY_QTE.preview?'waiting':'preview',pattern:recoveryPattern(random),entered:[],preview:0,remaining:RECOVERY_QTE.window,result:null,feedback:0};
}
export function recoveryCorner(q,index){
 if(q.phase!=='input')return null;
 if(q.entered.at(-1)===index)return null;
 if(q.pattern[q.entered.length]!==index)return false;
 q.entered.push(index);return q.entered.length===4?true:null;
}
// Check crossed circles as well as sampled points: quick swipes cannot skip nodes.
export function crossedCorners(a,b,r=9){
 const dx=b[0]-a[0],dy=b[1]-a[1],d=dx*dx+dy*dy;
 return CORNERS.map((p,i)=>{const t=d?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/d)):0;return {i,t,gap:Math.hypot(a[0]+t*dx-p[0],a[1]+t*dy-p[1])};}).filter(x=>x.gap<=r).sort((a,b)=>a.t-b.t).map(x=>x.i);
}
export function advanceRecoveryClock(q,dt,cinema){
 dt=Math.max(0,dt);
 if(q.phase==='waiting'){
  if(!cinema||cinema!==q.cinema||cinema.elapsed>=q.burstAt-RECOVERY_QTE.preview-1e-8)q.phase='preview';
  return null;
 }
 if(q.phase==='preview'){
  q.preview+=dt;
  if(q.preview+1e-8>=RECOVERY_QTE.preview&&(!cinema||cinema!==q.cinema||q.burstAt===null||cinema.elapsed+1e-8>=q.burstAt))q.phase='input';
  return null;
 }
 if(q.phase==='input'){q.remaining=Math.max(0,q.remaining-dt);return q.remaining<=1e-8?false:null;}
 if(q.phase==='result'||q.phase==='landing'){
  q.feedback+=dt;if(q.feedback>=RECOVERY_QTE.feedback)q.phase='landing';
 }
 return null;
}
export function recoveryScale(q,base=1){
 if(!q||q.phase==='waiting')return base;
 if(q.phase==='preview')return Math.min(base,RECOVERY_QTE.slow);
 if(q.phase==='input')return RECOVERY_QTE.slow;
 const p=Math.min(1,q.feedback/RECOVERY_QTE.release),f=p*p*(3-2*p);
 return RECOVERY_QTE.slow+(1-RECOVERY_QTE.slow)*f;
}
