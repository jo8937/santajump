import test from 'node:test';
import assert from 'node:assert/strict';
import {Run} from '../src/santa/endless/ascent.ts';
import {platformGiftValue,PERCHED_BOX_OFFSET} from '../src/santa/endless/giftBox.ts';

test('green boxes are rare and deterministic per map, independent of pickup order',()=>{
  const rolls=(seed)=>Array.from({length:2048},(_,i)=>platformGiftValue(seed,i-1024));
  const a=rolls(77);
  assert.deepEqual(a,rolls(77));
  assert.notDeepEqual(a,rolls(78));
  assert.ok(a.every(v=>v===1||v===10));
  const count=a.filter(v=>v===10).length;
  assert.ok(count>36&&count<96);
  const run=new Run(77),other=new Run(77);
  assert.deepEqual(run.giftItems,other.giftItems);
  assert.ok(run.giftItems.length>0);
  for(const g of run.giftItems){
    assert.equal(g.value??1,platformGiftValue(77,g.id));
    const p=[...run.platforms,...run.specials].find(p=>p.id===g.id);
    assert.ok(p);
    assert.equal(g.y-PERCHED_BOX_OFFSET,p.y);
    assert.ok(g.x>=p.x&&g.x<=p.x+p.width);
  }
});

test('a physically collected green box grants ten and credits crossed life milestones once',()=>{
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
