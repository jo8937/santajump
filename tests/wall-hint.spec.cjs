const {test,expect}=require('@playwright/test');

test('wall approach fades in on the correct side, then shows the real press window',async({page,isMobile},info)=>{
  await page.addInitScript(()=>{
    Object.defineProperty(window,'Phaser',{configurable:true,set(p){
      Object.defineProperty(window,'Phaser',{value:p,writable:true,configurable:true});
      const Game=p.Game;p.Game=class extends Game{constructor(...a){super(...a);window.wallHintGame=this;}};
    }});
  });
  if(isMobile)await page.setViewportSize({width:320,height:650});
  await page.goto('/?mode=endless&seed=77');
  await expect(page.getByRole('button',{name:'Sound: On'})).toBeVisible();
  const result=await page.evaluate(()=>{
    const g=window.wallHintGame,s=g.scene.getScene('EndlessScene'),r=s.run;
    g.scene.pause('EndlessScene');s.started=true;r.extend=()=>{};
    r.highest=6000;r.heightCamera=5750;r.platforms=[];r.specials=[];
    r.player={x:335,y:6000,direction:1,vy:-130,ticks:18,cut:true,landed:false};
    const t=s.time.now;
    const snapshot=()=>{
      const l=s.wallJumpCue.icon;
      return {visible:l.visible,alpha:l.alpha,x:l.x,type:l.type,commands:l.commandBuffer.length};
    };
    s.paint();
    const first=snapshot();
    s.time.now=t+70;s.paint();
    const approach=snapshot();
    r.player={...r.player,x:375};
    s.accumulator=0;s.update(t+87,17);
    return {first,approach,ready:snapshot(),width:s.widthPx};
  });
  expect(result.first).toMatchObject({visible:true,type:'Graphics',x:result.width-23});
  expect(result.first.alpha).toBeLessThan(.09);
  expect(result.approach.alpha).toBeGreaterThan(.23);
  expect(result.approach.alpha).toBeLessThan(.3);
  expect(result.ready).toMatchObject({visible:true,alpha:1,type:'Graphics',x:result.width-23});
  expect(result.ready.commands).toBeGreaterThan(result.approach.commands);
  if(isMobile)await page.locator('.shell').screenshot({path:info.outputPath('wall-jump-ready.png'),scale:'css'});
  const after=await page.evaluate(()=>{
    const s=window.wallHintGame.scene.getScene('EndlessScene');
    s.pendingJump=true;s.accumulator=0;s.update(s.time.now+17,17);
    return {launch:s.run.wallJump?.side,visible:s.wallJumpCue.icon.visible,v:s.run.player.vy};
  });
  expect(after).toEqual({launch:'right',visible:false,v:1250});
});
