import test from 'node:test';
import assert from 'node:assert/strict';
import {AIR_JUMP_METERS,AIR_JUMP_SPEED,AirJump} from '../src/santa/endless/airJump.ts';
import {Run,planNext,seedRandom,startingMotion,startingPlatform} from '../src/santa/endless/ascent.ts';
const threshold=AIR_JUMP_METERS*10;
const input=(overrides={})=>({held:false,peak:threshold,airborne:true,fromGround:false,wallLaunch:false,upwardVelocity:0,...overrides});

test('the 2000m skill takes a fresh airborne press and never the takeoff or a held button',()=>{
  assert.equal(AIR_JUMP_METERS,2000);
  const skill=new AirJump;
  assert.equal(skill.update(input({held:true,peak:threshold-1})),false);
  assert.equal(skill.update(input({held:true})),false);
  skill.update(input());
  assert.equal(skill.update(input({held:true,fromGround:true})),false);
  assert.equal(skill.update(input({held:true})),false);
  skill.update(input());
  assert.equal(skill.update(input({held:true})),true);
  skill.update(input());
  assert.equal(skill.update(input({held:true})),false);
  skill.update(input({airborne:false,held:true}));
  assert.equal(skill.update(input({held:true})),false);
  skill.update(input());
  assert.equal(skill.update(input({held:true})),true);
});

test('wall has priority and a stronger existing launch does not lose velocity or spend the skill',()=>{
  const skill=new AirJump;
  assert.equal(skill.update(input({held:true,upwardVelocity:AIR_JUMP_SPEED+100})),false);
  assert.equal(skill.available(threshold),true);
  skill.update(input());
  assert.equal(skill.update(input({held:true,wallLaunch:true})),false);
  assert.equal(skill.available(threshold),true);
  assert.equal(skill.update(input({held:true})),false);
  skill.update(input());
  assert.equal(skill.update(input({held:true})),true);
  skill.reset(false);
  assert.equal(skill.update(input({held:true})),true);
});

test('using Double jump leaves the wall charge ready, and does not rearm itself',()=>{
  const run=new Run(77,640);
  run.highest=threshold;
  run.heightCamera=threshold-240;
  run.player={...startingMotion(),x:200,y:threshold,vy:-120,ticks:20,landed:false,cut:true};
  run.tick(true);
  assert.ok(run.airJump);
  assert.equal(run.player.vy,AIR_JUMP_SPEED);
  assert.equal(run.airJumpReady,false);
  run.tick(true);
  assert.equal(run.airJump,undefined);
  run.player={...run.player,x:375,direction:1};
  run.tick(false);
  assert.equal(run.wallContact?.side,'right');
  run.tick(true);
  assert.equal(run.airJump,undefined);
  assert.equal(run.wallJump?.side,'right');
  run.player={...run.player,x:25,direction:-1};
  run.tick(false);
  run.tick(true);
  assert.equal(run.wallJump,undefined);
  assert.equal(run.airJump,undefined);
});

test('when both are valid the wall kick wins, leaving Double jump for a separate press',()=>{
  const wall=new Run(77,640);
  wall.highest=threshold;wall.heightCamera=threshold-240;
  wall.player={...startingMotion(),x:375,y:threshold,direction:1,vy:-120,landed:false,cut:true};
  wall.tick(true);
  assert.equal(wall.wallJump?.side,'right');
  assert.equal(wall.airJump,undefined);
  assert.equal(wall.airJumpReady,true);
  wall.player={...wall.player,x:200,vy:700}; // wait until a useful moment below air impulse
  wall.tick(true);
  assert.equal(wall.airJump,undefined);
  wall.tick(false);
  wall.tick(true);
  assert.ok(wall.airJump);
  assert.equal(wall.airJumpReady,false);
});

for(const viewport of [460,600,800])test(`a generated optional air route actually lands on its shelf then rejoins the required route at viewport ${viewport}`,()=>{
  for(const seed of [1,4,9]){
    const run=new Run(seed,viewport),random=seedRandom(seed);
    let from=startingMotion(),base=startingPlatform,used=false;
    for(let id=1;id<610&&run.highest<56000;id++){
      const recipe=run.recentAirShortcut;
      if(recipe?.fromId===base.id){
        let jumped=false;
        const start=run.gifts;
        for(let frame=0;frame<112;frame++){
          run.tick(frame<recipe.hold||frame===recipe.tap);
          jumped ||= Boolean(run.airJump);
          if(run.player.landed)break;
        }
        assert.equal(jumped,true);
        assert.deepEqual(run.player,recipe.landing);
        assert.ok(run.player.y-base.y>=301);
        assert.ok(run.gifts>=start);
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
      const next=planNext(from,id,random,base);
      for(let frame=0;frame<115&&run.floor<id;frame++)run.tick(frame<next.releaseAfter);
      assert.equal(run.floor,id);
      assert.deepEqual(run.player,next.landed);
      from=next.landed;
      base=next.platform;
    }
    assert.equal(used,true,'seed '+seed);
  }
});
