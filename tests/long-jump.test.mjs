import test from 'node:test';
import assert from 'node:assert/strict';
import {Run, planNext, seedRandom, startingMotion, startingPlatform, step} from '../src/santa/endless/ascent.ts';
import {LongJump,LONG_JUMP_HOLD_FRAMES,LONG_JUMP_METERS,LONG_JUMP_SPEED} from '../src/santa/endless/longJump.ts';

const threshold=LONG_JUMP_METERS*10;
const charge=(p,overrides={})=>p.update({peak:threshold,held:true,airborne:true,fromGround:false,
  ordinary:true,upwardVelocity:290,...overrides});

test('continuous ground hold triggers once on tick 28 at 400m; the canonical input window does not',()=>{
  const p=new LongJump;
  assert.equal(LONG_JUMP_HOLD_FRAMES,28);
  assert.equal(charge(p,{fromGround:true}),false);
  for(let f=2;f<LONG_JUMP_HOLD_FRAMES;f++)assert.equal(charge(p),false);
  assert.equal(charge(p),true);
  assert.equal(charge(p),false);
  assert.equal(charge(p,{airborne:false}),false);
  charge(p,{fromGround:true,peak:threshold-1});
  for(let f=2;f<=LONG_JUMP_HOLD_FRAMES;f++)assert.equal(charge(p,{peak:threshold-1}),false);
  assert.equal(charge(p),false,'not a delayed second launch if unlocked later in the same jump');
});

test('release then press, starting from a boost, or reaching late while descending cannot rearm',()=>{
  for(const variant of ['release','boost','fall']){
    const p=new LongJump;
    charge(p,{fromGround:true,ordinary:variant!=='boost'});
    for(let f=2;f<100;f++){
      const result=charge(p,{held:variant!=='release'||f!==5,upwardVelocity:variant==='fall'&&f>=25?-90:245});
      assert.equal(result,false,variant);
    }
  }
});

test('the charged apex is about 1.5 times the ordinary fully held apex',()=>{
  function apex(withSkill){
    let state=startingMotion(),height=0;
    const p=new LongJump;
    for(let f=0;f<120;f++){
      const prior=state;
      state=step(state,true,[]);
      if(withSkill&&charge(p,{fromGround:prior.landed,upwardVelocity:state.vy}))
        state={...state,vy:LONG_JUMP_SPEED,cut:true};
      height=Math.max(height,state.y);
    }
    return height;
  }
  const normal=apex(false),long=apex(true);
  assert.ok(normal>299&&normal<301);
  assert.ok(long>449&&long<452);
  assert.ok(Math.abs(long/normal-1.5)<.01);
});

test('seeded long shelves are reachable by the live held jump and lead back to the primary route',()=>{
  for(const [seed,view] of [[1,600],[5,640],[42,800],[77,640],[120,640],[2026,600]]){
    const run=new Run(seed,view),rng=seedRandom(seed);
    let base=startingPlatform,pose=startingMotion(),verified=false;
    for(let id=1;id<=110;id++){
      const recipe=run.recentLongShortcut;
      if(recipe?.fromId===id-1){
        const shelf=recipe.platform,stock=run.extraLives;
        assert.equal(shelf.kind,'long-shelf');
        assert.ok(shelf.y-base.y>300&&shelf.y-base.y<430);
        assert.ok(run.specials.includes(shelf));
        let triggers=0;
        for(let f=0;f<recipe.approach;f++){
          run.tick(f<LONG_JUMP_HOLD_FRAMES);
          if(run.longJump){
            triggers++;
            assert.equal(f+1,LONG_JUMP_HOLD_FRAMES);
            assert.equal(run.player.vy,LONG_JUMP_SPEED);
          }
        }
        assert.equal(triggers,1);
        assert.equal(run.player.landed,true);
        assert.equal(run.player.y,shelf.y);
        assert.ok(run.player.x>=shelf.x-15&&run.player.x<=shelf.x+shelf.width+15);
        for(let f=0;f<recipe.exitWait;f++)run.tick(false);
        for(let f=0;f<recipe.exitFrames;f++)run.tick(f<recipe.exitHold);
        assert.equal(run.floor,recipe.exitId);
        assert.equal(run.player.landed,true);
        assert.equal(run.extraLives,stock);
        assert.equal(run.rescue,undefined);
        verified=true;break;
      }
      const next=planNext(pose,id,rng,base);
      for(let f=0;f<115&&run.floor<id;f++){
        run.tick(f<next.releaseAfter);
        assert.equal(run.longJump,undefined);
      }
      assert.equal(run.floor,id);
      assert.deepEqual(run.player,next.landed);
      pose=next.landed;base=next.platform;
    }
    assert.ok(verified,`seed ${seed} surfaced a playable high shelf`);
  }
});
