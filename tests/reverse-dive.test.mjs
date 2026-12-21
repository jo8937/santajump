import test from 'node:test';
import assert from 'node:assert/strict';
import {Run,startingMotion} from '../src/santa/endless/ascent.ts';
import {DIVEBACK_START_SPEED,REVERSE_DIVE_METERS} from '../src/santa/endless/reverseDive.ts';

const at=REVERSE_DIVE_METERS*10;
function fixture(peak=at,direction=1,x=direction===1?145:255){
  const r=new Run(77,640);
  r.extend=()=>{};
  r.highest=peak;r.heightCamera=peak-210;
  r.player={...startingMotion(),x,y:peak-44,direction,vy:-125,ticks:10,landed:false,cut:true};
  r.platforms=[{id:1,x:30,width:340,y:peak-80}];
  r.specials=[];
  return r;
}

for(const heading of [-1,1]){
  test(`diveback from heading ${heading} starts after the intact apex and accelerates only while held`,()=>{
    const r=fixture(at,heading),normal=fixture(at,heading);
    r.tick(true);normal.tick(true);
    assert.ok(r.airJump&&normal.airJump);
    let crossed=false;
    for(let i=0;i<55&&!crossed;i++){
      const prevVy=r.player.vy;
      r.tick(true);normal.tick(false);
      assert.equal(r.player.y,normal.player.y);
      assert.equal(r.player.vy,normal.player.vy);
      if(r.reverseDive){
        assert.ok(prevVy>=0&&r.player.vy<0);
        assert.equal(r.player.direction,-heading);
        assert.ok(i>25);
        crossed=true;
      }else assert.deepEqual(r.player,normal.player);
    }
    assert.ok(crossed);
    const speeds=[];
    for(let i=0;i<10;i++){
      const x=r.player.x;
      r.tick(true);
      speeds.push(-heading*(r.player.x-x));
      assert.ok(r.player.vy<0);
    }
    assert.ok(Math.abs(speeds[0]-DIVEBACK_START_SPEED)<.001);
    for(let i=1;i<speeds.length;i++)assert.ok(speeds[i]>speeds[i-1]);
    const releaseX=r.player.x;
    for(let i=0;i<80&&!r.player.landed;i++){
      const y=r.player.y;
      r.tick(i%2===1);
      assert.equal(r.player.x,releaseX);
      assert.ok(r.player.y<y);
      assert.equal(r.reverseDive,undefined);
    }
    assert.ok(r.player.landed);
    assert.equal(r.player.y,at-80);
    r.tick(false);
    assert.notEqual(r.player.x,releaseX,'ordinary auto-run resumes after landing');
    assert.equal(r.extraLives,3);
  });
}

test('below unlock, release before the apex or hold without air jump never starts diveback',()=>{
  for(const mode of ['early','plain','released']){
    const r=fixture(mode==='early'?at-1000:at);
    if(mode==='plain')r.deepSpaceJump.reset(true);
    r.tick(true);
    assert.equal(Boolean(r.airJump),mode!=='plain');
    for(let i=2;i<70&&!r.player.landed;i++){
      r.tick(mode!=='released'||i!==4);
      assert.equal(r.reverseDive,undefined);
    }
  }
});
