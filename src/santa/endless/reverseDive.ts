import {ZONE_SPAN_METERS} from './altitude.ts';

export const REVERSE_DIVE_METERS=7*ZONE_SPAN_METERS;
export const REVERSE_DIVE_HOLD=18;
export const REVERSE_DIVE_SPEED=-720;

/** Holding the same press that launched an air jump opts into the dive. */
export class ReverseDive {
  private frames=0;

  reset(){this.frames=0;}

  update(peak:number,held:boolean,inView:boolean,airJump:boolean):boolean{
    if(!held||!inView||peak<REVERSE_DIVE_METERS*10){this.reset();return false;}
    if(airJump){this.frames=1;return false;}
    if(!this.frames||++this.frames<REVERSE_DIVE_HOLD)return false;
    this.reset();
    return true;
  }
}
