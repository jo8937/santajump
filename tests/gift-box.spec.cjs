const {test,expect}=require('@playwright/test');

test('red boxes with green ribbons sit on their platforms, and +10 adds a life when it passes the threshold',async({page,isMobile},info)=>{
  await page.addInitScript(()=>{
    Object.defineProperty(window,'Phaser',{configurable:true,set(p){
      Object.defineProperty(window,'Phaser',{value:p,configurable:true,writable:true});
      const Game=p.Game;p.Game=class extends Game{constructor(...a){super(...a);window.giftBoxGame=this;}};
    }});
  });
  await page.goto('/?mode=endless&seed=77');
  await expect(page.getByRole('button',{name:'Sound: On'})).toBeVisible();
  await page.evaluate(()=>{
    const s=window.giftBoxGame.scene.getScene('EndlessScene'),r=s.run;
    r.gifts=8;
    r.extend=()=>{};
    r.platforms=[{id:0,x:85,y:0,width:230},{id:701,x:95,y:113,width:80},{id:702,x:258,y:52,width:88}];
    r.giftItems=[{id:701,x:135,y:130,perched:true},{id:702,x:299,y:69,value:10,perched:true}];
    const tick=r.tick.bind(r);
    r.tick=held=>{
      if(window.boxPickup){r.giftPickups.length=0;return;}
      tick(held);
      const gold=r.giftPickups.find(g=>g.value===10);
      if(gold){
        window.boxPickup={gifts:r.gifts,life:r.extraLives,credited:gold.credited};
        window.giftBoxGame.scene.pause('EndlessScene');
      }
    };
    s.paint();
  });
  const first=await page.evaluate(()=>{
    const s=window.giftBoxGame.scene.getScene('EndlessScene');
    return {keys:s.giftPool.filter(o=>o.visible).map(o=>o.texture.key),hud:s.progressGift.texture.key,
      sizes:s.giftPool.filter(o=>o.visible).map(o=>o.displayWidth),
      gaps:s.giftPool.filter(o=>o.visible).map((o,i)=>o.getBottomCenter().y-s.screenY([113,52][i]))};
  });
  expect(first).toEqual({keys:['gift-box-ribbon','gift-box-ribbon-star'],hud:'gift-box-ribbon',sizes:[34,34],gaps:[0,0]});
  const canvas=page.locator('canvas');
  if(isMobile)await page.locator('.shell').screenshot({path:info.outputPath('ribbon-gift-boxes.png'),scale:'css'});
  await page.evaluate(()=>{
    const s=window.giftBoxGame.scene.getScene('EndlessScene'),r=s.run;
    r.giftItems=[r.giftItems[0],{id:0,x:220,y:17,value:10,perched:true}];s.paint();
  });
  if(isMobile)await canvas.tap({position:{x:140,y:300}});else await page.keyboard.press('Space');
  await expect.poll(()=>page.evaluate(()=>window.boxPickup)).toEqual({gifts:18,life:4,credited:10});
  const after=await page.evaluate(()=>{
    const s=window.giftBoxGame.scene.getScene('EndlessScene');
    return {hud:s.nextLifeText.text,bonus:s.children.list.find(o=>o.name==='gift-box-bonus')?.text};
  });
  expect(after).toEqual({hud:'18/20  →  +1',bonus:'+10'});
  if(isMobile)await page.locator('.shell').screenshot({path:info.outputPath('ribbon-star-plus-ten.png'),scale:'css'});
});
