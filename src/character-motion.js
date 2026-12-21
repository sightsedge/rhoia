// Presentation calibration from the shipped GLB/glTF skeletons. Each stride is
// the measured integrated travel of the lower supporting toe over one cycle,
// in native model units. Curves are normalized cumulative travel sampled at
// 1/16 cycle, regularized 30% toward uniform to avoid stops in airborne phases.
// KayKit's anatomical left is +X; gameplay labels +X "right".
const profile=(stride,reverse,curve)=>({stride,reverse,curve});
const ALMAR={
 Walking_A:profile(1.140,true,[0,.019,.079,.149,.22,.29,.361,.431,.5,.519,.579,.649,.72,.79,.861,.931,1]),
 Running_A:profile(1.986,true,[0,.026,.091,.159,.229,.299,.37,.437,.5,.526,.591,.659,.729,.799,.87,.937,1]),
 Walking_Backwards:profile(.925,true,[0,.07,.142,.214,.286,.357,.428,.481,.5,.57,.642,.714,.786,.857,.928,.981,1]),
 Running_Strafe_Left:profile(.601,false,[0,.087,.175,.262,.346,.365,.383,.413,.499,.587,.675,.762,.846,.865,.884,.914,1]),
 Running_Strafe_Right:profile(.601,false,[0,.088,.176,.263,.347,.366,.385,.414,.501,.588,.676,.763,.847,.866,.885,.915,1])
};
const KAYKIT={
 Walking_A:profile(.932,false,[0,.055,.165,.238,.289,.343,.397,.454,.495,.562,.672,.746,.796,.846,.905,.973,1]),
 Running_A:profile(1.447,false,[0,.054,.15,.27,.398,.444,.462,.481,.5,.554,.65,.77,.898,.944,.962,.981,1]),
 Walking_Backwards:profile(.930,false,[0,.025,.096,.155,.205,.254,.328,.438,.506,.546,.603,.657,.711,.762,.835,.945,1]),
 Running_Strafe_Left:profile(1.249,false,[0,.056,.153,.273,.401,.447,.466,.485,.503,.557,.652,.77,.897,.944,.963,.981,1]),
 Running_Strafe_Right:profile(1.251,false,[0,.054,.149,.266,.394,.44,.459,.478,.497,.552,.649,.769,.897,.944,.962,.981,1])
};
// Bounds measured on original head geometry (helmet included when enabled).
// The head bone remains at its existing neck pivot. Rescale the body to
// preserve the approved overall height after correcting the head size.
const HEAD={
 Almar:{pivot:1.51,bottom:1.493,top:1.74,ratio:7.5},
 Knight:{pivot:1.2414254,bottom:1.2158912,top:2.3145080,helmetBottom:1.110672,helmetTop:2.4665522,ratio:7.25},
 Barbarian:{pivot:1.2414254,bottom:1.1345035,top:2.1863170,helmetBottom:1.1345035,helmetTop:2.3977743,ratio:7.25},
 Rogue_Hooded:{pivot:1.2414254,bottom:1.1993945,top:2.2512405,ratio:7.25}
};
export function headProportion(model,spec,style){
 const h=HEAD[model],base=style.height/spec.height;
 if(!h)return {headScale:1,bodyScale:base,ratio:null};
 const bottom=style.helmet?(h.helmetBottom??h.bottom):h.bottom,top=style.helmet?(h.helmetTop??h.top):h.top;
 const headHeight=top-bottom,bodyHeight=h.pivot-spec.minY,above=top-h.pivot;
 const headScale=Math.min(1,bodyHeight/(h.ratio*headHeight-above));
 const height=bodyHeight+above*headScale;
 return {headScale,bodyScale:style.height/height,ratio:height/(headHeight*headScale)};
}
export function assetClip(model,clip){
 if(model==='Almar')return clip;
 if(clip==='Running_Strafe_Left'||clip==='Dodge_Left')return clip.replace('Left','Right');
 if(clip==='Running_Strafe_Right'||clip==='Dodge_Right')return clip.replace('Right','Left');
 return clip;
}
export function gaitProfile(model,clip){return (model==='Almar'?ALMAR:KAYKIT)[clip]||null;}
const wrap=n=>((n%1)+1)%1;
export function gaitFrame(profile,cycle){
 if(!profile)return wrap(cycle);
 const f=wrap(cycle),c=profile.curve;
 let i=1;while(i<c.length-1&&c[i]<f)i++;
 const p=((i-1)+(f-c[i-1])/Math.max(1e-8,c[i]-c[i-1]))/(c.length-1);
 return profile.reverse?1-p:p;
}
// The clock advances only on accumulated actual movement, never wall time.
// Carry phase across gait changes and ignore encounter resets or teleports.
export function stepGait(previous,distance,profile,scale,active=true){
 distance=Number.isFinite(distance)?distance:0;
 const delta=previous?distance-previous.distance:0;
 const moved=delta>=0&&delta<=.5?delta:0;
 const cycle=wrap((previous?.cycle||0)+(active&&profile?moved/Math.max(.05,profile.stride*scale):0));
 return {distance,cycle,progress:gaitFrame(profile,cycle)};
}
export function selectGait(speed,forward,lateral,previous=''){
 if(speed<.08)return 'Idle';
 const side=previous.startsWith('Running_Strafe');
 if(forward<-(previous==='Walking_Backwards'?.38:.55))return 'Walking_Backwards';
 if(Math.abs(lateral)>(side?.52:.68))return lateral>0?'Running_Strafe_Right':'Running_Strafe_Left';
 return speed>(previous==='Running_A'?1.9:2.3)?'Running_A':'Walking_A';
}
export function dodgeClip(yaw,dir){
 if(!dir)return 'Dodge_Forward';
 const forward=Math.sin(yaw)*dir.x+Math.cos(yaw)*dir.z,lateral=Math.cos(yaw)*dir.x-Math.sin(yaw)*dir.z;
 return Math.abs(lateral)>Math.abs(forward)?(lateral>0?'Dodge_Right':'Dodge_Left'):(forward<0?'Dodge_Backward':'Dodge_Forward');
}
export function blendSpan(state){
 if(state.loop)return state.idle?.16:.18;
 if(state.windup!==undefined)return Math.max(0,Math.min(.10,state.windup*.45,state.windup-(state.t||0)));
 if(state.oneShot)return .065;
 return .055;
}
export function strikeEase(u,recovering=false){
 u=Math.max(0,Math.min(1,u));return recovering?1-Math.pow(1-u,1.35):Math.pow(u,1.15);
}
