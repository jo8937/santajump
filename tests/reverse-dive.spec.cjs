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
