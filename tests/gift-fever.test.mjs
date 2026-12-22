import test from 'node:test';
import assert from 'node:assert/strict';
import {Run, planNext, seedRandom, startingPlatform, startingMotion} from '../src/santa/endless/ascent.ts';
import {GiftFever,GIFT_FEVER_METERS,GIFT_FEVER_FRAMES,GIFT_FEVER_MAX_DROPS,GIFT_FEVER_MAX_ACTIVE,
  GIFT_FEVER_ID_BASE,MAX_RUN_GIFTS} from '../src/santa/endless/giftFever.ts';

const peak=GIFT_FEVER_METERS*10;
function frame(number,lowest=peak,player={x:200,y:peak,direction:1}){
  return {frame:number,highest:lowest,top:peak+500,bottom:peak-160,player};
}

test('eight seeded waves run for 8.5s once, with forty unique drops and bounded visible density',()=>{
  const a=new GiftFever(seedRandom(57)),b=new GiftFever(seedRandom(57));
  assert.equal(GIFT_FEVER_METERS,1400);
  assert.equal(a.phase,'ready');
  for(let i=0;i<50;i++)a.tick(frame(i,peak-1));
  assert.equal(a.startedAt,undefined);
  const all=new Set;
  const previous=new Map;
  for(let i=50;i<=50+GIFT_FEVER_FRAMES;i++){
    const near=frame(i,peak,{x:200,y:peak-100,direction:1});
    a.tick(near);
    b.tick(near);
    assert.deepEqual(a.drops,b.drops);
    assert.ok(a.drops.length<=GIFT_FEVER_MAX_ACTIVE);
    for(const d of a.drops){
      assert.ok(d.id<=GIFT_FEVER_ID_BASE);
      assert.ok(d.x>=20&&d.x<=380);
      if(!all.has(d.id))assert.ok(d.y>=near.top+16,'new gift is entirely above the top edge');
      if(previous.has(d.id))assert.ok(d.y<previous.get(d.id),'existing gift descends without jumping to Santa');
      previous.set(d.id,d.y);
      all.add(d.id);
    }
  }
  assert.equal(a.startedAt,50);
  assert.equal(a.wave,8);
  assert.equal(all.size,GIFT_FEVER_MAX_DROPS);
  assert.equal(a.phase,'done');
  assert.deepEqual(a.drops,[]);
  a.tick(frame(1800,peak+800));
  assert.equal(a.phase,'done');
  assert.equal(a.wave,8);
  assert.deepEqual(a.drops,[]);
});

test('a falling fever drop is collected through the visible gameplay footprint and cannot reappear',()=>{
  const fever=new GiftFever(seedRandom(9));
  for(let f=0;f<=21;f++)fever.tick(frame(f));
  const drop=fever.drops[2];
  assert.ok(drop);
  const top=frame(22).top;
  assert.ok(drop.y>=top+16);
  const offscreen=fever.tick(frame(22,peak,{x:drop.x,y:drop.y-28,direction:1}));
  assert.ok(offscreen.every(g=>g.id!==drop.id),'fully hidden gift cannot be caught');
  let f=23;
  while(drop.y>top-30)fever.tick(frame(f++));
  const caught=fever.tick(frame(f++,peak,{x:drop.x,y:drop.y-28,direction:1}));
  assert.ok(caught.some(g=>g.id===drop.id));
  assert.ok(fever.drops.every(g=>g.id!==drop.id));
  for(;f<100;f++){
    const next=fever.tick(frame(f,peak,{x:drop.x,y:drop.y-28,direction:1}));
    assert.ok(next.every(g=>g.id!==drop.id));
  }
});

test('gift sources stay active past 300 and share the 9999 ceiling',()=>{
  const run=new Run(77,640);
  let id=90_000_000;
  const fill=(target)=>{
    while(run.gifts<target){
      run.player=startingMotion();
      run.giftItems.push({id:id++,x:200,y:28});
      run.tick(false);
    }
  };
  fill(159);
  assert.equal(run.nextLifeAt,160);
  const stock=run.extraLives;
  fill(160);
  assert.equal(run.extraLives,stock+1);
  assert.equal(run.nextLifeAt,320);
  fill(321);
  assert.equal(run.nextLifeAt,640);
  assert.equal(run.giftCapReached,false);
  run.gifts=MAX_RUN_GIFTS-1;
  run.player=startingMotion();
  run.giftItems.push({id:id++,x:200,y:28},{id:id++,x:200,y:28});
  run.fallingGift.warning={x:200,at:run.frames+1};
  run.tick(false);
  assert.equal(run.gifts,MAX_RUN_GIFTS);
  assert.equal(run.giftPickups.length,1);
  assert.equal(run.extraLives,stock+7);
  assert.equal(run.nextLifeAt,undefined);
  assert.equal(run.giftCapReached,true);
  assert.deepEqual(run.giftItems,[]);
  assert.equal(run.fallingGift.warning,undefined);
  assert.equal(run.fallingGift.parcel,undefined);
  assert.equal(run.giftFever.phase,'done');
  run.player=startingMotion();
  run.giftItems.push({id:id++,x:200,y:28});
  run.tick(false);
  assert.equal(run.gifts,MAX_RUN_GIFTS);
  assert.deepEqual(run.giftItems,[]);
  assert.deepEqual(run.giftPickups,[]);
  assert.equal(new Run(77).giftFever.phase,'ready');
});

test('the live seeded route collects fever parcels through the shared pickup path without needing any route changes',()=>{
  let touched=0;
  for(const seed of [1,7,42,77,2026]){
    const run=new Run(seed,640),rand=seedRandom(seed);
    let from=startingMotion(),base=startingPlatform;
    const seen=new Set;
    for(let id=1;id<=180;id++){
      const hint=planNext(from,id,rand,base);
      for(let f=0;f<115&&run.floor<id;f++){
        const before=run.gifts;
        run.tick(f<hint.releaseAfter);
        assert.equal(run.gifts-before,run.giftPickups.reduce((sum,g)=>sum+g.credited,0));
        for(const g of run.giftPickups){
          if(g.id>GIFT_FEVER_ID_BASE)continue;
          assert.ok(!seen.has(g.id));
          seen.add(g.id);
        }
      }
      assert.equal(run.floor,id);
      assert.deepEqual(run.player,hint.landed);
      from=hint.landed;base=hint.platform;
    }
    assert.equal(run.giftFever.phase,'done');
    assert.ok(seen.size<=GIFT_FEVER_MAX_DROPS);
    touched+=seen.size;
  }
  assert.ok(touched>20,'the mechanic is reachable while normally ascending');
});
