const {test,expect}=require('@playwright/test');

test('fall rescue keeps the camera exactly where it was and picks an on-screen safe platform',async({page,isMobile},info)=>{
  await page.addInitScript(()=>{
    Object.defineProperty(window,'Phaser',{configurable:true,set(p){
      Object.defineProperty(window,'Phaser',{value:p,configurable:true,writable:true});
      const Game=p.Game;p.Game=class extends Game{constructor(...args){super(...args);window.viewportRescueGame=this;}};
    }});
  });
  await page.goto('/?mode=endless&seed=77');
  await expect(page.getByRole('button',{name:'Sound: On'})).toBeVisible();
  const proof=await page.evaluate(()=>{
    const g=window.viewportRescueGame,s=g.scene.getScene('EndlessScene'),r=s.run;
    g.scene.pause('EndlessScene');s.started=true;
    for(let id=1;id<=15;id++){
      const hint=r.anchors.get(id);
      for(let t=0;t<115&&r.floor<id;t++)r.tick(t<hint.releaseAfter);
    }
    const max=r.heightCamera;
    r.heightCamera=Math.max(0,max-s.heightPx*.42);
    const before=r.heightCamera,heightBefore=r.highest;
    s.paint();
    r.player={...r.player,y:before-s.heightPx,vy:-330,landed:false,cut:true};
    s.accumulator=0;s.update(s.time.now,17);
    const id=r.rescueFlight?.targetId, alt=r.rescueFlight?.alternateId;
    const platform=r.platforms.find(p=>p.id===id);
    function sy(n){
      const p=r.platforms.find(p=>p.id===n);
      return p?s.screenY(p.y):null;
    }
    const after=r.heightCamera;
    for(let i=0;i<22;i++){s.accumulator=0;s.update(s.time.now,17);}
    return {before,after,during:r.heightCamera,main:sy(id),alt:sy(alt),height:s.heightPx,
      max,chosen:platform?.id,spent:r.extraLives===0,previousHighest:heightBefore,highest:r.highest};
  });
  expect(proof.max).toBeGreaterThan(proof.before);
  expect(proof.after).toBe(proof.before);
  expect(proof.during).toBe(proof.before);
  expect(proof.chosen).toBeGreaterThan(0);
  expect(proof.main).toBeGreaterThanOrEqual(0);
  expect(proof.main).toBeLessThan(proof.height);
  if(proof.alt!==null)expect(proof.alt).toBeLessThan(proof.height);
  expect(proof.spent).toBe(true);
  expect(proof.highest).toBe(proof.previousHighest);
  if(isMobile)await page.locator('canvas').screenshot({path:info.outputPath('current-screen-star-rescue.png'),scale:'css'});
});
