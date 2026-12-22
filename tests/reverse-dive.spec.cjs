const {test,expect}=require('@playwright/test');

test('a single grounded hold dives upon descent, then drops on release',async({page,isMobile},info)=>{
  await page.addInitScript(()=>{
    Object.defineProperty(window,'Phaser',{configurable:true,set(p){
      Object.defineProperty(window,'Phaser',{value:p,configurable:true,writable:true});
      const Game=p.Game;p.Game=class extends Game{constructor(...a){super(...a);window.diveGame=this;}};
    }});
  });
  await page.goto('/?mode=endless&seed=77');
  await expect(page.getByRole('button',{name:'Sound: On'})).toBeVisible();
  await page.evaluate(()=>{
    const s=window.diveGame.scene.getScene('EndlessScene'),r=s.run;
    r.extend=()=>{};r.highest=28000;r.heightCamera=27820;
    const base={id:71,x:12,y:27920,width:376};
    r.platforms=[base];r.specials=[];r.giftItems=[];
    r.player={x:135,y:base.y,direction:1,vy:0,ticks:0,cut:false,landed:true};
    r.anchors.set(71,{platform:base,pose:{...r.player}});
    const tick=r.tick.bind(r);
    window.returnRates=[];window.releaseSamples=[];window.brakeRates=[];
    r.tick=h=>{
      if(window.releaseSamples.length>=4 || (h&&window.returnRates.length>=11))return;
      const prev={...r.player};
      tick(h);
      if(r.airJump)window.unexpectedAir=true;
      if(r.reverseDive)window.diveProof={direction:r.player.direction,vy:r.player.vy,stock:r.extraLives,dx:Math.abs(r.player.x-prev.x)};
      else if(window.diveProof){
        if(h)window.returnRates.push(prev.x-r.player.x);
        else window.releaseSamples.push({fromX:prev.x,x:r.player.x,dy:r.player.y-prev.y});
      }else if(h&&prev.vy<0)window.brakeRates.push(r.player.x-prev.x);
    };
    s.paint();
  });
  const canvas=page.locator('canvas');
  const pointer=isMobile?await page.context().newCDPSession(page):null;
  if(pointer){
    const box=await canvas.boundingBox();
    await pointer.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x+145,y:box.y+310}]});
  }else await page.keyboard.down('Space');
  try{
    await expect.poll(()=>page.evaluate(()=>window.diveProof)).toMatchObject({direction:-1,stock:2});
    expect(await page.evaluate(()=>window.unexpectedAir)).toBeUndefined();
    expect(await page.evaluate(()=>window.diveProof.vy)).toBeLessThan(0);
    const brake=await page.evaluate(()=>window.brakeRates);
    expect(brake[0]).toBeGreaterThan(2);
    expect(brake[3]).toBeLessThan(1.35);
    expect(brake.at(-1)).toBeLessThan(1.1);
    expect((await page.evaluate(()=>window.diveProof)).dx).toBeCloseTo(.06,2);
    await expect.poll(()=>page.evaluate(()=>window.returnRates.length)).toBe(11);
    const rates=await page.evaluate(()=>window.returnRates);
    expect(rates[0]).toBeCloseTo(.18,3);
    expect(rates.at(-1)).toBeGreaterThan(1.4);
    if(isMobile)await page.locator('.shell').screenshot({path:info.outputPath('universal-hold-dive.png'),scale:'css'});
  }finally{
    if(pointer)await pointer.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    else await page.keyboard.up('Space');
  }
  await expect.poll(()=>page.evaluate(()=>window.releaseSamples.length)).toBe(4);
  for(const {fromX,x,dy} of await page.evaluate(()=>window.releaseSamples)){
    expect(x).toBe(fromX);
    expect(dy).toBeLessThan(0);
  }
});

test('short repeat holds brake a falling Santa without firing Sky Step after 3000m',async({page,isMobile},info)=>{
  await page.addInitScript(()=>{
    Object.defineProperty(window,'Phaser',{configurable:true,set(p){
      Object.defineProperty(window,'Phaser',{value:p,configurable:true,writable:true});
      const Game=p.Game;p.Game=class extends Game{constructor(...a){super(...a);window.diveGame=this;}};
    }});
  });
  await page.goto('/?mode=endless&seed=77');
  await expect(page.getByRole('button',{name:'Sound: On'})).toBeVisible();
  const proof=await page.evaluate(()=>{
    const g=window.diveGame,s=g.scene.getScene('EndlessScene'),r=s.run;
    g.scene.pause('EndlessScene');s.started=true;
    r.extend=()=>{};r.highest=30000;r.heightCamera=29600;r.platforms=[];r.specials=[];r.giftItems=[];r.giftFever.finish();
    r.player={x:40,y:30190,direction:1,vy:-100,ticks:20,cut:true,landed:false};
    r.deepSpaceJump.update({held:true,peak:r.highest,airborne:true,fromGround:false,wallLaunch:false,upwardVelocity:-100});
    const y=r.player.y,trace=[];
    // Input pattern is driven in exact simulation frames, not flaky wall-clock timers.
    for(let t=0;t<75;t++){
      const held=t%11<9,prior=r.player.y;r.tick(held);
      trace.push({down:r.player.y<prior,turn:!!r.reverseDive,kick:!!r.lastKick,progress:r.airInputFeedback.diveProgress});
    }
    s.paint();
    return {drop:y-r.player.y,turned:trace.some(t=>t.turn),kicked:trace.some(t=>t.kick),alwaysDown:trace.every(t=>t.down),maxHold:Math.max(...trace.map(t=>t.progress)),over:r.over};
  });
  expect(proof).toMatchObject({turned:false,kicked:false,alwaysDown:true,over:false});
  expect(proof.drop).toBeGreaterThan(60);
  expect(proof.drop).toBeLessThan(210);
  expect(proof.maxHold).toBeCloseTo(.75,2);
  if(isMobile)await page.locator('.shell').screenshot({path:info.outputPath('air-turn-repeat-hold.png'),scale:'css'});
});
