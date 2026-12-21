const {test,expect}=require('@playwright/test');

test('accessible Santa speed toggle doubles only the avatar on desktop and mobile',async({page,isMobile},info)=>{
  await page.addInitScript(()=>{
    Object.defineProperty(window,'Phaser',{configurable:true,set(p){
      Object.defineProperty(window,'Phaser',{value:p,configurable:true,writable:true});
      const Game=p.Game;p.Game=class extends Game{constructor(...args){super(...args);window.speedTestGame=this;}};
    }});
  });
  await page.goto('/?mode=endless&seed=17');
  const button=page.getByRole('button',{name:'Double Santa speed'});
  await expect(button).toHaveText('1×');await expect(button).toHaveAttribute('aria-pressed','false');
  if(isMobile)await button.tap();else await button.click();
  await expect(button).toHaveText('2×');await expect(button).toHaveAttribute('aria-pressed','true');
  const r=await page.evaluate(()=>{
    const g=window.speedTestGame,s=g.scene.getScene('EndlessScene');
    g.scene.pause('EndlessScene');
    const paused=!s.started&&!s.pendingJump&&s.run.frames===0;
    const start=s.run.player.x;s.started=true;s.accumulator=0;s.update(s.time.now,17);
    return {paused,delta:s.run.player.x-start,frames:s.run.frames,anim:s.santa.anims.timeScale};
  });
  expect(r).toEqual({paused:true,delta:5,frames:1,anim:2});
  if(isMobile)await page.screenshot({path:info.outputPath('santa-speed-hud.png'),scale:'css'});
  if(isMobile)await button.tap();else {await button.focus();await page.keyboard.press('Space');}
  await expect(button).toHaveText('1×');
  const reset=await page.evaluate(()=>{
    const s=window.speedTestGame.scene.getScene('EndlessScene'),x=s.run.player.x;
    s.accumulator=0;s.update(s.time.now,17);
    return {delta:s.run.player.x-x,frames:s.run.frames,speed:s.run.santaSpeed};
  });
  expect(reset).toEqual({delta:2.5,frames:2,speed:1});
  await page.goto('/?mode=classic');
  await expect(button).toBeHidden();
});
