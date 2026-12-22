const {test,expect}=require('@playwright/test');
const {readFileSync}=require('node:fs');

function spyGame(page){
  return page.addInitScript(()=>{
    localStorage.setItem('santajump.endless.record.v1',JSON.stringify({height:1420,gifts:6}));
    localStorage.setItem('santajump.endless.solo-record.v1',JSON.stringify({height:2100,gifts:9}));
    Object.defineProperty(window,'Phaser',{
      configurable:true,
      set(phaser){
        Object.defineProperty(window,'Phaser',{value:phaser,writable:true,configurable:true});
        const Game=phaser.Game;
        phaser.Game=class extends Game {constructor(...args){super(...args);window.practiceGame=this;}};
      }
    });
  });
}

test('public DEV popup is a corner control, and only practice opt-in enables stage starts',async({page,isMobile},info)=>{
  await spyGame(page);
  if(isMobile)await page.setViewportSize({width:320,height:550});
  await page.goto('/');
  const dev=page.getByRole('button',{name:'Developer practice'});
  const popup=page.getByRole('dialog',{name:'Developer practice'});
  const start=page.getByRole('link',{name:'Game Start',exact:true});
  await expect(dev).toBeVisible(); // a hit-testable, visually transparent box
  await expect(dev).toHaveText('');
  await expect(dev).toHaveCSS('opacity','0');
  await expect(dev).toHaveAttribute('tabindex','-1');
  await expect(start).toBeVisible();
  const geometry=await dev.evaluate(el=>{
    const r=el.getBoundingClientRect(),shell=el.closest('.shell').getBoundingClientRect();
    return {top:r.top,fromRight:shell.right-r.right,width:r.width,height:r.height};
  });
  expect(geometry.top).toBeLessThan(15);
  expect(geometry.fromRight).toBeLessThan(15);
  expect(geometry.width).toBeGreaterThanOrEqual(44);
  expect(geometry.height).toBeGreaterThanOrEqual(44);
  await expect(popup).toBeHidden();
  // Verify the rendered pixels, not just the CSS: hiding the hit area must
  // leave the entire corner unchanged.
  const box=await dev.boundingBox();
  const clip={x:Math.floor(box.x),y:Math.floor(box.y),width:Math.floor(box.width),height:Math.floor(box.height)};
  const shownPixels=await page.screenshot({clip});
  await dev.evaluate(el=>el.hidden=true);
  const removedPixels=await page.screenshot({clip});
  expect(shownPixels.equals(removedPixels)).toBe(true);
  await page.locator('#practice-open').evaluate(el=>el.hidden=false);
  if(isMobile)await page.screenshot({path:info.outputPath('public-dev-title.png'),scale:'css'});
  else {await dev.hover();await expect(dev).toHaveCSS('opacity','0');}
  if(isMobile)await dev.tap();else await dev.click();
  await expect(popup).toBeVisible();
  await expect(popup.getByText('99 lives · All skills · No records')).toBeVisible();
  const select=popup.getByRole('combobox',{name:'Start at stage'});
  await expect(select.locator('option')).toHaveCount(21);
  await select.selectOption('white-hole');
  if(isMobile)await page.screenshot({path:info.outputPath('public-dev-popup.png'),scale:'css'});
  await popup.getByRole('button',{name:'Cancel'}).click();
  await expect(popup).toBeHidden();
  await expect(dev).toBeFocused();
  await expect(dev).toHaveCSS('opacity','0');
  if(isMobile)await dev.tap();else await dev.click();
  await select.selectOption('white-hole');
  await popup.getByRole('button',{name:'Start',exact:true}).click();
  await expect(page.locator('canvas')).toBeVisible();
  await expect.poll(()=>page.evaluate(()=>{
    const s=window.practiceGame?.scene.getScene('EndlessScene');
    return s?.run&&[s.run.isPractice,s.run.extraLives,s.stageId];
  })).toEqual([true,99,'white-hole']);
  await page.goto('/?mode=endless&stage=white-hole&seed=77');
  await expect.poll(()=>page.evaluate(()=>{
    const scene=window.practiceGame?.scene.getScene('EndlessScene');
    return scene?.run&&[scene.run.isPractice,scene.run.extraLives,scene.run.skillPeak];
  })).toEqual([false,2,0]);
  await expect(dev).toBeHidden();
  await page.goto('/?mode=classic&practice=1&stage=white-hole');
  await expect(page.getByRole('link',{name:'Mode select'})).toBeVisible();
  await expect(dev).toBeHidden();
});

test('private practice starts at 99, shows gains and spending, and never saves My Star',async({page,isMobile},info)=>{
  await spyGame(page);
  // Intercept only the top-level document to serve the very same release
  // markup the private stamp writes. Phaser, styles, input and game remain live.
  const {stampRelease}=await import('../scripts/stamp-release.mjs');
  const html=stampRelease(readFileSync('index.html','utf8'),
    {bundle:readFileSync('build/bundle.js'),styles:readFileSync('static/styles.css'),privatePreview:true});
  await page.route('**/*',async route=>{
    if(route.request().isNavigationRequest()) await route.fulfill({status:200,contentType:'text/html',body:html});
    else await route.continue();
  });
  await page.goto('/');
  const dev=page.getByRole('button',{name:'Developer practice'});
  await expect(dev).toBeVisible();
  await expect(dev).toHaveText('DEV');
  await expect(dev).toHaveCSS('opacity','0.58');
  await dev.click();
  const popup=page.getByRole('dialog',{name:'Developer practice'});
  await expect(popup).toBeVisible();
  if(isMobile)await page.locator('.shell').screenshot({path:info.outputPath('private-practice-menu.png'),scale:'css'});
  await popup.getByRole('button',{name:'Start',exact:true}).click();
  await expect(page.locator('canvas')).toBeVisible();
  const state=()=>page.evaluate(()=>{
    const s=window.practiceGame?.scene.getScene('EndlessScene');
    return s?.run&&{practice:s.run.isPractice,lives:s.run.extraLives,skills:document.querySelectorAll('#unlocked-skills [data-skill]:not([hidden])').length,
      badge:s.lifeCount?.text,gift:s.nextLifeText?.text,
      gauge:s.progressGift?.visible&&s.nextLifeText?.visible&&s.nextLifeBar?.visible,height:s.run.highest,flight:Boolean(s.run.rescueFlight),over:s.run.over,seed:s.seed};
  });
  await expect.poll(state).toMatchObject({practice:true,lives:99,skills:4,height:0,badge:'99',gift:'0 / 5',gauge:true});
  await page.evaluate(()=>{
    const s=window.practiceGame.scene.getScene('EndlessScene');
    for(let id=0;id<9;id++)s.run.pickUpGift({id,x:100,y:100});
    s.paint();
  });
  await expect.poll(state).toMatchObject({lives:100,badge:'100',gift:'9 / 10',gauge:true});
  await page.evaluate(()=>{
    const s=window.practiceGame.scene.getScene('EndlessScene');
    s.run.pickUpGift({id:9,x:100,y:100});
    s.paint();
  });
  await expect.poll(state).toMatchObject({lives:101,badge:'101',gift:'10 / 20',gauge:true});
  if(isMobile)await page.locator('canvas').screenshot({path:info.outputPath('practice-gift-gauge.png'),scale:'css'});
  await page.evaluate(()=>{
    const s=window.practiceGame.scene.getScene('EndlessScene');
    s.started=true;
    s.run.player={...s.run.player,y:-700,vy:-300,landed:false};
  });
  await expect.poll(state).toMatchObject({practice:true,lives:100,badge:'100',flight:true,over:false});
  await page.getByRole('button',{name:'Pause',exact:true}).click();
  await page.getByRole('button',{name:'Restart',exact:true}).click();
  await expect.poll(state).toMatchObject({practice:true,lives:99,skills:4,badge:'99',height:0,flight:false,over:false,gift:'0 / 5',gauge:true});
  const seed=(await state()).seed;
  await page.evaluate(()=>{
    const s=window.practiceGame.scene.getScene('EndlessScene');
    s.started=true;
    s.run.heightCamera=99730;
    s.run.player={...s.run.player,x:190,y:100002,vy:-210,landed:false,cut:true};
    for(let id=0;id<99;id++)s.run.pickUpGift({id:5000+id,x:100,y:100});
  });
  await page.getByRole('button',{name:'Skip descent'}).click();
  await expect.poll(state).toMatchObject({practice:true,lives:104,badge:'104',height:0,over:false,gift:'99 / 160',gauge:true});
  expect((await state()).seed).not.toBe(seed);
  expect(await page.evaluate(()=>window.practiceGame.scene.getScene('EndlessScene').run.scoreHeight)).toBe(100000);
  await expect.poll(()=>page.evaluate(()=>localStorage.getItem('santajump.endless.record.v1')))
    .toBe(JSON.stringify({height:1420,gifts:6}));
  await expect.poll(()=>page.evaluate(()=>localStorage.getItem('santajump.endless.solo-record.v1'))).toBe(JSON.stringify({height:2100,gifts:9}));
  expect(new URL(page.url()).searchParams.get('practice')).toBe('1');
});

test('private stage selection starts at a seeded playable ledge and Restart returns there',async({page,isMobile},info)=>{
  await spyGame(page);
  const {stampRelease}=await import('../scripts/stamp-release.mjs');
  const html=stampRelease(readFileSync('index.html','utf8'),
    {bundle:readFileSync('build/bundle.js'),styles:readFileSync('static/styles.css'),privatePreview:true});
  await page.route('**/*',async route=>{
    if(route.request().isNavigationRequest())await route.fulfill({status:200,contentType:'text/html',body:html});
    else await route.continue();
  });
  await page.goto('/?seed=77');
  await page.getByRole('button',{name:'Developer practice'}).click();
  const stage=page.getByRole('combobox',{name:'Start at stage'});
  await expect(stage).toBeVisible();
  await expect(stage.locator('option')).toHaveCount(21);
  await expect(stage.locator('optgroup[label="Challenge sky"] option')).toHaveText([
    'Pulsar · 7000 m','Magnetar · 8000 m','Black Hole · 8800 m','White Hole · 9800 m',
  ]);
  await stage.selectOption('andromeda-core');
  if(isMobile)await page.screenshot({path:info.outputPath('practice-stage-select.png'),scale:'css'});
  await page.locator('#practice-stage-form').getByRole('button',{name:'Start',exact:true}).click();
  const snapshot=()=>page.evaluate(()=>{
    const s=window.practiceGame?.scene.getScene('EndlessScene'),r=s?.run;
    return r&&{practice:r.isPractice,lives:r.extraLives,seed:r.mapSeed,frames:r.frames,y:r.player.y,
      m:r.highest/10,safe:r.player.landed&&r.platforms.some(p=>p.id===r.floor&&p.y===r.player.y),
      stage:s.stageId,gifts:r.gifts};
  });
  await expect.poll(snapshot).toMatchObject({practice:true,lives:99,seed:77,frames:0,safe:true,stage:'andromeda-core',gifts:0});
  const first=await snapshot();
  expect(first.m).toBeGreaterThanOrEqual(5600);
  expect(first.m).toBeLessThan(5645);
  expect(new URL(page.url()).searchParams.get('stage')).toBe('andromeda-core');
  await page.getByRole('button',{name:'Pause',exact:true}).click();
  await page.getByRole('button',{name:'Restart',exact:true}).click();
  await expect.poll(snapshot).toEqual(first);
});

test('all four stellar developer jumps render and the Pulsar wormhole exits into a steady gate',async({page,isMobile},info)=>{
  await spyGame(page);
  const {stampRelease}=await import('../scripts/stamp-release.mjs');
  const html=stampRelease(readFileSync('index.html','utf8'),
    {bundle:readFileSync('build/bundle.js'),styles:readFileSync('static/styles.css'),privatePreview:true});
  await page.route('**/*', async route=>{
    if(route.request().isNavigationRequest())await route.fulfill({status:200,contentType:'text/html',body:html});
    else await route.continue();
  });
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  for(const [stage,at] of [['pulsar',7000],['magnetar',8000],['black-hole',8800],['white-hole',9800]]){
    await page.goto('/?seed=77');
    await page.getByRole('button',{name:'Developer practice'}).click();
    await page.getByRole('combobox',{name:'Start at stage'}).selectOption(stage);
    await page.locator('#practice-stage-form').getByRole('button',{name:'Start',exact:true}).click();
    const scene=()=>page.evaluate(()=>{
      const s=window.practiceGame?.scene.getScene('EndlessScene'),r=s?.run;
      return r&&{stage:s.stageId,m:r.highest/10,lives:r.extraLives,started:s.started,finish:r.homeStarLanded,
        active:r.stellarActive,safe:r.player.landed,
        background:s.scenery.challenge.layers.find(layer=>layer?.visible)?.texture.key};
    });
    await expect.poll(scene,{timeout:14_000}).toMatchObject({stage,active:true,lives:99,started:false,finish:false,safe:true,background:'challenge-sky-v1-'+stage});
    expect((await scene()).m).toBeGreaterThanOrEqual(at);
    expect((await scene()).m).toBeLessThan(at+70);
    if(isMobile)await page.locator('.shell').screenshot({path:info.outputPath(stage+'-practice.png'),scale:'css'});
    if(stage!=='pulsar')continue;
    const proof=await page.evaluate(()=>{
      const s=window.practiceGame.scene.getScene('EndlessScene'),r=s.run;
      let event,peak=0,n=0,landedFromWormhole=false,cleared,flightPan=0;
      for(let row=0;row<35;row++){
        const from=r.floor, target=r.anchors.get(from+1);
        if(!target)break;
        const rec=target.stellarRecipe;
        for(let i=0;i<260&&r.floor===from;i++){
          const before=r.heightCamera;
          r.tick(i<(rec?.hold??target.releaseAfter)||(rec?.tap!==undefined&&i>=rec.tap&&i<rec.release));
          if(!r.player.landed&&target.platform.skillHint&&target.platform.steadyStellar)
            flightPan+=Math.max(0,r.heightCamera-before);
          if(target.platform.skillHint&&target.platform.steadyStellar&&r.floor>=target.platform.id){
            cleared={dy:r.heightCamera-before,at:r.player.y/10};
          }
          if(r.rescue||r.over)return {failed:true};
          if(r.wormholeLaunch)event=r.wormholeLaunch;
          if(event)peak=Math.max(peak,r.player.y-event.y);
        }
        if(target.platform.skillHint&&r.floor===target.platform.id)n++;
        if(event&&r.player.landed)landedFromWormhole=true;
        // Advance one more real pad so the screenshot shows the gate after the follow starts to catch up.
        if(cleared&&!target.platform.skillHint){s.paint();return {n,peak,speed:event.speed,landedFromWormhole,cleared,flightPan};}
      }
      return {missing:true};
    });
    expect(proof).toMatchObject({landedFromWormhole:true,speed:2415});
    expect(proof.cleared.dy).toBeLessThanOrEqual(5.51);
    expect(proof.cleared.at).toBeGreaterThan(7400);
    expect(proof.cleared.at).toBeLessThan(7800);
    expect(proof.flightPan).toBeGreaterThan(300);
    expect(proof.n).toBeGreaterThan(0);
    expect(proof.peak).toBeGreaterThan(2050);
    if(isMobile)await page.locator('.shell').screenshot({path:info.outputPath('pulsar-after-steady-gate.png'),scale:'css'});
  }
  expect(errors).toEqual([]);
});

test('Magnetar floor stays solid without diving, then turns gold and boosts a real dive return',async({page,isMobile},info)=>{
  await spyGame(page);
  const {stampRelease}=await import('../scripts/stamp-release.mjs');
  const html=stampRelease(readFileSync('index.html','utf8'),
    {bundle:readFileSync('build/bundle.js'),styles:readFileSync('static/styles.css'),privatePreview:true});
  await page.route('**/*',async route=>{
    if(route.request().isNavigationRequest())await route.fulfill({status:200,contentType:'text/html',body:html});
    else await route.continue();
  });
  for(const dive of [false,true]){
    await page.goto('/?mode=endless&practice=1&stage=magnetar&seed=77');
    await expect(page.getByRole('button',{name:'Sound: On'})).toBeVisible();
    await expect.poll(()=>page.evaluate(()=>window.practiceGame?.scene.getScene('EndlessScene')?.stageId)).toBe('magnetar');
    const proof=await page.evaluate(dive=>{
      const scene=window.practiceGame.scene.getScene('EndlessScene'),r=scene.run;
      let returned=false;
      for(let row=0;row<45;row++){
        const from=r.floor,n=r.anchors.get(from+1);
        if(!n)return {missing:true};
        const recipe=(dive?n.diveRecipe:undefined)??n.stellarRecipe;
        for(let i=0;i<260&&from===r.floor;i++){
          r.tick(i<(recipe?.hold??n.releaseAfter)||(recipe?.tap!==undefined&&i>=recipe.tap&&i<recipe.release));
          if(r.reverseDive)returned=true;
          if(r.rescue||r.over)return {failed:true};
        }
        if(n.platform.diveBonus&&r.floor===n.platform.id){
          scene.paint();
          const visible=r.platforms.concat(r.specials).filter(p=>scene.screenY(p.y)>-20&&scene.screenY(p.y)<scene.heightPx);
          const tile=scene.platforms[visible.indexOf(n.platform)];
          return {returned,landed:r.player.landed,solid:tile?.alpha===1,tint:tile?.tintTopLeft,
            charged:r.chargedDivePad===n.platform.id,id:n.platform.id,y:r.player.y};
        }
      }
      return {missing:true};
    },dive);
    expect(proof).toMatchObject({returned:dive,landed:true,solid:true,charged:dive,tint:dive?0xffdf92:0xd6b5ff});
    if(isMobile&&dive)await page.locator('.shell').screenshot({path:info.outputPath('diveback-gold-pad.png'),scale:'css'});
    const launch=await page.evaluate(()=>{
      const r=window.practiceGame.scene.getScene('EndlessScene').run;
      r.tick(false);
      return {dive:r.boostLaunch?.dive??false,index:r.boostLaunch?.platformId,vy:r.player.vy};
    });
    if(dive)expect(launch).toMatchObject({dive:true,index:proof.id});
    else expect(launch).toMatchObject({dive:false,vy:0});
  }
});

test('a high wall-jump ledge looks solid and catches Santa without any activation input',async({page,isMobile},info)=>{
  await spyGame(page);
  await page.goto('/?mode=endless&seed=77');
  await expect(page.getByRole('button',{name:'Sound: On'})).toBeVisible();
  const before=await page.evaluate(()=>{
    const g=window.practiceGame,s=g.scene.getScene('EndlessScene'),r=s.run;
    g.scene.pause('EndlessScene');
    const base={id:10,x:12,y:75700,width:376};
    const ledge={id:11,x:191,y:76192,width:90,skillHint:'wall'};
    r.platforms=[base,ledge];r.specials=[];r.giftItems=[];r.extend=()=>{};
    r.highest=76150;r.heightCamera=76000;r.floor=10;
    r.player={...r.player,x:227,y:76197,vy:-380,landed:false,cut:true};
    s.paint();const tile=s.platforms.find(p=>p.visible&&p.x===ledge.x&&p.y===s.screenY(ledge.y));
    return {visible:tile.visible,alpha:tile.alpha,tint:tile.tintTopLeft,skills:[Boolean(r.wallJump),Boolean(r.airJump)]};
  });
  expect(before).toEqual({visible:true,alpha:1,tint:0xffffff,skills:[false,false]});
  const after=await page.evaluate(()=>{
    const s=window.practiceGame.scene.getScene('EndlessScene'),r=s.run;
    r.tick(false);s.paint();
    return {y:r.player.y,landed:r.player.landed,floor:r.floor,wall:!!r.wallJump,air:!!r.airJump};
  });
  expect(after).toEqual({y:76192,landed:true,floor:11,wall:false,air:false});
  if(isMobile)await page.locator('.shell').screenshot({path:info.outputPath('solid-physical-ledge.png'),scale:'css'});
});
