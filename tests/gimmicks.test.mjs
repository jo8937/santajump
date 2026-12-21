import test from 'node:test';
import assert from 'node:assert/strict';
import {planNext, Run, seedRandom, startingMotion, startingPlatform, step} from '../src/santa/endless/ascent.ts';

test('same-height optional gimmicks leave room next to their required platform', () => {
  const found = new Set();
  const run = new Run(2);
  let last = startingMotion();
  let base = startingPlatform;
  const rng = seedRandom(2);
  for (let id = 1; id <= 170; id++) {
    const next = planNext(last, id, rng, base);
    for (let frame = 0; frame < 115 && run.floor < id; frame++) run.tick(frame < next.releaseAfter);
    assert.equal(run.floor, id);
    for (const p of run.specials) {
      found.add(p.kind);
      const main = run.platforms.find(m => m.id === -p.id);
      if (!main || p.y !== main.y) continue;
      assert.ok(p.x + p.width + 55.99 <= main.x || p.x >= main.x + main.width + 55.99);
    }
    last = next.landed;
    base = next.platform;
  }
  for (const kind of ['spike', 'blink', 'moving-ice', 'crumble-boost']) assert.ok(found.has(kind),kind);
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
