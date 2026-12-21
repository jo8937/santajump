import test from 'node:test';
import assert from 'node:assert/strict';
import {Run, planNext, seedRandom, startingMotion, startingPlatform} from '../src/santa/endless/ascent.ts';

test('occasional late boost routes exceed normal and charged jump height, then rejoin real ascending ground',()=>{
  for(const [seed,view] of [[1,640],[2,800]]) {
    const run=new Run(seed,view),random=seedRandom(seed);
    let pose=startingMotion(),base=startingPlatform,played=false;
    for(let id=1;id<=320;id++) {
      const route=run.recentLargeBoost;
      if(route?.fromId===run.floor) {
        const option=run.specials.find(p=>p.id===route.platformId);
        const target=run.platforms.find(p=>p.id===route.targetId);
        assert.ok(option&&target);
        assert.ok(target.y-option.y>475,'out of range of the charged ground jump (>450px)');
        for(let j=0;j<route.wait;j++)run.tick(false);
        for(let j=0;j<route.approach;j++)run.tick(j<route.hold);
        assert.ok(run.player.landed);
        assert.equal(run.player.y,option.y);
        run.tick(false);
        assert.equal(run.boostLaunch?.platformId,option.id);
        for(let j=1;j<route.flight;j++)run.tick(false);
        assert.equal(run.floor,route.targetId);
        assert.equal(run.player.y,target.y);
        assert.equal(run.player.landed,true);
        for(let j=0;j<route.exitWait;j++)run.tick(false);
        for(let j=0;j<100&&run.floor<route.exitId;j++)run.tick(j<route.exitHold);
        assert.equal(run.floor,route.exitId,'live route rejoins the following required ascent');
        assert.equal(run.spikeHit,undefined);
        played=true;
        break;
      }
      const next=planNext(pose,id,random,base);
      for(let frame=0;frame<115&&run.floor<id;frame++)run.tick(frame<next.releaseAfter);
      assert.equal(run.floor,id);
      assert.deepEqual(run.player,next.landed);
      pose=next.landed;base=next.platform;
    }
    assert.equal(played,true,`seed ${seed}, viewport ${view}`);
  }
});

for(const [seed,view,count] of [[3,460,2],[6,460,3],[77,460,3]])test(`generated ${count}-pad relay replays every automatic bounce (seed ${seed})`,()=>{
  const run=new Run(seed,view),random=seedRandom(seed);
  let pose=startingMotion(),base=startingPlatform;
  for(let id=1;id<=110;id++) {
    const route=run.recentBoostChain;
    if(route?.fromId===run.floor&&route.padIds.length===count){
      for(let j=0;j<route.wait;j++)run.tick(false);
      for(let j=0;j<route.approach;j++)run.tick(j<route.hold);
      for(const [leg,padId] of route.padIds.entries()){
        assert.equal(run.player.y,run.specials.find(p=>p.id===padId)?.y);
        assert.equal(run.player.landed,true);
        run.tick(false);
        assert.equal(run.boostLaunch?.platformId,padId);
        assert.ok(run.player.vy>1500);
        for(let j=1;j<route.flights[leg];j++)run.tick(false);
      }
      assert.equal(run.floor,route.targetId);
      for(let j=0;j<route.exitWait;j++)run.tick(false);
      for(let j=0;j<100&&run.floor<route.exitId;j++)run.tick(j<route.exitHold);
      assert.equal(run.floor,route.exitId);
      return;
    }
    const next=planNext(pose,id,random,base);
    for(let frame=0;frame<115&&run.floor<id;frame++)run.tick(frame<next.releaseAfter);
    assert.equal(run.floor,id);
    assert.deepEqual(run.player,next.landed);
    pose=next.landed;base=next.platform;
  }
  assert.fail('no generated relay');
});

test('boost chains recur across early and middle ascent without affecting baseline landings',()=>{
  const seed=1,run=new Run(seed,640),random=seedRandom(seed),encounters=[];
  let pose=startingMotion(),base=startingPlatform;
  for(let id=1;id<277;id++){
    const route=run.recentBoostChain;
    if(route?.fromId===run.floor)encounters.push({height:run.player.y/10,pads:route.padIds.length});
    const next=planNext(pose,id,random,base);
    for(let frame=0;frame<115&&run.floor<id;frame++)run.tick(frame<next.releaseAfter);
    assert.equal(run.floor,id);
    assert.deepEqual(run.player,next.landed);
    pose=next.landed;base=next.platform;
  }
  assert.ok(encounters.length>=4);
  assert.ok(encounters[0].height<900&&encounters.at(-1).height>3200);
  assert.deepEqual([...new Set(encounters.map(p=>p.pads))].sort(),[2,3]);
});
