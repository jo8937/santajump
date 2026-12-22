import test from 'node:test';
import assert from 'node:assert/strict';
import {Run,seedRandom} from '../src/santa/endless/ascent.ts';
import {createPlatformGiftDeck,PERCHED_BOX_OFFSET,RARE_GIFT_MIN_GAP,RARE_GIFT_MAX_GAP} from '../src/santa/endless/giftBox.ts';

test('bonus boxes are seeded and recur every 12–20 generated platform boxes',()=>{
  const rolls=(seed)=>{
    const draw=createPlatformGiftDeck(seedRandom(seed));
    return Array.from({length:4096},()=>draw());
  };
  const a=rolls(77);
  assert.deepEqual(a,rolls(77));
  assert.notDeepEqual(a,rolls(78));
  assert.ok(a.every(v=>v===1||v===10));
  const gaps=[];
  let previous=-1;
  for(let i=0;i<a.length;i++)if(a[i]===10){gaps.push(i-previous);previous=i;}
  assert.ok(gaps.every(gap=>gap>=RARE_GIFT_MIN_GAP&&gap<=RARE_GIFT_MAX_GAP));
  const mean=4096/gaps.length;
  assert.ok(mean>15&&mean<17,'about twice as many as the old one in 32');
});

test('perched-box deck is integrated without moving or spawning any other box',()=>{
  const run=new Run(77),other=new Run(77);
  assert.deepEqual(run.giftItems,other.giftItems);
  assert.ok(run.giftItems.length>0);
  const draw=createPlatformGiftDeck(seedRandom(77^0x8ddb1bf3));
  for(const g of run.giftItems){
    assert.equal(g.value??1,draw());
    const p=[...run.platforms,...run.specials].find(p=>p.id===g.id);
    assert.ok(p);
    assert.equal(g.y-PERCHED_BOX_OFFSET,p.y);
    assert.ok(g.x>=p.x&&g.x<=p.x+p.width);
  }
  for(let i=0;i<80;i++){
    // Ordinary +1 pickup changes the score, but does not draw a new box.
    if(i%2===0)run.pickUpGift({id:-10000-i,x:0,y:0});
    const gift={id:9000+i,x:45,y:90+i};
    run.addGift(gift);
    other.addGift(gift);
    const last=run.giftItems.at(-1);
    assert.deepEqual(last,other.giftItems.at(-1));
    assert.equal(last.value??1,draw());
  }
});

test('a physically collected starred box grants ten and credits crossed life milestones once',()=>{
  const run=new Run(77);
  for(let id=1;id<=8;id++)run.pickUpGift({id:1000+id,x:200,y:28});
  run.giftItems=[{id:990,x:200,y:28,value:10},{id:990,x:200,y:28,value:10}];
  run.tick(false);
  assert.equal(run.gifts,18);
  assert.equal(run.extraLives,4);
  assert.equal(run.nextLifeAt,20);
  assert.equal(run.giftPickups.length,1);
  assert.equal(run.giftPickups[0].credited,10);
  run.giftItems=[{id:991,x:200,y:28,value:10}];
  run.tick(false);
  assert.equal(run.gifts,28);
  assert.equal(run.extraLives,5);
  assert.equal(run.nextLifeAt,40);
});

test('star boxes credit crossed milestones and grant the 9999 life at most once',()=>{
  const r=new Run(77);
  for(const [target,next] of [[5,10],[10,20],[20,40],[40,80],[80,160],[160,320],[320,640],[640,1280],
    [1280,2560],[2560,5120],[5120,9999]]){
    r.gifts=target===5?4:target-4;
    const stock=r.extraLives;
    r.pickUpGift({id:9000+target,x:0,y:0,value:target===5?1:10});
    assert.equal(r.gifts,target===5?5:target+6);
    assert.equal(r.nextLifeAt,next);
    assert.equal(r.extraLives,stock+1);
  }
  r.gifts=9995;
  r.pickUpGift({id:20001,x:0,y:0,value:10});
  assert.equal(r.gifts,9999);
  assert.equal(r.nextLifeAt,undefined);
  assert.equal(r.giftPickups.at(-1).credited,4);
  assert.equal(r.extraLives,14);
  r.pickUpGift({id:20002,x:0,y:0,value:10});
  assert.equal(r.extraLives,14);
  assert.equal(r.giftPickups.at(-1).id,20001);
});

test('a perched box follows its moving support and cannot be picked up without support',()=>{
  const r=new Run(77);r.extend=()=>{};
  const p={id:-74,x:95,originX:95,travel:45,y:90,width:100,kind:'moving'};
  r.specials=[p];
  r.giftItems=[{id:p.id,x:p.x+50,y:p.y+PERCHED_BOX_OFFSET,value:10,perched:true}];
  r.tick(false);
  assert.notEqual(p.x,95);
  assert.equal(r.giftItems[0].x,p.x+50);
  assert.equal(r.giftItems[0].y-PERCHED_BOX_OFFSET,p.y);
  r.specials=[];
  r.player={...r.player,x:p.x+50,y:p.y,landed:false,vy:-80};
  r.tick(false);
  assert.equal(r.giftItems.length,0);
  assert.equal(r.giftPickups.length,0);
});

test('a box on a ghost blink pad cannot be collected until the pad returns',()=>{
  const r=new Run(77);r.extend=()=>{};
  const p={id:-4,x:150,y:90,width:100,kind:'blink'};
  r.specials=[p];
  r.giftItems=[{id:p.id,x:203,y:p.y+PERCHED_BOX_OFFSET,perched:true}];
  const pose={...r.player,x:203,y:p.y+1,landed:false,vy:-80};
  r.player=pose;
  r.tick(false); // -4 phase offset = 148, currently ghost
  assert.equal(r.gifts,0);
  assert.equal(r.giftItems.length,1);
  r.frames=100; // next tick rolls the blink back to solid
  r.player=pose;
  r.tick(false);
  assert.equal(r.gifts,1);
});
