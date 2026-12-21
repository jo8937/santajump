const {expect,test}=require('@playwright/test');
test('ordinary falls pan down only to the last footing with no special launch pad marker',async({page,isMobile},info)=>{
  await page.addInitScript(()=>{
    Object.defineProperty(window,'Phaser',{configurable:true,set(p){
      Object.defineProperty(window,'Phaser',{value:p,configurable:true,writable:true});
      const G=p.Game;p.Game=class extends G{constructor(...a){super(...a);window.fallFollowGame=this;}};
    }});
  });
  await page.goto('/?mode=endless&seed=17');
  await expect(page.getByRole('button',{name:'Sound: On'})).toBeVisible();
  const proof=await page.evaluate(()=>{
    const g=window.fallFollowGame,s=g.scene.getScene('EndlessScene'),r=s.run;
    g.scene.pause('EndlessScene');s.started=true;r.extend=()=>{};
    const p={id:8,x:90,y:700,width:174};
    r.player={x:190,y:700,landed:true,direction:1,vy:0,ticks:0,cut:false};
    r.heightCamera=700-s.heightPx*.16;r.platforms=[p];r.specials=[];
    r.anchors.set(p.id,{platform:p,pose:r.player});
    s.accumulator=0;s.update(s.time.now,17);
    r.heightCamera=1010;r.player={...r.player,x:110,y:970,vy:-380,direction:1,landed:false,cut:true};
    let hidden=false;
    for(let i=0;i<95;i++){
      s.accumulator=0;s.update(s.time.now,17);
      const y=s.screenY(p.y);
      if(!r.platforms.includes(p)&&y>=s.heightPx)hidden=true;
      if(hidden&&y<s.heightPx-15&&r.platforms.includes(p)){
        return {hidden,visible:s.platforms.some(o=>o.visible&&o.x===p.x&&o.y===y),
          beforeContact:r.player.y>p.y,maxDrop:1010-r.heightCamera,lives:r.extraLives};
      }
    }
    return {hidden};
  });
  expect(proof).toMatchObject({hidden:true,visible:true,beforeContact:true,lives:1});
  expect(proof.maxDrop).toBeGreaterThan(0);
  if(isMobile) await page.locator('canvas').screenshot({path:info.outputPath('ordinary-fall-camera.png'),scale:'css'});
});
