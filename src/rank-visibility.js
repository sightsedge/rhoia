// Combat and camera input run at full rate. Only presentation of distant
// soldiers can be skipped, and only between actions.
export const RANK_RENDER={distance:6.5,interval:1/24,bodyRadius:2.35,poleRadius:3.8};

export function rankView({eye,target,fov,aspect}){
 const dx=target[0]-eye[0],dy=target[1]-eye[1],dz=target[2]-eye[2];
 const length=Math.hypot(dx,dy,dz),flat=Math.hypot(dx,dz);
 const fx=dx/length,fy=dy/length,fz=dz/length;
 const sx=flat?dz/flat:1,sz=flat?-dx/flat:0;
 const ux=sz*fy,uy=sx*fz-sz*fx,uz=-sx*fy;
 const vertical=Math.tan(fov/2),horizontal=vertical*aspect;
 const padX=Math.hypot(1,horizontal),padY=Math.hypot(1,vertical);
 return {
  distant(actor){
   return (actor.x-target[0])**2+(actor.z-target[2])**2>RANK_RENDER.distance**2;
  },
  visible(actor){
   // Conservative spheres include the blade tip or the 4.5 m standard.
   // Released equipment and falling bodies no longer share an origin.
   if(actor.physics||actor.hp<=0)return true;
   const banner=actor.attachments?.some(a=>a.kind==='standard');
   const pole=banner||actor.visual==='pikeman'||actor.visual==='halberdier';
   const radius=pole?RANK_RENDER.poleRadius:RANK_RENDER.bodyRadius;
   const x=actor.x-eye[0],y=(banner?2.25:1)-eye[1],z=actor.z-eye[2];
   const depth=x*fx+y*fy+z*fz;
   return depth>=-radius&&Math.abs(x*sx+z*sz)<=depth*horizontal+radius*padX&&
    Math.abs(x*ux+y*uy+z*uz)<=depth*vertical+radius*padY;
  }
 };
}
