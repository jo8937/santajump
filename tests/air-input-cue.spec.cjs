const {test,expect}=require('@playwright/test');

test('Santa shows a local charge, acknowledges the first kick tap, and fills the separate hold bar',async({page,isMobile},info)=>{
  await page.addInitScript(()=>{
    Object.defineProperty(window,'Phaser',{configurable:true,set(p){
      Object.defineProperty(window,'Phaser',{value:p,configurable:true,writable:true});
      const Game=p.Game;p.Game=class extends Game{constructor(...a){super(...a);window.cueGame=this;}};
    }});
  });
  await page.goto('/?mode=endless&seed=77');
  await expect(page.getByRole('button',{name:'Sound: On'})).toBeVisible();
  await page.evaluate(()=>{
    const g=window.cueGame,s=g.scene.getScene('EndlessScene'),r=s.run;
    g.scene.pause('EndlessScene');
    r.extend=()=>{};r.highest=36000;r.heightCamera=35760;r.platforms=[];r.specials=[];r.giftItems=[];
    r.player={x:194,y:36025,direction:1,vy:-130,ticks:20,cut:true,landed:false};
    s.paint();
  });
  const state=()=>page.evaluate(()=>{
    const s=window.cueGame.scene.getScene('EndlessScene'),{charge,firstTap,hold}=s.airInputCue;
    return {charge:charge.visible,firstTap:firstTap.visible,hold:hold.visible,progress:s.run.airInputFeedback?.diveProgress,
      atSanta:Math.abs(charge.x-s.run.player.x)<30};
  });
  expect(await state()).toEqual({charge:true,firstTap:false,hold:false,progress:0,atSanta:true});
  const shot=(name)=>isMobile?page.locator('.shell').screenshot({path:info.outputPath(name),scale:'css'}):undefined;
  await shot('double-jump-charge-near-santa.png');
  const step=(pattern)=>page.evaluate(pattern=>{
    const s=window.cueGame.scene.getScene('EndlessScene');for(const held of pattern)s.run.tick(held);s.paint();
  },pattern);
  await step([true]);
  expect(await state()).toMatchObject({charge:false,firstTap:false,hold:false});
  await page.evaluate(()=>{
    const s=window.cueGame.scene.getScene('EndlessScene');
    s.run.player={...s.run.player,y:36040,vy:-130};s.run.tick(false);
  });
  await step([true,false]);
  expect(await state()).toMatchObject({charge:false,firstTap:true,hold:false});
  await shot('last-kick-first-tap-near-santa.png');
  await step([true]);
  expect(await state()).toMatchObject({charge:false,firstTap:false,hold:false});
  await page.evaluate(()=>{
    const s=window.cueGame.scene.getScene('EndlessScene');
    s.run.player={...s.run.player,y:36080,vy:-140};
  });
  await step([true,true,true,true,true,true]);
  expect(await state()).toMatchObject({charge:false,firstTap:false,hold:true,progress:.5});
  await shot('diveback-hold-near-santa.png');
  await step([false]);
  expect(await state()).toMatchObject({charge:false,firstTap:false,hold:false,progress:0});
  await page.evaluate(()=>{
    const s=window.cueGame.scene.getScene('EndlessScene'),r=s.run,y=r.player.y-2;
    r.platforms=[{id:72,x:12,width:376,y}];r.player={...r.player,vy:-250};
    r.tick(false);s.paint();
  });
  expect(await state()).toMatchObject({charge:false,firstTap:false,hold:false});
  await step([true]);
  expect(await state()).toMatchObject({charge:true,firstTap:false,hold:false});
});
