import {ZONE_SPAN_METERS} from './altitude.ts';

export const WALL_BOOST_METERS=4*ZONE_SPAN_METERS;
export const WALL_RECOVERY_METERS=8*ZONE_SPAN_METERS;
export const WALL_BOOST_SPEED=1250;
export const WALL_BOOST_FRAMES=8; // contact frame plus the next seven fixed steps
export type WallSide='left'|'right';
export type WallBoostInput = {
  frame:number;
  peak:number;
  held:boolean;
  airborne:boolean;
  contact?:WallSide;
  descending?:boolean;
};

export function wallBoostVelocity(vy:number) {
  // Roughly twice a regular full-hold rise from the wall contact itself.
  // Never brake an already stronger special-platform launch.
  return Math.max(vy,WALL_BOOST_SPEED);
}

/** One-use airborne input window opened by a real wall reflection. */
export class WallBoost {
  private priorHeld=false;
  private spent=false;
  private recoverySpent=false;
  private recent?:{side:WallSide;until:number;recovery?:true};

  reset(held:boolean){
    this.priorHeld=held;
    this.spent=false;
    this.recoverySpent=false;
    this.recent=undefined;
  }

  spend() {
    this.spent=true;
    this.recent=undefined;
  }

  update(input:WallBoostInput):{armed?:WallSide;launch?:WallSide;recovery?:true}{
    const fresh=input.held&&!this.priorHeld;
    this.priorHeld=input.held;
    if(!input.airborne){
      this.reset(input.held);
      return {};
    }
    if(input.peak<WALL_BOOST_METERS*10)return {};
    const recoveryReady=input.descending&&input.peak>=WALL_RECOVERY_METERS*10&&!this.recoverySpent;
    if(this.spent&&!recoveryReady){this.recent=undefined;return {};}
    if(this.recent?.recovery&&!input.descending)this.recent=undefined;
    if(this.recent&&input.frame>=this.recent.until)this.recent=undefined;
    if(input.contact)this.recent={side:input.contact,until:input.frame+WALL_BOOST_FRAMES,
      ...(recoveryReady?{recovery:true as const}:{})};
    if(fresh&&this.recent){
      const {side,recovery}=this.recent;
      if(recovery)this.recoverySpent=true;
      else this.spent=true;
      this.recent=undefined;
      return {armed:input.contact,launch:side,...(recovery?{recovery}:{})};
    }
    return {armed:input.contact,...(input.contact&&this.recent?.recovery?{recovery:true as const}:{})};
  }
}
