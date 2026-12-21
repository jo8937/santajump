const {test,expect}=require('@playwright/test');
const {readFileSync}=require('node:fs');

function spyGame(page){
  return page.addInitScript(()=>{
    localStorage.setItem('santajump.endless.record.v1',JSON.stringify({height:1420,gifts:6}));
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

test('the public home omits the hidden practice link and ignores a crafted practice query',async({page})=>{
  await spyGame(page);
  await page.goto('/');
  await expect(page.getByRole('link',{name:/Developer practice/})).toHaveCount(0);
  await page.goto('/?mode=endless&practice=1&seed=77');
  await expect(page.locator('canvas')).toBeVisible();
  await expect.poll(()=>page.evaluate(()=>{
    const scene=window.practiceGame?.scene.getScene('EndlessScene');
    return scene?.run&&[scene.run.isPractice,scene.run.extraLives,scene.run.skillPeak];
  })).toEqual([false,3,0]);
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
  const dev=page.getByRole('link',{name:/Developer practice/});
  await expect(dev).toHaveAttribute('href','?mode=endless&practice=1');
  await expect(dev).toHaveAccessibleName('Developer practice: 99 lives');
  await expect(dev).toBeVisible();
  if(isMobile)await page.locator('.shell').screenshot({path:info.outputPath('private-practice-menu.png'),scale:'css'});
  await dev.click();
  await expect(page.locator('canvas')).toBeVisible();
  const state=()=>page.evaluate(()=>{
    const s=window.practiceGame?.scene.getScene('EndlessScene');
    return s?.run&&{practice:s.run.isPractice,lives:s.run.extraLives,skills:document.querySelectorAll('#unlocked-skills [data-skill]:not([hidden])').length,
      badge:s.lifeCount?.text,gift:s.nextLifeText?.text,
      gauge:s.progressGift?.visible&&s.nextLifeText?.visible&&s.nextLifeBar?.visible,height:s.run.highest,flight:Boolean(s.run.rescueFlight),over:s.run.over,seed:s.seed};
  });
  await expect.poll(state).toMatchObject({practice:true,lives:99,skills:5,height:0,badge:'99',gift:'0/10  →  +1',gauge:true});
  await page.evaluate(()=>{
    const s=window.practiceGame.scene.getScene('EndlessScene');
    for(let id=0;id<9;id++)s.run.pickUpGift({id,x:100,y:100});
    s.paint();
  });
  await expect.poll(state).toMatchObject({lives:99,badge:'99',gift:'9/10  →  +1',gauge:true});
  await page.evaluate(()=>{
    const s=window.practiceGame.scene.getScene('EndlessScene');
    s.run.pickUpGift({id:9,x:100,y:100});
    s.paint();
  });
  await expect.poll(state).toMatchObject({lives:100,badge:'100',gift:'10/20  →  +1',gauge:true});
  if(isMobile)await page.locator('canvas').screenshot({path:info.outputPath('practice-gift-gauge.png'),scale:'css'});
  await page.evaluate(()=>{
    const s=window.practiceGame.scene.getScene('EndlessScene');
    s.started=true;
    s.run.player={...s.run.player,y:-700,vy:-300,landed:false};
  });
  await expect.poll(state).toMatchObject({practice:true,lives:99,badge:'99',flight:true,over:false});
  await page.getByRole('button',{name:'Pause',exact:true}).click();
  await page.getByRole('button',{name:'Restart',exact:true}).click();
  await expect.poll(state).toMatchObject({practice:true,lives:99,skills:5,badge:'99',height:0,flight:false,over:false,gift:'0/10  →  +1',gauge:true});
  const seed=(await state()).seed;
  await page.evaluate(()=>{
    const s=window.practiceGame.scene.getScene('EndlessScene');
    s.started=true;
    s.run.heightCamera=59730;
    s.run.player={...s.run.player,x:190,y:60002,vy:-210,landed:false,cut:true};
    for(let id=0;id<99;id++)s.run.pickUpGift({id:5000+id,x:100,y:100});
  });
  await page.getByRole('button',{name:'Skip descent'}).click();
  await expect.poll(state).toMatchObject({practice:true,lives:103,badge:'103',height:0,over:false,gift:'99/160  →  +1',gauge:true});
  expect((await state()).seed).not.toBe(seed);
  expect(await page.evaluate(()=>window.practiceGame.scene.getScene('EndlessScene').run.scoreHeight)).toBe(60000);
  await expect.poll(()=>page.evaluate(()=>localStorage.getItem('santajump.endless.record.v1')))
    .toBe(JSON.stringify({height:1420,gifts:6}));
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
  const stage=page.getByRole('combobox',{name:'Start at stage'});
  await expect(stage).toBeVisible();
  await expect(stage.locator('option')).toHaveCount(15);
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
