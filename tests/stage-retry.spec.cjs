const {test,expect}=require('@playwright/test');

test.beforeEach(async({page})=>{
  await page.addInitScript(()=>{
    Object.defineProperty(window,'Phaser',{configurable:true,set(phaser){
      Object.defineProperty(window,'Phaser',{value:phaser,writable:true,configurable:true});
      const Game=phaser.Game;
      phaser.Game=class extends Game {constructor(...args){super(...args);window.gameUnderTest=this;}};
    }});
  });
  await page.goto('/?mode=endless&seed=77');
  await expect(page.locator('canvas')).toBeVisible();
  await expect.poll(()=>page.evaluate(()=>Boolean(window.gameUnderTest?.scene.getScene('EndlessScene')?.run))).toBe(true);
});

async function finish(page,peak){
  await page.evaluate(peak=>{
    const s=window.gameUnderTest.scene.getScene('EndlessScene');
    s.run.highest=peak*10;
    s.run.over=true;
    s.showResult();
  },peak);
}

test('no shortcut before 5200m; the title still starts at 0m',async({page})=>{
  await finish(page,5199);
  await expect(page.locator('#run-result .action')).toHaveCount(2);
  await expect(page.getByRole('button',{name:'Retry',exact:true})).toBeFocused();
  await page.getByRole('link',{name:'Title screen'}).click();
  await page.getByRole('link',{name:'Game Start'}).click();
  await expect.poll(()=>page.evaluate(()=>window.gameUnderTest?.scene.getScene('EndlessScene')?.run?.highest)).toBe(0);
});

test('a visible late result retries its stage and saves solo but not ranked',async({page,isMobile},info)=>{
  await finish(page,5250);
  const retry=page.getByRole('button',{name:'Retry Andromeda · 5,200 m'});
  await expect(retry).toBeFocused();
  await expect(page.locator('#run-result .action')).toHaveCount(2);
  if(isMobile){
    await page.locator('.shell').screenshot({path:info.outputPath('andromeda-stage-retry.png'),scale:'css'});
    await retry.tap();
  }else await page.keyboard.press('Space');
  await expect(page.locator('#run-result')).toBeHidden();
  const state=()=>page.evaluate(()=>{
    const s=window.gameUnderTest.scene.getScene('EndlessScene'),r=s.run;
    return {seed:r.mapSeed,highest:r.highest,checkpoint:r.isStageRetry,lives:r.extraLives,gifts:r.gifts,landed:r.player.landed};
  });
  await expect.poll(state).toMatchObject({seed:77,checkpoint:true,lives:2,gifts:0,landed:true});
  expect((await state()).highest).toBeGreaterThanOrEqual(52000);
  expect((await state()).highest).toBeLessThan(52800);
  expect(new URL(page.url()).searchParams.has('stage')).toBe(false);
  await finish(page,8890);
  await expect(page.locator('#run-record')).toHaveText('Best: 8,890 m · Gifts 0 · +3,640 m');
  await expect(page.locator('#result-ranking .rank-leader')).toHaveText('#1 You · 8,890 m');
  await expect(page.locator('#result-ranking .rank-status')).toHaveText('Stage retry · Personal record only');
  await expect(page.locator('#run-best-badge')).toBeVisible();
  await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('santajump.endless.solo-record.v1')).height)).toBe(88900);
  await expect(page.getByRole('button',{name:'Retry Black Hole · 8,800 m'})).toBeVisible();
  await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('santajump.endless.record.v1')).height)).toBe(52500);
  await page.getByRole('link',{name:'Title screen'}).click();
  await expect(page.locator('#title-ranking .rank-leader')).toHaveText('#1 You · 8,890 m');
  await page.getByRole('link',{name:'Game Start'}).click();
  await expect.poll(async()=>{const {highest,checkpoint,lives}=await state().catch(()=>({}));return {highest,checkpoint,lives};}).toEqual({highest:0,checkpoint:false,lives:2});
});
