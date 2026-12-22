import test from 'node:test';
import assert from 'node:assert/strict';
import {Run,startingMotion} from '../src/santa/endless/ascent.ts';
import {LastKick,LAST_KICK_METERS,LAST_KICK_TAP_WINDOW,LAST_KICK_SPEED} from '../src/santa/endless/lastKick.ts';

import {DIVEBACK_HOLD_TICKS} from '../src/santa/endless/reverseDive.ts';

const at=LAST_KICK_METERS*10;
test('a real double tap is required; holding, late presses and a third tap do not add charges',()=>{
  const k=new LastKick();
  const tap=(frame,held,eligible=true,grounded=false)=>k.update(frame,held,grounded,eligible);
  assert.equal(tap(1,true),false);
  assert.equal(tap(4,true),false);
  tap(5,false);
  assert.equal(tap(1+LAST_KICK_TAP_WINDOW+1,true),false);
  tap(23,false);
  assert.equal(tap(24,true),true);
  tap(40,false);assert.equal(tap(41,true),false);
  tap(42,false);assert.equal(tap(43,true),false);
  tap(44,false,true,true);
  assert.equal(tap(45,true),false);
  tap(46,false);
  assert.equal(tap(47,true),true);
});

function descent({peak=at,spent=true,practice=false,speed=1,dive=false}={}){
  const r=new Run(77,640,practice);
  r.extend=()=>{};r.platforms=[];r.specials=[];r.highest=peak;
  r.heightCamera=Math.max(0,peak-180);r.santaSpeed=speed;
  r.player={...startingMotion(),x:180,y:peak+15,direction:-1,vy:-150,ticks:20,cut:true,landed:false};
  if(spent)r.tick(true); // actually use the double jump charge
  r.player={...r.player,y:peak+25,vy:-140,direction:-1};
  r.tick(false);
  if(dive)for(let i=0;i<DIVEBACK_HOLD_TICKS;i++)r.tick(true); // release, then re-hold to commit on descent
  return r;
}

for(const speed of [1,2])test(`Last Kick recovers after the double-jump charge, preserving direction and lives at ${speed}×`,()=>{
  const r=descent({speed});
  r.tick(true);assert.equal(r.lastKick,undefined);
  r.tick(false);r.tick(true);
  assert.ok(r.lastKick);
  assert.ok(r.player.vy>1060&&r.player.vy<=LAST_KICK_SPEED);
  assert.equal(r.player.direction,-1);
  assert.equal(r.extraLives,2);
  assert.equal(r.airJump,undefined);
  r.tick(false);r.tick(true);assert.equal(r.lastKick,undefined);
});

test('no Last Kick below the unlock, before spending air charge, while rising or during a held Diveback',()=>{
  for(const variant of ['below','fresh','rising','dive']){
    const r=descent({peak:variant==='below'?at-1000:at,spent:variant!=='fresh',dive:variant==='dive'});
    if(variant==='rising')r.player={...r.player,vy:430};
    r.tick(true);assert.equal(r.lastKick,undefined);
    r.tick(false);r.tick(true);
    assert.equal(r.lastKick,undefined,variant);
    assert.equal(r.extraLives,2);
  }
});

test('practice starts and can trigger the final skill at ground level without advancing score',()=>{
  const p=new Run(77,640,true);
  assert.equal(p.highest,0);assert.equal(p.scoreHeight,0);assert.equal(p.gifts,0);
  assert.equal(p.extraLives,99);
  assert.ok(p.skillPeak>=at);assert.ok(p.airJumpReady);
  const r=descent({peak:0,practice:true});
  r.tick(true);r.tick(false);r.tick(true);
  assert.ok(r.lastKick);
  assert.equal(r.extraLives,99);
  assert.ok(r.highest<80);
  const publicRun=new Run(77,640);
  assert.equal(publicRun.skillPeak,0);assert.equal(publicRun.airJumpReady,false);
});

for(const speed of [1,2])test(`Sky Step is a fixed-x rise with freely selectable heading and no added lift at ${speed}×`,()=>{
  const target=descent({speed}),plain=descent({speed});
  for(const r of [target,plain]){
    r.tick(true);r.tick(false);r.tick(true);
    assert.ok(r.lastKick&&r.skyStepRising&&r.lastKickTurnReady);
  }
  const x=target.player.x,y=target.player.y;
  let presses=0;
  for(let i=0;target.skyStepRising&&i<100;i++){
    const held=i%4===1;
    target.tick(held);plain.tick(false);
    if(held)presses++;
    assert.equal(target.player.y,plain.player.y,'heading selection adds no lift');
    assert.equal(target.player.vy,plain.player.vy);
    assert.ok(!target.lastKick&&!target.airJump&&!target.wallJump&&!target.reverseDive);
    if(target.skyStepRising){
      assert.equal(target.player.x,x);
      assert.equal(target.player.direction,presses%2?1:-1);
      if(held)assert.ok(target.lastKickTurn,'selection is immediate');
    }
  }
  assert.ok(target.player.y-y>410,'meaningful vertical rise');
  assert.ok(!target.skyStepRising&&target.lastKickTurnReady&&presses>=5);
  target.tick(false);
  const direction=target.player.direction,start=target.player.x;
  target.tick(false);
  assert.ok((target.player.x-start)*direction>0,'automatic selected-direction travel after apex');
  target.tick(true);
  assert.ok(target.lastKickTurn&&!target.lastKick&&!target.lastKickTurnReady);
  assert.equal(target.player.direction,-direction);
  const vy=target.player.vy;
  for(let i=0;i<15;i++)target.tick(true);
  assert.ok(!target.reverseDive&&target.player.vy<vy,'the selection press is not an Air Turn hold');
  target.tick(false);
  for(let i=0;i<DIVEBACK_HOLD_TICKS;i++)target.tick(true);
  assert.ok(target.reverseDive||target.diveCharge.committed,'a new hold can still Air Turn');
});

test('landing or a wall bounce cancels the Sky Step direction choice',()=>{
  for(const mode of ['wall','landing']){
    const r=descent();
    r.tick(true);r.tick(false);r.tick(true);r.tick(false);
    r.player={...r.player,x:mode==='wall'?24.1:180,vy:-180,direction:-1};
    if(mode==='landing')r.platforms=[{id:55,x:20,width:360,y:r.player.y-1}];
    r.tick(true);
    assert.ok(!r.lastKickTurn&&!r.lastKickTurnReady,mode);
    assert.ok(mode==='landing'?r.player.landed:r.player.direction===1);
  }
});

test('a long hold followed by one tap is not a Last Kick',()=>{
  const k=new LastKick();
  assert.equal(k.update(1,true,false,true),false);
  for(let i=2;i<=10;i++)assert.equal(k.update(i,true,false,true),false);
  assert.equal(k.update(11,false,false,true),false);
  assert.equal(k.update(12,true,false,true),false);
  k.update(13,false,false,true);
  assert.equal(k.update(14,true,false,true),true);
});

for(const speed of [1,2])test(`no direction selection means default drift after the vertical apex at ${speed}×`,()=>{
  const r=descent({speed});
  r.tick(true);r.tick(false);r.tick(true);
  const x=r.player.x;
  for(let i=0;i<100&&r.skyStepRising;i++){
    r.tick(false);
    if(r.skyStepRising)assert.equal(r.player.x,x);
  }
  assert.ok(!r.skyStepRising&&r.lastKickTurnReady&&r.player.vy<0);
  const prior=r.player.x;
  r.tick(false);
  assert.ok(r.player.x<prior);
  r.tick(true);
  assert.ok(r.lastKickTurn&&!r.lastKick&&!r.lastKickTurnReady);
  assert.equal(r.player.direction,1);
});

test('the first kick tap is acknowledged only until the combo fires, expires, or is held too long',()=>{
  for(const mode of ['kick','expiry','hold','wall']){
    const r=descent();
    r.tick(true);
    assert.equal(r.airInputFeedback?.firstTap,true);
    if(mode==='hold'){
      for(let i=0;i<9;i++)r.tick(true);
      assert.ok(r.airInputFeedback?.diveProgress>0);
    }else{
      r.tick(false);
      assert.equal(r.airInputFeedback?.firstTap,true);
      if(mode==='kick'){r.tick(true);assert.ok(r.lastKick);}
      if(mode==='expiry')for(let i=0;i<=LAST_KICK_TAP_WINDOW;i++)r.tick(false);
      if(mode==='wall'){r.player={...r.player,x:24.1,direction:-1};r.tick(false);}
    }
    assert.notEqual(r.airInputFeedback?.firstTap,true,mode);
  }
});

for(const speed of [1,2])test(`unused Sky Step survives a completed Air Turn at ${speed}×`,()=>{
  const r=descent({speed,dive:true});
  assert.ok(r.diveCharge.returning&&r.diveCharge.committed);
  for(let i=0;i<5;i++){
    r.tick(true);assert.ok(!r.lastKick,'held Air Turn never launches Sky Step');
  }
  const x=r.player.x;
  r.tick(false);
  assert.ok(r.diveCharge.committed&&!r.diveCharge.returning);
  assert.equal(r.player.x,x,'release still enters the original vertical drop');
  r.tick(true);
  assert.ok(!r.lastKick&&!r.airJump&&!r.wallJump);
  assert.equal(r.airInputFeedback.firstTap,true);
  r.tick(false);
  r.tick(true);
  assert.ok(r.lastKick&&r.skyStepRising&&!r.diveCharge.committed);
  assert.equal(r.player.x,x);
  assert.ok(r.player.vy>1060&&r.player.vy<=LAST_KICK_SPEED);
  assert.ok(!r.airJump&&!r.wallJump&&!r.rescue);
  assert.equal(r.extraLives,2);
  r.tick(false);
  // Wait through the new vertical arc, then prove direction selection and
  // another Air Turn cannot refund the already-spent rocket charge.
  for(let i=0;r.skyStepRising&&i<100;i++)r.tick(false);
  r.tick(true);assert.ok(r.lastKickTurn&&!r.lastKick);
  r.tick(false);
  for(let i=0;i<DIVEBACK_HOLD_TICKS;i++)r.tick(true);
  assert.ok(r.diveCharge.committed);
  r.tick(false);
  for(const h of [true,false,true,false,true,false,true]){
    r.tick(h);assert.ok(!r.lastKick&&!r.airJump&&!r.wallJump&&!r.rescue);
  }
  assert.equal(r.extraLives,2);
});

test('after Air Turn, an unused Double Jump still wins the fresh falling press',()=>{
  const r=descent({spent:false});
  // A hold begun earlier in the jump (rather than a fresh midair press).
  r.deepSpaceJump.reset(true);
  r.recoveryKick.reset(true);
  for(let i=0;i<DIVEBACK_HOLD_TICKS;i++)r.tick(true);
  assert.ok(r.diveCharge.returning&&r.airJumpReady&&!r.lastKick);
  r.tick(false);
  r.tick(true);
  assert.ok(r.airJump&&r.player.vy>0&&!r.lastKick);
  assert.ok(!r.diveCharge.committed);
});
