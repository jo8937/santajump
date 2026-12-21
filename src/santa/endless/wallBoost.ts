import {SKILL_UNLOCK_METERS} from './altitude.ts';

export const WALL_BOOST_METERS=SKILL_UNLOCK_METERS.wall;
export const WALL_BOOST_SPEED=1250;
export const WALL_BOOST_FRAMES=9; // 150 ms: contact frame and the next eight fixed steps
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
  private recent?:{side:WallSide;until:number;recovery?:true};

  reset(held:boolean){
    this.priorHeld=held;
    this.spent=false;
    this.recent=undefined;
  }

  spend() {
    this.spent=true;
    this.recent=undefined;
  }

  available(peak:number):boolean {
    return peak>=WALL_BOOST_METERS*10&&!this.spent;
  }

  inputWindow(frame:number):WallSide|undefined {
    return this.recent&&frame<this.recent.until?this.recent.side:undefined;
  }

  update(input:WallBoostInput):{armed?:WallSide;launch?:WallSide;recovery?:true}{
    const fresh=input.held&&!this.priorHeld;
    this.priorHeld=input.held;
    if(!input.airborne){
      this.reset(input.held);
      return {};
    }
    if(!this.available(input.peak)){this.recent=undefined;return {};}
    if(this.recent&&input.frame>=this.recent.until)this.recent=undefined;
    if(input.contact)this.recent={side:input.contact,until:input.frame+WALL_BOOST_FRAMES,
      ...(input.descending?{recovery:true as const}:{})};
    if(fresh&&this.recent){
      const {side,recovery}=this.recent;
      this.spent=true;
      this.recent=undefined;
      return {armed:input.contact,launch:side,...(recovery?{recovery}:{})};
    }
    return {armed:input.contact,...(input.contact&&this.recent?.recovery?{recovery:true as const}:{})};
  }
}
