import test from 'node:test';
import assert from 'node:assert/strict';
import {Run, startingMotion,SPIKE_STUN_TICKS} from '../src/santa/endless/ascent.ts';

test('2× executes two original movement steps in one world tick without doubling jump height',()=>{
  for(const height of [460,640,800]){
    const a=new Run(17,height),b=new Run(17,height);
    b.santaSpeed=2;
    for(let i=0;i<22;i++){
      const held=i<6;
      a.tick(held);a.tick(held);b.tick(held);
      assert.deepEqual(b.player,a.player);
      assert.equal(b.highest,a.highest);
      assert.equal(b.heightCamera,a.heightCamera);
    }
    assert.ok(a.highest>80);
    assert.equal(a.frames,44);
    assert.equal(b.frames,22);
  }
});

test('world clocks do not accelerate at 2×',()=>{
  const a=new Run(13,640),b=new Run(13,640);
  b.santaSpeed=2;
  for(const r of [a,b]){
    r.highest=40000;
    r.heightCamera=39900;
    r.player={...startingMotion(),x:110,y:39950,landed:false,vy:200,cut:true};
    r.specials=[{id:-995,x:305,y:40020,width:50,kind:'moving',travel:13,originX:305},
      {id:-996,x:223,y:40006,width:58,kind:'crumble',breakAt:5}];
    r.fallingGift.parcel={id:-100000010,x:320,y:40120};
    r.outerWalker.triggered=true;
    r.outerWalker.state={phase:'falling',x:300,y:40110,direction:1,platformId:-995,phaseFrame:0,frame:0};
  }
  for(let k=1;k<=5;k++){
    a.tick(false);b.tick(false);
    assert.equal(a.frames,k);
    assert.equal(b.frames,k);
    assert.equal(a.specials.find(p=>p.id===-995).x,b.specials.find(p=>p.id===-995).x);
    assert.equal(a.fallingGift.parcel.y,b.fallingGift.parcel.y);
    assert.deepEqual(a.outerWalker.state,b.outerWalker.state);
    assert.equal(a.specials.some(p=>p.id===-996),k<5);
    assert.equal(b.specials.some(p=>p.id===-996),k<5);
  }
});

test('a first-substep spike contact stops the second step and keeps the Classic visual timer',()=>{
  const run=new Run(77,640);
  run.santaSpeed=2;
  run.platforms=[];
  run.specials=[{id:-3,x:127,y:80,width:146,kind:'spike'}];
  run.player={...startingMotion(),x:200,y:84,vy:-320,landed:false,cut:true};
  run.tick(false);
  assert.equal(run.player.x,202.5);
  assert.equal(run.spikeHit?.platformId,-3);
  assert.equal(run.spikeStun?.ticksLeft,SPIKE_STUN_TICKS);
  const p={...run.player};
  run.tick(false);
  assert.equal(run.spikeStun?.ticksLeft,SPIKE_STUN_TICKS-1);
  assert.deepEqual(run.player,p);
});
