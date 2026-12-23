const {test,expect}=require('@playwright/test');
test('title Game Start rotates opening pattern; Restart and explicit seeds remain reproducible',async({page,isMobile},info)=>{
  await page.addInitScript(()=>{
    Object.defineProperty(window,'Phaser',{configurable:true,set(p){
      Object.defineProperty(window,'Phaser',{value:p,configurable:true,writable:true});
      const Game=p.Game;p.Game=class extends Game{constructor(...a){super(...a);window.seedGame=this;}};
    }});
  });
  await page.goto('/');
  const start=async()=>{
    await page.getByRole('link',{name:'Game Start',exact:true}).click();
    await expect(page.getByRole('button',{name:'Pause',exact:true})).toBeVisible();
    return await page.evaluate(()=>{
      const s=window.seedGame.scene.getScene('EndlessScene'),r=s.run;
      return {seed:s.seed,variant:s.seed>>>30,platforms:r.platforms.slice(0,6).map(p=>[p.x,p.y,p.width])};
    });
  };
  const pause=()=>page.getByRole('button',{name:'Pause',exact:true}).click();
  const a=await start();
  await pause();
  await page.getByRole('button',{name:'Restart'}).click();
  const retry=await page.evaluate(()=>{
    const s=window.seedGame.scene.getScene('EndlessScene');
    return {seed:s.seed,variant:s.seed>>>30,platforms:s.run.platforms.slice(0,6).map(p=>[p.x,p.y,p.width])};
  });
  expect(retry).toEqual(a);
  const seen=new Set([a.variant]);
  for(let i=0,previous=a;i<4;i++){
    await pause();
    await page.getByRole('link',{name:'Title screen'}).click();
    const next=await start();
    expect(next.seed).not.toBe(previous.seed);
    expect(next.variant).not.toBe(previous.variant);
    expect(next.platforms).not.toEqual(previous.platforms);
    if(i<3){expect(seen.has(next.variant)).toBe(false);seen.add(next.variant);}
    previous=next;
  }
  await page.goto('/?mode=endless&seed=3221225549');
  await expect(page.getByRole('button',{name:'Pause',exact:true})).toBeVisible();
  const explicit=await page.evaluate(()=>window.seedGame.scene.getScene('EndlessScene').seed);
  expect(explicit).toBe(3221225549);
  if(isMobile)await page.locator('.shell').screenshot({path:info.outputPath('fresh-pattern.png'),scale:'css'});
});
