import test from 'node:test';
import assert from 'node:assert/strict';
import {METEOR_ALTITUDE,Run,planNext,screenY,seedRandom,startingMotion,startingPlatform} from '../src/santa/endless/ascent.ts';

function award(run,n) {
  for(let i=0;i<n;i++){
    run.player=startingMotion();
    run.giftItems.push({id:10000+i,x:200,y:28});
    run.tick(false);
  }
}

function fall(run,held=false) {
  run.player={...run.player,y:run.heightCamera-1000,vy:-330,landed:false};
  run.tick(held);
  return run.rescue;
}

function finishFlight(run,pressAlternate=false) {
  let crest=Infinity,switched=false,defaultTarget=run.rescueFlight?.targetId;
  for(let frames=0;run.rescueFlight&&frames<120;frames++){
    const f=run.rescueFlight;
    const press=Boolean(pressAlternate&&f.phase==='descent'&&f.alternateId&&!switched);
    const alternate=f.alternateId;
    run.tick(press);
    crest=Math.min(crest,screenY(run.player.y,run.heightCamera,run.view));
    if(press){
      switched=true;
      assert.equal(run.rescueFlight?.targetId,alternate);
      assert.notEqual(run.rescueFlight?.targetId,defaultTarget);
    }
  }
  assert.equal(run.rescueFlight,undefined);
  assert.ok(run.rescueLanding);
  if(pressAlternate) assert.equal(switched,true);
  return crest;
}

function canonicalNext(seed,id) {
  const rand=seedRandom(seed);
  let pose=startingMotion(),platform=startingPlatform;
  for(let i=1;i<=id;i++){
    const hint=planNext(pose,i,rand,platform);
    ({platform,landed:pose}=hint);
    if(i===id) return hint;
  }
}

test('10, 20, 40, 80 cumulative gifts add one stored life each and never spend score',()=>{
  const run=new Run(42);
  for(const [count,stock,goal] of [[9,0,10],[1,1,20],[9,1,20],[1,2,40],[19,2,40],[1,3,80],[39,3,80],[1,4,160]]){
    award(run,count);
    assert.equal(run.extraLives,stock+1);
    assert.equal(run.nextLifeAt,goal);
  }
  const event=fall(run);
  assert.equal(event.remainingLives,4);
  assert.equal(run.gifts,80);
  assert.equal(run.nextLifeAt,160);
  finishFlight(run);
  assert.equal(run.extraLives,4);
});

test('rescue starts visibly at the bottom, reaches near the top, and lands on a canonical required platform',()=>{
  const seed=20,run=new Run(seed,640);
  award(run,10);
  const event=fall(run,true);
  assert.ok(event);
  assert.ok(screenY(event.y,run.heightCamera,640)>610);
  assert.equal(run.rescueFlight?.phase,'rise');
  assert.equal(run.extraLives,1);
  const target=run.platforms.find(p=>p.id===event.platformId);
  const heightBefore=run.highest;
  assert.ok(target&&target.id>=0&&!target.kind);
  assert.ok(finishFlight(run)<70);
  assert.equal(run.highest,heightBefore);
  assert.deepEqual(run.player,target.id?canonicalNext(seed,target.id).landed:startingMotion());
  assert.equal(run.player.y,target.y);
  assert.ok(screenY(run.player.y,run.heightCamera,640)<640);
  const next=canonicalNext(seed,target.id+1);
  for(let i=0;i<115&&run.floor<next.platform.id;i++) run.tick(i<next.releaseAfter);
  assert.equal(run.floor,next.platform.id);
  assert.deepEqual(run.player,next.landed);
});

test('one fresh descent press chooses another real platform without consuming another life',()=>{
  const run=new Run(14);
  award(run,20);
  const event=fall(run,true);
  assert.equal(run.extraLives,2);
  const alternate=run.rescueFlight?.alternateId;
  assert.ok(alternate&&alternate!==event.platformId);
  finishFlight(run,true);
  const platform=run.platforms.find(p=>p.id===alternate);
  assert.equal(run.player.y,platform.y);
  assert.deepEqual(run.player,canonicalNext(14,alternate).landed);
  assert.equal(run.extraLives,2);
  assert.equal(run.gifts,20);
  assert.equal(run.rescue,undefined);
});

test('a culled checkpoint is made visible again with its original next platform, never its old gifts',()=>{
  const run=new Run(61,360);
  award(run,10);
  const originalNext=run.platforms.find(p=>p.id===1);
  run.highest=Math.min(originalNext.y-1,110);
  run.heightCamera=95;
  const oldY=screenY(startingPlatform.y,run.heightCamera,360);
  assert.ok(oldY>=360);
  const event=fall(run);
  assert.equal(event.platformId,0);
  assert.ok(run.platforms.includes(startingPlatform));
  assert.ok(run.platforms.includes(originalNext));
  assert.ok(screenY(startingPlatform.y,run.heightCamera,360)<360);
  assert.equal(run.giftItems.some(g=>g.id>=10000),false);
  finishFlight(run);
  const resume=canonicalNext(61,1);
  for(let i=0;i<115&&run.floor<1;i++) run.tick(i<resume.releaseAfter);
  assert.deepEqual(run.player,resume.landed);
  assert.equal(run.gifts,10);
  assert.equal(run.extraLives,1);
  assert.equal(run.nextLifeAt,20);
});

test('the last stored life is spent once, and a later unprotected fall is actual game over',()=>{
  const run=new Run(7);
  assert.equal(run.extraLives,1);
  assert.equal(fall(run).remainingLives,0);
  finishFlight(run);
  assert.equal(run.gifts,0);
  assert.equal(fall(run),undefined);
  assert.equal(run.over,true);
  const saved=new Run(7);
  fall(saved);
  finishFlight(saved);
  const frame = saved.frames;
  saved.tick(false);
  assert.equal(saved.frames,frame+1);
  assert.equal(saved.rescueLanding,undefined);
  assert.equal(fall(saved),undefined);
  assert.equal(saved.over,true);
  assert.equal(saved.gifts,0);
});

test('a late fall at meteor altitude still restores a real seeded continuation',()=>{
  for(const seed of [1,14,77]){
    const run=new Run(seed,640),rand=seedRandom(seed);
    award(run,10);
    // The fixture awards through the normal pickup path. Re-center only
    // the starting pose to run known canonical launch inputs from frame one.
    run.player=startingMotion();
    let pose=startingMotion(),platform=startingPlatform;
    for(let id=1;id<=620&&run.highest<METEOR_ALTITUDE;id++){
      const next=planNext(pose,id,rand,platform);
      for(let i=0;i<115&&run.floor<id;i++) run.tick(i<next.releaseAfter);
      assert.equal(run.floor,id);
      ({platform,landed:pose}=next);
    }
    assert.ok(run.highest>=METEOR_ALTITUDE);
    const event=fall(run);
    assert.ok(event&&event.platformId>0);
    finishFlight(run);
    const next=canonicalNext(seed,event.platformId+1);
    for(let i=0;i<115&&run.player.y!==next.platform.y;i++) run.tick(i<next.releaseAfter);
    assert.deepEqual(run.player,next.landed);
  }
});


test('the initial rescue works across seeds and short or tall viewports without collecting gifts',()=>{
  for(const view of [360, 640, 800]) for(let seed=0;seed<24;seed++){
    const run=new Run(seed,view);
    const event=fall(run);
    assert.equal(event?.remainingLives,0);
    assert.equal(run.over,false);
    finishFlight(run);
    assert.equal(run.player.y,run.platforms.find(p=>p.id===event.platformId)?.y);
  }
});
