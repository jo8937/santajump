const {expect,test}=require('@playwright/test');
test('the launch platform comes back into view before a missed big jump can land on it',async({page,isMobile},info)=>{
  await page.addInitScript(()=>{
    Object.defineProperty(window,'Phaser',{configurable:true,set(p){
      Object.defineProperty(window,'Phaser',{value:p,configurable:true,writable:true});
      const G=p.Game;p.Game=class extends G{constructor(...a){super(...a);window.boostReturnGame=this;}};
    }});
  });
  await page.goto('/?mode=endless&seed=17');
  await expect(page.getByRole('button',{name:'Sound: On'})).toBeVisible();
  const proof=await page.evaluate(()=>{
    const g=window.boostReturnGame,s=g.scene.getScene('EndlessScene');
    g.scene.pause('EndlessScene');s.started=true;
    const r=s.run,pad={id:-212,x:185,y:700,width:65,kind:'boost'};
    r.extend=()=>{};
    r.player={x:217,y:700,landed:true,direction:1,vy:0,ticks:0,cut:false};
    r.heightCamera=700-s.heightPx*.2;
    r.platforms=[];r.specials=[pad];
    let hidden=false,crestDelta;
    for(let i=0;i<130;i++){
      const priorSpeed=r.player.vy,priorScreen=s.screenY(r.player.y);
      s.accumulator=0;s.update(s.time.now,17);
      if(priorSpeed>0&&r.player.vy<=0)crestDelta=Math.abs(s.screenY(r.player.y)-priorScreen);
      if(!r.specials.includes(pad)&&s.screenY(pad.y)>=s.heightPx)hidden=true;
      const y=s.screenY(pad.y);
      if(hidden&&r.returningBoostId===pad.id&&y<s.heightPx-14&&r.specials.includes(pad)){
        return {hidden,crestDelta,highlight:Boolean(s.gimmickGraphic.commandBuffer.length),visible:s.platforms.some(o=>o.visible&&o.x===pad.x&&o.y===y),beforeContact:r.player.y>pad.y,lives:r.extraLives};
      }
    }
    return {hidden};
  });
  expect(proof).toMatchObject({hidden:true,highlight:true,visible:true,beforeContact:true,lives:1});
  expect(proof.crestDelta).toBeLessThan(8);
  if(isMobile) await page.locator('canvas').screenshot({path:info.outputPath('boost-return-shelf.png'),scale:'css'});
});
