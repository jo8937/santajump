import {SKILL_UNLOCK_METERS} from './altitude.ts';

export const REVERSE_DIVE_METERS=SKILL_UNLOCK_METERS.dive;
export const DIVEBACK_HOLD_TICKS=12; // 0.2s of world time, including at 2×
export const DIVEBACK_START_SPEED=.18;
export const DIVEBACK_ACCELERATION=.16;
export const DIVEBACK_MAX_SPEED=5.3;
const RUN_SPEED=2.5;
const GRAVITY_RISE_TICKS=23;
type Heading=1|-1;
type Phase='idle'|'wait-release'|'ready'|'braking'|'returning'|'drop';
export type DiveSteering={
  direction:Heading;
  speed:number;
  fallGravity:number;
  fallDrag:number;
};
const smooth=(t:number)=>t*t*(3-2*t);

/** The air press is never also a dive press. Physics is sampled per motion
 *  step, but the re-hold uses 60 Hz world time, not avatar-speed steps. */
export class ReverseDive {
  private phase:Phase='idle';
  private heading:Heading=1;
  private heldFor=0;
  private brake=0;
  private stepsBack=0;

  get engaged(){return this.phase==='braking'||this.phase==='returning'||this.phase==='drop';}
  get committed(){return this.phase==='returning'||this.phase==='drop';}

  reset(){this.phase='idle';this.heldFor=this.brake=this.stepsBack=0;}

  arm(peak:number){
    this.reset();
    if(peak>=REVERSE_DIVE_METERS*10)this.phase='wait-release';
  }

  sample(held:boolean,direction:Heading,scale=1):DiveSteering|undefined {
    if(this.phase==='wait-release'&&!held)this.phase='ready';
    if(this.phase==='ready'&&held){this.phase='braking';this.heldFor=0;}
    if(this.phase==='braking'&&!held){this.phase='ready';this.heldFor=0;}
    if(this.phase==='returning'&&!held)this.phase='drop';
    if(this.phase==='drop')return {direction:this.heading,speed:0,fallGravity:1,fallDrag:0};
    if(this.phase==='returning'){
      const growing=smooth(Math.min(1,this.stepsBack/GRAVITY_RISE_TICKS));
      const speed=Math.min(DIVEBACK_MAX_SPEED,DIVEBACK_START_SPEED+this.stepsBack*DIVEBACK_ACCELERATION);
      this.stepsBack++;
      return {direction:this.heading,speed,fallGravity:.28+.72*growing,fallDrag:0};
    }
    if(this.phase==='braking'){
      this.heldFor=Math.min(DIVEBACK_HOLD_TICKS,this.heldFor+scale);
      this.brake=smooth(this.heldFor/DIVEBACK_HOLD_TICKS);
      return {direction,speed:RUN_SPEED*(1-this.brake)+.06*this.brake,
        fallGravity:1-.74*this.brake,fallDrag:.46*this.brake};
    }
    if(this.phase==='ready'&&this.brake>0){
      // A short abandoned press is not a dive and eases back into the run.
      this.brake=Math.max(0,this.brake-.25);
      return {direction,speed:RUN_SPEED*(1-this.brake)+.06*this.brake,fallGravity:1,fallDrag:0};
    }
  }

  beginDescent(inView:boolean,vy:number,direction:Heading):Heading|undefined {
    if(this.phase!=='braking'||this.heldFor<DIVEBACK_HOLD_TICKS||!inView||vy>=0)return;
    this.phase='returning';
    this.heading=direction===1?-1:1;
    this.stepsBack=0;
    return this.heading;
  }
}
