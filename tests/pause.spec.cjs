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
  await expect(page.locator('canvas')).toBeFocused();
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

test('Pause and the clickable skills open one guide restricted to the current run',async({page,isMobile},info)=>{
  if(isMobile)await page.setViewportSize({width:320,height:550});
  await page.addInitScript(()=>{
    Object.defineProperty(window,'Phaser',{configurable:true,set(p){
      Object.defineProperty(window,'Phaser',{value:p,writable:true,configurable:true});
      const Game=p.Game;p.Game=class extends Game{constructor(...a){super(...a);window.guideGame=this;}};
    }});
  });
  await page.goto('/?mode=endless&seed=77');
  const opener=page.getByRole('button',{name:'Pause',exact:true});
  const opener2=page.getByRole('button',{name:'Pause and view unlocked skills'});
  const dialog=page.getByRole('dialog',{name:'Paused'});
  const guide=dialog.getByRole('region',{name:'Unlocked skills'});
  const visibleTitles=()=>guide.locator('dt').allTextContents();
  const snapshot=()=>page.evaluate(()=>{
    const s=window.guideGame.scene.getScene('EndlessScene');
    return {frames:s.run.frames,started:s.started,x:s.run.player.x,y:s.run.player.y};
  });
  const stage=meters=>page.evaluate(m=>{
    const s=window.guideGame.scene.getScene('EndlessScene');
    s.run.highest=m*10;s.paint();
  },meters);

  await expect(opener).toBeVisible();
  await expect(opener2).toBeHidden();
  await opener.click();
  await expect(dialog).toBeVisible();
  await expect(guide).toBeHidden();
  await dialog.getByRole('button',{name:'Continue'}).click();

  await stage(400);
  const before=await snapshot();
  if(isMobile)await opener2.tap();else await opener2.press('Space');
  await expect(dialog).toBeVisible();
  await expect(guide).toBeVisible();
  expect(await visibleTitles()).toEqual(['Wall jump']);
  await expect(guide.getByText('Tap jump just as you bounce off a wall, even while falling.')).toBeVisible();
  expect(await snapshot()).toEqual(before);
  await dialog.getByRole('button',{name:'Continue'}).click();
  await expect(page.locator('canvas')).toBeFocused();

  await stage(2700);
  await opener.click();
  await expect(dialog).toBeVisible();
  expect(await visibleTitles()).toEqual(['Wall jump','Long hold jump','Double jump','Reverse dive','Last Kick']);
  await expect(guide.getByText('After Double Jump, release and hold again (0.2s) to brake and turn as you fall. Release to drop straight down.')).toBeVisible();
  const flow=await dialog.evaluate(el=>({width:el.clientWidth,onScreen:el.getBoundingClientRect().bottom<=innerHeight,
    usable:el.scrollWidth<=el.clientWidth+1}));
  expect(flow.onScreen).toBe(true);
  expect(flow.usable).toBe(true);
  if(isMobile)await page.screenshot({path:info.outputPath('pause-unlocked-skill-guide.png'),scale:'css'});
  await dialog.getByRole('button',{name:'Restart'}).click();
  await expect(dialog).toBeHidden();
  await expect(opener2).toBeHidden();
  await opener.click();
  await expect(dialog).toBeVisible();
  await expect(guide).toBeHidden();
});

test('Pause sound setting shares HUD modes and never starts music while frozen',async({page,isMobile})=>{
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
  const sound=dialog.locator('#pause-sound');
  const audio=()=>page.evaluate(()=>{
    const scene=window.pauseTestGame.scene.getScene('EndlessScene');
    return {playing:scene.soundBgm.isPlaying,mode:scene.audioMode};
  });
  const activate=isMobile?(control=>control.tap()):(control=>control.press('Space'));
  await expect(opener).toBeVisible();
  if(isMobile) await page.locator('canvas').tap({position:{x:140,y:280}});
  else await page.keyboard.press('Space');
  await expect.poll(audio).toEqual({playing:true,mode:'on'});
  await activate(opener);
  await expect(sound).toHaveAccessibleName('Sound: On');
  for(const [label,mode] of [['Quiet','quiet'],['Off','muted'],['On','on'],['Quiet','quiet']]){
    await activate(sound);
    await expect(sound).toHaveAccessibleName('Sound: '+label);
    await expect.poll(audio).toEqual({playing:false,mode});
  }
  await activate(dialog.getByRole('button',{name:'Continue'}));
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('button',{name:'Sound: Quiet',exact:true})).toBeVisible();
  await expect.poll(audio).toEqual({playing:false,mode:'quiet'});
  await page.getByRole('button',{name:'Sound: Quiet',exact:true}).click();
  await expect(page.getByRole('button',{name:'Sound: Muted',exact:true})).toBeVisible();
  await activate(opener);
  await expect(sound).toHaveAccessibleName('Sound: Off');
  await page.reload();
  await expect(page.getByRole('button',{name:'Sound: Muted',exact:true})).toBeVisible();
});

test('Space operates focused Pause and Continue, then immediately jumps instead of reopening',async({page})=>{
  await page.addInitScript(()=>{
    Object.defineProperty(window,'Phaser',{configurable:true,set(p){
      Object.defineProperty(window,'Phaser',{value:p,writable:true,configurable:true});
      const Game=p.Game;p.Game=class extends Game{constructor(...a){super(...a);window.pauseSpaceGame=this;}};
    }});
  });
  await page.goto('/?mode=endless&seed=77');
  const opener=page.getByRole('button',{name:'Pause',exact:true});
  const dialog=page.getByRole('dialog',{name:'Paused'});
  const canvas=page.locator('canvas');
  await expect(opener).toBeVisible();
  await opener.focus();
  await page.keyboard.press('Space');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button',{name:'Continue'})).toBeFocused();
  await page.keyboard.down('Space');
  await expect(dialog).toBeVisible();
  await page.keyboard.up('Space');
  await expect(dialog).toBeHidden();
  await expect(canvas).toBeFocused({timeout:1200});
  const started=()=>page.evaluate(()=>window.pauseSpaceGame.scene.getScene('EndlessScene').started);
  expect(await started()).toBe(false);
  await page.keyboard.press('Space');
  await expect.poll(started).toBe(true);
  await expect(dialog).toBeHidden();
  await expect.poll(()=>page.evaluate(()=>window.pauseSpaceGame.scene.getScene('EndlessScene').run.highest)).toBeGreaterThan(0);
});
