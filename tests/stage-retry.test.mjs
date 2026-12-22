import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Run} from '../src/santa/endless/ascent.ts';
import {reachedRetryStage} from '../src/santa/endless/practiceMode.ts';

test('stage retry unlocks only at the first stage after 5000m and follows the local peak',()=>{
  assert.equal(reachedRetryStage(52000-1),undefined);
  assert.equal(reachedRetryStage(52000)?.id,'andromeda');
  assert.equal(reachedRetryStage(55999)?.id,'andromeda');
  assert.equal(reachedRetryStage(56000)?.id,'andromeda-core');
  assert.equal(reachedRetryStage(70000)?.id,'pulsar');
  assert.equal(reachedRetryStage(88000)?.id,'black-hole');
  assert.equal(reachedRetryStage(98000)?.id,'white-hole');
});

test('each late-stage retry starts on a solid seeded ledge with normal lives and unlocked skills',()=>{
  for(const at of [5200,5600,6200,6750,7000,8000,8800,9800]){
    for(const seed of [77,2026]){
      const run=new Run(seed,800,false,true,true);
      assert.ok(run.startStageRetryAt(at),`seed ${seed} at ${at}`);
      assert.equal(run.isStageRetry,true);
      assert.equal(run.mapSeed,seed);
      assert.equal(run.extraLives,2);
      assert.equal(run.gifts,0);
      assert.equal(run.isPractice,false);
      assert.equal(run.player.landed,true);
      assert.ok(run.platforms.some(p=>p.id===run.floor&&p.y===run.player.y&&p.melt===undefined));
      assert.ok(run.highest>=at*10&&run.highest<at*10+800);
      assert.equal(run.startStageRetryAt(at),false);
    }
  }
});

test('checkpoint retry keeps later laps strict and cannot be used to start at arbitrary heights',()=>{
  const run=new Run(77,600,false,true,true);
  assert.equal(run.startStageRetryAt(5000),false);
  assert.equal(run.startStageRetryAt(8800,1234),false);
  assert.ok(run.startStageRetryAt(8800,100000));
  assert.equal(run.skyLap,2);
  assert.equal(run.scoreHeight,100000+run.highest);
  run.highest=100000;
  run.homeStarLanded=true;
  const next=run.nextSky();
  assert.equal(next.isStageRetry,true);
  assert.equal(next.skyLap,3);
});
