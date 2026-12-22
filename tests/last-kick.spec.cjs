const {test,expect}=require('@playwright/test');

test('two real taps boost immediately and a short third tap reverses without more lift',async({page,isMobile},info)=>{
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
    r.player={...r.player,y:36040,vy:-130};
    r.tick(false); // release the air jump before apex; not a Diveback
    const tick=r.tick.bind(r);
    r.tick=h=>{
      if(window.turnProof||(window.kickUp&&!h&&!window.thirdDown)){r.lastKick=undefined;return;}
      if(window.kickProof&&h)window.thirdDown=true;
      const prev=r.player.vy;
      tick(h);
      if(window.kickProof&&!h)window.kickUp=true;
      if(h&&!window.firstKickPress)window.firstKickPress=r.frames;
      if(window.firstKickPress&&!h)window.kickReleased=true;
      if(r.lastKickTurn){
        window.turnProof={direction:r.player.direction,lessLift:r.player.vy<prev,lives:r.extraLives};
        window.kickGame.scene.pause('EndlessScene');
      }
      if(r.lastKick){
        window.kickProof={direction:r.player.direction,vy:r.player.vy,lives:r.extraLives};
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
  await expect.poll(()=>page.evaluate(()=>window.kickProof)).toEqual({direction:-1,vy:625,lives:2});
  const jet=await page.evaluate(()=>{
    const s=window.kickGame.scene.getScene('EndlessScene');
    return {commands:s.lastKickJet.graphics.commandBuffer.length,x:s.lastKickJet.burst.x,cue:s.lastKickJet.turnCue.commandBuffer.length};
  });
  expect(jet.commands).toBeGreaterThan(40);
  expect(jet.cue).toBeGreaterThan(20);
  expect(jet.x).toBeLessThan(205);
  await expect(page.getByRole('img',{name:'Last Kick'})).toBeVisible();
  if(isMobile)await page.locator('.shell').screenshot({path:info.outputPath('last-kick-turn-arrow.png'),scale:'css'});
  await page.evaluate(()=>window.kickGame.scene.resume('EndlessScene'));
  await expect.poll(()=>page.evaluate(()=>window.kickUp)).toBe(true);
  await tap();
  await expect.poll(()=>page.evaluate(()=>window.turnProof)).toEqual({direction:1,lessLift:true,lives:2});
  expect(await page.evaluate(()=>{
    const s=window.kickGame.scene.getScene('EndlessScene');
    return s.lastKickJet.turnCue.commandBuffer.length;
  })).toBe(0);
});
