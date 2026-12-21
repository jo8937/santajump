const {test,expect}=require('@playwright/test');

for(const [mode,clicks] of [['On',0],['Quiet',1],['Muted',2]]){
  test(`first jump after landing works with sound ${mode}`,async({page,isMobile},info)=>{
    await page.addInitScript(()=>{
      Object.defineProperty(window,'Phaser',{configurable:true,set(p){
        Object.defineProperty(window,'Phaser',{value:p,writable:true,configurable:true});
        const Game=p.Game;p.Game=class extends Game{constructor(...a){super(...a);window.jumpGame=this;}};
      }});
    });
    const read=()=>page.evaluate(()=>{
      const s=window.jumpGame.scene.getScene('EndlessScene');
      return {landed:window.landAt,launch:window.launchAt,mode:s.audioMode,focus:document.activeElement?.id};
    });
    await page.goto('/?mode=endless&seed=77');
    const button=page.getByRole('button',{name:'Sound: On'});
    await expect(button).toBeVisible();
    const canvas=page.locator('canvas'),point={position:{x:150,y:310}};
    if(isMobile)await canvas.tap(point);else await page.keyboard.press('Space');
    await expect.poll(()=>page.evaluate(()=>window.jumpGame.scene.getScene('EndlessScene').run.frames)).toBeGreaterThan(0);
    await page.evaluate(()=>{
      const s=window.jumpGame.scene.getScene('EndlessScene'),r=s.run;
      const tick=r.tick.bind(r);
      r.tick=held=>{
        // Keep the exact real rescue pose while the runner observes landing;
        // release only with a real input routed through the scene.
        if(window.landAt!==undefined&&window.launchAt===undefined&&!held)return;
        tick(held);
        if(r.rescueLanding)window.landAt=r.player.y;
        else if(window.landAt!==undefined&&window.launchAt===undefined&&held){
          window.launchAt={dy:r.player.y-window.landAt,vy:r.player.vy};
        }
      };
      r.player={...r.player,y:r.heightCamera-s.heightPx,vy:-10,landed:false,cut:true};
    });
    const audio=page.locator('#endless-audio');
    for(let i=0;i<clicks;i++){
      if(isMobile)await audio.tap();else await audio.click();
    }
    await expect(audio).toHaveAccessibleName('Sound: '+mode);
    await expect.poll(async()=>(await read()).landed).toBeDefined();
    if(isMobile)await canvas.tap(point);else await page.keyboard.press('Space');
    await expect.poll(async()=>(await read()).launch?.vy,{timeout:1700}).toBeGreaterThan(0);
    expect((await read()).launch.dy).toBeGreaterThan(0);
    if(!isMobile&&mode==='Muted') await page.locator('.shell').screenshot({path:info.outputPath('muted-rescue-jump.png'),scale:'css'});
  });
}
