import {SKILL_UNLOCK_METERS} from './altitude.ts';

export const LAST_KICK_METERS=SKILL_UNLOCK_METERS.kick;
export const LAST_KICK_SPEED=625;
export const LAST_KICK_TAP_WINDOW=20; // world ticks, also at 2× avatar speed

export const LAST_KICK_SHORT_TAP=8;

/** Two falling taps kick immediately. A short third tap may turn that
 *  existing kick, but cannot spend another charge or increase its height. */
export class LastKick {
  private held=false;
  private first?:number;
  private firstReleased=false;
  private used=false;
  private turnUntil?:number;
  private thirdAt?:number;
  public reversed=false;

  reset(held=false){this.held=held;this.clearFirst();this.used=false;this.reversed=false;this.clearTurn();}

  firstTapPending(frame:number){
    return !this.used&&this.first!==undefined&&frame-this.first<=LAST_KICK_TAP_WINDOW&&
      (this.firstReleased||frame-this.first<=LAST_KICK_SHORT_TAP);
  }
  private clearFirst(){this.first=undefined;this.firstReleased=false;}
  canTurn(frame:number,rising:boolean){
    return rising&&this.turnUntil!==undefined&&frame<=this.turnUntil&&
      (this.thirdAt===undefined||frame-this.thirdAt<=LAST_KICK_SHORT_TAP);
  }
  private clearTurn(){this.turnUntil=this.thirdAt=undefined;}

  update(frame:number,held:boolean,grounded:boolean,eligible:boolean,collisionOrDive=false,rising=false):boolean {
    this.reversed=false;
    if(grounded){this.reset(held);return false;}
    const fresh=held&&!this.held,released=!held&&this.held;
    this.held=held;
    if(collisionOrDive){this.clearFirst();this.clearTurn();return false;}
    if(this.turnUntil!==undefined){
      if(!this.canTurn(frame,rising))this.clearTurn();
      else if(fresh&&this.thirdAt===undefined)this.thirdAt=frame;
      else if(released&&this.thirdAt!==undefined){this.reversed=true;this.clearTurn();}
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
    this.turnUntil=frame+LAST_KICK_TAP_WINDOW;
    return true;
  }
}
