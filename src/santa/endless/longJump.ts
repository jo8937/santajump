import {SKILL_UNLOCK_METERS} from './altitude.ts';

export const LONG_JUMP_METERS=SKILL_UNLOCK_METERS.hold;
export const LONG_JUMP_HOLD_FRAMES=28; // longest authored primary input is 23 frames
export const LONG_JUMP_SPEED=710;

type HoldInput={peak:number;held:boolean;airborne:boolean;fromGround:boolean;ordinary:boolean;upwardVelocity:number};

/** One sustained, uninterrupted charge from an ordinary grounded jump. */
export class LongJump {
  private charge=0;

  reset(){
    this.charge=0;
  }

  update(i:HoldInput):boolean{
    if(i.fromGround){
      this.charge=Number(i.airborne&&i.ordinary&&i.held&&i.upwardVelocity>0);
      return false;
    }
    if(!i.airborne||!i.held||i.upwardVelocity<=0){
      this.reset();
      return false;
    }
    if(this.charge===0)return false;
    this.charge++;
    if(this.charge<LONG_JUMP_HOLD_FRAMES)return false;
    this.reset();
    return i.peak>=LONG_JUMP_METERS*10;
  }
}
