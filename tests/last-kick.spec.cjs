const {test,expect}=require('@playwright/test');

test('two real taps launch a vertical rocket; repeated taps change facing without horizontal travel',async({page,isMobile},info)=>{
  await page.addInitScript(()=>{
    Object.defineProperty(window,'Phaser',{configurable:true,set(p){
      Object.defineProperty(window,'Phaser',{value:p,configurable:true,writable:true});
      const Game=p.Game;p.Game=class extends Game{constructor(...a){super(...a);window.kickGame=this;}};
    }});
  });
  await page.goto('/?mode=endless&seed=77');
  await expect(page.getByRole('button',{name:'Sound: On'})).toBeVisible();
  await page.evaluate(()=>{
    const s=window.kickGame.scene.getScene('EndlessScene'),r=s.run;
    r.extend=()=>{};r.highest=36000;r.heightCamera=35800;r.platforms=[];r.specials=[];
    r.player={x:205,y:36040,direction:-1,vy:-125,ticks:18,cut:true,landed:false};
    r.tick(true);
    if(!r.airJump)throw new Error('fixture did not spend air jump');
    r.player={...r.player,y:36040,vy:-130};r.tick(false);
    window.turnProofs=[];
    const tick=r.tick.bind(r);
    r.tick=h=>{
      // Keep the test on exact real-input events rather than wall-clock timing.
      // Once a release has been processed, freeze until the next press.
      if(window.kickProof&&window.released&&!h)return;
      const prev=r.player;
      tick(h);
      if(h&&!window.firstKickPress)window.firstKickPress=r.frames;
      if(window.firstKickPress&&!h)window.kickReleased=true;
      if(window.kickProof&&!h)window.released=true;
      if(r.lastKick){
        window.kickProof={direction:r.player.direction,vy:r.player.vy,lives:r.extraLives,x:r.player.x};
        window.released=false;
        window.kickGame.scene.pause('EndlessScene');
      }
      if(r.lastKickTurn){
        window.turnProofs.push({direction:r.player.direction,x:r.player.x,lessLift:r.player.vy<prev.vy,lives:r.extraLives,rising:r.skyStepRising});
        window.released=false;
        window.kickGame.scene.pause('EndlessScene');
      }
    };
    s.paint();
  });
  const canvas=page.locator('canvas'),tap=()=>isMobile?canvas.tap({position:{x:145,y:310}}):page.keyboard.press('Space');
  await tap();
  await expect.poll(()=>page.evaluate(()=>Boolean(window.kickReleased)),{intervals:[8,15,22]}).toBe(true);
  expect(await page.evaluate(()=>window.kickProof)).toBeUndefined();
  await tap();
  await expect.poll(()=>page.evaluate(()=>window.kickProof)).toMatchObject({direction:-1,vy:1100,lives:2});
  const proof=await page.evaluate(()=>window.kickProof);
  const visuals=()=>page.evaluate(()=>{
    const s=window.kickGame.scene.getScene('EndlessScene');
    return {burst:s.lastKickJet.graphics.commandBuffer.length,
      exhaust:s.lastKickJet.riseCue.commandBuffer.length,
      cue:s.lastKickJet.turnCue.commandBuffer.length,
      facing:s.santa.anims.currentAnim.key,x:s.santa.x};
  });
  const first=await visuals();
  expect(first.burst).toBeGreaterThan(40);
  expect(first.exhaust).toBeGreaterThan(40);
  expect(first.cue).toBeGreaterThan(20);
  expect(first.facing).toBe('endless-left');
  await expect(page.getByRole('img',{name:'Sky Step'})).toBeVisible();
  if(isMobile)await page.locator('.shell').screenshot({path:info.outputPath('sky-step-vertical-rocket.png'),scale:'css'});
  for(let i=0;i<2;i++){
    await page.evaluate(()=>window.kickGame.scene.resume('EndlessScene'));
    await expect.poll(()=>page.evaluate(()=>window.released)).toBe(true);
    await tap();
    await expect.poll(()=>page.evaluate(()=>window.turnProofs.length)).toBe(i+1);
    const turn=await page.evaluate(()=>window.turnProofs.at(-1));
    expect(turn).toEqual({direction:i===0?1:-1,x:proof.x,lessLift:true,lives:2,rising:true});
    const visual=await visuals();
    expect(visual.facing).toBe(i===0?'endless-right':'endless-left');
    expect(visual.exhaust).toBeGreaterThan(40);
    expect(visual.cue).toBeGreaterThan(20);
    expect(visual.x).toBe(proof.x);
    if(isMobile&&i===0)await page.locator('.shell').screenshot({path:info.outputPath('sky-step-choose-right.png'),scale:'css'});
  }
});
