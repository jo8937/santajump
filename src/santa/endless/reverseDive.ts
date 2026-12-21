import {SKILL_UNLOCK_METERS} from './altitude.ts';

export const REVERSE_DIVE_METERS=SKILL_UNLOCK_METERS.dive;
export const DIVEBACK_START_SPEED=.36;
export const DIVEBACK_ACCELERATION=.13;
export const DIVEBACK_MAX_SPEED=5.3;
type Heading=1|-1;
type Phase='idle'|'armed'|'returning'|'drop';

/** An uninterrupted hold from the air jump, with ordinary vertical gravity. */
export class ReverseDive {
  private phase:Phase='idle';
  private heading:Heading=1;
  private speed=0;

  reset(){this.phase='idle';this.speed=0;}

  /** Applied to the next normal collision step; zero means a vertical drop. */
  horizontal(held:boolean):{direction:Heading;speed:number}|undefined {
    if(this.phase==='armed'&&!held)this.reset();
    if(this.phase==='returning'&&!held)this.phase='drop';
    if(this.phase==='drop')return {direction:this.heading,speed:0};
    if(this.phase!=='returning')return;
    const speed=this.speed;
    this.speed=Math.min(DIVEBACK_MAX_SPEED,this.speed+DIVEBACK_ACCELERATION);
    return {direction:this.heading,speed};
  }

  arm(peak:number,heading:Heading){
    this.reset();
    if(peak<REVERSE_DIVE_METERS*10)return;
    this.heading=heading===1?-1:1;
    this.phase='armed';
  }

  beginDescent(held:boolean,inView:boolean,vy:number):Heading|undefined {
    if(this.phase!=='armed'||!held||!inView||vy>=0)return;
    this.phase='returning';
    this.speed=DIVEBACK_START_SPEED;
    return this.heading;
  }
}
