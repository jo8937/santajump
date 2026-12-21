import {SKILL_UNLOCK_METERS} from './altitude.ts';

export const LAST_KICK_METERS=SKILL_UNLOCK_METERS.kick;
export const LAST_KICK_SPEED=625;
export const LAST_KICK_TAP_WINDOW=20; // world ticks, also at 2× avatar speed

/** A separate recovery charge: two fresh falling presses after the air charge. */
export class LastKick {
  private held=false;
  private first?:number;
  private used=false;

  reset(held=false){this.held=held;this.first=undefined;this.used=false;}

  update(frame:number,held:boolean,grounded:boolean,eligible:boolean):boolean {
    if(grounded){this.reset(held);return false;}
    const fresh=held&&!this.held;
    this.held=held;
    if(!eligible||this.used){this.first=undefined;return false;}
    if(this.first!==undefined&&frame-this.first>LAST_KICK_TAP_WINDOW)this.first=undefined;
    if(!fresh)return false;
    if(this.first===undefined){this.first=frame;return false;}
    this.first=undefined;
    this.used=true;
    return true;
  }
}
