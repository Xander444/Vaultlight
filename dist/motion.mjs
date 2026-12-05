import { clamp } from './world.mjs';

export const LEG_SEGMENT=.275;
export const HIP_HEIGHT=.58;

function legPose(phase,weight,bob) {
  const planted=phase<.55;
  const swing=planted?0:Math.sin(Math.PI*(phase-.55)/.45);
  const forward=weight*(planted?.235-.47*phase/.55:-.235+.47*(phase-.55)/.45);
  const down=HIP_HEIGHT-.086+bob-.14*weight*swing;
  const knee=2*Math.acos(clamp(Math.hypot(forward,down)/(2*LEG_SEGMENT),0,1));
  const hip=-Math.atan2(forward,down)-knee/2;
  return {hip,knee,boot:-hip-knee-.26*weight*swing};
}

export function advanceMotion(walk,distance,dt,lowMotion=false,stride=.91) {
  const speed=dt>0?distance/dt:0;
  walk.phase=(walk.phase+distance/stride)%1;
  walk.weight+=(clamp(speed/2.6,0,1)-walk.weight)*(1-Math.exp(-dt*15));
  const weight=walk.weight*(lowMotion?.64:1);
  const wave=walk.phase*Math.PI*2;
  return {wave,weight,swing:Math.sin(wave)*weight,lean:Math.min(speed/3.75,1)*weight};
}

export function advanceWalk(walk,distance,dt,lowMotion=false) {
  const motion=advanceMotion(walk,distance,dt,lowMotion);
  const {weight,wave}=motion;
  const bob=-.035*weight*Math.abs(Math.sin(wave));
  return {
    ...motion,bob,
    left:legPose(walk.phase,weight,bob), right:legPose((walk.phase+.5)%1,weight,bob)
  };
}
