import test from 'node:test';
import assert from 'node:assert/strict';
import {Run,startingMotion} from '../src/santa/endless/ascent.ts';
import {HOME_STAR_METERS} from '../src/santa/endless/altitude.ts';
const clear=HOME_STAR_METERS*10;
function give(run,count,start=9000){
  for(let id=start;id<start+count;id++)run.pickUpGift({id,x:200,y:28});
}

test('each clear prepends the completed height, rerolls world geometry, and retains accumulated stock and gifts',()=>{
  const first=new Run(77,640);
  assert.throws(()=>first.nextSky());
  give(first,39);
  first.highest=clear+5;
  first.santaSpeed=2;
  const second=first.nextSky();
  assert.notEqual(second.mapSeed,first.mapSeed);
  assert.notDeepEqual(second.platforms.slice(1,6),first.platforms.slice(1,6));
  assert.deepEqual(second.player,startingMotion());
  assert.deepEqual([second.highest,second.scoreHeight,second.skillPeak],[0,clear+5,clear]);
  assert.deepEqual([second.gifts,second.extraLives,second.nextLifeAt,second.santaSpeed],[39,3,40,2]);
  give(second,1);
  assert.deepEqual([second.gifts,second.extraLives,second.nextLifeAt],[40,4,80]);
  second.highest=clear+9;
  const third=second.nextSky();
  assert.notEqual(third.mapSeed,second.mapSeed);
  assert.equal(third.scoreHeight,clear*2+14);
  assert.deepEqual([third.gifts,third.extraLives,third.nextLifeAt],[40,4,80]);
  assert.deepEqual([third.highest,third.heightCamera,third.frames,third.floor],[0,0,0,0]);
});

test('carried skills are usable at ground level without confusing local altitude',()=>{
  const first=new Run(17);first.highest=clear;
  const wall=first.nextSky();
  wall.player={...startingMotion(),x:375,y:120,direction:1,vy:-100,ticks:14,landed:false,cut:true};
  wall.tick(false);
  assert.equal(wall.wallContact?.recovery,true);
  wall.tick(true);
  assert.equal(wall.wallJump?.recovery,true);
  assert.ok(wall.highest<3000);
  const air=first.nextSky();
  air.player={...startingMotion(),x:200,y:160,vy:-100,ticks:14,landed:false,cut:true};
  assert.equal(air.airJumpReady,true);
  air.tick(true);
  assert.ok(air.airJump);
  const hold=first.nextSky();
  let launched=false;
  for(let tick=0;tick<31;tick++){
    hold.tick(true);
    if(hold.longJump)launched=true;
  }
  assert.ok(launched);
});

test('gift cap and unlimited practice lives survive, but the fresh map has no active rescue or gifts at the cap',()=>{
  const first=new Run(901,460,true);
  give(first,300);first.highest=clear;
  const second=first.nextSky();
  assert.equal(second.isPractice,true);
  assert.equal(second.extraLives,Infinity);
  assert.equal(second.giftCapReached,true);
  assert.equal(second.gifts,300);
  assert.equal(second.nextLifeAt,undefined);
  assert.equal(second.giftItems.length,0);
  assert.equal(second.rescueFlight,undefined);
});
