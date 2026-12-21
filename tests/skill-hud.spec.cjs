const {test,expect}=require('@playwright/test');

test('skill badges appear beside audio only as skills unlock, without covering the score',async({page,isMobile},info)=>{
  if(isMobile)await page.setViewportSize({width:320,height:720});
  await page.addInitScript(()=>{
    localStorage.setItem('santajump.endless.record.v1',JSON.stringify({height:56000,gifts:290}));
    Object.defineProperty(window,'Phaser',{configurable:true,set(p){
      Object.defineProperty(window,'Phaser',{value:p,configurable:true,writable:true});
      const G=p.Game;p.Game=class extends G{constructor(...a){super(...a);window.skillHudGame=this;}};
    }});
  });
  await page.goto('/?mode=endless&seed=77');
  const audio=page.getByRole('button',{name:'Sound: On'});
  const badges=page.locator('#unlocked-skills');
  await expect(audio).toBeVisible();
  await expect(badges).toBeHidden();
  await page.evaluate(()=>window.skillHudGame.scene.pause('EndlessScene'));
  const states=[
    [399,[]],[400,['Wall jump']],[899,['Wall jump']],
    [900,['Wall jump','Long hold jump']],
    [1499,['Wall jump','Long hold jump']],[1500,['Wall jump','Long hold jump','Double jump']],
    [2099,['Wall jump','Long hold jump','Double jump']],[2100,['Wall jump','Long hold jump','Double jump','Reverse dive']],
    [2699,['Wall jump','Long hold jump','Double jump','Reverse dive']],
    [2700,['Wall jump','Long hold jump','Double jump','Reverse dive','Last Kick']],
    [5500,['Wall jump','Long hold jump','Double jump','Reverse dive','Last Kick']]
  ];
  for(const [m,labels] of states){
    await page.evaluate(m=>{
      const s=window.skillHudGame.scene.getScene('EndlessScene');
      s.run.highest=m*10;s.run.gifts=300;s.paint();
    },m);
    const visible=await badges.locator('[role=img]:visible').evaluateAll(xs=>xs.map(x=>x.getAttribute('aria-label')));
    expect(visible).toEqual(labels);
  }
  const layout=await page.evaluate(()=>{
    const s=window.skillHudGame.scene.getScene('EndlessScene');
    const hud=document.getElementById('unlocked-skills');
    const region=hud.getBoundingClientRect();
    const audio=document.getElementById('endless-audio').getBoundingClientRect();
    const box=s.sys.canvas.getBoundingClientRect(),scale=box.width/s.widthPx;
    const left=text=>box.left+(text.x-text.width/2)*scale;
    return {afterAudio:region.left>=audio.right,topDelta:region.top-audio.top,
      scoreGap:Math.min(left(s.label),left(s.stats))-region.right,pointer:getComputedStyle(hud).pointerEvents};
  });
  expect(layout.afterAudio).toBe(true);
  expect(Math.abs(layout.topDelta)).toBeLessThan(4);
  expect(layout.scoreGap).toBeGreaterThanOrEqual(0);
  expect(layout.pointer).toBe('none');
  if(isMobile)await page.locator('.shell').screenshot({path:info.outputPath('unlocked-skill-hud.png'),scale:'css'});
  await page.evaluate(()=>{
    const s=window.skillHudGame.scene.getScene('EndlessScene');
    s.resetRun(s.seed);
  });
  await expect(badges).toBeHidden();
  await page.goto('/?mode=classic');
  await expect(badges).toBeHidden();
});
