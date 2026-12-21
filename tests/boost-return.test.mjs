import test from 'node:test';
import assert from 'node:assert/strict';
import {Run,screenY,startingMotion} from '../src/santa/endless/ascent.ts';

function fixture(view,speed,kind='boost',x=217){
  const run=new Run(17,view),source={id:-212,x:x===217?185:x-30,y:700,width:65,kind};
  run.extend=()=>{};
  run.player={...startingMotion(),x,y:source.y};run.heightCamera=source.y-view*.2;
  run.platforms=[];run.specials=[source];run.santaSpeed=speed;
  return {run,source};
}

for(const [view,speed] of [[460,1],[640,1],[800,2],[460,2]]){
  test(`boost shelf is only solid when visible and accepts a real return at ${view}px /${speed}×`,()=>{
    const {run,source}=fixture(view,speed);
    run.tick(false);
    assert.equal(run.boostLaunch?.platformId,source.id);
    let wasHidden=false,returned=false;
    for(let i=0;i<130;i++){
      run.tick(false);
      const y=screenY(source.y,run.heightCamera,view);
      if(y>=view){
        wasHidden=true;
        assert.ok(!run.specials.includes(source));
      }else if(wasHidden&&run.specials.includes(source)){
        returned=true;
        assert.ok(run.player.y>=source.y);
      }
      if(run.player.landed||run.boostLaunch)break;
    }
    assert.ok(wasHidden&&returned);
    assert.ok(run.player.landed||run.boostLaunch?.platformId===source.id);
    assert.equal(run.rescue,undefined);
    assert.equal(run.extraLives,1);
    assert.equal(run.gifts,0);
    assert.ok(run.highest>source.y+600);
  });
}
test('a meteor-destroyed or crumbling launch shelf is not resurrected',()=>{
  const hit=fixture(640,1);
  hit.run.tick(false);
  hit.run.meteor={platformId:hit.source.id,started:1,impact:2,fromLeft:true};
  hit.run.tick(false);
  assert.equal(hit.run.launchShelf,undefined);
  const crumble=fixture(640,1,'crumble-boost');
  crumble.run.tick(false);
  assert.equal(crumble.run.launchShelf,undefined);
  for(const {run,source} of [hit,crumble]){
    for(let i=0;i<95;i++)run.tick(false);
    assert.ok(!run.specials.includes(source));
  }
});
test('a missed horizontal landing still falls: no teleport or free revive',()=>{
  const {run,source}=fixture(460,1,'boost',85);
  run.stock=0;
  for(let i=0;i<220&&!run.over;i++)run.tick(false);
  assert.equal(run.over,true);
  assert.ok(run.player.x>source.x+source.width);
  assert.equal(run.rescue,undefined);
});

for(const view of [460,640,800])for(const speed of [1,2]){
  test(`boost crest keeps Santa and the camera continuous at ${view}px /${speed}×`,()=>{
    const {run}=fixture(view,speed);
    let crossed=false;
    for(let t=0;t<85;t++){
      const before={...run.player},camera=run.heightCamera;
      run.tick(false);
      if(before.vy>0&&run.player.vy<=0){
        crossed=true;
        const drift=Math.abs(run.heightCamera-camera);
        const beforeY=screenY(before.y,camera,view),afterY=screenY(run.player.y,run.heightCamera,view);
        assert.ok(drift<8*speed,`camera jumped ${drift}px at the crest`);
        assert.ok(Math.abs(afterY-beforeY)<8*speed);
        assert.ok(Math.abs(run.player.y-before.y)<2);
        break;
      }
    }
    assert.ok(crossed);
  });
}
