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
      faceSize:s.portrait.displayWidth, hatY:s.lifeHats[0].y, faceBottom:s.portrait.getBottomCenter().y,
      giftX:s.progressGift.x,giftY:s.progressGift.y,gaugeLeft:s.giftGaugeX,hats:s.lifeHats.filter(h=>h.visible).map(h=>h.alpha),overflow:s.lifeCount.visible?s.lifeCount.text:null, overSize:s.resultSanta.displayHeight, view:s.heightPx,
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
  expect(before.hatY).toBeGreaterThan(before.faceBottom);
  expect(before.giftY-before.hatY).toBeGreaterThan(19);
  expect(before.giftX-before.gaugeLeft).toBe(13);
  expect(before.hats).toEqual([1,1,.09]);
  expect(before.overflow).toBeNull();
  await page.evaluate(()=>{const s=window.hudGame.scene.getScene('EndlessScene');for(let i=0;i<10;i++)s.run.pickUpGift({id:800+i,x:0,y:0});s.paint();});
  expect(await state()).toMatchObject({hats:[1],overflow:'+4'});
  if(isMobile) await page.locator('.shell').screenshot({path:info.outputPath('four-life-hud.png'),scale:'css'});
  await page.evaluate(()=>{
    const s=window.hudGame.scene.getScene('EndlessScene');
    s.run.over=true;
    s.showResult();
  });
  await expect(page.getByRole('heading',{name:'Run over'})).toBeVisible();
  const over=await state();
  expect(over.hats).toEqual([.09,.09,.09]);
  expect(over.overflow).toBeNull();
  expect(over.art).toBe(true);
  expect(over.overSize).toBeGreaterThan(over.view*.77);
  expect(over.depth).toBeLessThan(over.hudDepth);
  expect(over.blur).toBe('blur(2px)');
  expect(over.glass).toMatch(/^rgba\(.+, 0\.[5-8]\d*\)$/);
  await page.locator('.shell').screenshot({path:info.outputPath('large-santa-and-hud.png'),scale:'css'});
  const retry=page.getByRole('button',{name:'Retry',exact:true});
  await (isMobile?retry.tap():retry.click());
  await expect(page.getByRole('heading',{name:'Run over'})).toBeHidden();
  expect((await state()).hats).toEqual([1,1,.09]);
  expect(errors).toEqual([]);
});

test('two-, three-, and four-digit gift counters fit above the thicker centered meter',async({page,isMobile},info)=>{
  if(isMobile)await page.setViewportSize({width:360,height:640});
  await page.addInitScript(()=>{
    Object.defineProperty(window,'Phaser',{configurable:true,set(engine){
      Object.defineProperty(window,'Phaser',{value:engine,writable:true,configurable:true});
      const Game=engine.Game;
      engine.Game=class extends Game{constructor(...args){super(...args);window.giftGaugeGame=this;}};
    }});
  });
  await page.goto('/?mode=endless&seed=77');
  await expect(page.getByRole('button',{name:'Sound: On'})).toBeVisible();
  for(const [value,target] of [[89,160],[318,320],[637,640],[1278,1280],[9999,10000]]){
    const state=await page.evaluate(([gifts,goal])=>{
      const s=window.giftGaugeGame.scene.getScene('EndlessScene'),r=s.run;
      r.gifts=gifts;r.lifeThreshold=goal;
      s.paint();
      const t=s.nextLifeText, icon=s.progressGift;
      return {label:t.text,center:t.x-s.giftGaugeX,font:t.style.fontSize,
        visible:t.visible,gap:t.x-t.displayWidth/2-(icon.x+icon.displayWidth/2),
        right:s.giftGaugeX+97-(t.x+t.displayWidth/2),barHeight:s.constructor.GIFT_BAR_HEIGHT};
    },[value,target]);
    expect(state).toMatchObject({label:value+' / '+Math.min(target,9999),center:59,font:'15px',visible:true,barHeight:7});
    expect(state.gap).toBeGreaterThan(2);
    expect(state.right).toBeGreaterThan(2);
    if(isMobile&&[318,1278].includes(value)){
      await page.locator('.shell').screenshot({path:info.outputPath('gift-gauge-'+value+'.png'),scale:'css'});
    }
  }
});
