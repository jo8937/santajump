import test from 'node:test';
import assert from 'node:assert/strict';
import {skillPopupMotion} from '../src/santa/scenes/skillUnlockPopup.ts';

test('arcade skill callout quickly enters, settles to read, and leaves in 1.23s',()=>{
  const initial=skillPopupMotion(0,false),impact=skillPopupMotion(150,false);
  const settled=skillPopupMotion(300,false),exit=skillPopupMotion(1100,false);
  assert.equal(initial.alpha,0);assert.ok(initial.x<0);
  assert.equal(impact.alpha,1);assert.ok(impact.scale>1);assert.ok(impact.burst>0);
  assert.equal(settled.scale,1);assert.equal(settled.x,0);
  assert.ok(exit.x>0&&exit.alpha<1);
  assert.equal(skillPopupMotion(1230,false).visible,false);
});

test('reduced motion holds position and scale, without burst or movement',()=>{
  for(const time of [0,90,150,300,890,1100,1229,1230]){
    const m=skillPopupMotion(time,true);
    assert.equal(m.x,0);assert.equal(m.y,0);assert.equal(m.scale,1);assert.equal(m.burst,0);
  }
});
