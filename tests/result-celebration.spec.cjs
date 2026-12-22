const {test,expect}=require('@playwright/test');

test.beforeEach(async({page,isMobile})=>{
  if(isMobile)await page.setViewportSize({width:320,height:580});
  await page.addInitScript(()=>{
    if(!sessionStorage.getItem('scoreFixtureInitialized')){
      localStorage.setItem('santajump.endless.record.v1',JSON.stringify({height:51000,gifts:19}));
      sessionStorage.setItem('scoreFixtureInitialized','1');
    }
    Object.defineProperty(window,'Phaser',{configurable:true,set(p){
      Object.defineProperty(window,'Phaser',{value:p,configurable:true,writable:true});
      const Game=p.Game;p.Game=class extends Game{constructor(...a){super(...a);window.resultGame=this;}};
    }});
  });
  await page.goto('/?mode=endless&seed=77');
  await expect(page.getByRole('button',{name:'Sound: On'})).toBeVisible();
});
async function over(page,m,gifts,options={}){
  await page.evaluate(({m,gifts,options})=>{
    const game=window.resultGame,s=game.scene.getScene('EndlessScene'),r=s.run;
    if(options.fixtureLedge)r.startAtLedge(options.fixtureLedge);
    if(options.lap)r.carriedHeight=(options.lap-1)*100000;
    r.highest=m*10;r.gifts=gifts;
    if(options.practice){r.stageRetry=false;r.practice=true;}
    s.paint();
    r.over=true;s.showResult();
  },{m,gifts,options});
}

test('a ranked new best highlights altitude and stage, fits two action controls, and updates storage',async({page,isMobile},info)=>{
  await over(page,5256,43,{fixtureLedge:5200});
  await expect(page.locator('#run-height')).toHaveText('5,256m');
  await expect(page.locator('#run-stage')).toHaveText('Andromeda');
  await expect(page.locator('#run-gifts')).toHaveText('Gifts collected · 43');
  await expect(page.locator('#run-record')).toHaveText('Best: 5,256 m · Gifts 43 · +156 m');
  await expect(page.locator('#run-result')).toHaveAttribute('data-new-best','');
  await expect(page.locator('#run-best-badge')).toBeVisible();
  await expect(page.locator('#result-ranking .rank-leader')).toHaveText('#1 You · 5,256 m');
  const layout=await page.evaluate(()=>{
    const panel=document.querySelector('#run-result>div'),q=document.querySelector('#run-meters'),r=document.querySelector('#run-title'),actions=[...document.querySelectorAll('#run-result .action:not([hidden])')];
    return {scoreSize:parseFloat(getComputedStyle(q).fontSize),titleSize:parseFloat(getComputedStyle(r).fontSize),top:panel.getBoundingClientRect().top,bottom:panel.getBoundingClientRect().bottom,
      height:innerHeight,actions:actions.map(e=>({height:e.getBoundingClientRect().height,bottom:e.getBoundingClientRect().bottom})),
      animated:getComputedStyle(document.querySelector('#run-best-badge')).animationName};
  });
  expect(layout.scoreSize).toBeGreaterThan(layout.titleSize*1.7);
  expect(layout.top).toBeGreaterThan(55);
  expect(layout.bottom).toBeLessThanOrEqual(layout.height);
  expect(layout.actions).toHaveLength(2);
  await expect(page.locator('#retry-run')).toHaveCSS('color','rgb(8, 16, 82)');
  expect(layout.actions.every(a=>a.height>=44&&a.bottom<=layout.height)).toBe(true);
  expect(layout.animated).toBe('result-record-badge');
  await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('santajump.endless.record.v1')))).toEqual({height:52560,gifts:43});
  if(isMobile){await page.waitForTimeout(500);await page.locator('.shell').screenshot({path:info.outputPath('new-best-result.png'),scale:'css'});}
  await page.getByRole('button',{name:/^Retry (Andromeda|Black Hole)/}).click();
  await expect(page.locator('#run-result')).toBeHidden();
  await over(page,500,3);
  await expect(page.locator('#run-best-badge')).toBeHidden();
  await expect(page.locator('#run-result')).not.toHaveAttribute('data-new-best','');
  await expect(page.locator('#run-stage')).toHaveText('Snowcap Ridge');
  await expect(page.locator('#run-record')).toHaveText('Best: 5,256 m · Gifts 43');
  await page.locator('#run-result').getByRole('link',{name:'Title screen'}).click();
  await expect(page.locator('#title-ranking .rank-leader')).toHaveText('#1 You · 5,256 m');
});

test('lap and challenge stage are correct; reduced motion and practice never fake a new best',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await over(page,8870,88,{lap:2});
  await expect(page.locator('#run-height')).toHaveText('18,870m');
  await expect(page.locator('#run-stage')).toHaveText('Lap 2 · Black Hole');
  await expect(page.locator('#run-best-badge')).toBeVisible();
  expect(await page.locator('#run-best-badge').evaluate(e=>getComputedStyle(e).animationName)).toBe('none');
  await page.getByRole('button',{name:/^Retry (Andromeda|Black Hole)/}).click();
  await expect(page.locator('#run-result')).toBeHidden();
  await over(page,9810,9999,{lap:3,practice:true});
  await expect(page.locator('#run-stage')).toHaveText('Lap 3 · White Hole');
  await expect(page.locator('#run-best-badge')).toBeHidden();
  await expect(page.locator('#run-record')).toHaveText('Practice · Score not saved');
  expect(await page.evaluate(()=>['santajump.endless.record.v1','santajump.endless.solo-record.v1'].map(k=>JSON.parse(localStorage.getItem(k))))).toEqual([{height:188700,gifts:88},{height:188700,gifts:88}]);
});

test('title and game-over expose honest offline ranking and exclude unranked runs',async({page,isMobile},info)=>{
  await page.goto('/');
  await expect(page.getByRole('link',{name:'Game Start'})).toBeVisible();
  const title=page.locator('#title-ranking');
  await expect(title.locator('.rank-title')).toHaveText('Solo ranking');
  await expect(title.locator('.rank-own')).toHaveText('You: #1');
  await expect(title.locator('.rank-leader')).toHaveText('#1 You · 5,100 m');
  if(isMobile)await page.locator('.shell').screenshot({path:info.outputPath('title-solo-record.png'),scale:'css'});
  await page.evaluate(()=>localStorage.removeItem('santajump.endless.record.v1'));
  await page.reload();
  await expect(title.locator('.rank-own')).toHaveText('You: —');
  await expect(title.locator('.rank-leader')).toHaveText('#1 —');
  await title.locator('summary').click();
  await expect(title.locator('.rank-status')).toHaveText('On this device only.');
  if(isMobile)await page.locator('.shell').screenshot({path:info.outputPath('title-ranking.png'),scale:'css'});
  await page.evaluate(()=>localStorage.setItem('santajump.endless.record.v1',JSON.stringify({height:51000,gifts:19})));
  await page.getByRole('link',{name:'Game Start'}).click();
  await expect(page.getByRole('button',{name:'Sound: On'})).toBeVisible();
  await over(page,5300,42,{practice:true});
  const result=page.locator('#result-ranking');
  await expect(result.locator('.rank-title')).toHaveText('Solo ranking');
  await expect(result.locator('.rank-own')).toHaveText('You: #1');
  await expect(result.locator('.rank-leader')).toHaveText('#1 You · 5,100 m');
  await expect(result.locator('summary')).toHaveCount(0);
  await expect(result.locator('.rank-status')).toHaveText('Practice · Saved best only.');
  await expect(page.getByRole('button',{name:'Retry',exact:true})).toBeInViewport();
  if(isMobile)await page.locator('.shell').screenshot({path:info.outputPath('result-ranking.png'),scale:'css'});
});
