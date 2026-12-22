import test from 'node:test';
import assert from 'node:assert/strict';
import {Run,startingMotion} from '../src/santa/endless/ascent.ts';
import {LastKick,LAST_KICK_METERS,LAST_KICK_TAP_WINDOW,LAST_KICK_SPEED} from '../src/santa/endless/lastKick.ts';

import {DIVEBACK_HOLD_TICKS,DIVEBACK_BRAKE_TICKS} from '../src/santa/endless/reverseDive.ts';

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
  if(dive)for(let i=0;i<DIVEBACK_HOLD_TICKS+DIVEBACK_BRAKE_TICKS;i++)r.tick(true); // release, then re-hold to commit on descent
  return r;
}

for(const speed of [1,2])test(`Last Kick recovers after the double-jump charge, preserving direction and lives at ${speed}×`,()=>{
  const r=descent({speed});
  r.tick(true);assert.equal(r.lastKick,undefined);
  r.tick(false);r.tick(true);
  assert.ok(r.lastKick);
  assert.ok(r.player.vy>590&&r.player.vy<=LAST_KICK_SPEED);
  assert.equal(r.player.direction,-1);
  assert.equal(r.extraLives,3);
  assert.equal(r.airJump,undefined);
  r.tick(false);r.tick(true);assert.equal(r.lastKick,undefined);
});

test('no Last Kick below the unlock, before spending air charge, while rising or during Diveback',()=>{
  for(const variant of ['below','fresh','rising','dive']){
    const r=descent({peak:variant==='below'?at-1000:at,spent:variant!=='fresh',dive:variant==='dive'});
    if(variant==='rising')r.player={...r.player,vy:430};
    r.tick(true);assert.equal(r.lastKick,undefined);
    r.tick(false);r.tick(true);
    assert.equal(r.lastKick,undefined,variant);
    assert.equal(r.extraLives,3);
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

test('second tap boosts immediately, a quick third release turns only once and adds no height',()=>{
  const r=descent();
  r.tick(true);r.tick(false);r.tick(true);
  assert.ok(r.lastKick);
  assert.equal(r.player.direction,-1);
  assert.equal(r.player.vy,LAST_KICK_SPEED);
  r.tick(false);r.tick(true);
  assert.equal(r.player.direction,-1,'do not steal a long third press at its start');
  const before=r.player.vy;
  r.tick(false);
  assert.ok(r.lastKickTurn&&!r.lastKick);
  assert.equal(r.player.direction,1);
  assert.ok(r.player.vy<before,'no new lift for the reversal');
  r.tick(true);r.tick(false);
  assert.ok(!r.lastKickTurn&&!r.lastKick);
  assert.equal(r.player.direction,1);
});

test('third reversal is cancelled by a long hold, wall contact, landing, or expiry',()=>{
  for(const mode of ['held','wall','landing','late']){
    const r=descent();
    r.tick(true);r.tick(false);r.tick(true);r.tick(false);
    assert.equal(r.player.direction,-1);
    if(mode==='late')for(let i=0;i<21;i++)r.tick(false);
    r.tick(true);
    if(mode==='held')for(let i=0;i<10;i++)r.tick(true);
    if(mode==='wall')r.player={...r.player,x:24.2};
    if(mode==='landing'){
      r.platforms=[{id:55,x:20,width:360,y:r.player.y-1}];
      r.player={...r.player,vy:-180};
    }
    r.tick(false);
    assert.ok(!r.lastKickTurn,mode);
    if(mode==='wall')assert.equal(r.player.direction,1,'the wall itself reflected him');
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

for(const speed of [1,2])test(`the Last Kick arrow and third tap end at the apex at ${speed}×`,()=>{
  const r=descent({speed});
  r.tick(true);r.tick(false);r.tick(true);
  assert.ok(r.lastKick&&r.lastKickTurnReady);
  r.tick(false);
  r.tick(true);
  // Release on the first frame that crosses the apex, even within the short-tap window.
  r.player={...r.player,vy:1};
  r.tick(false);
  assert.ok(r.player.vy<0);
  assert.equal(r.lastKickTurn,undefined);
  assert.equal(r.lastKickTurnReady,false);
  assert.equal(r.player.direction,-1);
  for(let i=0;i<DIVEBACK_HOLD_TICKS+DIVEBACK_BRAKE_TICKS;i++)r.tick(true);
  assert.ok(r.reverseDive,'a distinct downward hold still works after the kick');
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
