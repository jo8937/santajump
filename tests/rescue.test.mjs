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

test('5, 10, 20, 40, 80 cumulative gifts add one stored life each and never spend score',()=>{
  const run=new Run(42);
  for(const [count,stock,goal] of [[4,0,5],[1,1,10],[4,1,10],[1,2,20],[9,2,20],[1,3,40],[19,3,40],[1,4,80],[39,4,80],[1,5,160]]){
    award(run,count);
    assert.equal(run.extraLives,stock+2);
    assert.equal(run.nextLifeAt,goal);
  }
  const event=fall(run);
  assert.equal(event.remainingLives,6);
  assert.equal(run.gifts,80);
  assert.equal(run.nextLifeAt,160);
  finishFlight(run);
  assert.equal(run.extraLives,6);
});

test('rescue starts visibly at the bottom, reaches near the top, and lands on a canonical required platform',()=>{
  const seed=20,run=new Run(seed,640);
  award(run,10);
  const event=fall(run,true);
  assert.ok(event);
  assert.ok(screenY(event.y,run.heightCamera,640)>610);
  assert.equal(run.rescueFlight?.phase,'rise');
  assert.equal(run.extraLives,3);
  const target=run.platforms.find(p=>p.id===event.platformId);
  const heightBefore=run.highest;
  assert.ok(target&&target.id>=0&&!target.kind);
  assert.ok(finishFlight(run)<run.view*.26,'the camera follows Santa within the top quarter');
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
  assert.equal(run.extraLives,4);
  const alternate=run.rescueFlight?.alternateId;
  assert.ok(alternate&&alternate!==event.platformId);
  finishFlight(run,true);
  const platform=run.platforms.find(p=>p.id===alternate);
  assert.equal(run.player.y,platform.y);
  assert.deepEqual(run.player,canonicalNext(14,alternate).landed);
  assert.equal(run.extraLives,4);
  assert.equal(run.gifts,20);
  assert.equal(run.rescue,undefined);
});

test('an offscreen checkpoint is skipped instead of dragging the camera back',()=>{
  const seed=61,view=360,run=new Run(seed,view);
  award(run,10);
  const origin=run.platforms.find(p=>p.id===0);
  const first=run.platforms.find(p=>p.id===1);
  run.highest=Math.min(first.y-1,110);
  run.heightCamera=95;
  assert.ok(screenY(startingPlatform.y,run.heightCamera,view)>=view);
  const camera=run.heightCamera,score=run.highest,event=fall(run);
  const local=run.platforms.find(p=>p.id===event.platformId);
  assert.ok(local&&local.id>0);
  assert.ok(screenY(local.y,camera,view)>=0&&screenY(local.y,camera,view)<view);
  assert.equal(run.heightCamera,camera);
  assert.ok(!run.platforms.includes(origin));
  finishFlight(run);
  assert.ok(run.heightCamera>=camera);
  assert.deepEqual(run.player,canonicalNext(seed,local.id).landed);
  assert.equal(run.highest,score);
  assert.equal(run.gifts,10);
  assert.equal(run.extraLives,3);
  assert.equal(run.nextLifeAt,20);
});

for(const view of [360,640,800]) for(const speed of [1,2]){
  test(`falling after a pan tracks monotonically into an on-screen star rescue at ${view}px/${speed}×`,()=>{
    const seed=77,run=new Run(seed,view);
    let from=startingMotion(),base=startingPlatform,random=seedRandom(seed);
    for(let id=1;id<=16;id++){
      const h=planNext(from,id,random,base);
      for(let t=0;t<115&&run.floor<id;t++)run.tick(t<h.releaseAfter);
      assert.equal(run.floor,id);
      from=h.landed;base=h.platform;
    }
    run.heightCamera=Math.max(0,run.heightCamera-view*.42);
    run.santaSpeed=speed;
    const camera=run.heightCamera,highest=run.highest;
    const result=fall(run);
    assert.ok(result);
    const flight=run.rescueFlight;
    for(const id of [flight.targetId,flight.alternateId]){
      if(id===undefined)continue;
      const p=run.platforms.find(p=>p.id===id);
      assert.ok(p);
      assert.ok(screenY(p.y,camera,view)>=0&&screenY(p.y,camera,view)<view);
    }
    assert.equal(run.heightCamera,camera);
    let prior=camera,didSwitch=false;
    for(let n=0;n<120&&run.rescueFlight;n++){
      const f=run.rescueFlight;
      const switchNow=f.phase==='descent'&&!didSwitch&&f.alternateId!==undefined;
      didSwitch ||= switchNow;
      run.tick(switchNow);
      assert.ok(run.heightCamera>=prior,'rescue never scrolls back down');
      assert.ok(run.heightCamera-prior<view*.025,'each local camera step is gradual');
      prior=run.heightCamera;
    }
    assert.equal(didSwitch,flight.alternateId!==undefined);
    assert.equal(run.rescueLanding?.platformId,flight.alternateId??flight.targetId);
    assert.ok(run.heightCamera>camera,'the viewport had room to rise');
    assert.equal(run.highest,highest);
    assert.ok(screenY(run.player.y,run.heightCamera,view)>=0&&screenY(run.player.y,run.heightCamera,view)<view);
  });
}

test('a high on-screen landing eases back into normal camera following without a first-frame snap',()=>{
  const run=new Run(77,640);
  const platform={id:30,x:90,y:1340,width:110},next={id:31,x:105,y:1430,width:110};
  run.heightCamera=960;
  run.highest=1400;
  run.platforms=[platform,next];
  run.specials=[];
  run.extend=()=>{};
  for(const p of [platform,next])run.anchors.set(p.id,{platform:p,pose:{...startingMotion(),x:142,y:p.y}});
  const camera=run.heightCamera,event=fall(run);
  assert.equal(event?.platformId,platform.id);
  finishFlight(run);
  assert.ok(run.heightCamera>camera);
  let advanced=false;
  for(let i=0;i<6;i++){
    const before=run.heightCamera;
    run.tick(false);
    const delta=run.heightCamera-before;
    assert.ok(delta<=run.view*.022+.001);
    if(delta>0)advanced=true;
  }
  assert.ok(advanced);
});

test('two hats grant one rescue; the second fall spends the last hat and ends the run',()=>{
  const run=new Run(7);
  assert.equal(run.extraLives,2);
  for(const remaining of [1]){
    assert.equal(fall(run).remainingLives,remaining);
    finishFlight(run);
    assert.equal(run.extraLives,remaining);
    assert.equal(run.gifts,0);
  }
  const frame=run.frames;
  run.tick(false);
  assert.equal(run.frames,frame+1);
  assert.equal(run.rescueLanding,undefined);
  assert.equal(fall(run),undefined);
  assert.equal(run.extraLives,0);
  assert.equal(run.rescueFlight,undefined);
  assert.equal(run.over,true);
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
    assert.equal(event?.remainingLives,1);
    assert.equal(run.over,false);
    finishFlight(run);
    assert.equal(run.player.y,run.platforms.find(p=>p.id===event.platformId)?.y);
  }
});

test('if the viewport contains only melting footing, rescue eases to the nearest intact anchor above it',()=>{
  const view=640,run=new Run(77,view);
  run.heightCamera=1000;run.highest=1590;
  run.extend=()=>{};
  const softened={id:7,x:110,y:1180,width:100,melt:1};
  const vanished={id:8,x:112,y:1370,width:100,melt:3};
  const above={id:9,x:145,y:1550,width:105};
  const next={id:10,x:195,y:1660,width:105};
  const beyond={id:11,x:210,y:1770,width:105};
  run.platforms=[softened,vanished,above,next,beyond];run.specials=[];run.anchors.clear();
  for(const p of run.platforms)run.anchors.set(p.id,{platform:p,pose:{...startingMotion(),x:p.x+45,y:p.y}});
  const original=run.heightCamera,event=fall(run);
  assert.equal(event?.platformId,above.id);
  assert.equal(run.heightCamera,original,'no instant reframe on the rescue frame');
  assert.equal(softened.meltBreakAt,undefined);
  let prior=original,highestCamera=original;
  for(let i=0;run.rescueFlight&&i<120;i++){
    run.tick(false);
    assert.ok(run.heightCamera>=prior);
    assert.ok(run.heightCamera-prior<view*.055);
    highestCamera=Math.max(highestCamera,run.heightCamera);
    assert.ok(screenY(run.player.y,run.heightCamera,view)>=0);
    assert.ok(screenY(run.player.y,run.heightCamera,view)<view);
    prior=run.heightCamera;
  }
  assert.ok(run.heightCamera>original);
  assert.equal(highestCamera,run.heightCamera,'touchdown stays in the settled viewport');
  assert.equal(run.rescueLanding?.platformId,above.id);
  assert.equal(run.player.y,above.y);
  assert.equal(run.extraLives,1);
  assert.equal(run.highest,1590);
  assert.ok(!run.platforms.includes(vanished));
  assert.equal(softened.meltBreakAt,undefined);
});

test('real upward rescue culls and melts a departing platform only once on landing',()=>{
  const r=new Run(77,640);
  r.heightCamera=1000;r.highest=1300;r.extend=()=>{};
  const anchor={id:9,x:145,y:1160,width:105},next={id:10,x:220,y:1290,width:105};
  const atEdge={id:-15,x:150,y:880,width:95,kind:'walker-ledge'};
  r.platforms=[anchor,next];r.specials=[atEdge];r.anchors.clear();
  for(const p of r.platforms)r.anchors.set(p.id,{platform:p,pose:{...startingMotion(),x:p.x+45,y:p.y}});
  assert.ok(fall(r));
  let temporarilyOffscreen=false,last=r.heightCamera;
  for(let i=0;r.rescueFlight&&i<120;i++){
    r.tick(false);
    temporarilyOffscreen ||= screenY(atEdge.y,r.heightCamera,r.view)>=r.view;
    assert.ok(Math.abs(r.heightCamera-last)<r.view*.055);
    last=r.heightCamera;
  }
  assert.ok(temporarilyOffscreen);
  assert.ok(!r.specials.includes(atEdge),'an offscreen platform is never available as bonus footing');
  assert.equal(atEdge.melt,1);
  assert.ok(r.heightCamera>1000);
});

test('practice starts at 99, spends stock, and does not silently revive from zero',()=>{
  const r=new Run(77,640,true);
  assert.equal(r.extraLives,99);
  award(r,5);
  assert.equal(r.extraLives,100);
  assert.equal(fall(r)?.remainingLives,99);
  finishFlight(r);
  r.stock=1;
  assert.equal(fall(r),undefined);
  assert.equal(r.rescueFlight,undefined);
  assert.equal(r.over,true);
  assert.equal(r.extraLives,0);
});

for(const cause of ['fall','spike','walker']){
  test(`${cause} rescue skips melted primary and alternate landings even when they are closer`,()=>{
    const r=new Run(77,640);
    r.heightCamera=1000;r.highest=1500;r.extend=()=>{};
    const melted={id:7,x:95,y:1150,width:100,melt:1};
    const solid={id:8,x:160,y:1270,width:100};
    const anotherMelt={id:9,x:205,y:1400,width:100,melt:1};
    const above={id:10,x:190,y:1510,width:100};
    const next={id:11,x:140,y:1640,width:100};
    r.platforms=[melted,solid,anotherMelt,above,next];r.specials=[];r.anchors.clear();
    for(const p of r.platforms)r.anchors.set(p.id,{platform:p,pose:{...startingMotion(),x:p.x+45,y:p.y}});
    const impact={x:142,y:1138};
    if(cause==='fall')fall(r);
    else{
      r.spikeStun={...impact,platformId:-1,frame:r.frames,ticksLeft:1,totalTicks:1,cause};
      r.tick(false);
      assert.deepEqual({x:r.rescue.x,y:r.rescue.y},impact);
    }
    assert.equal(r.rescue?.platformId,solid.id);
    assert.equal(r.rescueFlight?.alternateId,undefined);
    finishFlight(r);
    assert.ok(r.heightCamera>=1000);
    assert.equal(r.player.y,solid.y);
    r.tick(true);
    assert.ok(r.player.vy>0);
    assert.equal(melted.melt,1);
    assert.equal(anotherMelt.melt,1);
  });
}
