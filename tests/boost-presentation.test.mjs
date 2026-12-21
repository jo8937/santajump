import test from 'node:test';
import assert from 'node:assert/strict';
import {BoostPresentation,boostStrength} from '../src/santa/scenes/boostPresentation.ts';
import {easeScenery} from '../src/santa/endless/skyBands.ts';

function create(reducedMotion=false) {
  const graphics={
    calls:[], depth:Infinity, setDepth(v){this.depth=v;return this},
    clear(){this.calls=[];return this}, lineStyle(){return this},
    lineBetween(...xy){this.calls.push(xy);return this},
  };
  let count=0;
  const effect=new BoostPresentation({add:{graphics(){count++;return graphics}}},400,720,reducedMotion);
  return {effect,graphics,graphicsCount:()=>count};
}

test('only explicit boost launch speeds catch-up, with normal easing for retreat and after crest',()=>{
  const {effect}=create();
  const normal=easeScenery(30,390,16);
  assert.equal(effect.follow(30,390,16,15,1100),normal);
  effect.start(20);
  assert.ok(effect.follow(30,390,16,40,1100)>normal*2);
  assert.equal(effect.follow(390,30,16,40,1100),easeScenery(390,30,16));
  assert.equal(effect.follow(30,390,16,40,0),normal);
  assert.equal(effect.follow(30,390,16,1500,1100),normal);
  effect.reset();
  assert.equal(effect.follow(30,390,16,42,1100),normal);
});

test('bounded streaks move downward strictly in the margins, then clear on crest',()=>{
  const {effect,graphics}=create();
  effect.start(0);
  effect.paint(55,980);
  const first=graphics.calls.map(line=>[...line]);
  assert.equal(first.length,24);
  assert.ok(graphics.depth<0);
  for(const [x,y,ex,ey] of first) {
    assert.ok((x<22&&ex<22)||(x>378&&ex>378));
    assert.ok(y>=136&&ey>=y&&ey<=720);
  }
  effect.paint(70,850);
  assert.notDeepEqual(graphics.calls,first);
  assert.ok(graphics.calls[0][1]>first[0][1]);
  effect.paint(200,-20);
  effect.paint(205,980);
  assert.deepEqual(graphics.calls,[]);
});

test('reduced motion uses the existing easing and never allocates the overlay',()=>{
  const {effect,graphicsCount}=create(true);
  effect.start(120);
  effect.paint(160,1000);
  assert.equal(graphicsCount(),0);
  assert.equal(effect.follow(0,100,16,160,1000),easeScenery(0,100,16));
  assert.equal(boostStrength(50,1100,true),0);
  assert.ok(boostStrength(50,320,false)<boostStrength(50,850,false));
});
