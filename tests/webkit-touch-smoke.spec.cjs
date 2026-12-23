const {test,expect}=require('@playwright/test');
test.use({locale:'ko-KR'});
test('real touchscreen taps start a fresh run and jump again after a safe landing',async({page,isMobile,browserName})=>{
  test.skip(!isMobile||browserName!=='webkit','iPhone WebKit touch only');
  await page.addInitScript(()=>{
    Object.defineProperty(window,'Phaser',{configurable:true,set(p){
      Object.defineProperty(window,'Phaser',{value:p,writable:true,configurable:true});
      const Game=p.Game;p.Game=class extends Game{constructor(...a){super(...a);window.touchGame=this;}};
    }});
  });
  await page.goto('/?seed=77');
  await page.getByRole('link',{name:'게임 시작',exact:true}).tap();
  const canvas=page.locator('canvas');
  await expect(canvas).toBeVisible();
  await expect.poll(()=>page.evaluate(()=>Boolean(window.touchGame?.scene.getScene('EndlessScene')?.run))).toBe(true);
  const tap=()=>canvas.tap({position:{x:130,y:220}});
  await page.evaluate(()=>{
    const s=window.touchGame.scene.getScene('EndlessScene'),r=s.run;
    // Stable wide landing surface, no RNG hazard; actual run input pipeline is untouched.
    r.extend=()=>{};r.platforms=[{id:0,x:0,width:400,y:r.player.y}];r.specials=[];
    r.giftItems=[];r.giftFever.finish();
    window.launches=[];window.landings=0;
    const tick=r.tick.bind(r);
    r.tick=h=>{
      const prev=r.player;
      tick(h);
      if(prev.landed&&!r.player.landed&&r.player.vy>0)window.launches.push({frame:r.frames,held:h,vy:r.player.vy});
      if(!prev.landed&&r.player.landed)window.landings++;
    };
  });
  await tap();
  await expect.poll(()=>page.evaluate(()=>window.launches.length)).toBe(1);
  await expect.poll(()=>page.evaluate(()=>window.landings)).toBe(1);
  await tap();
  await expect.poll(()=>page.evaluate(()=>window.launches.length)).toBe(2);
  const proof=await page.evaluate(()=>({launches:window.launches,started:window.touchGame.scene.getScene('EndlessScene').started}));
  expect(proof.started).toBe(true);
  expect(proof.launches.every(x=>x.held&&x.vy>0)).toBe(true);
});
