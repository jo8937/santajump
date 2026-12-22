const {test,expect}=require('@playwright/test');

test('the cloud fever rains visible gifts once and 160 grants a life and advances to 320',async({page,isMobile},info)=>{
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(()=>{
    Object.defineProperty(window,'Phaser',{configurable:true,set(engine){
      Object.defineProperty(window,'Phaser',{value:engine,writable:true,configurable:true});
      const Game=engine.Game;engine.Game=class extends Game{constructor(...a){super(...a);window.feverGame=this}};
    }});
  });
  await page.goto('/?mode=endless&seed=77');
  await expect(page.getByRole('button',{name:'Sound: On'})).toBeVisible();
  const effect=await page.evaluate(()=>{
    const g=window.feverGame,s=g.scene.getScene('EndlessScene'),r=s.run;
    g.scene.pause('EndlessScene');
    r.highest=13999;r.heightCamera=13850;
    r.player={x:195,y:13969,vy:-4,direction:1,ticks:15,cut:true,landed:false};
    s.started=true;s.accumulator=0;s.update(s.time.now,17);
    const early=r.giftFever.phase;
    r.highest=14000;
    for(let t=0;r.giftFever.wave===0&&t<30;t++){
      r.player={...r.player,x:195,y:13985,vy:-4,landed:false};
      s.accumulator=0;s.update(s.time.now,17);
    }
    const entry=r.giftFever.drops.map(d=>s.screenY(d.y));
    for(let t=0;t<15;t++){
      r.player={...r.player,x:195,y:13985,vy:-4,landed:false};
      s.accumulator=0;s.update(s.time.now,17);
    }
    const visibleHeight = r.giftFever.drops.map(d=>s.screenY(d.y));
    return {early,entry,visibleHeight, phase:r.giftFever.phase, wave:r.giftFever.wave, drops:r.giftFever.drops.length,
      banner:s.feverBanner.visible?s.feverBanner.text:null, sprites:s.giftPool.filter(o=>o.visible&&o.displayWidth===36).length};
  });
  expect(effect).toMatchObject({early:'ready',phase:'active',wave:1});
  expect(effect.drops).toBeGreaterThan(0);
  expect(effect.entry).toHaveLength(5);
  expect(Math.max(...effect.entry)).toBeLessThan(-15);
  expect(effect.visibleHeight.every(y=>y>=0&&y<90)).toBe(true);
  expect(effect.sprites).toBeGreaterThan(0);
  expect(effect.banner).toContain('GIFT FEVER');
  if(isMobile) await page.locator('canvas').screenshot({path:info.outputPath('gift-fever.png'),scale:'css'});
  const reward=await page.evaluate(()=>{
    const s=window.feverGame.scene.getScene('EndlessScene'),r=s.run, d=r.giftFever.drops[0];
    r.giftItems=[];
    r.gifts=159;r.lifeThreshold=160;
    r.player={...r.player,x:d.x,y:d.y-28,vy:0,landed:false};
    const prior=r.extraLives;
    s.accumulator=0;s.update(s.time.now,17);
    return {gifts:r.gifts, gain:r.extraLives-prior, next:r.nextLifeAt,label:s.nextLifeText.text};
  });
  expect(reward).toMatchObject({gifts:160,gain:1,next:320,label:'160 / 320'});
  expect(errors).toEqual([]);
});
