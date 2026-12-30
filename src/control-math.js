export const JOYSTICK_DEAD_ZONE=.15;
export const MOVEMENT_EPSILON=.015;
export function joystickVector(dx,dy,radius,dead=JOYSTICK_DEAD_ZONE){const n=Math.hypot(dx,dy);if(!Number.isFinite(n)||radius<=0||n<=radius*dead)return {x:0,y:0};const mag=Math.min(1,(n/radius-dead)/(1-dead));return {x:dx/n*mag,y:dy/n*mag};}

export const CAMERA_PITCH=50*Math.PI/180, CAMERA_DISTANCE_SCALE=.80;
export function cameraFrame(cam,aspect){
  const survey=cam.survey||0;
  const normal=CAMERA_DISTANCE_SCALE*Math.max(5.8,7.7/Math.max(aspect,.6))*Math.max(.6,Math.min(1.25,cam.zoom??1));
  const halfHeight=normal+(Math.max(14.3,22/aspect)-normal)*survey;
  const fov=34*Math.PI/180,pitch=CAMERA_PITCH+survey*Math.PI/12;
  const distance=halfHeight/Math.tan(fov/2),horizontal=Math.cos(pitch)*distance;
  const yaw=(1+survey)*Math.PI/4,x=cam.x*(1-survey),z=cam.z*(1-survey);
  const target=[x,.6,z],eye=[x+horizontal*Math.sin(yaw),.6+Math.sin(pitch)*distance,z+horizontal*Math.cos(yaw)];
  return {eye,target,fov,halfHeight,aspect};
}

export function perspectiveMatrix(fov,aspect,n=.1,f=100){
  const q=1/Math.tan(fov/2);
  return new Float32Array([q/aspect,0,0,0,0,q,0,0,0,0,(f+n)/(n-f),-1,0,0,2*f*n/(n-f),0]);
}

// Input ownership survives cinematics; simulation locks decide whether it acts.
export function movementTrackingAllowed(mode){return mode==='play'||mode==='reflex'||mode==='recovery';}
