import test from 'node:test';
import assert from 'node:assert/strict';
import {Run,startingMotion} from '../src/santa/endless/ascent.ts';
import {DIVEBACK_START_SPEED,DIVEBACK_MAX_SPEED,DIVEBACK_HOLD_TICKS,REVERSE_DIVE_METERS,ReverseDive} from '../src/santa/endless/reverseDive.ts';

const at=REVERSE_DIVE_METERS*10;
function fixture(peak=at,direction=1,x=direction===1?145:255){
  const r=new Run(77,640);
  r.extend=()=>{};
  r.highest=peak;r.heightCamera=peak-210;
  r.player={...startingMotion(),x,y:peak-44,direction,vy:-125,ticks:10,landed:false,cut:true};
  const platform={id:1,x:12,width:376,y:peak-250};
  r.platforms=[platform];
  r.anchors.set(platform.id,{platform,pose:{...startingMotion(),y:platform.y}});
  r.specials=[];
  return r;
}

function afterAir(r,fall=false){
  r.tick(true);
  assert.ok(r.airJump);
  const anchor=r.airJump.x;
  r.tick(false);
  if(fall){
    while(r.player.vy>-130)r.tick(false);
  }
  return anchor;
}

for(const heading of [-1,1]){
  test(`re-hold brakes both axes, returns beyond the origin and drops in place on release (${heading})`,()=>{
    const r=fixture(at,heading),normal=fixture(at,heading);
    const anchor=afterAir(r,true);afterAir(normal,true);
    const before=Math.abs(r.player.vy);
    const advance=[];
    for(let i=0;i<DIVEBACK_HOLD_TICKS;i++){
      const x=r.player.x;
      r.tick(true);normal.tick(false);
      advance.push(Math.abs(r.player.x-x));
      if(i<DIVEBACK_HOLD_TICKS-1)assert.ok(!r.reverseDive);
    }
    assert.ok(r.reverseDive);
    assert.equal(r.player.direction,-heading);
    assert.ok(advance[0]>advance.at(-1)*20);
    assert.ok(Math.abs(r.player.vy)<before*.45);
    assert.ok(r.player.y>normal.player.y);
    const speeds=[];
    for(let i=0;i<80&&!r.player.landed&&!r.diveInterrupted;i++){
      const x=r.player.x;
      r.tick(true);
      if(r.diveInterrupted)break;
      speeds.push(-heading*(r.player.x-x));
      if(heading*(r.player.x-anchor)<-13)break;
    }
    assert.ok(Math.abs(speeds[0]-DIVEBACK_START_SPEED)<.001);
    assert.ok(speeds.at(-1)>speeds[0]*4&&speeds.every(v=>v<=DIVEBACK_MAX_SPEED+.001));
    assert.ok(heading*(r.player.x-anchor)<-13,'holding travels past the old x');
    const releaseX=r.player.x;
    for(let i=0;i<110&&!r.player.landed;i++){
      const y=r.player.y;
      r.tick(i%2===1);
      assert.equal(r.player.x,releaseX);
      assert.ok(r.player.y<y||r.player.landed&&r.player.y===y,JSON.stringify({y,after:r.player.y,over:r.over,rescue:r.rescue,cam:r.heightCamera}));
      assert.ok(!r.reverseDive);
    }
    assert.ok(r.player.landed);
    r.tick(false);
    assert.notEqual(r.player.x,releaseX);
  });
}

test('second press alone never turns; a cancelled short hold and a locked skill never turn',()=>{
  for(const mode of ['held','cancelled','locked']){
    const r=fixture(mode==='locked'?at-1000:at);
    r.tick(true);
    assert.ok(r.airJump);
    if(mode!=='held'){
      r.tick(false);
      for(let i=0;i<7;i++)r.tick(true);
      if(mode==='cancelled')r.tick(false);
    }
    for(let i=0;i<82&&!r.player.landed;i++){
      r.tick(mode!=='cancelled');
      assert.ok(!r.reverseDive);
    }
  }
});

test('an early re-hold brakes horizontally, but waits until falling to turn',()=>{
  const r=fixture(),control=fixture();
  afterAir(r);afterAir(control);
  for(let i=0;i<60;i++){
    r.tick(true);control.tick(false);
    if(r.reverseDive){assert.ok(r.player.vy<0);return;}
    if(r.player.vy>0){assert.equal(r.player.y,control.player.y);assert.equal(r.player.vy,control.player.vy);}
  }
  assert.fail('never began the dive');
});

for(const speed of [1,2])test(`the threshold remains 12 world ticks at ${speed}×`,()=>{
  const dive=new ReverseDive();
  dive.arm(at);
  dive.sample(false,1);
  for(let i=1;i<=12*speed;i++){
    dive.sample(true,1,1/speed);
    const begins=dive.beginDescent(true,-10,1);
    assert.equal(begins,i===12*speed?-1:undefined);
  }
});

test('the first wall reflection cancels return, and the next movement follows the wall',()=>{
  const r=fixture();
  afterAir(r,true);
  for(let i=0;i<12;i++)r.tick(true);
  assert.ok(r.reverseDive);
  r.player={...r.player,x:24.1,y:at+160};
  r.tick(true);
  assert.ok(r.diveInterrupted);
  assert.equal(r.player.direction,1);
  assert.equal(r.diveReturnedThisFlight,false);
  assert.ok(r.wallContact);
  const x=r.player.x;
  r.tick(true);
  assert.ok(r.player.x>x);
  assert.ok(!r.reverseDive);
});
