/**
 * Almar  •  Collapse playback for the Babylon glTF import (one character).
 *
 * const player = bindAlmarCollapse(result.animationGroups)
 * // Stop other writers on this skeleton while this layer owns the pose.
 * // Call after simulation, before optional bindAlmarMotion(...).update().
 * const state = player.update(dt, {
 *   collapsed: combat.v.collapsed, speed: Math.hypot(actor.vx, actor.vz),
 *   distance: metresMovedThisTick, moving: hasMoveInput,
 *   held: combat.action?.id === 'focus' ? combat.action.held ?? 0 : null
 * })
 * // On state.finished, hand state.phase (0..1) to Walk or Run.
 * // Call reset() when switching actors, on death, or after a ragdoll.
 *
 * dt and held are simulation seconds. Supply actual horizontal distance when
 * available. The fallback integrates speed in metres per second. The caller
 * owns movement, steering, hit reactions and whether the channel succeeds.
 * Input moving is optional. It controls the half-second grace period from
 * joystick release. A blocked actor settles instead of walking in place.
 * Use reset({kneeling:true}) if entering from a pre-existing kneeling pose.
 * Binding does not start or stop any AnimationGroup.
 */
export const collapseTiming = Object.freeze({
  stride:1.26, rightContact:.55, refocus:2, grace:.5, cancel:.24, rise:.6
})
const clamp=x=>Math.min(1,Math.max(0,x))
const ease=x=>{x=clamp(x);return x*x*(3-2*x)}
const wrap=x=>x-Math.floor(x)
const gait='Collapse_Walk', layer='Collapse_Walk_Refocus', stand='Collapse_Stand_Idle'
const rise='Collapse_Move_Start', stop='Collapse_Move_Stop', kneel='Collapse_Hold'
const down='Strain_Collapse', kneelFocus='Refocus_Collapse'
const length={[gait]:40,[layer]:60,[stand]:64,[rise]:18,[stop]:34,[kneel]:64,
  [down]:35,[kneelFocus]:60,Walk:34,Run:20,Idle:148,Idle_Strain_IV:64,Refocus:30}
const leaf=s=>String(s).split('|').pop()
const upper=name=>/^(Spine[12]?|Neck|Head|(?:Left|Right)(?:Shoulder|Arm|ForeArm|Hand.*)|SM_(?:Scarf|Brow|Temple|Knot|Nape)_.*)$/.test(leaf(name).split(':').pop())
function normalize(q,i) {
  const d=1/Math.hypot(q[i],q[i+1],q[i+2],q[i+3])
  for(let j=i;j<i+4;j++)q[j]*=d
}
function product(q,i,a,j,b,k,inverse=false) {
  const s=inverse?-1:1, x=a[j]*s,y=a[j+1]*s,z=a[j+2]*s,w=a[j+3]
  const u=b[k],v=b[k+1],l=b[k+2],m=b[k+3]
  q[i]=w*u+x*m+y*l-z*v
  q[i+1]=w*v-x*l+y*m+z*u
  q[i+2]=w*l+x*v-y*u+z*m
  q[i+3]=w*m-x*u-y*v-z*l
}
function mix(out,i,a,j,b,k,t) {
  const rot=i!==0
  let sign=1
  if(rot&&a[j]*b[k]+a[j+1]*b[k+1]+a[j+2]*b[k+2]+a[j+3]*b[k+3]<0)sign=-1
  for(let p=0;p<4;p++)out[i+p]=a[j+p]*(1-t)+b[k+p]*(sign*t)
  if(rot)normalize(out,i)
}
function blend(out,a,b,t) {
  for(let i=0;i<out.length;i+=4)mix(out,i,a,i,b,i,t)
}
// Boot support samples, in the three influencing joints' local coordinates.
// Each group of four stores weight times rest position followed by weight.
const bootSamples={"Left":{"pivots":[[0.1223437,-0.0469734,-0.0101691],
  [0.0,0.4491076,0.0],
  [-0.0,0.3749394,-0.0],
  [-0.0,0.1840203,-0.0]],"points":[[0.0,0.0,-0.0,0,0.0182307,0.0375122,-0.1474741,1.0,-0.0,-0.0,-0.0,0],
  [-0.0,0.0,-0.0,0,-0.0053085,0.0448073,-0.1437205,1.0,-0.0,-0.0,-0.0,0],
  [0.0,0.0,-0.0,0,0.0385812,0.0439167,-0.1393268,1.0,0.0,-0.0,-0.0,0],
  [-0.0,0.0,0.0,0,0.0,0.0,0.0,0,0.0118041,0.0502631,0.0478376,1.0],
  [-0.0,0.0,0.0,0,-0.0303544,0.0929681,-0.10352,1.0,-0.0,-0.0,-0.0,0],
  [0.0,0.0,0.0,0,0.0404044,0.1104309,-0.0794989,1.0,0.0,-0.0,-0.0,0],
  [-0.0,0.0,-0.0,0,-0.0204896,0.0645132,-0.1278553,1.0,-0.0,-0.0,-0.0,0],
  [-0.0,0.0,0.0,0,-0.0294776,0.1022109,-0.0951326,1.0,-0.0,-0.0,-0.0,0],
  [-0.0,0.0,0.0,0,-0.0011288,0.0053145,7.24e-05,0.0253685,-0.0425676,0.0248253,0.0087399,0.9746315],
  [0.0,0.0,0.0,0,0.0228417,0.0749357,-0.0055461,0.4142237,0.0309102,-0.0018242,-0.0122259,0.5857763],
  [0.0,0.0,-0.0,0,0.0523807,0.0663961,-0.1175476,1.0,0.0,-0.0,-0.0,0],
  [0.0,0.0,0.0,0,0.0479053,0.0949155,-0.092517,1.0,0.0,-0.0,-0.0,0],
  [0.0,0.0,0.0,0,0.0,0.0,0.0,0,0.0512684,0.0203882,0.0048706,1.0],
  [0.0,0.0,0.0,0,0.0,0.0,0.0,0,0.0382286,0.0380822,0.0304647,1.0]]},"Right":{"pivots":[[-0.1223438,-0.0469735,-0.0101684],
  [-0.0,0.4491078,0.0],
  [0.0,0.3749394,-0.0],
  [-0.0,0.1840205,0.0]],"points":[[0.0,0.0,-0.0,0,0.0053085,0.044807,-0.1437204,1.0,0.0,-0.0,-0.0,0],
  [0.0,0.0,0.0,0,0.0294776,0.1022107,-0.0951325,1.0,0.0,-0.0,-0.0,0],
  [-0.0,0.0,-0.0,0,-0.0521302,0.0637552,-0.1199438,1.0,-0.0,-0.0,-0.0,0],
  [0.0,0.0,0.0,0,0.0303544,0.0929679,-0.10352,1.0,0.0,-0.0,-0.0,0],
  [-0.0,0.0,-0.0,0,-0.0385812,0.0439164,-0.1393268,1.0,-0.0,-0.0,-0.0,0],
  [-0.0,0.0,0.0,0,-0.0479053,0.0949153,-0.092517,1.0,-0.0,-0.0,-0.0,0],
  [-0.0,0.0,-0.0,0,-0.0182306,0.0375119,-0.147474,1.0,0.0,-0.0,-0.0,0],
  [-0.0,0.0,0.0,0,-0.0404043,0.1104307,-0.0794988,1.0,-0.0,-0.0,-0.0,0],
  [0.0,0.0,0.0,0,-0.0,0.0,0.0,0,-0.0117528,0.0502629,0.0478504,1.0],
  [0.0,0.0,0.0,0,0.0004864,0.0020427,4.37e-05,0.009628,0.0489503,0.0278743,0.0113039,0.990372],
  [-0.0,0.0,0.0,0,-0.0,0.0,0.0,0,-0.0387722,0.0407227,0.0328452,1.0],
  [-0.0,0.0,0.0,0,-0.0228417,0.0749355,-0.005546,0.4142227,-0.0309234,-0.0018243,-0.0121926,0.5857772]]}}
function groundConstraint(slots){
  const off=name=>slots.find(s=>s.rot&&s.name.split(':').pop()===name).off
  const hips=off('Hips')
  const legs=Object.entries(bootSamples).map(([side,foot])=>({
    ...foot, bones:['UpLeg','Leg','Foot','ToeBase'].map(k=>off(side+k))
  }))
  const factors=new Float64Array(12)
  // Dot the skinned support points into world up. This keeps subframe blends
  // from pushing the boot through the actor's local plane. No root travel.
  return pose=>{
    let floor=Infinity
    for(const leg of legs){
      let x=0,y=1,z=0,h=pose[1]
      for(let i=-1;i<4;i++){
        if(i>=0){
          const d=leg.pivots[i]
          h+=x*d[0]+y*d[1]+z*d[2]
        }
        const j=i===-1?hips:leg.bones[i]
        const a=-pose[j],b=-pose[j+1],c=-pose[j+2],w=pose[j+3]
        const u=2*(b*z-c*y),v=2*(c*x-a*z),t=2*(a*y-b*x)
        x+=w*u+b*t-c*v;y+=w*v+c*u-a*t;z+=w*t+a*v-b*u
        if(i>0){
          const k=(i-1)*4
          factors[k]=x;factors[k+1]=y;factors[k+2]=z;factors[k+3]=h
        }
      }
      for(const point of leg.points){
        let d=0
        for(let k=0;k<12;k++)d+=factors[k]*point[k]
        floor=Math.min(floor,d)
      }
    }
    if(floor<.0005)pose[1]+=.0005-floor
  }
}
// The game can reuse the same 82-channel sample bank for normal movement and actions.
export function createAlmarSampler(groups,all=false){
  const frames={...length}
  const slots=[],byName=new Map(),clips=new Map()
  for(const g of groups){
    const id=leaf(g.name)
    if(!Object.hasOwn(frames,id)){
      if(!all)continue
      const fps=g.targetedAnimations[0].animation.framePerSecond
      frames[id]=Math.round((g.to-g.from)*30/fps)
    }
    if(clips.has(id))throw Error('Provide the groups for only one Almar instance')
    const list=[]
    for(const {target,animation:a} of g.targetedAnimations){
      const name=leaf(target.name),rot=a.targetProperty==='rotationQuaternion'
      if(!rot&&!(a.targetProperty==='position'&&name.split(':').pop()==='Hips'))continue
      const key=rot?name:'@position'
      if(!byName.has(key)){
        const slot={name,target,rot,upper:rot&&upper(name)}
        byName.set(key,slot);slots.push(slot)
      }
      const slot=byName.get(key)
      if(slot.target!==target)throw Error('Inconsistent targets for '+name)
      list.push({slot,a})
    }
    clips.set(id,list)
  }
  const root=byName.get('@position')
  if(!root||slots.length!==82)throw Error('Expected the 81-joint Almar rig and a hip position track')
  slots.splice(slots.indexOf(root),1);slots.unshift(root)
  slots.forEach((slot,i)=>slot.off=i*4)
  const size=slots.length*4,bank={},mask=slots.filter(s=>s.upper).map(s=>s.off)
  // Resample once at the authored rate. Babylon can import at a different FPS.
  for(const id of Object.keys(frames)){
    const channels=clips.get(id)
    if(!channels||channels.length!==slots.length)throw Error('Missing Almar channels in '+id)
    const buf=bank[id]=new Float32Array((frames[id]+1)*size)
    for(const {slot,a} of channels){
      const keys=a.getKeys(),fps=a.framePerSecond
      if(!keys.length||!(fps>0))throw Error('Invalid '+slot.name+' keys in '+id)
      let j=0
      for(let f=0;f<=frames[id];f++){
        const pos=f*fps/30+keys[0].frame
        while(j<keys.length-2&&keys[j+1].frame<=pos)j++
        const l=keys[j],r=keys[j+1]||l, t=clamp((pos-l.frame)/(r.frame-l.frame||1))
        const u=l.value,v=r.value,off=f*size+slot.off
        const sign=slot.rot&&u.x*v.x+u.y*v.y+u.z*v.z+u.w*v.w<0?-1:1
        buf[off]=u.x*(1-t)+v.x*t*sign;buf[off+1]=u.y*(1-t)+v.y*t*sign
        buf[off+2]=u.z*(1-t)+v.z*t*sign
        if(slot.rot){buf[off+3]=u.w*(1-t)+v.w*t*sign;normalize(buf,off)}
      }
    }
  }
  // Strip the reference stride out of the preview clip. Only local upper-body
  // offsets remain. A change of speed or channel time cannot move the feet.
  const delta=new Float32Array(bank[layer].length)
  for(let f=0;f<=60;f++)for(const i of mask)
    product(delta,f*size+i,bank[gait],(f%40)*size+i,bank[layer],f*size+i,true)
  const tmp=new Float32Array(8)
  function apply(out,frame,weight){
    const a=Math.floor(frame),b=Math.min(60,a+1),t=frame-a
    for(const i of mask){
      mix(tmp,4,delta,a*size+i,delta,b*size+i,t)
      product(tmp,0,out,i,tmp,4)
      mix(out,i,out,i,tmp,0,weight)
    }
  }
  function sample(out,name,f){
    const buf=bank[name],v=Math.max(0,Math.min(frames[name],f)),a=Math.floor(v)
    const b=Math.min(a+1,frames[name])
    for(let i=0;i<size;i+=4)mix(out,i,buf,size*a+i,buf,size*b+i,v-a)
  }
  const ground=groundConstraint(slots)
  function write(pose){
    ground(pose)
    for(const {rot,off:i,target:t} of slots){
      if(rot)t.rotationQuaternion.copyFromFloats(pose[i],pose[i+1],pose[i+2],pose[i+3])
      else t.position.copyFromFloats(pose[0],pose[1],pose[2])
    }
  }
  const leftArm=slots.filter(s=>s.rot&&/^Left(Shoulder|Arm|ForeArm|Hand.*)$/.test(s.name.split(':').pop())).map(s=>s.off)
  function blendMask(out,pose,offsets,amount=1){
    for(const i of offsets)mix(out,i,out,i,pose,i,amount)
  }
  const offsets=Object.fromEntries(slots.filter(s=>s.rot).map(s=>[s.name.split(':').pop(),s.off]))
  return {sample,apply,write,mask,leftArm,offsets,layer:blendMask,blend,frames,buffer:()=>new Float32Array(size)}
}
export function bindAlmarCollapse(groups,sampler=createAlmarSampler(groups),output=null){
  const {sample,apply,mask,buffer}=sampler
  // Defer the scene write until the transition from a previous action is blended.
  const write=output ? pose=>output.set(pose) : sampler.write
  const base=buffer(),aux=buffer(),result=buffer(),source=buffer(),prev=buffer()
  const info={active:false,finished:false,mode:'off',phase:0,weight:0,frame:0}
  let mode,age,phase,fade,fadeTime,quiet,clock,weight,heldLast,returnAge,priorFocus
  let stopPhase,endingOnKnee,active,havePose
  function reset({kneeling=false,walking=false,phase:initial=0}={}){
    mode=walking?'walk':kneeling?'kneel':'entry';phase=wrap(initial);age=0
    active=walking||kneeling;havePose=false;fade=0;fadeTime=0
    quiet=0;weight=0;clock=0;heldLast=null;priorFocus=false;returnAge=0
    stopPhase=0;endingOnKnee=false
    Object.assign(info,{active,finished:false,mode,phase,weight:0,frame:0})
  }
  reset()
  function change(to,duration=0,time=0,snapshot=base){
    if(havePose&&duration>0)source.set(snapshot)
    fadeTime=fade=havePose?duration:0
    mode=to;age=time
  }
  function update(dt,input={}){
    if(!Number.isFinite(dt)||dt<0)throw RangeError('Expected simulation seconds')
    const speed=Math.max(0,input.speed??0),travel=Math.max(0,input.distance??speed*dt)
    const moving=input.moving??(speed>(mode==='walk'?.04:.09))
    const held=input.held==null?null:Math.max(0,Math.min(2,input.held))
    const focusing=held!==null,collapsed=input.collapsed??true
    info.finished=false
    if(!active&&!collapsed){info.active=false;return info}
    if(!active){
      reset({walking:moving||speed>.08,phase:input.phase??0})
      active=true
      if(!moving&&focusing)mode='kneel'
      if(mode==='walk'){
        sample(base,speed>1.75?'Run':'Walk',phase*(speed>1.75?20:34))
        havePose=true;change('walk',.23)
      }
    }
    if(!collapsed&&mode!=='return'){
      endingOnKnee=mode==='kneelFocus'||mode==='kneel'||mode==='sink'
      if(havePose)prev.set(result)
      mode='return';age=0;returnAge=0;fade=0
      // Match left and right contacts of the asymmetric loop to the ordinary gait.
      phase=phase<=.55?phase*.5/.55:.5+(phase-.55)*.5/.45
    }
    if(mode==='return'){
      returnAge+=dt
      const run=ease((speed-1.35)/.95)
      phase=wrap(phase+travel/(1.36+.44*run))
      sample(aux,'Walk',phase*34);sample(result,'Run',phase*20);blend(result,aux,result,run)
      const standWeight=1-ease((speed-.025)/.57)
      if(standWeight>0){
        sample(aux,'Idle_Strain_IV',(returnAge*30)%64);blend(result,result,aux,standWeight)
      }
      const t=ease(returnAge/(endingOnKnee?.26:.23))
      if(!endingOnKnee&&speed>.13){
        const g=phase<.5?phase*1.1:.55+(phase-.5)*.9
        sample(base,gait,g*40)
        for(const i of mask)base.set(prev.subarray(i,i+4),i)
        blend(result,base,result,t)
      }else blend(result,prev,result,t)
      write(result)
      if(t>=1){active=false;info.finished=true}
      Object.assign(info,{mode,phase,active,frame:60,weight:1-t})
      return info
    }
    age+=dt
    const began=focusing&&(!priorFocus||held<heldLast-.01)
    const interrupted=!focusing&&priorFocus
    if(moving||focusing)quiet=0
    else quiet+=dt
    if(moving){
      if(mode==='entry'||mode==='kneel'||mode==='kneelFocus'||mode==='sink'){
        const progress=mode==='kneel'?0:mode==='entry'?1-ease((age*30-7)/13):
          mode==='sink'?1-ease((age*30-2)/14):ease(((heldLast??0)*30-22)/23)
        if(progress>.94)change('walk',.16)
        else change('rise',mode==='kneel'?.085:.17,progress*.6,mode==='kneelFocus'?prev:base)
      }else if(mode==='brake'||mode==='stand'){
        change('walk',.14)
      }
    }else if(mode==='rise'||mode==='walk'){
      stopPhase=phase
      if(mode==='rise'&&age<.39)change('stand',.32)
      else change('brake',.12)
    }
    if(focusing&&!moving&&(mode==='kneel'||mode==='entry')){
      change('kneelFocus',mode==='kneel'?.1:.22)
    }
    if(interrupted&&mode==='kneelFocus'){
      if(heldLast<.86)change('kneel',.24,0,prev)
      else if(heldLast<1.42)change('sink',.22,(1-ease((heldLast-.86)/.56))*.51,prev)
      else change('stand',.22,0,prev)
    }
    if(mode==='entry'&&age>=35/30)change('kneel',0,age-35/30)
    if(mode==='rise'&&age>=.6){
      phase=.55
      change('walk',0,Math.max(0,age-.6))
    }
    if(mode==='brake'&&age>=.3)change('stand',0,age-.3)
    if(mode==='stand'&&quiet>=.5)change('sink',.075,quiet-.5)
    if(mode==='sink'&&age>=19/30)change('kneel',0,age-19/30)
    switch(mode){
      case 'entry':sample(base,down,30*age);break
      case 'kneel':sample(base,kneel,(30*age)%64);break
      case 'kneelFocus':sample(base,kneelFocus,(held??0)*30);break
      case 'rise':sample(base,rise,age*30);break
      case 'walk':
        if(age>1e-7)phase=wrap(phase+travel/1.26)
        sample(base,gait,phase*40);break
      case 'brake':{
        phase=wrap(phase+travel/1.26)
        if(Math.min(stopPhase,1-stopPhase)<.091)sample(base,stop,age*30)
        else{
          sample(base,gait,phase*40);sample(aux,stand,0)
          blend(base,base,aux,ease(age/.3))
        }
        break
      }
      case 'stand':
        sample(base,stand,(age*30)%64);break
      case 'sink':sample(base,stop,15+age*30);break
    }
    if(fade>0){fade=Math.max(0,fade-dt);blend(base,source,base,ease(1-fade/fadeTime))}
    result.set(base)
    if(mode==='kneelFocus'||mode==='kneel'||mode==='entry'||mode==='sink'){
      clock=0;weight=0
    }else if(focusing){
      if(began&&weight>0){source.set(prev);fade=fadeTime=.12}
      clock=held*30
      weight=Math.min(1,weight+dt/.16)
    }else weight=Math.max(0,weight-dt/collapseTiming.cancel)
    const gain=ease(weight)*(mode==='rise'?ease((age-.25)/.32):1)
    if(gain>0)apply(result,clock,gain)
    write(result);prev.set(result)
    havePose=true;priorFocus=focusing;heldLast=held
    Object.assign(info,{active,mode,phase,frame:focusing?held*30:clock,weight:gain})
    return info
  }
  return {reset,update}
}
