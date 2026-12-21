import {SKILL_UNLOCK_METERS} from './altitude.ts';

export const AIR_JUMP_METERS=SKILL_UNLOCK_METERS.air;
export const AIR_JUMP_SPEED=858;

/** One airborne press per landing. A wall kick wins its press, not this charge. */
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
    if(input.wallLaunch)return false;
    if(input.fromGround||input.upwardVelocity>=AIR_JUMP_SPEED||!fresh||!this.available(input.peak))return false;
    this.spent=true;
    return true;
  }
}
