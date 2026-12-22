const {test,expect}=require('@playwright/test');

async function boot(page){
  await page.addInitScript(()=>{
    Object.defineProperty(window,'Phaser',{configurable:true,set(p){
      Object.defineProperty(window,'Phaser',{value:p,configurable:true,writable:true});
      const Game=p.Game;p.Game=class extends Game{constructor(...a){super(...a);window.skillFxGame=this;}};
    }});
  });
  await page.goto('/?mode=endless&seed=77');
  await expect(page.getByRole('button',{name:'Sound: On'})).toBeVisible();
  await page.evaluate(()=>{
    const g=window.skillFxGame,s=g.scene.getScene('EndlessScene');
    g.scene.pause('EndlessScene');s.started=true;
    window.unlockCalls=[];
    const play=s.soundUnlock.play.bind(s.soundUnlock);
    s.soundUnlock.play=(options)=>{window.unlockCalls.push(options.volume);return play(options);};
    window.crossSkill=(meters)=>{
      const r=s.run;
      r.extend=()=>{};r.platforms=[];r.specials=[];r.giftItems=[];r.giftFever.finish();
      const goal=meters*10;
      r.highest=goal-1;r.heightCamera=goal-160;
      r.player={...r.player,x:202,y:goal-1,vy:260,landed:false,cut:true};
      s.paint();
      s.accumulator=0;s.update(s.time.now,17);
      s.time.now+=76;s.paint();
      return {peak:r.skillPeak,commands:s.skillUnlock.gfx.commandBuffer.length,
        keys:[...document.querySelectorAll('.skill-unlocking')].map(e=>e.dataset.skill),
        visible:[...document.querySelectorAll('#unlocked-skills [data-skill]:not([hidden])')].map(e=>e.dataset.skill),
        calls:[...window.unlockCalls],cached:s.cache.audio.exists('skill-unlock')};
    };
  });
}
test('a newly unlocked skill gathers light around Santa and highlights just its badge once',async({page,isMobile},info)=>{
  await boot(page);
  const first=await page.evaluate(()=>window.crossSkill(2100));
  expect(first.peak).toBeGreaterThanOrEqual(21000);
  expect(first.commands).toBeGreaterThan(30);
  expect(first.visible).toEqual(['wall','hold','air','dive']);
  expect(first.keys).toEqual(['dive']);
  expect(first.calls).toEqual([.66]);
  expect(first.cached).toBe(true);
  await expect(page.getByRole('img',{name:'Reverse dive'})).toHaveCSS('animation-name','skill-unlock-badge');
  if(isMobile){
    await page.locator('.skill-unlocking').evaluate(icon=>icon.getAnimations().forEach(a=>{a.pause();a.currentTime=65;}));
    await page.locator('.shell').screenshot({path:info.outputPath('skill-unlock-focus.png'),scale:'css'});
  }
  const carry=await page.evaluate(()=>{
    const s=window.skillFxGame.scene.getScene('EndlessScene');
    for(let i=0;i<5;i++){s.accumulator=0;s.update(s.time.now,17);}
    const initialCalls=window.unlockCalls.length;
    s.run.heightCamera=99730;
    s.run.player={...s.run.player,x:190,y:100002,vy:-210,landed:false,cut:true};
    s.run.tick(false);
    const next=s.run.nextSky();
    s.resetRun(next.mapSeed,next);
    s.started=true;s.accumulator=0;s.update(s.time.now,17);
    return {initialCalls,total:window.unlockCalls.length,keys:document.querySelectorAll('.skill-unlocking').length,
      visible:document.querySelectorAll('#unlocked-skills [data-skill]:not([hidden])').length};
  });
  expect(carry).toEqual({initialCalls:1,total:1,keys:0,visible:5});
});

test('skill discovery honors quiet, mute and reduced motion',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await boot(page);
  await page.getByRole('button',{name:'Sound: On'}).click();
  const quiet=await page.evaluate(()=>window.crossSkill(400));
  expect(quiet.calls).toEqual([.07]);
  expect(quiet.keys).toEqual(['wall']);
  expect(quiet.commands).toBeGreaterThan(0);
  expect(quiet.commands).toBeLessThan(25);
  await expect(page.getByRole('img',{name:'Wall jump'})).toHaveCSS('animation-name','none');
  await page.getByRole('button',{name:'Sound: Quiet'}).click();
  const muted=await page.evaluate(()=>window.crossSkill(900));
  expect(muted.calls).toEqual([.07]);
  expect(muted.keys).toContain('hold');
  expect(muted.commands).toBeGreaterThan(0);
});
