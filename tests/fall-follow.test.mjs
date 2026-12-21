import test from 'node:test';
import assert from 'node:assert/strict';
import {Run,screenY,startingMotion} from '../src/santa/endless/ascent.ts';

function make(view,speed,miss=false){
  const r=new Run(77,view),shelf={id:8,x:90,y:700,width:174};
  r.extend=()=>{};
  r.player={...startingMotion(),x:190,y:700};
  r.platforms=[shelf];r.specials=[];r.santaSpeed=speed;
  r.anchors.set(shelf.id,{platform:shelf,pose:r.player});
  r.heightCamera=700-view*.16;
  r.tick(false); // the actual footing before an ordinary jump or fall
  r.heightCamera=1010;
  r.player={...r.player,x:miss?330:110,y:970,vy:-380,direction:1,landed:false,cut:true};
  return {r,shelf};
}
for(const [view,speed] of [[460,1],[640,1],[800,2]]){
  test(`ordinary descent follows to the last footing and lands only on visible required geometry ${view}px / ${speed}×`,()=>{
    const {r,shelf}=make(view,speed);
    let hidden=false,visibleAgain=false,lowest=Infinity;
    for(let i=0;i<95&&!r.player.landed;i++){
      const camera=r.heightCamera;
      r.tick(false);
      assert.ok(camera-r.heightCamera<=Math.max(24,view*.045)*speed+.001);
      lowest=Math.min(lowest,r.heightCamera);
      const y=screenY(shelf.y,r.heightCamera,view);
      if(y>=view){
        hidden=true;assert.ok(!r.platforms.includes(shelf));
      }else if(hidden&&r.platforms.includes(shelf))visibleAgain=true;
    }
    assert.ok(hidden&&visibleAgain);
    assert.equal(r.player.landed,true);
    assert.equal(r.player.y,shelf.y);
    assert.ok(lowest>=shelf.y+view*.1-.001);
    assert.equal(r.extraLives,1);
    assert.equal(r.rescue,undefined);
    assert.equal(r.gifts,0);
  });
}
test('a miss beyond the shared camera limit still loses the run, with no optional or gift resurrection',()=>{
  const {r,shelf}=make(640,1,true),option={id:-8,x:300,y:700,width:75,kind:'boost'};
  r.specials=[option];
  r.stock=0;
  let low=1010;
  for(let i=0;i<180&&!r.over;i++){
    r.tick(false);
    low=Math.min(low,r.heightCamera);
    if(i>0)assert.ok(!r.specials.includes(option));
  }
  assert.equal(r.over,true);
  assert.ok(low>=shelf.y+64-.01);
  assert.equal(r.gifts,0);
});
