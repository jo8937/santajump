import test from 'node:test';
import assert from 'node:assert/strict';
import {buildAuroraMatte} from '../src/santa/scenes/auroraMatte.ts';

test('patches a dark pinhole, not the open sky or a large natural shadow',()=>{
  const w=60,h=80,px=new Uint8ClampedArray(w*h*4);
  const off=(x,y)=>(y*w+x)*4;
  const fill=(x1,y1,x2,y2,color)=>{
    for(let y=y1;y<=y2;y++)for(let x=x1;x<=x2;x++)px.set(color,off(x,y));
  };
  fill(4,4,51,31,[20,193,110,255]);
  fill(10,13,11,15,[2,28,25,255]); // enclosed low-chroma pinhole
  fill(19,10,30,20,[2,28,25,255]); // large area inside the band
  fill(35,16,58,18,[2,28,25,255]); // connected to the open sky
  const alpha=(x,y)=>px[off(x,y)+3];
  buildAuroraMatte(px,w,h);
  assert.ok(alpha(10,14)>220);
  assert.ok(px[off(10,14)+1]>145);
  assert.ok(alpha(25,15)<55);
  assert.ok(alpha(41,17)<55);
  assert.equal(alpha(59,10),0);
  assert.equal(alpha(8,8),255);
});
