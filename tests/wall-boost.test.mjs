import test from 'node:test';
import assert from 'node:assert/strict';
import {Run, startingMotion} from '../src/santa/endless/ascent.ts';
import {WallBoost, WALL_BOOST_METERS, WALL_BOOST_FRAMES, wallBoostVelocity} from '../src/santa/endless/wallBoost.ts';

const threshold=WALL_BOOST_METERS*10;
function simulate(skill,frame,held=false,contact,airborne=true,peak=threshold){
  return skill.update({frame,held,contact,airborne,peak});
}

test('the hidden wall skill arms only on a genuine 400m contact and allows the contact frame',()=>{
  const skill=new WallBoost;
  assert.deepEqual(simulate(skill,1,true,'left',true,threshold-1),{});
  assert.deepEqual(simulate(skill,2,false),{armed:undefined});
  assert.deepEqual(simulate(skill,3,true,'right'),{armed:'right',launch:'right'});
  assert.deepEqual(simulate(skill,4,false,'left'),{});
  assert.deepEqual(simulate(skill,5,true,'left'),{});
});

test('held inputs never trigger, the ninth fixed step closes the window, and a new landing resets it',()=>{
  const skill=new WallBoost;
  assert.equal(WALL_BOOST_FRAMES,9);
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

test('ascent and descent are the same wall skill, both open at 400m and use one charge',()=>{
  const skill=new WallBoost;
  const fall=(frame,held,contact,peak=threshold,descending=true,airborne=true)=>
    skill.update({frame,held,contact,airborne,peak,descending});
  assert.equal(fall(1,true,'left',threshold-1).launch,undefined);
  assert.deepEqual(fall(2,false,'right'),{armed:'right',recovery:true});
  assert.deepEqual(fall(3,true),{armed:undefined,launch:'right',recovery:true});
  assert.equal(fall(4,false,'left',threshold,false).armed,undefined);
  assert.equal(fall(5,true,'left',threshold,false).launch,undefined);
  fall(6,false,undefined,threshold,false,false);
  assert.equal(fall(7,true,'left',threshold,false).launch,'left');
  assert.equal(fall(8,false,'right').armed,undefined);
});

test('a descending wall kick works on either side, unless the wall charge was already spent',()=>{
  for(const side of ['left','right'])for(const spent of [false,true]){
    const run=new Run(77,640);
    run.highest=threshold;run.heightCamera=threshold-200;
    if(spent)run.wallBoost.spend();
    placeNearWall(run,side,-250);
    run.tick(false);
    assert.equal(run.wallContact?.side,spent?undefined:side);
    run.tick(true);
    assert.equal(run.wallJump?.recovery,spent?undefined:true);
    assert.equal(run.airJump,undefined);
    assert.equal(run.extraLives,3);
    assert.equal(run.rescue,undefined);
  }
});

test('a fall below the visible screen cannot use the recovery window',()=>{
  const run=new Run(77,640);
  run.highest=threshold;run.heightCamera=threshold;
  run.lastFootingY=threshold-64; // the camera has already reached its new descent floor
  run.player={...startingMotion(),x:375,y:threshold-165,direction:1,vy:-250,landed:false,cut:true};
  run.tick(true);
  assert.equal(run.wallJump,undefined);
  assert.equal(run.wallContact,undefined);
});

test('wall hint predicts only the wall ahead and shows a real next-tick input window',()=>{
  for(const side of ['left','right']){
    const r=new Run(77,640);
    r.extend=()=>{};r.highest=threshold;r.heightCamera=threshold-250;
    placeNearWall(r,side,-120);
    const inward={...r.player,direction:side==='left'?1:-1};
    r.player=inward;
    assert.equal(r.wallHint,undefined);
    placeNearWall(r,side,-120);
    assert.deepEqual(r.wallHint,{side,ready:false});
    r.tick(false);
    assert.deepEqual(r.wallHint,{side,ready:true});
    for(let i=0;i<WALL_BOOST_FRAMES-2;i++){
      r.tick(false);
      assert.deepEqual(r.wallHint,{side,ready:true});
    }
    r.tick(false);
    assert.equal(r.wallHint,undefined);
    r.tick(true);
    assert.equal(r.wallJump,undefined);
  }
});

test('wall hint is hidden before unlock, on the ground and with the wall charge spent',()=>{
  const r=new Run(77,640);r.heightCamera=threshold-250;
  r.highest=threshold-10;
  placeNearWall(r,'left',-120);
  r.player={...r.player,y:threshold-10};
  assert.equal(r.wallHint,undefined);
  r.highest=threshold;
  assert.deepEqual(r.wallHint,{side:'left',ready:false});
  r.player={...r.player,landed:true};
  assert.equal(r.wallHint,undefined);
  placeNearWall(r,'left');
  r.wallBoost.spend();
  assert.equal(r.wallHint,undefined);
});
