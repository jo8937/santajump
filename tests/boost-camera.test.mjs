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
