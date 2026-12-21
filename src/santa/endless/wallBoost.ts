import {ZONE_SPAN_METERS} from './altitude.ts';

export const WALL_BOOST_METERS=3*ZONE_SPAN_METERS;
export const WALL_BOOST_FRAMES=8; // contact frame plus the next seven fixed steps
export type WallSide='left'|'right';
export type WallBoostInput = {
  frame:number;
  peak:number;
  held:boolean;
  airborne:boolean;
  contact?:WallSide;
};

export function wallBoostVelocity(vy:number) {
  // Modest lift from a descent or added height during ascent. The kick
  // stays inside the normal sustained jump's upward velocity envelope.
  return Math.max(vy,Math.min(868,Math.max(590,vy+170)));
}

/** One-use airborne input window opened by a real wall reflection. */
export class WallBoost {
  private priorHeld=false;
  private spent=false;
  private recent?:{side:WallSide;until:number};

  reset(held:boolean){
    this.priorHeld=held;
    this.spent=false;
    this.recent=undefined;
  }

  spend() {
    this.spent=true;
    this.recent=undefined;
  }

  update(input:WallBoostInput):{armed?:WallSide;launch?:WallSide}{
    const fresh=input.held&&!this.priorHeld;
    this.priorHeld=input.held;
    if(!input.airborne){
      this.reset(input.held);
      return {};
    }
    if(this.spent||input.peak<WALL_BOOST_METERS*10)return {};
    if(this.recent&&input.frame>=this.recent.until)this.recent=undefined;
    if(input.contact)this.recent={side:input.contact,until:input.frame+WALL_BOOST_FRAMES};
    if(fresh&&this.recent){
      const {side}=this.recent;
      this.spent=true;
      this.recent=undefined;
      return {armed:input.contact,launch:side};
    }
    return {armed:input.contact};
  }
}
