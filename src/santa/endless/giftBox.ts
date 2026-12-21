export const GIFT_BOX_SIZE=34;
export const FEVER_BOX_SIZE=36;
export const PERCHED_BOX_OFFSET=GIFT_BOX_SIZE/2;
export const RARE_GIFT_VALUE=10;
export const RARE_GIFT_INTERVAL=32;

/** A deterministic box roll per seed and platform ID; never advances the map RNG. */
export function platformGiftValue(seed:number,id:number):1|10{
  let roll=(seed^Math.imul(id,0x9e3779b1))>>>0;
  roll=Math.imul(roll^(roll>>>16),0x85ebca6b);
  roll=Math.imul(roll^(roll>>>13),0xc2b2ae35);
  return ((roll^(roll>>>16))>>>0)%RARE_GIFT_INTERVAL===0?RARE_GIFT_VALUE:1;
}
