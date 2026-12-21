const {expect,test}=require('@playwright/test');

test('following a fall changes foreground camera, not the reached stage or weather',async({page})=>{
  await page.addInitScript(()=>{
    Object.defineProperty(window,'Phaser',{configurable:true,set(p){
      Object.defineProperty(window,'Phaser',{value:p,configurable:true,writable:true});
      const G=p.Game;p.Game=class extends G{constructor(...a){super(...a);window.lookbackStageGame=this;}};
    }});
  });
  await page.goto('/?mode=endless&seed=77');
  await expect(page.getByRole('button',{name:'Sound: On'})).toBeVisible();
  const state=await page.evaluate(()=>{
    const g=window.lookbackStageGame,s=g.scene.getScene('EndlessScene'),r=s.run;
    g.scene.pause('EndlessScene');
    s.started=true;r.extend=()=>{};
    r.highest=16080;r.heightCamera=15900;r.platforms=[];r.specials=[];
    // Below the stage threshold and near the bottom of the current viewport.
    r.player={...r.player,x:200,y:15790,vy:-145,landed:false,cut:true};
    s.paint();
    const start=r.heightCamera;
    for(let i=0;i<15;i++){
      s.accumulator=0;s.update(s.time.now,17);
    }
    return {camera:r.heightCamera,start,player:r.player.y,highest:r.highest,
      sceneHeight:s.sceneryHeight,aurora:s.scenery.vfx.curtain.visible,
      title:s.stageBanner.text,drawY:s.santa.y,expectedY:s.screenY(r.player.y)};
  });
  expect(state.camera).toBeLessThan(state.start);
  expect(state.player).toBeLessThan(16000);
  expect(state.highest).toBe(16080);
  expect(state.sceneHeight).toBe(16080);
  expect(state.aurora).toBe(true);
  expect(state.title).toContain('Aurora Arc');
  expect(state.drawY).toBeCloseTo(state.expectedY,3);
});
