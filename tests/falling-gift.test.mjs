import test from 'node:test';
import assert from 'node:assert/strict';
import {FallingGift, FALLING_GIFT_METERS} from '../src/santa/endless/fallingGift.ts';

const input = (frame, fields={})=>({frame,highest:FALLING_GIFT_METERS*10,top:800,bottom:140,player:{x:20,y:0},...fields});

test('falling gifts are absent below the cloud belt, then warn before they appear',()=>{
  const d=new FallingGift(()=>.5);
  for(let frame=0;frame<500;frame++) d.tick(input(frame,{highest:FALLING_GIFT_METERS*10-1}));
  assert.equal(d.warning,undefined);
  assert.equal(d.parcel,undefined);
  d.tick(input(500));
  d.tick(input(596));
  assert.deepEqual(d.warning,{x:200,at:635});
  d.tick(input(634));
  assert.equal(d.parcel,undefined);
  d.tick(input(635));
  assert.deepEqual(d.parcel,{id:-100000000,x:200,y:816});
  assert.equal(d.warning,undefined);
});

test('collect only a visible parcel once and expire a later missed one',()=>{
  const d=new FallingGift(()=>.5);
  d.tick(input(0));d.tick(input(96));d.tick(input(135));
  assert.equal(d.tick(input(136,{player:{x:200,y:785}})),undefined);
  const pickup=d.tick(input(137,{player:{x:200,y:783}}));
  assert.equal(pickup?.id,-100000000);
  assert.equal(d.tick(input(138,{player:{x:200,y:783}})),undefined);
  d.tick(input(555));d.tick(input(594));
  assert.equal(d.parcel?.id,-100000001);
  d.tick(input(595,{top:907,bottom:840}));
  assert.equal(d.parcel,undefined);
});
