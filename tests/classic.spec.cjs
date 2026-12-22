const { test, expect } = require('@playwright/test');

async function observeGame(page) {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'Phaser', {
      configurable: true,
      set(engine) {
        Object.defineProperty(window, 'Phaser', { value: engine, writable: true, configurable: true });
        const Game = engine.Game;
        engine.Game = class extends Game {
          constructor(...args) {
            super(...args);
            window.classicTestGame = this;
          }
        };
      },
    });
  });
}

async function boot(page) {
  // Capture the real engine instance from the vendor global without changing game code.
  await observeGame(page);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await page.getByRole('link', {name: 'Classic mode', exact: true}).click();
  await expect(page.locator('#game canvas')).toBeVisible();
  await expect.poll(() => page.evaluate(() => {
    const game = window.classicTestGame;
    const scene = game && game.scene.getScene('MainScene');
    return scene && scene.sys.isActive() && scene.stage.getTotalFloor();
  })).toBe(19);
  return errors;
}

test('classic loads real assets, lands, and jumps via the primary input', async ({ page, isMobile }, info) => {
  const errors = await boot(page);
  const state = () => page.evaluate(() => {
    const game = window.classicTestGame;
    const main = game.scene.getScene('MainScene');
    const santa = main.stage.santa;
    return {
      y: santa.body.y,
      vy: santa.body.velocity.y,
      lastY: santa.lastLandedPanelPos.y,
      canvasWidth: game.canvas.getBoundingClientRect().width,
      viewport: window.visualViewport.width,
      visibleTextures: ['bg', 'panel', 'santa', 'icespear'].every(key => game.textures.exists(key)),
      loadedAudio: ['bgm', 'jump'].every(key => game.cache.audio.exists(key)),
    };
  });
  await expect.poll(async () => (await state()).lastY).toBeGreaterThan(0);
  const before = await state();
  expect(before.visibleTextures).toBe(true);
  expect(before.loadedAudio).toBe(true);
  expect(before.canvasWidth).toBeLessThanOrEqual(before.viewport + 0.5);
  let touch;
  try {
    if (isMobile) {
      touch = await page.context().newCDPSession(page);
      const box = await page.locator('canvas').boundingBox();
      await touch.send('Input.dispatchTouchEvent', {
        type: 'touchStart', touchPoints: [{ x: box.x + 120, y: box.y + 360 }],
      });
    } else {
      await page.keyboard.down('Space');
    }
    await expect.poll(async () => (await state()).vy, { timeout: 2500, intervals: [50, 75] }).toBeLessThan(-300);
    await expect.poll(async () => (await state()).y, { timeout: 2500, intervals: [50, 75] }).toBeLessThan(before.y - 35);
    await page.locator('canvas').screenshot({ path: info.outputPath('classic-jump.png'), scale: 'css' });
  } finally {
    if (touch) await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    else if (!isMobile) await page.keyboard.up('Space');
  }
  expect(errors).toEqual([]);
});

test('Endless opens from the menu, jumps, ends and retries the same seed', async ({ page, isMobile }, info) => {
  await observeGame(page);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await expect(page.getByRole('heading', {name: 'SantaJump'})).toBeVisible();
  await expect(page.getByRole('link', {name: 'Game Start', exact: true})).toHaveClass(/primary/);
  await expect(page.getByRole('link', {name: 'Classic mode', exact: true})).not.toHaveClass(/primary/);
  await page.screenshot({path:info.outputPath('mode-menu.png'),scale:'css'});
  await page.getByRole('link', {name: 'Game Start', exact: true}).click();
  const canvas = page.locator('canvas');
  await expect(canvas).toBeVisible();
  const state = () => page.evaluate(() => {
    const scene = window.classicTestGame?.scene.getScene('EndlessScene');
    return scene?.run && { highest: scene.run.highest, seed: scene.seed };
  });
  await expect.poll(async () => (await state())?.seed).toBeDefined();
  const seed = (await state()).seed;
  let touch;
  if (isMobile) {
    touch = await page.context().newCDPSession(page);
    const box = await canvas.boundingBox();
    await touch.send('Input.dispatchTouchEvent', {type:'touchStart',touchPoints:[{x:box.x+125,y:box.y+320}]});
  } else {
    await page.keyboard.down('Space');
  }
  try {
    await expect.poll(async () => (await state()).highest).toBeGreaterThan(45);
    await canvas.screenshot({path:info.outputPath('endless-play.png'),scale:'css'});
  } finally {
    if (touch) await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    else await page.keyboard.up('Space');
  }
  await page.evaluate(()=>{window.classicTestGame.scene.getScene('EndlessScene').run.stock=0;});
  await expect(page.getByRole('heading',{name:'Run over'})).toBeVisible({timeout:10000});
  const record = await page.evaluate(() => JSON.parse(localStorage.getItem('santajump.endless.record.v1')));
  expect(record.height).toBeGreaterThan(45);
  expect(record.gifts).toBeGreaterThanOrEqual(0);
  await expect(page.locator('#run-best-badge')).toBeVisible();

  const assets = () => page.evaluate(() => {
    const scene = window.classicTestGame.scene.getScene('EndlessScene');
    return {face: Number(scene.portrait.frame.name), scg: scene.resultSanta.texture.key,
      show: scene.resultSanta.visible, y: scene.resultSanta.y, started: scene.started,
      bgm: scene.soundBgm.isPlaying, context: scene.sound.context.state,
      tracks: scene.sound.sounds.filter(sound => sound.key === 'bgm').length};
  });
  await expect.poll(assets).toMatchObject({face:5, show:true, scg:'santa-dizzy', bgm:false});
  await page.locator('.shell').screenshot({path:info.outputPath('santa-death.png'),scale:'css'});
  const beforeRetry = await assets();
  await page.evaluate(() => window.classicTestGame.sound.context.suspend());
  if (isMobile) await page.getByRole('button',{name:'Retry',exact:true}).tap();
  else await page.keyboard.press('Space');
  await expect.poll(async () => (await assets()).y).toBeLessThan(beforeRetry.y - 25);
  await page.locator('.shell').screenshot({path:info.outputPath('santa-retry.png'),scale:'css'});
  await expect.poll(async () => (await state())?.highest).toBe(0);
  await expect.poll(async () => (await state())?.seed).toBe(seed);
  expect(await assets()).toMatchObject({face:0, show:false, started:false, bgm:true, context:'running', tracks:1});
  await expect(page.getByRole('heading',{name:'Run over'})).toBeHidden();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('santajump.endless.record.v1')))).toEqual(record);
  await page.getByRole('button',{name:'Pause'}).click();
  await page.getByRole('link',{name:'Title'}).click();
  await expect(page.getByRole('heading',{name:'SantaJump'})).toBeVisible();
  expect(errors).toEqual([]);
});

test('the four platform variants work in the live endless scene', async ({page}, info) => {
  await observeGame(page);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/?mode=endless&seed=2026');
  await expect.poll(() => page.evaluate(() => Boolean(window.classicTestGame?.scene.getScene('EndlessScene')?.santa))).toBe(true);
  const sample = () => page.evaluate(() => {
    const scene = window.classicTestGame.scene.getScene('EndlessScene');
    const run = scene.run;
    return {p:run.player, frames:run.frames, special:run.specials.find(p=>p.id===-995), max:run.highest};
  });
  const install = (kind) => page.evaluate(kind => {
    const scene = window.classicTestGame.scene.getScene('EndlessScene');
    const run = scene.run;
    scene.started = true;
    const platform = {id:-995,x:75,y:72,width:230,kind,originX:75,travel:kind==='moving'?24:0};
    run.specials = [platform];
    run.heightCamera = 0;
    run.over = false;
    run.highest = 0;
    run.player = {x:105,y:72,direction:1,vy:0,ticks:0,cut:false,landed:true};
    return run.frames;
  }, kind);
  await install('moving');
  await expect.poll(async () => Math.abs((await sample()).special.x - 75)).toBeGreaterThan(1);
  await install('crumble');
  await expect.poll(async () => (await sample()).special?.breakAt ?? 0).toBeGreaterThan(0);
  await expect.poll(async () => Boolean((await sample()).special)).toBe(false);
  const from = await install('ice');
  await expect.poll(async () => {
    const s = await sample();
    return s.frames > from ? (s.p.x - 105) / (s.frames - from) : 0;
  }, { intervals:[40,70] }).toBeGreaterThan(3.2);
  await install('boost');
  await expect.poll(async () => (await sample()).max).toBeGreaterThan(170);
  // Bring each variant into one QA-only scene to review their original-art silhouettes.
  await page.evaluate(() => {
    const scene = window.classicTestGame.scene.getScene('EndlessScene');
    const run = scene.run;
    run.player = {x:180,y:210,direction:1,vy:0,ticks:0,cut:false,landed:true};
    run.heightCamera = 0;
    run.specials = [
      {id:-91,x:80,y:370,width:96,kind:'moving',originX:80,travel:13},
      {id:-92,x:225,y:315,width:96,kind:'crumble'},
      {id:-93,x:145,y:210,width:100,kind:'ice'},
      {id:-94,x:285,y:145,width:90,kind:'boost'},
    ];
    run.giftItems = [{id:9999,x:282,y:348}];
    scene.paint();
    window.classicTestGame.scene.pause('EndlessScene');
  });
  await page.locator('canvas').screenshot({path:info.outputPath('platform-variants.png'),scale:'css'});
  expect(errors).toEqual([]);
});

test('accelerated browser ascent keeps the live scene display list bounded', async ({page,isMobile}) => {
  test.skip(isMobile,'desktop accelerated render-pool check; mobile has separate live gameplay checks');
  await observeGame(page);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const seed = 777;
  await page.goto('/?mode=endless&seed=' + seed);
  await expect.poll(() => page.evaluate(() => Boolean(window.classicTestGame?.scene.getScene('EndlessScene')?.santa))).toBe(true);
  const {planNext, seedRandom, startingMotion, startingPlatform} = await import('../src/santa/endless/ascent.ts');
  const random = seedRandom(seed);
  let current = startingMotion();
  let base = startingPlatform;
  const holds = Array.from({length:2000}, (_, index) => {
    const next = planNext(current,index+1,random,base);
    current = next.landed;
    base = next.platform;
    return next.releaseAfter;
  });
  const result = await page.evaluate(async ({holds, seed}) => {
    const scene = window.classicTestGame.scene.getScene('EndlessScene');
    window.classicTestGame.scene.pause('EndlessScene');
    scene.run = new scene.run.constructor(seed,scene.heightPx);
    // The finale owns three fixed drawables; keep the original dynamic-pool cap.
    const fixed=new Set(['andromeda-star-tunnel','my-star-platform','my-star-platform-label']);
    const finaleObjects=scene.children.list.filter(o=>fixed.has(o.name)).length;
    let maxScene = 0, maxWorld = 0, maxSpikes = 0, maxFever = 0;
    for (let n = 0; n < holds.length; n++) {
      for (let i = 0; i < 115 && scene.run.floor <= n; i++) scene.run.tick(i < holds[n]);
      if (scene.run.floor !== n+1) throw Error('route diverged at floor ' + n);
      scene.paint();
      maxScene = Math.max(maxScene, scene.children.list.length-finaleObjects);
      maxSpikes = Math.max(maxSpikes, scene.spikeTiles.length);
      maxFever = Math.max(maxFever,scene.run.giftFever.drops.length);
      maxWorld = Math.max(maxWorld, scene.run.platforms.length + scene.run.specials.length + scene.run.giftItems.length);
      if (n % 50 === 0) await new Promise(requestAnimationFrame);
    }
    return {finaleObjects,maxScene,maxWorld,maxSpikes,maxFever,steps:scene.run.frames};
  }, {holds, seed});
  expect(result.steps).toBeGreaterThan(60 * 60 * 20);
  // Two fixed fever layers and pooled parcels are new and have a separate hard cap.
  expect(result.finaleObjects).toBe(3);
  expect(result.maxScene).toBeLessThan(90);
  expect(result.maxFever).toBeGreaterThan(4);
  expect(result.maxFever).toBeLessThanOrEqual(20);
  expect(result.maxSpikes).toBeLessThan(19);
  expect(result.maxWorld).toBeLessThan(65);
  expect(errors).toEqual([]);
  console.log('accelerated browser counters:', result);
});

test('live gift feedback sparks once and respects quiet and mute', async ({page}, info) => {
  await observeGame(page);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/?mode=endless&seed=42');
  const button = page.getByRole('button',{name:/^Sound:/});
  await expect(button).toHaveText('Sound: On');
  await expect(button).toHaveAttribute('data-audio-mode','on');
  expect(await button.evaluate(el=>getComputedStyle(el,'::before').backgroundImage)).toContain('bgm-btn.png');
  const canvas = page.locator('canvas');
  await canvas.click({position:{x:80,y:250}});
  await expect.poll(() => page.evaluate(() => {
    const scene = window.classicTestGame.scene.getScene('EndlessScene');
    return scene.started && scene.run.highest > 0 && scene.soundBgm.isPlaying;
  })).toBe(true);
  await button.click();
  await expect(button).toHaveText('Sound: Quiet');
  await expect(button).toHaveAttribute('data-audio-label','Quiet');
  await expect.poll(() => page.evaluate(() => window.classicTestGame.scene.getScene('EndlessScene').soundBgm.isPlaying)).toBe(false);
  const fixture = () => page.evaluate(() => {
    const scene = window.classicTestGame.scene.getScene('EndlessScene');
    const run = scene.run;
    run.heightCamera = 0;
    run.player = {x:205,y:70,vy:0,landed:true,ticks:0,cut:false,direction:1};
    run.platforms = [{id:0,x:0,y:70,width:400}];
    run.specials = [];
    run.giftItems = [{id:77000,x:205,y:98}];
    if (!window.giftAudioCalls) {
      window.giftAudioCalls = [];
      const play = scene.soundGift.play.bind(scene.soundGift);
      scene.soundGift.play = config => {window.giftAudioCalls.push(config.volume); return play(config);};
    }
    return run.gifts + 1;
  });
  const count = () => page.evaluate(() => window.classicTestGame.scene.getScene('EndlessScene').run.gifts);
  const next = await fixture();
  await expect.poll(count).toBe(next);
  const sparks = () => page.evaluate(() =>
    window.classicTestGame.scene.getScene('EndlessScene').children.list.filter(c=>c.name==='gift-sparkle').length);
  await expect.poll(sparks,{intervals:[30,60]}).toBe(5);
  await page.evaluate(() => window.classicTestGame.scene.getScene('EndlessScene').tweens.pauseAll());
  await canvas.screenshot({path:info.outputPath('gift-sparkle.png'),scale:'css'});
  await page.evaluate(() => window.classicTestGame.scene.getScene('EndlessScene').tweens.resumeAll());
  await expect.poll(sparks).toBe(0);
  expect(await page.evaluate(() => window.giftAudioCalls)).toEqual([.08]);
  await button.click();
  await expect(button).toHaveText('Sound: Muted');
  await expect(button).toHaveAttribute('data-audio-label','Off');
  const mutedNext = await fixture();
  await expect.poll(count).toBe(mutedNext);
  expect(await page.evaluate(() => window.giftAudioCalls)).toEqual([.08]);
  await page.reload();
  await expect(button).toHaveText('Sound: Muted');
  await expect(button).toHaveAttribute('data-audio-label','Off');
  expect(errors).toEqual([]);
});

test('altitude backdrops, title cards and the gift trail render in the live canvas', async ({page,isMobile},info)=>{
  await observeGame(page);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto('/?mode=endless&seed=2019');
  await expect(page.getByRole('button',{name:'Sound: On'})).toBeVisible();
  await page.evaluate(()=>window.classicTestGame.scene.pause('EndlessScene'));
  const stages=[[0,'Nordic Village'],[400,'Snowcap Ridge'],[800,'Glacier Valley'],[1200,'Snowcloud Belt'],
    [1600,'Aurora Arc'],[1700,'Aurora Arc'],[2000,'Lunar Reach'],[2400,'Red Dust'],[2800,'Jupiter Storm'],
    [3200,'Saturn Rings'],[3600,'Tilted Uranus'],[4000,'Neptune Winds'],[4400,'Deep Space'],[4800,'Distant Galaxies'],[5200,'Andromeda'],[5600,'Andromeda Core'],[6200,'Andromeda Rift'],[6750,'Last Orbit']];
  for (const [m,title] of stages) {
    const view=await page.evaluate(({m})=>{
      const scene=window.classicTestGame.scene.getScene('EndlessScene');
      const y=m*10;
      scene.run.highest=y;
      scene.run.heightCamera=Math.max(0,y-scene.heightPx*.36);
      scene.run.player={...scene.run.player,x:210,y};
      scene.run.platforms=[{id:12,x:160,y,width:112},{id:13,x:14,y:y+125,width:105},{id:14,x:225,y:y+248,width:115}];
      scene.run.specials=[];
      scene.run.giftItems=[];
      scene.run.gifts=m>=1200?25:m>=800?12:m>=400?5:0;
      scene.paint();
      return {
        title:scene.stageBanner.text,
        sky:[...scene.scenery.layers.filter(l=>l.sky.visible).map(l=>l.sky.texture.key),...(scene.scenery.ground?.visible?[scene.scenery.ground.texture.key]:[])],
        trail:scene.giftTrail.filter(s=>s.visible).length,
      };
    },{m});
    expect(view.title).toContain(title);
    expect(view.sky).toHaveLength(1);
    expect(view.trail).toBe(m>=1200?3:m>=800?2:m>=400?1:0);
    if(isMobile) await page.locator('canvas').screenshot({path:info.outputPath('sky-'+m+'.png'),scale:'css'});
  }
  expect(errors).toEqual([]);
});

test('touching the last platform launches the White Hole, then keeps the original CG and carryover', async ({page,isMobile},info)=>{
  await observeGame(page);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto('/?mode=endless&seed=2019');
  await expect(page.getByRole('button',{name:'Sound: On'})).toBeVisible();
  await page.evaluate(()=>{
    const scene=window.classicTestGame.scene.getScene('EndlessScene');
    scene.started=true;
    const run=scene.run;
    run.highest=99985;run.heightCamera=99730;
    run.player={...run.player,x:185,y:100009,vy:160,landed:false,cut:true};
    for(let id=0;id<31;id++)run.pickUpGift({id:3000+id,x:100,y:100});
    scene.accumulator=0;
    scene.update(scene.time.now,17);
    window.didNotTriggerWhileRising=scene.endingAt===undefined&&run.highest===100000;
    run.player={...run.player,y:100003,vy:-220,landed:false,cut:true};
  });
  expect(await page.evaluate(()=>window.didNotTriggerWhileRising)).toBe(true);
  const inFlight=()=>page.evaluate(()=>{
    const s=window.classicTestGame.scene.getScene('EndlessScene');
    return s.endingAt!==undefined&&!s.endingRevealed&&s.run.homeStarLanded&&s.santa.angle!==0&&s.andromedaLaunch.fx.commandBuffer.length>40;
  });
  await expect.poll(inFlight,{intervals:[40,70,120]}).toBe(true);
  if(isMobile)await page.locator('.shell').screenshot({path:info.outputPath('andromeda-launch.png'),scale:'css'});
  await expect(page.getByRole('heading',{name:'White Hole',exact:true})).toBeVisible({timeout:7000});
  await expect(page.locator('.star-cg img')).toHaveJSProperty('complete',true);
  expect(await page.locator('.star-cg img').evaluate(img=>img.naturalWidth)).toBeGreaterThan(0);
  const record=await page.evaluate(()=>JSON.parse(localStorage.getItem('santajump.endless.record.v1')));
  expect(record).toEqual({height:100000,gifts:31});
  if(isMobile){
    await page.screenshot({path:info.outputPath('my-star.png'),scale:'css'});
    await page.getByRole('button',{name:'Skip descent'}).click();
  } else {
    await expect(page.getByRole('heading',{name:'Back to the snow'})).toBeVisible();
  }
  await expect.poll(()=>page.evaluate(()=>{
    const s=window.classicTestGame.scene.getScene('EndlessScene');
    return {seed:s.seed,local:s.run.highest,score:s.run.scoreHeight,lives:s.run.extraLives,gifts:s.run.gifts,
      skillCount:document.querySelectorAll('#unlocked-skills [data-skill]:not([hidden])').length,
      started:s.started,x:s.run.player.x,y:s.run.player.y,label:s.label.text};
  }),{timeout:8500}).toEqual({seed:(2019+0x9e3779b9)>>>0,local:0,score:100000,lives:5,gifts:31,skillCount:4,started:false,x:200,y:0,label:'10000 m'});
  if(isMobile)await page.screenshot({path:info.outputPath('next-sky-ground.png'),scale:'css'});
  await expect(page.getByRole('heading',{name:'Run over'})).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('modern engine still reaches and restarts the original Classic ending', async ({page})=>{
  await observeGame(page);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto('/?mode=classic');
  await expect.poll(()=>page.evaluate(()=>window.classicTestGame?.scene.getScene('MainScene')?.stage?.santa!=null)).toBe(true);
  expect(await page.evaluate(()=>window.Phaser.VERSION)).toBe('4.3.0');
  await page.evaluate(()=>{
    const main=window.classicTestGame.scene.getScene('MainScene');
    const gift=main.stage.objects.getChildren()[0];
    const santa=main.stage.santa;
    gift.body.setAllowGravity(false);
    gift.body.reset(155,240);
    santa.body.reset(155,240);
  });
  await expect.poll(()=>page.evaluate(()=>{
    const end=window.classicTestGame.scene.getScene('EndingScene');
    return Boolean(end?.sys.isActive()&&end?.infoText?.some(line=>line.text==='C L E A R'));
  }),{timeout:9000}).toBe(true);
  await page.locator('canvas').click({position:{x:115,y:230}});
  await expect.poll(()=>page.evaluate(()=>window.classicTestGame.scene.getScene('MainScene').sys.isActive())).toBe(true);
  expect(errors).toEqual([]);
});

test('classic death uses the original SCG and retry restores a single looping BGM', async ({page,isMobile})=>{
  const errors = await boot(page);
  const canvas = page.locator('canvas');
  await (isMobile ? canvas.tap({position:{x:120,y:300}}) : canvas.click({position:{x:120,y:300}}));
  await expect.poll(()=>page.evaluate(()=>window.classicTestGame.sound.context.state)).toBe('running');
  await page.evaluate(()=>{
    const main=window.classicTestGame.scene.getScene('MainScene');
    main.life.life=1;
    main.stage.santa.setDead(true);
  });
  await expect.poll(()=>page.evaluate(()=>{
    const dead=window.classicTestGame.scene.getScene('DeadScene');
    return dead.sys.isActive() && Number(dead.scg.frame.name);
  })).toBeGreaterThanOrEqual(2);
  await (isMobile ? canvas.tap({position:{x:120,y:300}}) : canvas.click({position:{x:120,y:300}}));
  await expect.poll(()=>page.evaluate(()=>{
    const game=window.classicTestGame;
    const ui=game.scene.getScene('UIScene');
    return ui.sys.isActive() && ui.bgm.isPlaying && ui.bgm.loop
      && game.sound.sounds.filter(sound=>sound.key==='bgm'&&!sound.pendingRemove).length;
  }),{timeout:7000}).toBe(1);
  expect(errors).toEqual([]);
});

test('reduced motion retry skips the launch and preserves quiet or muted audio', async ({page,isMobile})=>{
  await observeGame(page);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/?mode=endless&seed=8');
  const sound=page.getByRole('button',{name:'Sound: On'});
  await sound.click();
  await expect(page.getByRole('button',{name:'Sound: Quiet'})).toBeVisible();
  async function showResult() {
    await page.evaluate(()=>{
      const scene=window.classicTestGame.scene.getScene('EndlessScene');
      scene.run.over=true;
      scene.showResult();
    });
    await expect(page.getByRole('heading',{name:'Run over'})).toBeVisible();
  }
  await showResult();
  const fresh=page.getByRole('button',{name:'Retry',exact:true});
  await (isMobile ? fresh.tap() : fresh.press('Enter'));
  await expect(page.getByRole('heading',{name:'Run over'})).toBeHidden();
  expect(new URL(page.url()).searchParams.get('seed')).toBe('8');
  const quiet=page.getByRole('button',{name:'Sound: Quiet'});
  await expect(quiet).toBeVisible();
  await quiet.click();
  await showResult();
  const retry=page.getByRole('button',{name:'Retry',exact:true});
  await (isMobile ? retry.tap() : retry.press('Enter'));
  await expect(page.getByRole('heading',{name:'Run over'})).toBeHidden();
  await expect(page.getByRole('button',{name:'Sound: Muted'})).toBeVisible();
  expect(await page.evaluate(()=>{
    const scene=window.classicTestGame.scene.getScene('EndlessScene');
    return [scene.soundBgm.isPlaying,scene.soundJump.isPlaying,scene.resultSanta.visible,scene.run.frames];
  })).toEqual([false,false,false,0]);
});

test('photographic scenery scrolls up from above instead of changing the whole frame', async ({page,isMobile},info)=>{
  await observeGame(page);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto('/?mode=endless&seed=2019');
  await expect(page.getByRole('button',{name:'Sound: On'})).toBeVisible();
  const values=await page.evaluate(()=>{
    const game=window.classicTestGame;
    game.scene.pause('EndlessScene');
    const scene=game.scene.getScene('EndlessScene');
    const panorama=scene.scenery;
    const snap=(m)=>{
      scene.run.highest=m*10;
      scene.run.heightCamera=Math.max(0,m*10-250);
      scene.paint();
      return {ground:panorama.ground?.y,terrain:panorama.ground?.texture.key,layers:panorama.layers.map(layer=>({sky:layer.sky.y,far:layer.far.y,near:layer.near.y,visible:layer.sky.visible}))};
    };
    const village=snap(0),ridge=snap(400),early=snap(1380).layers,later=snap(1430).layers;
    snap(2000);
    // Loader success alone is insufficient: a gradient without the photo
    // has no horizontal variation at a constant y in this sky texture.
    const texture=panorama.layers[0].sky.texture.context;
    const detail=Math.max(...[45,90,135,180,220,264].map(y=>{
      const pixels=texture.getImageData(0,y,200,1).data;
      return new Set(Array.from({length:200},(_,i)=>pixels.slice(i*4,i*4+3).join(','))).size;
    }));
    snap(1430);
    return {village,ridge,early,later,detail,photos:['scenery-earth-photo','scenery-space-photo','scenery-planet-photo','scenery-nordic-panorama'].every(k=>game.textures.exists(k))};
  });
  expect(values.photos).toBe(true);
  expect(values.detail).toBeGreaterThan(15);
  expect(values.village.terrain).toEqual(values.ridge.terrain);
  expect(values.ridge.ground).toBeGreaterThan(values.village.ground);
  expect(values.early[1].visible).toBe(true);
  expect(values.early[1].sky).toBeLessThan(0);

  expect(values.later[1].sky).toBeGreaterThan(values.early[1].sky);
  expect(values.early[1].far).toBeLessThan(0);
  expect(values.later[1].near-values.early[1].near).toBeGreaterThan(values.later[1].far-values.early[1].far);
  if(isMobile) await page.locator('canvas').screenshot({path:info.outputPath('photo-crossfade.png'),scale:'css'});
  expect(errors).toEqual([]);
});

test('snow strengthens into a cloud-bank storm, then clears into aurora and orbit particles', async ({page,isMobile},info)=>{
  await observeGame(page);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/?mode=endless&seed=2019');
  await expect(page.getByRole('button',{name:'Sound: On'})).toBeVisible();
  const sample=await page.evaluate(()=>{
    const game=window.classicTestGame,s=game.scene.getScene('EndlessScene');
    game.scene.pause('EndlessScene');
    const v=s.scenery.vfx;
    let time=s.time.now+20;
    v.paint(0,time);
    const first=v.snow.getAliveParticleCount(), calm=v.wind.getAliveParticleCount();
    for(let i=0;i<45;i++)v.paint(1290,time+=42);
    const storm=v.wind.getAliveParticleCount();
    s.run.highest=12900;s.run.heightCamera=12600;s.paint();
    const cloudTitle=s.stageBanner.text,cloudTexture=s.scenery.layers[0].sky.texture.key;
    v.paint(1600,time+=42);
    const snowAfter=v.snow.getAliveParticleCount()+v.wind.getAliveParticleCount();
    for(let i=0;i<45;i++)v.paint(1740,time+=42);
    const glow=v.embers.getAliveParticleCount(),curtain=v.curtain.visible;
    for(let i=0;i<45;i++)v.paint(5150,time+=42);
    return {first,calm,storm,cloudTitle,cloudTexture,snowAfter,glow,curtain,orbit:v.travel.getAliveParticleCount()};
  });
  expect(sample.first).toBeGreaterThan(0);
  expect(sample.calm).toBe(0);
  expect(sample.storm).toBeGreaterThan(15);
  expect(sample.storm).toBeLessThanOrEqual(84);
  expect(sample.cloudTitle).toContain('Snowcloud Belt');
  expect(sample.cloudTexture).toContain('clouds');
  expect(sample.snowAfter).toBe(0);
  expect(sample.glow).toBeGreaterThan(0);
  expect(sample.curtain).toBe(true);
  expect(sample.orbit).toBeGreaterThan(0);
  if(isMobile) await page.locator('canvas').screenshot({path:info.outputPath('cloud-storm.png'),scale:'css'});
  expect(errors).toEqual([]);
});

test('a deep-space meteor warns then removes only the optional gift platform', async ({page,isMobile},info)=>{
  await observeGame(page);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/?mode=endless&seed=77');
  await expect(page.getByRole('button',{name:'Sound: On'})).toBeVisible();
  await page.evaluate(()=>{
    const g=window.classicTestGame,s=g.scene.getScene('EndlessScene'),r=s.run;
    s.started=true;
    r.highest=44000;
    r.heightCamera=44000-s.heightPx*.36;
    r.player={x:200,y:44000,direction:1,vy:0,ticks:0,cut:false,landed:true};
    r.platforms=[{id:705,x:0,y:44000,width:400}];
    r.specials=[{id:-706,kind:'ice',x:35,y:44112,width:86}];
    r.giftItems=[{id:-706,x:78,y:44146}];
    s.paint();
  });
  const state=()=>page.evaluate(()=>{
    const s=window.classicTestGame.scene.getScene('EndlessScene'), r=s.run;
    return {meteor:r.meteor?.platformId, elapsed:r.frames-r.meteor?.started,
      destroyed:r.meteorImpact?.y,optional:r.specials.some(p=>p.id===-706),
      gift:r.giftItems.some(g=>g.id===-706),safe:r.platforms.some(p=>p.id===705),over:r.over};
  });
  await expect.poll(async ()=>(await state()).meteor,{intervals:[25,40]}).toBe(-706);
  expect((await state()).optional).toBe(true);
  if(isMobile) await page.locator('canvas').screenshot({path:info.outputPath('meteor-warning.png'),scale:'css'});
  await expect.poll(async ()=>(await state()).destroyed,{intervals:[35,50]}).toBe(44112);
  const result=await state();
  expect(result.optional).toBe(false);
  expect(result.gift).toBe(false);
  expect(result.safe).toBe(true);
  expect(result.over).toBe(false);
  expect(errors).toEqual([]);
});
