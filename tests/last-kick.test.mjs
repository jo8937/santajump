import test from 'node:test';
import assert from 'node:assert/strict';
import {Run,startingMotion} from '../src/santa/endless/ascent.ts';
import {LastKick,LAST_KICK_METERS,LAST_KICK_TAP_WINDOW,LAST_KICK_SPEED} from '../src/santa/endless/lastKick.ts';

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
  if(dive)for(let i=0;i<12;i++)r.tick(true); // release, then re-hold to commit on descent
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
