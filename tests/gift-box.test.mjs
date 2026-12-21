import test from 'node:test';
import assert from 'node:assert/strict';
import {Run} from '../src/santa/endless/ascent.ts';
import {platformGiftValue} from '../src/santa/endless/giftBox.ts';

test('gold boxes are rare and deterministic per map, independent of pickup order',()=>{
  const rolls=(seed)=>Array.from({length:2048},(_,i)=>platformGiftValue(seed,i-1024));
  const a=rolls(77);
  assert.deepEqual(a,rolls(77));
  assert.notDeepEqual(a,rolls(78));
  assert.ok(a.every(v=>v===1||v===10));
  const count=a.filter(v=>v===10).length;
  assert.ok(count>36&&count<96);
  const run=new Run(77),other=new Run(77);
  assert.deepEqual(run.giftItems,other.giftItems);
  for(const g of run.giftItems)assert.equal(g.value??1,platformGiftValue(77,g.id));
});

test('a physically collected gold box grants ten and credits crossed life milestones once',()=>{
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

test('a bonus across 160 grants the last life and never grants points above 300',()=>{
  const r=new Run(77);
  for(let id=0;id<156;id++)r.pickUpGift({id:1000+id,x:0,y:0});
  assert.equal(r.nextLifeAt,160);
  r.pickUpGift({id:9000,x:0,y:0,value:10});
  assert.equal(r.nextLifeAt,undefined);
  assert.equal(r.extraLives,8);
  r.gifts=296;
  r.pickUpGift({id:9001,x:0,y:0,value:10});
  assert.equal(r.gifts,300);
  assert.equal(r.giftPickups.at(-1).credited,4);
  r.pickUpGift({id:9002,x:0,y:0,value:10});
  assert.equal(r.extraLives,8);
  assert.equal(r.giftPickups.at(-1).id,9001);
});
