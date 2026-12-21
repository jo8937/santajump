export const GIFT_FEVER_METERS=1400;
export const GIFT_FEVER_FRAMES=510;
export const GIFT_FEVER_MAX_DROPS=40;
export const GIFT_FEVER_MAX_ACTIVE=20;
export const GIFT_FEVER_ID_BASE=-200_000_000;
export const MAX_RUN_GIFTS=300;
export const MAX_LIFE_GIFT_TARGET=160;
const ROUNDS=8;
const SPACING=52;
const FIRST_WAVE=21;
const PARCEL_RADIUS=12.5;
const ENTRY_GAP=16;

export type FeverDrop={id:number;x:number;y:number};
type Drop=FeverDrop&{expires:number;speed:number};
type Player={x:number;y:number;direction:1|-1};
type FeverStep={frame:number;highest:number;top:number;bottom:number;player:Player;midpoint?:Player};
const NONE:readonly FeverDrop[]=[];
const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n));

export function touchesGift(gift:{x:number;y:number},player:{x:number;y:number}){
  return Math.abs(player.x-gift.x)<=25&&Math.abs(player.y+28-gift.y)<=22;
}

/** Deterministic, finite waves; these parcels never change platform physics. */
export class GiftFever {
  private parcels:Drop[]=[];
  public phase:'ready'|'active'|'done'='ready';
  public startedAt:number|undefined;
  public wave=0;
  private emitted=0;
  public get drops():readonly FeverDrop[]{return this.parcels;}

  private readonly random:()=>number;
  constructor(random:()=>number){this.random=random;}

  finish(){
    this.phase='done';
    this.parcels.length=0;
  }

  tick(i:FeverStep):readonly FeverDrop[]{
    if(this.phase==='ready'){
      if(i.highest<GIFT_FEVER_METERS*10)return NONE;
      this.startedAt=i.frame;
      this.phase='active';
    }
    if(this.phase==='done')return NONE;
    const elapsed=i.frame-this.startedAt!;
    if(elapsed>=GIFT_FEVER_FRAMES){
      this.finish();
      return NONE;
    }
    const caught:FeverDrop[]=[];
    for(let j=this.parcels.length-1;j>=0;j--){
      const d=this.parcels[j];
      d.y-=d.speed;
      if(i.frame>=d.expires||d.y+PARCEL_RADIUS<i.bottom){
        this.parcels.splice(j,1);
      }else if(d.y-PARCEL_RADIUS<=i.top&&(touchesGift(d,i.player)||(i.midpoint&&touchesGift(d,i.midpoint)))){
        this.parcels.splice(j,1);
        caught.push({id:d.id,x:d.x,y:d.y});
      }
    }
    if(this.wave<ROUNDS&&elapsed>=FIRST_WAVE+SPACING*this.wave){
      this.wave++;
      // A near-lane gift follows predicted horizontal travel when spawned,
      // while the four flanks leave side investments and reachable choices.
      const ahead=i.player.x+i.player.direction*(32+10*this.random());
      const bounce=ahead<24?48-ahead:ahead>376?752-ahead:ahead;
      const center=clamp(bounce+(this.random()-.5)*17,103,297);
      const stagger=this.wave%2===0?[7,16,0,10,21]:[18,10,2,13,5];
      for(let k=0;k<5&&this.parcels.length<GIFT_FEVER_MAX_ACTIVE&&this.emitted<GIFT_FEVER_MAX_DROPS;k++){
        const x=clamp(center+(k-2)*42+(this.random()-.5)*10,20,380);
        // Every parcel starts fully outside the current viewport. Its position
        // then stays in world space while the active camera and Santa move.
        const y=i.top+ENTRY_GAP+stagger[k]+this.random()*5;
        this.parcels.push({id:GIFT_FEVER_ID_BASE-this.emitted++,x,y,
          speed:3.35+this.random()*1.4,expires:i.frame+198});
      }
    }
    return caught;
  }
}
