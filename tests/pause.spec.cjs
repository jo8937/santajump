const {test,expect}=require('@playwright/test');

test('Endless Pause freezes the run, resumes and restarts, without replacing Classic navigation',async({page,isMobile},info)=>{
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(()=>{
    Object.defineProperty(window,'Phaser',{configurable:true,set(phaser){
      Object.defineProperty(window,'Phaser',{value:phaser,writable:true,configurable:true});
      const Game=phaser.Game;
      phaser.Game=class extends Game{constructor(...args){super(...args);window.pauseTestGame=this}};
    }});
  });
  await page.goto('/?mode=endless&seed=77');
  const opener=page.getByRole('button',{name:'Pause',exact:true});
  const dialog=page.getByRole('dialog',{name:'Paused'});
  const audio=()=>page.evaluate(()=>{
    const bgm=window.pauseTestGame.scene.getScene('EndlessScene').soundBgm;
    return { playing:bgm.isPlaying, paused:bgm.isPaused };
  });
  const state=()=>page.evaluate(()=>{
    const scene=window.pauseTestGame.scene.getScene('EndlessScene');
    return {frames:scene.run.frames,seed:scene.seed,height:scene.run.highest,x:scene.run.player.x,
      y:scene.run.player.y};
  });
  await expect(opener).toBeVisible();
  if(isMobile) await page.locator('canvas').tap({position:{x:140,y:280}});
  else await page.keyboard.press('Space');
  await expect.poll(async()=>(await state()).frames).toBeGreaterThan(1);
  await expect.poll(audio).toEqual({playing:true,paused:false});
  if(isMobile) await opener.tap();
  else await page.keyboard.press('Escape');
  await expect(dialog).toBeVisible();
  const depth=await dialog.evaluate(el=>{
    const alpha=value=>Number(value.match(/, ([0-9.]+)\)$/)?.[1] ?? 1);
    return {panel:alpha(getComputedStyle(el).backgroundColor),
      backdrop:alpha(getComputedStyle(el,'::backdrop').backgroundColor)};
  });
  expect(depth.panel).toBeGreaterThan(.5);
  expect(depth.panel).toBeLessThan(.7);
  expect(depth.backdrop).toBeLessThan(.3);
  const resume=dialog.getByRole('button',{name:'Continue'});
  await expect(resume).toBeFocused();
  await expect.poll(audio).toEqual({playing:false,paused:true});
  const paused=await state();
  await page.waitForTimeout(250);
  expect(await state()).toEqual(paused);
  if(isMobile) await page.screenshot({path:info.outputPath('pause-menu.png'),scale:'css'});
  if(isMobile) await resume.tap();
  else await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
  await expect.poll(audio).toEqual({playing:true,paused:false});
  await expect.poll(async()=>(await state()).frames).toBeGreaterThan(paused.frames);
  if(isMobile) await opener.tap();
  else await opener.press('Space');
  await expect(dialog).toBeVisible();
  if(isMobile) await dialog.getByRole('button',{name:'Restart'}).tap();
  else await dialog.getByRole('button',{name:'Restart'}).press('Space');
  await expect(dialog).toBeHidden();
  await expect.poll(async()=>(await state()).frames).toBe(0);
  expect((await state()).seed).toBe(77);

  await opener.click();
  await expect(dialog.getByRole('link',{name:'Title screen'})).toHaveAttribute('href','?');
  await dialog.getByRole('link',{name:'Classic mode'}).click();
  await expect(page).toHaveURL(/[?]mode=classic$/);
  await expect(page.getByRole('link',{name:'Mode select'})).toBeVisible();
  await expect(opener).toBeHidden();
  expect(errors).toEqual([]);
});
