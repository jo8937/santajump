// Four authored opening orders. Keep two wide introductory landings, then
// permute the same 16 verified motif slots without replacing the jump solver.
const blocks=[[3,4,5],[6,7,8,9],[10,11,12,13],[14,15,16,17,18]] as const;
const orders=[[0,1,2,3],[1,0,3,2],[2,3,0,1],[3,2,1,0]] as const;
const slots=orders.map(order=>order.flatMap(i=>[...blocks[i]]));
export const routeVariant=(seed:number)=>seed>>>30;
export function routeSlot(id:number,seed:number){
  return id>=3&&id<19?slots[routeVariant(seed)][id-3]:id;
}

export const LAST_NEW_SEED='santajump.last-new-seed.v1';
const USED_VARIANTS='santajump.used-route-variants.v1';
export function parseSeed(raw:string|null):number|undefined{
  return raw!==null&&/^\d{1,10}$/.test(raw)&&Number(raw)<=0xffffffff?Number(raw):undefined;
}
// Draw all four opening families in a shuffled bag before reusing one.
// Explicit replay seed and in-scene Retry/Restart are unaffected.
function freshSeed(previous:number|undefined,used:number,random:()=>number){
  const candidate=(random()*0x100000000)>>>0;
  const available=[0,1,2,3].filter(v=>!(used&(1<<v))&&
    (previous===undefined||v!==routeVariant(previous)));
  const picked=available.includes(routeVariant(candidate))?routeVariant(candidate):
    available[candidate%available.length];
  return ((candidate&0x3fffffff)|(picked<<30))>>>0;
}
export function selectRunSeed(raw:string|null,storage:()=>Pick<Storage,'getItem'|'setItem'>,practice:boolean,random=Math.random){
  const explicit=parseSeed(raw);
  if(explicit!==undefined)return explicit;
  let previous:number|undefined,used=0;
  if(!practice)try{
    const store=storage();
    previous=parseSeed(store.getItem(LAST_NEW_SEED));
    const mask=Number(store.getItem(USED_VARIANTS));
    if(Number.isInteger(mask)&&mask>=0&&mask<15)used=mask;
    if(previous!==undefined&&mask!==15)used|=1<<routeVariant(previous);
    if(used===15)used=0;
  }catch{}
  const seed=freshSeed(previous,used,random);
  if(!practice)try{
    const store=storage();
    store.setItem(LAST_NEW_SEED,String(seed));
    store.setItem(USED_VARIANTS,String(used|(1<<routeVariant(seed))));
  }catch{}
  return seed;
}
