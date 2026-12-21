import test from 'node:test';
import assert from 'node:assert/strict';
import {METEOR_ALTITUDE, METEOR_WARNING_FRAMES, planNext, Run, seedRandom, startingMotion, startingPlatform} from '../src/santa/endless/ascent.ts';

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

test('canonical paths still reach the secret-clear altitude through real meteor impacts',()=>{
  let impacts=0, involvedSeeds=0;
  for(let seed=1;seed<=14;seed++){
    const run=new Run(seed),random=seedRandom(seed);
    let prev=startingMotion(),previous=startingPlatform,seen=0;
    for(let id=1;id<=620&&run.highest<HOME_STAR_METERS*10;id++){
      const next=planNext(prev,id,random,previous);
      for(let tick=0;tick<115&&run.floor<id;tick++){
        run.tick(tick<next.releaseAfter);
        if(run.meteorImpact?.frame===run.frames)seen++;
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
