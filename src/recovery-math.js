// The gesture clock is real-time; the ragdoll clock remains simulation time.
export const RECOVERY_QTE={ease:1,preview:1.2,window:2,cornerRadius:14,slow:.05,zoom:.65,feedback:.35,release:.50};
export const CORNERS=[[50,10],[90,50],[50,90],[10,50]];
export function recoveryPattern(random=Math.random){
 const a=[0,1,2,3];
 for(let i=3;i>0;i--){const j=Math.min(i,Math.floor(random()*(i+1)));[a[i],a[j]]=[a[j],a[i]];}
 return a;
}
export function newRecovery(body,cinema=null,random=Math.random){
 const burst=body.recoveryBurst||cinema?.bursts?.at(-1),burstAt=burst?burst.start+burst.duration*.40625:null;
 return {body,cinema,burstAt,phase:'ease',ease:0,pattern:recoveryPattern(random),entered:[],preview:0,remaining:RECOVERY_QTE.window,result:null,feedback:0};
}
export function recoveryCorner(q,index){
 if(q.phase!=='input')return null;
 if(q.entered.at(-1)===index)return null;
 if(q.pattern[q.entered.length]!==index)return false;
 q.entered.push(index);return q.entered.length===4?true:null;
}
// Check crossed circles as well as sampled points: quick swipes cannot skip nodes.
export function crossedCorners(a,b,r=RECOVERY_QTE.cornerRadius){
 const dx=b[0]-a[0],dy=b[1]-a[1],d=dx*dx+dy*dy;
 return CORNERS.map((p,i)=>{const t=d?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/d)):0;return {i,t,gap:Math.hypot(a[0]+t*dx-p[0],a[1]+t*dy-p[1])};}).filter(x=>x.gap<=r).sort((a,b)=>a.t-b.t).map(x=>x.i);
}
export function advanceRecoveryClock(q,dt,cinema){
 dt=Math.max(0,dt);
 // The first second includes the existing contraction and launch. A rare
 // queued burst later than the ease window must erupt before demonstration.
 const beforeBurst=()=>cinema&&cinema===q.cinema&&q.burstAt!==null&&cinema.elapsed+1e-8<q.burstAt;
 if(q.phase==='ease'){
  const used=Math.min(dt,Math.max(0,RECOVERY_QTE.ease-q.ease));
  q.ease+=used;dt-=used;
  if(q.ease+1e-8<RECOVERY_QTE.ease||beforeBurst())return null;
  q.ease=RECOVERY_QTE.ease;q.phase='preview';
 }
 if(q.phase==='preview'){
  const used=Math.min(dt,Math.max(0,RECOVERY_QTE.preview-q.preview));
  q.preview+=used;dt-=used;
  if(q.preview+1e-8<RECOVERY_QTE.preview)return null;
  q.preview=RECOVERY_QTE.preview;q.phase='input';
 }
 if(q.phase==='input'){q.remaining=Math.max(0,q.remaining-dt);return q.remaining<=1e-8?false:null;}
 if(q.phase==='result'||q.phase==='landing'){
  q.feedback+=dt;if(q.feedback>=RECOVERY_QTE.feedback)q.phase='landing';
 }
 return null;
}
export function recoveryScale(q,base=1){
 if(!q)return base;
 if(q.phase==='ease'&&q.cinema&&q.burstAt!==null&&q.cinema.elapsed<q.burstAt)return base;
 if(q.phase==='ease'||q.phase==='preview'||q.phase==='input')return RECOVERY_QTE.slow;
 const p=Math.min(1,q.feedback/RECOVERY_QTE.release),f=p*p*(3-2*p);
 return RECOVERY_QTE.slow+(1-RECOVERY_QTE.slow)*f;
}

// The SVG uses a padded square viewBox so the full corner hit circles are
// touchable, including the portions beyond the decorative diamond.
export const TRACE_VIEW={min:-5,size:110};
export function tracePoint(x,y,rect){
 const size=Math.min(rect.width,rect.height);
 return [TRACE_VIEW.min+(x-rect.left-(rect.width-size)/2)/size*TRACE_VIEW.size,TRACE_VIEW.min+(y-rect.top-(rect.height-size)/2)/size*TRACE_VIEW.size];
}
// Show first node, draw three continuous segments, briefly hold, then fade.
// Return a render-only sample; the input sequence stays empty during preview.
export function demonstration(pattern,elapsed){
 const t=Math.max(0,Math.min(1,elapsed/RECOVERY_QTE.preview));
 const travel=Math.max(0,Math.min(3,(t-.08)/.72*3));
 const count=Math.min(4,1+Math.floor(travel+1e-8)),order=pattern.slice(0,count);
 let tail=null;
 if(count<4){const a=CORNERS[pattern[count-1]],b=CORNERS[pattern[count]],f=travel-(count-1);tail=a.map((v,i)=>v+(b[i]-v)*Math.max(0,f));}
 const opacity=t<=.88?1:Math.max(0,(1-t)/.12);
 return {order,tail,opacity};
}
