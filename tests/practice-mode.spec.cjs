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
    return scene?.run&&[scene.run.isPractice,scene.run.extraLives];
  })).toEqual([false,1]);
});

test('private practice has infinite rescue, keeps restart mode, and never saves My Star',async({page,isMobile},info)=>{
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
  await expect(dev).toBeVisible();
  if(isMobile)await page.locator('.shell').screenshot({path:info.outputPath('private-practice-menu.png'),scale:'css'});
  await dev.click();
  await expect(page.locator('canvas')).toBeVisible();
  const state=()=>page.evaluate(()=>{
    const s=window.practiceGame?.scene.getScene('EndlessScene');
    return s?.run&&{practice:s.run.isPractice,lives:Number.isFinite(s.run.extraLives)?s.run.extraLives:'unlimited',
      badge:s.lifeCount?.text,gift:s.nextLifeText?.text,
      gauge:s.progressGift?.visible&&s.nextLifeText?.visible&&s.nextLifeBar?.visible,height:s.run.highest,flight:Boolean(s.run.rescueFlight),over:s.run.over,seed:s.seed};
  });
  await expect.poll(state).toMatchObject({practice:true,lives:'unlimited',badge:'∞',gift:'0/10  →  +1',gauge:true});
  await page.evaluate(()=>{
    const s=window.practiceGame.scene.getScene('EndlessScene');
    for(let id=0;id<9;id++)s.run.pickUpGift({id,x:100,y:100});
    s.paint();
  });
  await expect.poll(state).toMatchObject({badge:'∞',gift:'9/10  →  +1',gauge:true});
  await page.evaluate(()=>{
    const s=window.practiceGame.scene.getScene('EndlessScene');
    s.run.pickUpGift({id:9,x:100,y:100});
    s.paint();
  });
  await expect.poll(state).toMatchObject({badge:'∞',gift:'10/20  →  +1',gauge:true});
  if(isMobile)await page.locator('canvas').screenshot({path:info.outputPath('practice-gift-gauge.png'),scale:'css'});
  await page.evaluate(()=>{
    const s=window.practiceGame.scene.getScene('EndlessScene');
    s.started=true;
    s.run.player={...s.run.player,y:-700,vy:-300,landed:false};
  });
  await expect.poll(state).toMatchObject({practice:true,lives:'unlimited',flight:true,over:false});
  await page.getByRole('button',{name:'Pause',exact:true}).click();
  await page.getByRole('button',{name:'Restart',exact:true}).click();
  await expect.poll(state).toMatchObject({practice:true,lives:'unlimited',height:0,flight:false,over:false,gift:'0/10  →  +1',gauge:true});
  const seed=(await state()).seed;
  await page.evaluate(()=>{
    const s=window.practiceGame.scene.getScene('EndlessScene');
    s.run.highest=56000;
    s.run.gifts=99;
    s.startHomeStar(s.time.now);
  });
  await page.getByRole('button',{name:'Skip to result'}).click();
  await expect(page.getByText('Practice · Score not saved')).toBeVisible();
  await expect(page.getByRole('link',{name:'Retry same map'})).toHaveAttribute('href','?mode=endless&practice=1&seed='+seed);
  await expect(page.getByRole('link',{name:'New map'})).toHaveAttribute('href','?mode=endless&practice=1');
  await expect.poll(()=>page.evaluate(()=>localStorage.getItem('santajump.endless.record.v1')))
    .toBe(JSON.stringify({height:1420,gifts:6}));
  await page.getByRole('link',{name:'New map'}).click();
  await expect.poll(state).toMatchObject({practice:true,lives:'unlimited',height:0,over:false});
  expect((await state()).seed).not.toBe(seed);
  expect(new URL(page.url()).searchParams.get('practice')).toBe('1');
});
