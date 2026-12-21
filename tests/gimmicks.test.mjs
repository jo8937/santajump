import test from 'node:test';
import assert from 'node:assert/strict';
import {planNext, Run, REST_PLATFORM_WIDTH, SPIKE_RUNWAY_METERS, seedRandom, startingMotion, startingPlatform, step} from '../src/santa/endless/ascent.ts';

test('same-height optional gimmicks leave room next to their required platform', () => {
  const found=new Set();
  let checked=0;
  for(const seed of [2,4,7,77]){
    const run=new Run(seed),rng=seedRandom(seed);
    let last=startingMotion(),base=startingPlatform;
    for(let id=1;id<=180;id++){
      const next=planNext(last,id,rng,base);
      for(let frame=0;frame<115&&run.floor<id;frame++)run.tick(frame<next.releaseAfter);
      assert.equal(run.floor,id);
      for(const p of run.specials){
        found.add(p.kind);
        if(p.kind==='spike')assert.ok(p.y>=SPIKE_RUNWAY_METERS*10&&p.width>=126);
        const main=run.platforms.find(m=>m.y===p.y);
        if(!main)continue;
        assert.ok(p.x+p.width+55.99<=main.x||p.x>=main.x+main.width+55.99);
        checked++;
      }
      last=next.landed;base=next.platform;
    }
  }
  assert.ok(checked>80);
  for(const kind of ['spike','blink']) assert.ok(found.has(kind),kind);
});

test('higher routes favor narrow landings but tag in rare 182px required rests',()=>{
  let earlyNarrow=0,earlyTotal=0,lateNarrow=0,lateTotal=0,rests=0;
  for(const seed of [2,7,18,77]){
    let pose=startingMotion(),base=startingPlatform;
    const random=seedRandom(seed);
    for(let id=1;id<460&&base.y<56000;id++){
      const route=planNext(pose,id,random,base);
      const {y,width}=route.platform;
      if(y>=4000&&y<14000){earlyTotal++;earlyNarrow+=Number(width<=56);}
      if(y>=31000){
        lateTotal++;
        lateNarrow+=Number(width<=56);
        if(width===REST_PLATFORM_WIDTH){rests++;assert.equal(id%23,0);}
      }
      pose=route.landed;base=route.platform;
    }
  }
  assert.ok(lateNarrow/lateTotal>earlyNarrow/earlyTotal+.18);
  assert.ok(rests>10&&rests/lateTotal<.06);
});

test('a moving platform carries Santa and stays within its travel boundary', () => {
  const run = new Run(1);
  run.specials = [{id:-1,x:101,y:70,width:160,kind:'moving',originX:101,travel:25}];
  run.player = {...startingMotion(),x:150,y:70};
  run.tick(false);
  assert.ok(run.player.x > 152.5);
  assert.ok(run.specials[0].x > 101 && run.specials[0].x < 126);
  assert.equal(run.player.landed,true);
});

test('a crumble platform disappears after a warning window', () => {
  const run = new Run(1);
  run.specials = [{id:-1,x:65,y:70,width:220,kind:'crumble'}];
  run.player = {...startingMotion(),x:100,y:70};
  run.tick(false);
  assert.equal(run.specials[0].breakAt,46);
  for (let n=0; n<44; n++) run.tick(false);
  assert.ok(run.specials.some(p => p.id === -1));
  run.tick(false);
  assert.ok(run.specials.every(p => p.id !== -1));
  assert.equal(run.player.landed,false);
});

test('ice makes horizontal crossing quicker and boost launches without a second button', () => {
  const player = {...startingMotion(), y: 30};
  const platform = {id:-1,x:100,y:30,width:180};
  const normal = step(player,false,[platform]);
  const ice = step(player,false,[{...platform,kind:'ice'}]);
  const boost = step(player,false,[{...platform,kind:'boost'}]);
  assert.ok(ice.x > normal.x + 1.5);
  assert.ok(boost.vy > 900 && !boost.landed);
});
