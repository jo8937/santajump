const {test,expect}=require('@playwright/test');

test('a generated boost pad skips to higher ground and reconnects to the main route',async({page,isMobile},info)=>{
  await page.addInitScript(()=>{
    Object.defineProperty(window,'Phaser',{configurable:true,set(p){
      Object.defineProperty(window,'Phaser',{value:p,configurable:true,writable:true});
      const Game=p.Game;p.Game=class extends Game{constructor(...a){super(...a);window.realBoostGame=this;}};
    }});
  });
  await page.goto('/?mode=endless&seed=2');
  await expect(page.getByRole('button',{name:'Sound: On'})).toBeVisible();
  const proof=await page.evaluate(()=>{
    const g=window.realBoostGame,s=g.scene.getScene('EndlessScene'),r=s.run;
    g.scene.pause('EndlessScene');s.started=true;
    for(let id=1;id<=320;id++){
      const route=r.recentLargeBoost;
      if(route?.fromId===r.floor){
        const pad=r.specials.find(p=>p.id===route.platformId),target=r.platforms.find(p=>p.id===route.targetId);
        if(!pad||!target)throw Error('shortcut geometry missing');
        for(let i=0;i<route.wait;i++)r.tick(false);
        for(let i=0;i<route.approach;i++)r.tick(i<route.hold);
        s.paint();
        const onPad=r.player.landed&&r.player.y===pad.y;
        const mark=s.marks.find(m=>m.visible&&m.x===pad.x+pad.width/2)?.text;
        s.accumulator=0;s.pendingJump=false;s.update(s.time.now,17);
        window.testedRoute=route;
        return {onPad,marked:mark?.includes('↑'),rise:target.y-pad.y,launched:r.boostLaunch?.platformId===pad.id,speed:r.player.vy};
      }
      const next=r.anchors.get(id);
      if(!next)throw Error('no canonical anchor '+id);
      for(let frame=0;frame<115&&r.floor<id;frame++)r.tick(frame<next.releaseAfter);
      if(r.floor!==id)throw Error('missed canonical step '+id);
    }
    throw Error('no generated boost branch');
  });
  expect(proof).toMatchObject({onPad:true,marked:true,launched:true});
  expect(proof.rise).toBeGreaterThan(475);
  expect(proof.speed).toBeGreaterThan(1300);
  if(isMobile)await page.locator('.shell').screenshot({path:info.outputPath('generated-boost-route.png'),scale:'css'});
  const exit=await page.evaluate(()=>{
    const r=window.realBoostGame.scene.getScene('EndlessScene').run;
    const route=window.testedRoute;
    for(let i=1;i<route.flight;i++)r.tick(false);
    const destination=r.floor;
    for(let i=0;i<route.exitWait;i++)r.tick(false);
    for(let i=0;i<100&&r.floor<route.exitId;i++)r.tick(i<route.exitHold);
    return {destination,expected:route.targetId,exit:r.floor,expectedExit:route.exitId};
  });
  expect(exit.destination).toBe(exit.expected);
  expect(exit.exit).toBe(exit.expectedExit);
});
