import test from 'node:test';
import assert from 'node:assert/strict';
import {planNext, Run, seedRandom, startingMotion, startingPlatform, step} from '../src/santa/endless/ascent.ts';

test('a seed builds the same route and a different seed changes it', () => {
  assert.deepEqual(new Run(12).platforms, new Run(12).platforms);
  assert.notDeepEqual(new Run(13).platforms, new Run(12).platforms);
});

test('120 seeds traverse 100 successive platforms in the real model', () => {
  for (let seed = 0; seed < 120; seed++) {
    const run = new Run(seed);
    const random = seedRandom(seed);
    let previous = startingMotion();
    for (let id = 1; id <= 100; id++) {
      const next = planNext(previous, id, random);
      assert.ok(next.platform.y >= previous.y + 75);
      assert.ok(next.platform.x >= 0 && next.platform.x + next.platform.width <= 400);
      for (let frame = 0; frame < 115 && run.floor < id; frame++) {
        run.tick(frame < next.releaseAfter);
      }
      assert.equal(run.floor, id, 'seed ' + seed);
      assert.deepEqual(run.player, next.landed);
      assert.ok(run.platforms.length <= 40);
      previous = next.landed;
    }
  }
});

test('falling below the camera ends the run and stops simulation', () => {
  const run = new Run(0);
  for (let i = 0; i < 300 && !run.over; i++) run.tick(false);
  assert.equal(run.over, true);
  const previous = run.player;
  run.tick(true);
  assert.equal(run.player, previous);
});

test('a short jump does not rise as far as a held jump', () => {
  const peak = hold => {
    let player = startingMotion(), highest = 0;
    for (let i = 0; i < 75; i++) {
      player = step(player, i < hold, [startingPlatform]);
      highest = Math.max(highest, player.y);
    }
    return highest;
  };
  assert.ok(peak(18) > peak(3) + 80);
});

test('a 10,000-platform ascent retains at most 40 platform objects', () => {
  const seed = 20261221;
  const run = new Run(seed);
  const random = seedRandom(seed);
  let last = startingMotion();
  for (let n = 1; n <= 10_000; n++) {
    const next = planNext(last, n, random);
    for (let frame = 0; frame < 115 && run.floor < n; frame++) {
      run.tick(frame < next.releaseAfter);
    }
    assert.equal(run.floor, n);
    assert.ok(run.platforms.length <= 40);
    last = next.landed;
  }
});
