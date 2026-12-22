import test from 'node:test';
import assert from 'node:assert/strict';
import {METEOR_ALTITUDE, METEOR_WARNING_FRAMES, meteorCooldownFrames, planNext, Run, seedRandom, startingMotion, startingPlatform} from '../src/santa/endless/ascent.ts';

import {HOME_STAR_METERS} from '../src/santa/endless/altitude.ts';

function fixture(seed=63, altitude=METEOR_ALTITUDE){
  const run=new Run(seed);
  run.highest=altitude;
  run.heightCamera=altitude-216;
  run.player={...startingMotion(),x:200,y:altitude};
  const stable={id:501,x:0,y:altitude,width:400};
  const target={id:-502,x:44,y:altitude+112,width:85,kind:'ice'};
  run.platforms=[stable];
  run.specials=[target];
  run.giftItems=[{id:target.id,x:target.x+target.width/2,y:target.y+34}];
  return {run,stable,target};
}

test('warning is seeded, lasts over one second, and destroys only the indicated option',()=>{
  const one=fixture(),two=fixture();
  one.run.tick(false);two.run.tick(false);
  assert.deepEqual(one.run.meteor,two.run.meteor);
  const ev=one.run.meteor;
  assert.equal(ev.platformId,one.target.id);
  assert.equal(ev.impact-ev.started,METEOR_WARNING_FRAMES);
  while(one.run.frames<ev.impact-1)one.run.tick(false);
  assert.ok(one.run.specials.some(p=>p.id===ev.platformId));
  assert.ok(one.run.giftItems.some(g=>g.id===ev.platformId));
  one.run.tick(false);
  assert.equal(one.run.meteorImpact?.frame,ev.impact);
  assert.ok(!one.run.specials.some(p=>p.id===ev.platformId));
  assert.ok(!one.run.giftItems.some(g=>g.id===ev.platformId));
  assert.ok(one.run.platforms.includes(one.stable));
  assert.equal(one.run.player.y,one.stable.y);
});

test('no meteor targets a positive ID, including a malformed notice',()=>{
  const {run,stable}=fixture();
  run.specials=[];
  run.meteor={platformId:stable.id, started:0, impact:1, fromLeft:true};
  run.tick(false);
  assert.ok(run.platforms.includes(stable));
  assert.equal(run.meteorImpact,undefined);
});

test('meteors are disabled before deep space',()=>{
  const {run}=fixture(63,METEOR_ALTITUDE-1);
  run.tick(false);
  assert.equal(run.meteor,undefined);
});

test('canonical paths reach 7000m through real meteor impacts, including the fastest band',()=>{
  let impacts=0,involvedSeeds=0,finalBandWarnings=0;
  for(let seed=1;seed<=14;seed++){
    const run=new Run(seed),random=seedRandom(seed);
    let prev=startingMotion(),previous=startingPlatform,seen=0;
    for(let id=1;id<=620&&run.highest<HOME_STAR_METERS*10;id++){
      const next=planNext(prev,id,random,previous);
      for(let tick=0;tick<115&&run.floor<id;tick++){
        run.tick(tick<next.releaseAfter);
        if(run.meteorImpact?.frame===run.frames)seen++;
        if(run.highest>=67500&&run.meteor?.started===run.frames)finalBandWarnings++;
      }
      assert.equal(run.floor,id,'canonical landing seed '+seed);
      assert.deepEqual(run.player,next.landed);
      prev=next.landed;
      previous=next.platform;
    }
    assert.ok(run.highest>=HOME_STAR_METERS*10);
    impacts+=seen;
    if(seen)involvedSeeds++;
  }
  assert.ok(impacts>10);
  assert.ok(involvedSeeds>=8);
  assert.ok(finalBandWarnings>=5,'regular routes encounter final-cadence warnings');
});

test('an occupied target disappears before collision and does not grant a phantom jump',()=>{
  const {run,target,stable}=fixture();
  run.player={...startingMotion(),x:target.x+target.width/2,y:target.y};
  run.meteor={platformId:target.id,started:0,impact:1,fromLeft:true};
  run.tick(true);
  assert.ok(run.meteorImpact);
  assert.equal(run.player.landed,false);
  assert.ok(run.player.vy<0);
  assert.ok(run.platforms.includes(stable));
});


test('meteor rest steps down with altitude without overlapping the full warning',()=>{
  const bands=[[4400,110,200],[4800,85,140],[5200,64,104],[5600,45,76],[5900,38,64],[6200,26,48],[6750,20,38],[7000,20,38]];
  const intervals=[];
  for(const [meters,min,max] of bands){
    assert.equal(meteorCooldownFrames(meters*10,0),min);
    assert.equal(meteorCooldownFrames(meters*10,.99999),max);
    const {run,stable,target}=fixture(63,meters*10);
    const notices=[];
    for(let frame=1;frame<=900;frame++){
      run.frames=frame;
      const before=run.meteor;
      run.updateMeteor();
      if(!before&&run.meteor){
        assert.equal(run.meteor.platformId,target.id);
        assert.equal(run.meteor.impact-run.meteor.started,METEOR_WARNING_FRAMES);
        if(notices.length){
          const gap=frame-notices.at(-1).impact;
          assert.ok(gap>=min&&gap<=max,'one full telegraph before a separate seeded rest');
        }
        notices.push(run.meteor);
      }
      if(run.meteorImpact?.frame===frame)run.specials.push(target);
    }
    assert.ok(run.platforms.includes(stable));
    intervals.push(notices.map((notice,i)=>i?notice.started-notices[i-1].impact:0)[1]);
  }
  for(let i=1;i<intervals.length-1;i++)
    assert.ok(intervals[i]<intervals[i-1],'same draw means shorter rest each time');
  assert.equal(intervals.at(-1),intervals.at(-2));
});

test('a faster altitude band only shortens the inter-impact rest, never a warning already in flight',()=>{
  const {run,target}=fixture();
  run.frames=1;
  run.updateMeteor();
  const first=run.meteor;
  run.highest=70000;
  run.frames=first.impact-1;
  run.updateMeteor();
  assert.equal(run.meteor,first);
  run.frames=first.impact;
  run.updateMeteor();
  assert.equal(run.meteor,undefined);
  assert.equal(run.meteorImpact?.frame,first.impact);
  run.specials.push(target);
  for(let frame=first.impact+1;frame<=first.impact+38&&!run.meteor;frame++){
    run.frames=frame;
    run.updateMeteor();
  }
  assert.ok(run.meteor,'higher band applies to the already queued rest');
  assert.ok(run.meteor.started-first.impact>=20);
});

test('stellar debris has its own pressure bands without altering standard meteor cooldowns',()=>{
  for(const [meters,min,max] of [[7000,120,175],[8000,84,130],[8800,128,190],[9400,52,89]]){
    assert.equal(meteorCooldownFrames(meters*10,0,true),min);
    assert.equal(meteorCooldownFrames(meters*10,.99999,true),max);
    assert.equal(meteorCooldownFrames(meters*10,0),20);
  }
});
