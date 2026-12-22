const {test,expect}=require('@playwright/test');

test('release and re-hold brakes a real second jump, turns downhill, then drops on release',async({page,isMobile},info)=>{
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
    r.platforms=[{id:71,x:12,y:27770,width:376}];r.specials=[];r.giftItems=[];
    r.player={x:145,y:27962,direction:1,vy:-95,ticks:18,cut:true,landed:false};
    const tick=r.tick.bind(r);
    window.returnRates=[];window.releaseSamples=[];window.brakeRates=[];
    r.tick=h=>{
      if(window.releaseSamples.length>=4 || (h&&window.returnRates.length>=11))return;
      if(h&&window.airProof&&!window.lifted&&r.frames-window.airProof.frame>=5)return;
      if(!h&&window.lifted&&!window.thirdPress)return;
      const prev={...r.player};
      if(h&&window.lifted&&!window.thirdPress)window.thirdPress=r.frames+1;
      tick(h);
      if(r.airJump)window.airProof={direction:r.player.direction,vy:r.player.vy,frame:r.frames};
      if(!h&&window.airProof&&!window.thirdPress)window.lifted=true;
      if(r.reverseDive)window.diveProof={direction:r.player.direction,vy:r.player.vy,stock:r.extraLives,
        ticks:r.frames-window.thirdPress+1};
      else if(window.diveProof){
        if(h)window.returnRates.push(prev.x-r.player.x);
        else window.releaseSamples.push({fromX:prev.x,x:r.player.x,dy:r.player.y-prev.y});
      }else if(h&&window.thirdPress)window.brakeRates.push(r.player.x-prev.x);
    };
    s.paint();
  });
  const canvas=page.locator('canvas');
  const pointer=isMobile?await page.context().newCDPSession(page):null;
  const press=async()=>{
    if(!pointer)return page.keyboard.down('Space');
    const box=await canvas.boundingBox();
    await pointer.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x+145,y:box.y+310}]});
  };
  const release=async()=>pointer?pointer.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]}):page.keyboard.up('Space');
  await press();
  try{
    await expect.poll(()=>page.evaluate(()=>window.airProof)).toMatchObject({direction:1,vy:858});
    expect(await page.evaluate(()=>window.diveProof)).toBeUndefined();
    await release();
    await expect.poll(()=>page.evaluate(()=>window.lifted)).toBe(true);
    await press();
    await expect.poll(()=>page.evaluate(()=>window.diveProof?.direction)).toBe(-1);
    const fire=await page.evaluate(()=>window.diveProof);
    expect(fire.ticks).toBeGreaterThanOrEqual(12);
    expect(fire.vy).toBeLessThan(0);
    expect(fire.stock).toBe(3);
    const brake=await page.evaluate(()=>window.brakeRates);
    expect(brake[0]).toBeGreaterThan(2);
    expect(brake.at(-1)).toBeLessThan(.12);
    await expect.poll(()=>page.evaluate(()=>window.returnRates.length)).toBe(11);
    const rates=await page.evaluate(()=>window.returnRates);
    expect(rates[0]).toBeCloseTo(.18,3);
    expect(rates.at(-1)).toBeGreaterThan(1.4);
    await expect(page.getByRole('img',{name:'Reverse dive'})).toBeVisible();
    if(isMobile)await page.locator('.shell').screenshot({path:info.outputPath('diveback-brake-return.png'),scale:'css'});
  }finally{
    await release();
  }
  await expect.poll(()=>page.evaluate(()=>window.releaseSamples.length)).toBe(4);
  for(const {fromX,x,dy} of await page.evaluate(()=>window.releaseSamples)){
    expect(x).toBe(fromX);
    expect(dy).toBeLessThan(0);
  }
});
