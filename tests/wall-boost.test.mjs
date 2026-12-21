import test from 'node:test';
import assert from 'node:assert/strict';
import {Run, startingMotion} from '../src/santa/endless/ascent.ts';
import {WallBoost, WALL_BOOST_METERS, WALL_RECOVERY_METERS, WALL_BOOST_FRAMES, wallBoostVelocity} from '../src/santa/endless/wallBoost.ts';

const threshold=WALL_BOOST_METERS*10;
function simulate(skill,frame,held=false,contact,airborne=true,peak=threshold){
  return skill.update({frame,held,contact,airborne,peak});
}

test('the hidden wall skill arms only on a genuine 1600m contact and allows the contact frame',()=>{
  const skill=new WallBoost;
  assert.deepEqual(simulate(skill,1,true,'left',true,threshold-1),{});
  assert.deepEqual(simulate(skill,2,false),{armed:undefined});
  assert.deepEqual(simulate(skill,3,true,'right'),{armed:'right',launch:'right'});
  assert.deepEqual(simulate(skill,4,false,'left'),{});
  assert.deepEqual(simulate(skill,5,true,'left'),{});
});

test('held inputs never trigger, the eighth fixed step closes the window, and a new landing resets it',()=>{
  const skill=new WallBoost;
  simulate(skill,1,true,undefined,false);
  assert.deepEqual(simulate(skill,2,true,'left'),{armed:'left'});
  assert.equal(simulate(skill,3,true).launch,undefined);
  simulate(skill,4,false);
  assert.equal(simulate(skill,2+WALL_BOOST_FRAMES-1,true).launch,'left');
  assert.equal(simulate(skill,20,false,'right').armed,undefined);
  simulate(skill,21,false,undefined,false);
  assert.equal(simulate(skill,23,false,'right').armed,'right');
  assert.equal(simulate(skill,23+WALL_BOOST_FRAMES,true).launch,undefined);
});

test('reset also clears a pending wall window on rescue and keeps the held-input edge',()=>{
  const skill=new WallBoost;
  simulate(skill,1,false,'left');
  skill.reset(true);
  assert.equal(simulate(skill,2,true,'right').launch,undefined);
  assert.equal(simulate(skill,3,false).launch,undefined);
  assert.equal(simulate(skill,4,true).launch,'right');
});

function placeNearWall(run,side='right',vy=-110){
  run.player={...startingMotion(),x:side==='right'?375:25,y:threshold+50,
    direction:side==='right'?1:-1,ticks:20,cut:true,vy,landed:false};
}

test('the real Run reflects at the wall, emits the cue, and increases upward velocity only on fresh input',()=>{
  const run=new Run(77,640);
  run.highest=threshold;
  run.heightCamera=threshold-270;
  placeNearWall(run);
  run.tick(false);
  assert.equal(run.player.direction,-1);
  assert.equal(run.wallContact?.side,'right');
  assert.equal(run.wallContact?.x,376);
  assert.equal(run.wallJump,undefined);
  assert.ok(run.player.vy<0);
  const before=run.player.y;
  run.tick(true);
  assert.equal(run.wallContact,undefined);
  assert.equal(run.wallJump?.side,'right');
  assert.ok(run.wallJump?.x<376);
  assert.equal(run.player.vy,wallBoostVelocity(-110-2600/60));
  assert.equal(run.player.cut,true);
  run.tick(true);
  assert.equal(run.wallJump,undefined);
  assert.ok(run.player.y>before);
  placeNearWall(run,'left');
  run.tick(false);
  assert.equal(run.player.direction,1);
  assert.equal(run.wallContact,undefined);
  run.tick(true);
  assert.equal(run.wallJump,undefined);
});

test('the real Run does not cue or launch before the milestone or when staying grounded',()=>{
  const early=new Run(77,640);
  early.player={...startingMotion(),x:375,y:145,vy:-100,landed:false};
  early.tick(true);
  assert.equal(early.player.direction,-1);
  assert.equal(early.wallContact,undefined);
  assert.equal(early.wallJump,undefined);
  const run=new Run(77,640);
  run.highest=threshold;
  run.heightCamera=threshold-270;
  const floor={id:600,x:350,y:threshold+50,width:50};
  run.platforms=[floor];
  run.player={...startingMotion(),x:375,y:floor.y};
  run.tick(false);
  assert.equal(run.player.direction,-1);
  assert.equal(run.player.landed,true);
  assert.equal(run.wallContact,undefined);
  run.tick(true);
  assert.equal(run.wallJump,undefined);
});

test('wall skill never brakes a stronger platform launch',()=>{
  assert.equal(wallBoostVelocity(1380),1380);
  assert.ok(wallBoostVelocity(-100)>0);
});

const recoveryAt=WALL_RECOVERY_METERS*10;
test('descending wall recovery is separate, gated by the milestone, and once per landing',()=>{
  const skill=new WallBoost;
  const fall=(frame,held,contact,peak=recoveryAt,descending=true,airborne=true)=>
    skill.update({frame,held,contact,airborne,peak,descending});
  assert.equal(fall(1,true,'left',recoveryAt-1,false).launch,'left');
  assert.equal(fall(2,false,'right',recoveryAt-1).armed,undefined);
  assert.equal(fall(3,true,'right',recoveryAt-1).launch,undefined);
  assert.equal(fall(4,false,'right',recoveryAt,false).armed,undefined);
  assert.deepEqual(fall(5,false,'right'),{armed:'right',recovery:true});
  assert.equal(fall(13,true).launch,undefined);
  assert.equal(fall(14,true,'left').launch,undefined);
  fall(15,false);
  assert.deepEqual(fall(16,true,'left'),{armed:'left',launch:'left',recovery:true});
  assert.equal(fall(17,false,'right').armed,undefined);
  assert.equal(fall(18,true,'right').launch,undefined);
  fall(19,false,undefined,recoveryAt,false,false);
  assert.equal(fall(20,true,'right').recovery,true);
});

test('real Run can recover at either wall without taking a life, even after spending air charge',()=>{
  for(const side of ['left','right']){
    const run=new Run(77,640);
    run.highest=recoveryAt;run.heightCamera=recoveryAt-200;
    run.wallBoost.spend();
    run.player={...startingMotion(),x:side==='left'?25:375,y:recoveryAt-50,
      direction:side==='left'?-1:1,vy:-250,landed:false,cut:true};
    run.tick(false);
    const y=run.player.y;
    assert.equal(run.wallContact?.recovery,true);
    assert.equal(run.wallContact?.side,side);
    run.tick(true);
    assert.equal(run.wallJump?.recovery,true);
    assert.equal(run.airJump,undefined);
    assert.equal(run.extraLives,1);
    assert.equal(run.rescue,undefined);
    run.tick(true);
    assert.ok(run.player.y>y);
  }
});

test('a fall below the visible screen cannot use the recovery window',()=>{
  const run=new Run(77,640);
  run.highest=recoveryAt;run.heightCamera=recoveryAt;
  run.lastFootingY=recoveryAt-64; // the camera has already reached its new descent floor
  run.wallBoost.spend();
  run.player={...startingMotion(),x:375,y:recoveryAt-165,direction:1,vy:-250,landed:false,cut:true};
  run.tick(true);
  assert.equal(run.wallJump,undefined);
  assert.equal(run.wallContact,undefined);
});
