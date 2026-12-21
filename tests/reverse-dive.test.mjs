import test from 'node:test';
import assert from 'node:assert/strict';
import {Run,startingMotion} from '../src/santa/endless/ascent.ts';
import {REVERSE_DIVE_HOLD,REVERSE_DIVE_METERS,REVERSE_DIVE_SPEED} from '../src/santa/endless/reverseDive.ts';

const at=REVERSE_DIVE_METERS*10;
function fixture(peak=at){
  const r=new Run(77,640);
  r.extend=()=>{};
  r.highest=peak;
  r.heightCamera=peak-180;
  r.player={...startingMotion(),x:160,y:peak-40,vy:-130,ticks:10,landed:false,cut:true};
  r.platforms=[{id:1,x:72,width:175,y:peak-55}];
  r.specials=[];
  return r;
}

test('keep holding an actual double jump to reverse direction and quickly land on normal geometry',()=>{
  assert.equal(REVERSE_DIVE_METERS,2800);
  const r=fixture();
  r.tick(true);
  assert.ok(r.airJump);
  for(let i=2;i<REVERSE_DIVE_HOLD;i++){
    r.tick(true);
    assert.equal(r.reverseDive,undefined);
  }
  const prior=r.player.direction;
  r.tick(true);
  assert.ok(r.reverseDive);
  assert.equal(r.player.direction,-prior);
  assert.equal(r.player.vy,REVERSE_DIVE_SPEED);
  for(let i=0;i<45&&!r.player.landed;i++){
    r.tick(false);
    assert.equal(r.reverseDive,undefined);
  }
  assert.equal(r.player.landed,true);
  assert.equal(r.player.y,at-55);
  assert.equal(r.extraLives,3);
});

test('no dive below unlock, from a plain hold, or after releasing the second jump',()=>{
  for(const mode of ['early','plain','released']){
    const r=fixture(mode==='early'?at-1000:at);
    if(mode==='plain')r.deepSpaceJump.reset(true);
    r.tick(true);
    assert.equal(Boolean(r.airJump),mode!=='plain');
    for(let i=2;i<=REVERSE_DIVE_HOLD+4;i++){
      r.tick(mode!=='released'||i!==4);
      assert.equal(r.reverseDive,undefined);
    }
  }
});
