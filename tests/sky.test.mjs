import test from 'node:test';
import assert from 'node:assert/strict';
import {giftTrailCount, SKY_BANDS, skyAt, stageAt, weatherAt, reachedHomeStar, descentHeight, scenicOffsets, easeScenery, travelOffsets, nordicTravel, auroraMotion} from '../src/santa/endless/skyBands.ts';

test('altitude advances through the landscape, stars, aurora, moon and Andromeda',()=>{
  for(const [i,b] of SKY_BANDS.entries()){
    assert.equal(b.at,i<15?i*400:i===15?6200:6750);
    assert.equal(stageAt(b.at).id,b.id);
  }
  assert.equal(stageAt(999999).id,'last-orbit');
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

test('snow starts in the foothills and cuts out above the cloud tops',()=>{
  assert.ok(weatherAt(0).snow>0&&weatherAt(0).snow<.2);
  assert.ok(weatherAt(800).snow>weatherAt(400).snow);
  assert.ok(weatherAt(1290).clouds>.8);
  assert.ok(weatherAt(1290).snow>.95);
  assert.equal(weatherAt(1574).snow,0);
  assert.equal(weatherAt(1599).clouds,0);
  assert.equal(stageAt(1290).id,'clouds');
  assert.equal(stageAt(1600).id,'aurora');
});

test('the secret clear starts exactly at 7000m and descends to the snow',()=>{
  assert.equal(reachedHomeStar(69999),false);
  assert.equal(reachedHomeStar(70000),true);
  assert.equal(descentHeight(0),70000);
  assert.equal(descentHeight(1),0);
  assert.ok(descentHeight(.5)<descentHeight(.25));
});

test('presentation camera lags the physics smoothly at any frame rate',()=>{
  assert.ok(easeScenery(0,100,16)>0&&easeScenery(0,100,16)<20);
  assert.ok(Math.abs(easeScenery(easeScenery(0,100,16),100,16)-easeScenery(0,100,32))<1e-9);
  assert.equal(easeScenery(14,88,0),14);
});

test('a distant mountain moves less than foreground fog and both cross a boundary smoothly',()=>{
  const prior=scenicOffsets(1749,1360,175,800);
  const next=scenicOffsets(1751,1362,175,800);
  assert.ok(next.far>prior.far);
  assert.ok(next.near-prior.near>next.far-prior.far);
  assert.ok(next.near-prior.near<2);
});

test('vertical handoff scrolls fully out without a seam jump at either end',()=>{
  assert.deepEqual(travelOffsets(0,800),{sky:0,far:0,near:0});
  const mid=travelOffsets(.3,800);
  assert.ok(mid.near>mid.far&&mid.far>mid.sky);
  const end=travelOffsets(1,800);
  for(const value of Object.values(end)) assert.ok(Math.abs(value-800)<1e-7);
});

test('Earth panorama milestones leave time to read each landscape',()=>{
  assert.equal(nordicTravel(0),0);
  assert.equal(nordicTravel(20),.005);
  assert.ok(nordicTravel(40)<.04);
  assert.equal(nordicTravel(400),.20);
  assert.equal(nordicTravel(800),.61);
  assert.equal(nordicTravel(1110),1);
  for(let m=1;m<=1110;m+=1) {
    const step=nordicTravel(m)-nordicTravel(m-1);
    assert.ok(step>=0 && step<.002);
  }
  for(const knot of [20,40,400,800,1110]) {
    const prev=nordicTravel(knot)-nordicTravel(knot-.01);
    const next=nordicTravel(knot+.01)-nordicTravel(knot);
    assert.ok(Math.abs(prev-next)<1e-7);
  }
});

test('aurora layers drift apart gradually and settle in reduced motion',()=>{
  const start=auroraMotion(0,false), after=auroraMotion(3000,false);
  assert.ok(after.x>start.x && after.y>start.y);
  assert.ok(after.x-after.echoX>.06);
  assert.ok(after.glow-start.glow>0 && after.glow-start.glow<.10);
  assert.deepEqual(auroraMotion(0,true),auroraMotion(10000,true));
});
