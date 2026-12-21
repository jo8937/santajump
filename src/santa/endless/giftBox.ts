export const GIFT_BOX_SIZE=34;
export const FEVER_BOX_SIZE=36;
export const PERCHED_BOX_OFFSET=GIFT_BOX_SIZE/2;
export const RARE_GIFT_VALUE=10;
export const RARE_GIFT_MIN_GAP=12;
export const RARE_GIFT_MAX_GAP=20;

/** An independent seeded deck for generated perched boxes only. */
export function createPlatformGiftDeck(random:()=>number):()=>1|10{
  const width=RARE_GIFT_MAX_GAP-RARE_GIFT_MIN_GAP+1;
  const nextGap=()=>RARE_GIFT_MIN_GAP+Math.floor(random()*width);
  let remaining=nextGap();
  return ()=>{
    if(--remaining>0)return 1;
    remaining=nextGap();
    return RARE_GIFT_VALUE;
  };
}
