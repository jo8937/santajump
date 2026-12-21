import {ZONE_SPAN_METERS} from './altitude.ts';
import {touchesGift} from './giftFever.ts';

export const FALLING_GIFT_METERS = 2 * ZONE_SPAN_METERS;
const WARNING_FRAMES = 39;
const DROP_SPEED = 2.15;
const PARCEL_RADIUS = 12.5;
export type FallingParcel = {id:number;x:number;y:number};
type GiftFrame = {frame:number;highest:number;top:number;bottom:number;player:{x:number;y:number};midpoint?:{x:number;y:number}};

/** One optional parcel at a time on its own seeded schedule. No platforms or collisions. */
export class FallingGift {
  public warning: {x:number;at:number} | undefined;
  public parcel: FallingParcel | undefined;
  private nextAt: number | undefined;
  private sequence=0;
  private readonly random:()=>number;
  constructor(random:()=>number) {this.random=random;}
  clear(){this.warning=undefined;this.parcel=undefined;}
  tick(input:GiftFrame):FallingParcel|undefined {
    if(input.highest<FALLING_GIFT_METERS*10) return;
    if(this.parcel){
      this.parcel.y-=DROP_SPEED;
      const p=this.parcel;
      if(p.y+PARCEL_RADIUS<input.bottom) this.parcel=undefined;
      else if(p.y-PARCEL_RADIUS<=input.top&&(touchesGift(p,input.player)||(input.midpoint&&touchesGift(p,input.midpoint)))){
        this.parcel=undefined;
        return p;
      }
      return;
    }
    if(this.warning){
      if(input.frame>=this.warning.at){
        this.parcel={id:-100000000-this.sequence++,x:this.warning.x,y:input.top+16};
        this.warning=undefined;
        this.nextAt=input.frame+300+Math.floor(this.random()*240);
      }
      return;
    }
    if(this.nextAt===undefined) this.nextAt=input.frame+96;
    if(input.frame>=this.nextAt)
      this.warning={x:35+330*this.random(),at:input.frame+WARNING_FRAMES};
  }
}
