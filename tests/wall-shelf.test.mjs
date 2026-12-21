import test from 'node:test';
import assert from 'node:assert/strict';
import {Run,planNext,seedRandom,startingMotion,startingPlatform,step,BOOST_SPEED} from '../src/santa/endless/ascent.ts';
import {WALL_BOOST_METERS,WALL_BOOST_SPEED,wallBoostVelocity} from '../src/santa/endless/wallBoost.ts';

test('the midgame wall kick rises about twice a regular full hold from its contact',()=>{
  assert.equal(WALL_BOOST_METERS,1600);
  const rise=(p)=>{
    let apex=p.y;
    for(let t=0;t<90;t++){
      p=step(p,true,[]);
      apex=Math.max(apex,p.y);
    }
    return apex;
  };
  const regular=rise(startingMotion());
  const kick=rise({...startingMotion(),vy:WALL_BOOST_SPEED,ticks:24,landed:false,cut:true});
  assert.ok(kick/regular>1.9&&kick/regular<2.05);
  assert.equal(wallBoostVelocity(BOOST_SPEED),BOOST_SPEED);
});

for(const viewport of [460,600,800])test(`the live wall route needs a tap and rejoins the primary chain at viewport ${viewport}`,()=>{
  let tested=0;
  for(const seed of [1,4,9,14]){
    const run=new Run(seed,viewport),rng=seedRandom(seed);
    let from=startingMotion(),base=startingPlatform,used=false;
    for(let id=1;id<520&&run.highest<28000;id++){
      const recipe=run.recentWallShortcut;
      if(recipe?.fromId===base.id){
        let tapped=0;
        assert.equal(recipe.platform.kind,'wall-shelf');
        assert.ok(recipe.platform.y-base.y>=460);
        for(let frame=0;frame<152;frame++){
          run.tick(frame<recipe.hold||frame===recipe.tap);
          tapped+=Number(Boolean(run.wallJump));
          if(run.player.landed)break;
        }
        assert.equal(tapped,1);
        assert.deepEqual(run.player,recipe.landing);
        assert.ok(recipe.exitHold<=26);
        for(let frame=0;frame<recipe.exitWait;frame++)run.tick(false);
        for(let frame=0;frame<112;frame++){
          run.tick(frame<recipe.exitHold);
          if(run.player.landed)break;
        }
        assert.equal(run.floor,recipe.exitId);
        assert.equal(run.over,false);
        used=true;
        break;
      }
      const next=planNext(from,id,rng,base);
      for(let frame=0;frame<115&&run.floor<id;frame++)run.tick(frame<next.releaseAfter);
      assert.equal(run.floor,id);
      assert.deepEqual(run.player,next.landed);
      from=next.landed;
      base=next.platform;
    }
    if(used)tested++;
  }
  // A seed without safe room may omit the optional shelf; played recipes are never relaxed.
  assert.ok(tested>=3,'wall options in at least three of four reference seeds');
});
