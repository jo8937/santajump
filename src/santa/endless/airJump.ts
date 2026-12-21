import {ZONE_SPAN_METERS} from './altitude.ts';

export const AIR_JUMP_METERS=5*ZONE_SPAN_METERS;
export const AIR_JUMP_SPEED=858;

/** One recovery impulse per ground jump; wall kicks take the same slot. */
export class AirJump {
  private priorHeld=false;
  private spent=false;

  reset(held:boolean) {
    this.priorHeld=held;
    this.spent=false;
  }

  public get chargeSpent(){return this.spent;}

  available(peak:number) {
    return peak>=AIR_JUMP_METERS*10&&!this.spent;
  }

  update(input:{held:boolean;peak:number;airborne:boolean;fromGround:boolean;wallLaunch:boolean;upwardVelocity:number}) {
    const fresh=input.held&&!this.priorHeld;
    this.priorHeld=input.held;
    if(!input.airborne) {
      this.reset(input.held);
      return false;
    }
    if(input.wallLaunch) {
      this.spent=true;
      return false;
    }
    if(input.fromGround||input.upwardVelocity>=AIR_JUMP_SPEED||!fresh||!this.available(input.peak))return false;
    this.spent=true;
    return true;
  }
}
