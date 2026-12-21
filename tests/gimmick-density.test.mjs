import test from 'node:test';
import assert from 'node:assert/strict';
import {Run, planNext, seedRandom, spikeBounds, startingMotion, startingPlatform} from '../src/santa/endless/ascent.ts';

test('more varied optional gimmicks are visible on phone and desktop without changing canonical inputs', () => {
  const baseKinds=['moving','blink','crumble','ice','boost'];
  const types=new Set();
  let runways=0;
  for(const [seed,view] of [[1,640],[2,800],[3,460],[4,640],[5,800],[6,460]]) {
    const run=new Run(seed,view), random=seedRandom(seed), visible=new Map();
    let pose=startingMotion(), base=startingPlatform;
    for(let id=1;id<=255;id++) {
      const next=planNext(pose,id,random,base);
      for(let frame=0;frame<115&&run.floor<id;frame++) {
        run.tick(frame<next.releaseAfter);
        assert.equal(run.spikeHit,undefined);
        for(const p of run.specials) {
          const screenY=view+run.heightCamera-p.y;
          if(screenY>0&&screenY<view) visible.set(p.id,p);
        }
      }
      assert.equal(run.floor,id,`seed ${seed}, viewport ${view}, row ${id}`);
      assert.deepEqual(run.player,next.landed);
      pose=next.landed;base=next.platform;
    }
    const pads=[...visible.values()];
    const spikes=pads.filter(p=>p.kind==='spike'&&p.y>=11000&&p.y<30000);
    assert.ok(spikes.length>=6,'several verified spike runways are actually in view');
    runways+=spikes.length;
    for(const p of spikes) {
      assert.equal(p.width,126);
      const center=spikeBounds(p);
      assert.deepEqual(center,{x:p.x+51,width:24},'both ends are still safe');
    }
    for(let band=0;band<5;band++) {
      const variants=pads.filter(p=>p.y>=band*6000&&p.y<(band+1)*6000&&!p.kind.endsWith('-shelf'));
      assert.ok(variants.length>=(band===0?10:3),`in-view options, seed ${seed}, 600m band ${band}`);
      for(const p of variants){assert.ok(p.id<0);if(baseKinds.includes(p.kind))types.add(p.kind);}
    }
    assert.ok(pads.filter(p=>p.id<=-19&&p.id%2!==0&&baseKinds.includes(p.kind)).length>=12,
      'additional side routes are actually visible in the playable camera');
    assert.ok(pads.some(p=>p.kind==='moving-ice'||p.kind==='moving-blink'),'mixed options appear later');
  }
  assert.ok(runways>=60,'dense verified runway cadence across the representative runs');
  assert.deepEqual([...types].sort(),baseKinds.sort());
});
