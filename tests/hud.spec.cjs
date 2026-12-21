const {test,expect}=require('@playwright/test');

test('arcade HUD is laid out across the top and the large game-over art stays behind the glass', async({page,isMobile},info)=>{
  if (isMobile) await page.setViewportSize({width:360,height:640});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.addInitScript(()=>{
    Object.defineProperty(window,'Phaser',{configurable:true,set(p){
      Object.defineProperty(window,'Phaser',{value:p,writable:true,configurable:true});
      const Game=p.Game;
      p.Game=class extends Game{constructor(...args){super(...args);window.hudGame=this;}};
    }});
  });
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/?mode=endless&seed=77');
  const sound=page.getByRole('button',{name:'Sound: On'});
  await expect(sound).toBeVisible();
  const state=()=>page.evaluate(()=>{
    const s=window.hudGame.scene.getScene('EndlessScene');
    const box=s.sys.canvas.getBoundingClientRect(), audio=s.audioButton.getBoundingClientRect();
    const statLeft=box.left+(s.stats.x-s.stats.width/2)*box.width/s.widthPx;
    const info=document.querySelector('#run-result > div');
    return {
      buttonLeft:audio.left-box.left, buttonTop:audio.top-box.top, cleared:audio.right<statLeft,
      width:s.widthPx, scoreX:s.label.x, statsX:s.stats.x, faceX:s.portrait.x,
      faceSize:s.portrait.displayWidth, hatY:s.lifeHat.y, faceBottom:s.portrait.getBottomCenter().y,
      giftX:s.progressGift.x,giftY:s.progressGift.y,life:s.lifeCount.text, overSize:s.resultSanta.displayHeight, view:s.heightPx,
      art:s.resultSanta.visible, depth:s.resultSanta.depth, hudDepth:s.portrait.depth,
      blur:getComputedStyle(info).backdropFilter, glass:getComputedStyle(info).backgroundColor,
    };
  });
  const before=await state();
  expect(before.buttonLeft).toBeLessThan(12);
  expect(before.buttonTop).toBeLessThan(12);
  expect(before.cleared).toBe(true);
  expect(before.scoreX).toBe(before.width/2);
  expect(before.statsX).toBe(before.scoreX);
  expect(before.faceX).toBeGreaterThan(before.width*.85);
  expect(before.faceSize).toBeGreaterThan(65);
  expect(before.giftY).toBeGreaterThan(before.faceBottom);
  expect(before.hatY-before.giftY).toBeLessThan(28);
  expect(before.faceX-before.giftX).toBeLessThan(38);
  expect(before.life).toBe('0');
  await page.evaluate(()=>{
    const s=window.hudGame.scene.getScene('EndlessScene');
    s.run.over=true;
    s.showResult();
  });
  await expect(page.getByRole('heading',{name:'Run over'})).toBeVisible();
  const over=await state();
  expect(over.life).toBe('0');
  expect(over.art).toBe(true);
  expect(over.overSize).toBeGreaterThan(over.view*.77);
  expect(over.depth).toBeLessThan(over.hudDepth);
  expect(over.blur).toBe('blur(2px)');
  expect(over.glass).toMatch(/^rgba\(.+, 0\.[5-8]\d*\)$/);
  await page.locator('.shell').screenshot({path:info.outputPath('large-santa-and-hud.png'),scale:'css'});
  const retry=page.getByRole('link',{name:'Retry same map'});
  await (isMobile?retry.tap():retry.click());
  await expect(page.getByRole('heading',{name:'Run over'})).toBeHidden();
  expect((await state()).life).toBe('0');
  expect(errors).toEqual([]);
});
