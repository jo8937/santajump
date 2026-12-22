import {SKILL_UNLOCK_METERS} from './altitude.ts';

export const LAST_KICK_METERS=SKILL_UNLOCK_METERS.kick;
export const LAST_KICK_SPEED=1100;
export const LAST_KICK_TAP_WINDOW=20; // world ticks, also at 2× avatar speed

export const LAST_KICK_SHORT_TAP=8;

/** Two falling taps launch a vertical Sky Step. While rising, fresh taps
 *  freely toggle the planned heading without changing position or height.
 *  At the apex the selected heading becomes motion; one descent correction
 *  is available before landing, collision, or Air Turn. */
export class LastKick {
  private held=false;
  private first?:number;
  private firstReleased=false;
  private used=false;
  private risingPhase=false;
  private descentChoice=false;
  public reversed=false;

  reset(held=false){this.held=held;this.clearFirst();this.used=false;this.reversed=false;this.clearTurn();}

  firstTapPending(frame:number){
    return !this.used&&this.first!==undefined&&frame-this.first<=LAST_KICK_TAP_WINDOW&&
      (this.firstReleased||frame-this.first<=LAST_KICK_SHORT_TAP);
  }
  private clearFirst(){this.first=undefined;this.firstReleased=false;}
  get canTurn(){return this.risingPhase||this.descentChoice;}
  locksHorizontal(vy:number){return this.risingPhase&&vy>0;}
  private clearTurn(){this.risingPhase=this.descentChoice=false;}

  update(frame:number,held:boolean,grounded:boolean,eligible:boolean,collisionOrDive=false,rising=false):boolean {
    this.reversed=false;
    if(grounded){this.reset(held);return false;}
    const fresh=held&&!this.held,released=!held&&this.held;
    this.held=held;
    if(collisionOrDive){this.clearFirst();this.clearTurn();return false;}
    if(this.risingPhase&&!rising)this.risingPhase=false;
    if(fresh&&this.canTurn){
      this.reversed=true;
      if(!this.risingPhase)this.descentChoice=false;
    }
    if(!eligible||this.used){this.clearFirst();return false;}
    if(this.first!==undefined&&
      (frame-this.first>LAST_KICK_TAP_WINDOW||
        !this.firstReleased&&frame-this.first>LAST_KICK_SHORT_TAP))this.clearFirst();
    if(released&&this.first!==undefined)this.firstReleased=true;
    if(!fresh)return false;
    if(this.first===undefined||!this.firstReleased){this.first=frame;return false;}
    this.clearFirst();
    this.used=true;
    this.risingPhase=this.descentChoice=true;
    return true;
  }
}
