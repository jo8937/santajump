const {test,expect}=require('@playwright/test');

test('a held second jump returns only after apex and release drops vertically',async({page,isMobile},info)=>{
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
    r.platforms=[{id:71,x:70,y:27930,width:260}];r.specials=[];r.giftItems=[];
    r.player={x:145,y:27962,direction:1,vy:-95,ticks:18,cut:true,landed:false};
    const tick=r.tick.bind(r);
    window.returnRates=[];window.releaseSamples=[];
    r.tick=h=>{
      if(window.releaseSamples.length>=4 || (h&&window.returnRates.length>=11))return;
      const prev={...r.player};
      tick(h);
      if(r.airJump)window.airProof={direction:r.player.direction,vy:r.player.vy};
      if(r.reverseDive)window.diveProof={direction:r.player.direction,vy:r.player.vy,priorVy:prev.vy,stock:r.extraLives};
      else if(window.diveProof){
        if(h)window.returnRates.push(prev.x-r.player.x);
        else window.releaseSamples.push({fromX:prev.x,x:r.player.x,dy:r.player.y-prev.y});
      }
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
    await expect.poll(()=>page.evaluate(()=>window.airProof)).toEqual({direction:1,vy:858});
    await expect.poll(()=>page.evaluate(()=>window.diveProof?.direction)).toBe(-1);
    const fire=await page.evaluate(()=>window.diveProof);
    expect(fire.priorVy).toBeGreaterThanOrEqual(0);
    expect(fire.vy).toBeLessThan(0);
    expect(fire.stock).toBe(3);
    await expect.poll(()=>page.evaluate(()=>window.returnRates.length)).toBe(11);
    const rates=await page.evaluate(()=>window.returnRates);
    expect(rates[0]).toBeCloseTo(.36,3);
    expect(rates.at(-1)).toBeGreaterThan(rates[0]*4);
    await expect(page.getByRole('img',{name:'Reverse dive'})).toBeVisible();
    if(isMobile) await page.locator('.shell').screenshot({path:info.outputPath('diveback-descent.png'),scale:'css'});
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
