import {SKILL_UNLOCK_METERS} from './altitude.ts';

export const REVERSE_DIVE_METERS=SKILL_UNLOCK_METERS.dive;
export const DIVEBACK_HOLD_TICKS=12; // 0.2s of world time, including at 2×
export const DIVEBACK_TAP_TICKS=3; // 50 ms: fast taps remain unmodified
export const DIVEBACK_START_SPEED=.18;
export const DIVEBACK_ACCELERATION=.16;
export const DIVEBACK_MAX_SPEED=5.3;
const RUN_SPEED=2.5;
const GRAVITY_RISE_TICKS=23;
type Heading=1|-1;
type Phase='idle'|'arming'|'returning'|'drop'|'blocked';
export type DiveSteering={
  direction:Heading;
  speed:number;
  fallGravity:number;
  fallDrag:number;
};
const smooth=(t:number)=>t*t*(3-2*t);

/** Any continuous hold can brake a descent. Physics is sampled per motion
 *  step, but the brake uses 60 Hz world time, not avatar-speed steps. */
export class ReverseDive {
  private phase:Phase='idle';
  private heading:Heading=1;
  private heldFor=0;
  private stepsBack=0;

  get holdProgress(){
    return this.phase==='arming'?Math.min(1,this.heldFor/DIVEBACK_HOLD_TICKS):0;
  }
  get engaged(){return this.committed;}
  // Only the actively held return owns input. Once released, the vertical
  // drop still governs motion but an unused Sky Step may recover from it.
  get returning(){return this.phase==='returning';}
  get bracing(){return this.phase==='arming'&&this.heldFor>DIVEBACK_TAP_TICKS;}
  get committed(){return this.phase==='returning'||this.phase==='drop';}

  reset(){this.phase='idle';this.heldFor=this.stepsBack=0;}

  cancelUntilRelease(){this.reset();this.phase='blocked';}

  sample(held:boolean,direction:Heading,peak:number,vy:number,scale=1):DiveSteering|undefined {
    if(peak<REVERSE_DIVE_METERS*10){this.reset();return;}
    if(this.phase==='blocked'){if(!held)this.reset();return;}
    if(this.phase==='idle'&&held&&vy<0){this.phase='arming';this.heldFor=0;}
    if(this.phase==='arming'&&(!held||vy>=0)){
      this.reset();
      return;
    }
    if(this.phase==='arming'){
      this.heldFor=Math.min(DIVEBACK_HOLD_TICKS,this.heldFor+scale);
      if(this.heldFor<=DIVEBACK_TAP_TICKS)return; // Truly short taps still have no drag.
      const t=(this.heldFor-DIVEBACK_TAP_TICKS)/(DIVEBACK_HOLD_TICKS-DIVEBACK_TAP_TICKS);
      // Engage a perceptible brake immediately after the tap grace period,
      // then progressively strengthen it until the 200ms turn.
      // No impact on quick taps or the Sky Step recognition window.
      const eased=.50+.50*t*t;
      return {direction,speed:RUN_SPEED*(1-eased)+.06*eased,
        fallGravity:1-.74*(.25+.75*t*t),fallDrag:.18+.47*t*t*t};
    }
    if(this.phase==='returning'&&!held)this.phase='drop';
    if(this.phase==='drop')return {direction:this.heading,speed:0,fallGravity:1,fallDrag:0};
    if(this.phase==='returning'){
      const growing=smooth(Math.min(1,this.stepsBack/GRAVITY_RISE_TICKS));
      const speed=Math.min(DIVEBACK_MAX_SPEED,DIVEBACK_START_SPEED+this.stepsBack*DIVEBACK_ACCELERATION);
      this.stepsBack++;
      return {direction:this.heading,speed,fallGravity:.28+.72*growing,fallDrag:0};
    }

  }

  beginDescent(inView:boolean,vy:number,direction:Heading):Heading|undefined {
    if(this.phase!=='arming'||this.heldFor<DIVEBACK_HOLD_TICKS||!inView||vy>=0)return;
    this.phase='returning';
    this.heading=direction===1?-1:1;
    this.stepsBack=0;
    return this.heading;
  }
}
