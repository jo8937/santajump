import test from 'node:test';
import assert from 'node:assert/strict';
import {giftTrailCount, SKY_BANDS, skyAt, stageAt} from '../src/santa/endless/skyBands.ts';

test('altitude advances through the landscape, stars, aurora, moon and Andromeda',()=>{
  for(const b of SKY_BANDS) assert.equal(stageAt(b.at).id,b.id);
  assert.equal(stageAt(999999).id,'andromeda');
  assert.equal(stageAt(-30).id,'snowfield');
});

test('backdrop transitions smoothly and stays continuous at every endpoint',()=>{
  for(const [i,band] of SKY_BANDS.entries()) {
    if(!i) continue;
    const {at,blend}=band;
    const mid=skyAt(at-blend/2);
    assert.deepEqual(mid,{low:i-1,high:i,mix:.5});
    assert.ok(skyAt(at-blend+.001).mix<.0001);
    assert.ok(skyAt(at-.001).mix>.9999);
    assert.equal(skyAt(at).low,i);
  }
});

test('gift milestones add only up to three visual trail stars',()=>{
  assert.deepEqual([0,4,5,11,12,24,25,10000].map(giftTrailCount),[0,0,1,1,2,2,3,3]);
});
