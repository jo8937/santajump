import test from 'node:test';
import assert from 'node:assert/strict';
import {Run,startingMotion} from '../src/santa/endless/ascent.ts';
import {DIVEBACK_START_SPEED,DIVEBACK_MAX_SPEED,DIVEBACK_HOLD_TICKS,DIVEBACK_TAP_TICKS,REVERSE_DIVE_METERS,ReverseDive} from '../src/santa/endless/reverseDive.ts';
const at=REVERSE_DIVE_METERS*10;
function setup(peak=at){
  const r=new Run(77,640);
  r.extend=()=>{};r.highest=peak;r.heightCamera=peak-220;r.specials=[];
  const base={id:1,x:12,width:376,y:peak-40};
  r.platforms=[base];r.anchors.set(1,{platform:base,pose:{...startingMotion(),y:base.y}});
  r.player={...startingMotion(),x:115,y:base.y};return r;
}
test('holding directly from the ground dives without spending the double jump',()=>{
  const r=setup();let air=false;
  for(let i=0;i<105;i++){
    const prior=r.player;
    r.tick(true);air||=!!r.airJump;
    if(!r.reverseDive)continue;
    assert.ok(!air&&r.airJumpReady&&prior.vy<0&&r.player.vy<0);
    assert.equal(r.player.direction,-1);
    const x=r.player.x;
    r.tick(true);
    assert.ok(Math.abs(x-r.player.x-DIVEBACK_START_SPEED)<.001);
    return;
  }
  assert.fail('no dive from original ground hold');
});
test('shortly releasing an ordinary jump still cuts its height, with no third launch above the old long-hold milestone',()=>{
  const held=setup(10000),cut=setup(10000);
  let peakHeld=0,peakCut=0,negative=false;
  for(let i=0;i<55;i++){
    held.tick(true);cut.tick(i<8);
    peakHeld=Math.max(peakHeld,held.player.y);peakCut=Math.max(peakCut,cut.player.y);
    if(negative&&!held.player.landed)assert.ok(held.player.vy<=0);
    negative||=held.player.vy<0;
  }
  assert.ok(peakHeld>peakCut&&peakHeld-9960<320);
});
test('a press in free fall still double jumps immediately, then the same hold can dive',()=>{
  const r=setup();r.player={...r.player,y:at+70,landed:false,cut:true,vy:-100};
  r.tick(true);assert.ok(r.airJump);
  for(let i=0;i<120&&!r.player.landed;i++){r.tick(true);if(r.reverseDive)return;}
  assert.fail('no dive after continued Double Jump hold');
});
test('holding in a spent free fall brakes both axes; continuing passes the origin, then release drops in place',()=>{
  const r=setup();
  r.player={...r.player,x:150,y:at+190,landed:false,cut:true,vy:-130};
  r.deepSpaceJump.reset(true);r.deepSpaceJump.update({held:false,peak:at,airborne:true,fromGround:false,wallLaunch:false,upwardVelocity:-130});
  r.deepSpaceJump.update({held:true,peak:at,airborne:true,fromGround:false,wallLaunch:false,upwardVelocity:-130});
  const x0=r.player.x,vy0=r.player.vy;
  for(let i=0;i<DIVEBACK_HOLD_TICKS;i++)r.tick(true);
  assert.ok(r.reverseDive&&Math.abs(r.player.vy)<Math.abs(vy0)*.75);
  for(let i=0;i<60&&r.player.x>x0-12;i++){const x=r.player.x;r.tick(true);assert.ok(x-r.player.x<=DIVEBACK_MAX_SPEED+.01);}
  assert.ok(r.player.x<x0-12&&!r.player.landed);
  const x=r.player.x;
  r.tick(false);assert.equal(r.player.x,x);assert.ok(r.player.vy<0);
});
for(const speed of [1,2])test(`braking ramps from 50ms and turns at 200ms at ${speed}×`,()=>{
  const d=new ReverseDive();
  assert.equal(DIVEBACK_HOLD_TICKS,12);
  const brakeStarts=DIVEBACK_TAP_TICKS*speed;
  let priorSpeed=2.5,priorGravity=1;
  const reverseAt=(DIVEBACK_HOLD_TICKS)*speed;
  for(let i=1;i<=reverseAt;i++){
    const steer=d.sample(true,1,at,-10,1/speed);
    assert.equal(Boolean(steer),i>brakeStarts);
    if(steer){
      assert.ok(steer.speed<priorSpeed&&steer.fallGravity<priorGravity);
      priorSpeed=steer.speed;priorGravity=steer.fallGravity;
    }
    assert.equal(d.beginDescent(true,-10,1),i===reverseAt?-1:undefined);
  }
});
test('a fresh input at a reflected wall triggers Wall Jump before Double Jump or Dive',()=>{
  const r=setup();
  r.player={...r.player,x:375,y:at+35,vy:-90,landed:false,cut:true};
  r.tick(true);
  assert.ok(r.wallJump&&r.airJumpReady&&!r.airJump&&!r.reverseDive);
});
test('wall contact interrupts an active dive and holding across that contact does not restart it',()=>{
  const r=setup();
  for(let i=0;i<100;i++){r.tick(true);if(r.reverseDive)break;}
  assert.ok(r.reverseDive);
  r.player={...r.player,x:24.1,y:at+190};
  r.tick(true);assert.ok(r.diveInterrupted&&r.player.direction===1&&!r.diveReturnedThisFlight);
  for(let i=0;i<16;i++){r.tick(true);assert.ok(!r.reverseDive);}
});

for(const speed of [1,2])test(`repeated short falling taps do not change gravity or sideways momentum at ${speed}×`,()=>{
  const tapping=setup(),neutral=setup();
  for(const r of [tapping,neutral]){
    r.santaSpeed=speed;
    r.player={...r.player,x:170,y:at+260,landed:false,cut:true,vy:-105};
    r.deepSpaceJump.update({held:true,peak:at,airborne:true,fromGround:false,wallLaunch:false,upwardVelocity:-105});
  }
  for(let i=0;i<18;i++){
    tapping.tick(i%3!==1);neutral.tick(false);
    assert.deepEqual(tapping.player,neutral.player,`input frame ${i+1}`);
    assert.ok(!tapping.reverseDive&&!tapping.diveCharge.engaged);
  }
});

for(const speed of [1,2])test(`Double Jump stays immediate; releasing at 183ms into descent avoids Diveback at ${speed}×`,()=>{
  const hold=setup(),release=setup();
  for(const r of [hold,release]){
    r.santaSpeed=speed;
    r.player={...r.player,y:at+290,landed:false,cut:true,vy:-105};
    r.tick(true);
    assert.ok(r.airJump&&r.player.vy>0,'a new press launches on the same tick');
    r.player={...r.player,vy:-90,cut:true};
  }
  for(let n=0;n<11;n++){
    hold.tick(true);release.tick(false);
    if(n<3)assert.deepEqual(hold.player,release.player);
    assert.ok(!hold.diveCharge.engaged&&!hold.reverseDive);
  }
  // Releasing resumes ordinary velocity integration (not a rewind of the
  // previous intentional brake).
  release.player={...hold.player};
  hold.tick(false);release.tick(false);
  assert.deepEqual(hold.player,release.player);
  assert.ok(!hold.reverseDive);
});

for(const speed of [1,2])for(const meters of [2000,3000])test(`150ms repeat holds extend the real fall without an accidental turn or Sky Step at ${meters}m/${speed}×`,()=>{
  const fall=hold=>{
    const r=new Run(77,800);
    r.extend=()=>{};r.santaSpeed=speed;r.highest=meters*10;r.heightCamera=r.highest-400;
    r.platforms=[];r.specials=[];r.giftItems=[];r.giftFever.finish();
    r.player={...startingMotion(),x:40,y:r.highest+190,landed:false,cut:true,vy:-100};
    // Double Jump already spent, so this also checks Sky Step eligibility.
    r.deepSpaceJump.update({held:true,peak:r.highest,airborne:true,fromGround:false,wallLaunch:false,upwardVelocity:-100});
    const start=r.player.y,stock=r.extraLives;
    let ticks=0,visibleBrake=false;
    while(r.player.y>start-400&&ticks<240){
      const previous=r.player;
      r.tick(ticks%(hold+2)<hold);ticks++;
      if(r.airInputFeedback?.diveProgress>=.75){
        visibleBrake=true;assert.equal(r.airInputFeedback.firstTap,false);
      }
      assert.ok(r.player.y<previous.y&&r.player.vy<0,'braking must never grant lift or suspend gravity');
      assert.ok(!r.reverseDive&&!r.lastKick&&!r.airJump&&!r.wallJump&&!r.rescue&&!r.over);
      assert.equal(r.extraLives,stock);
      assert.equal(r.player.direction,1);
    }
    assert.ok(r.player.y<=start-400,'fall remains finite');
    assert.equal(visibleBrake,hold>0,'show the real hold cue with no stale Sky Step flash');
    return ticks;
  };
  const plain=fall(0),braked=fall(9); // 150ms hold, 33ms release
  assert.ok(braked>=plain*2.5,`repeat hold: ${braked} ticks, baseline: ${plain}`);
});
test('after Air Turn commits and releases, repeating holds cannot restart the brake before reset',()=>{
  const d=new ReverseDive();
  for(let i=0;i<DIVEBACK_HOLD_TICKS;i++)d.sample(true,1,at,-100);
  assert.equal(d.beginDescent(true,-100,1),-1);
  const drop=d.sample(false,-1,at,-100);
  assert.deepEqual(drop,{direction:-1,speed:0,fallGravity:1,fallDrag:0});
  for(let i=0;i<33;i++){
    assert.deepEqual(d.sample(i%11<9,-1,at,-100),drop);
    assert.equal(d.holdProgress,0);
    assert.equal(d.beginDescent(true,-100,-1),undefined);
  }
});

for(const speed of [1,2])test(`first visible brake halves horizontal speed and slows descent; Sky Step still wins at ${speed}×`,()=>{
  const make=()=>{
    const r=new Run(77,800);
    r.extend=()=>{};r.santaSpeed=speed;r.highest=30000;r.heightCamera=29600;
    r.platforms=[];r.specials=[];r.giftItems=[];r.giftFever.finish();
    r.player={...startingMotion(),x:100,y:30190,landed:false,cut:true,vy:-300};
    r.deepSpaceJump.update({held:true,peak:r.highest,airborne:true,fromGround:false,wallLaunch:false,upwardVelocity:-300});
    return r;
  };
  const held=make(),plain=make();
  // Release the previously spent Double Jump, then make a fresh falling press.
  for(const r of [held,plain])r.tick(false);
  for(let i=0;i<3;i++){held.tick(true);plain.tick(false);assert.deepEqual(held.player,plain.player);assert.equal(held.airInputFeedback.diveProgress,0);}
  const x=held.player.x;
  held.tick(true);plain.tick(false);
  assert.ok(held.airInputFeedback.diveProgress>0);
  assert.equal(held.airInputFeedback.firstTap,false);
  assert.ok(held.player.x-x<2.5*speed*.55);
  assert.ok(Math.abs(held.player.vy)<Math.abs(plain.player.vy)*.84);
  held.tick(true);held.tick(true); // 100ms hold, still a valid Sky Step tap
  held.tick(false);
  assert.equal(held.airInputFeedback.diveProgress,0);
  assert.equal(held.airInputFeedback.firstTap,true);
  held.tick(true);
  assert.ok(held.lastKick&&held.player.vy>0&&!held.reverseDive);
});
