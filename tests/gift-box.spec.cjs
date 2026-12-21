const {test,expect}=require('@playwright/test');

test('red and rare gold box sprites render, and +10 adds a life when it passes the threshold',async({page,isMobile},info)=>{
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
    r.giftItems=[{id:701,x:133,y:34},{id:702,x:200,y:34,value:10}];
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
    return {keys:s.giftPool.filter(o=>o.visible).map(o=>o.texture.key),hud:s.progressGift.texture.key};
  });
  expect(first).toEqual({keys:['gift-box-red','gift-box-gold'],hud:'gift-box-red'});
  const canvas=page.locator('canvas');
  if(isMobile)await page.locator('.shell').screenshot({path:info.outputPath('red-and-gold-boxes.png'),scale:'css'});
  if(isMobile)await canvas.tap({position:{x:140,y:300}});else await page.keyboard.press('Space');
  await expect.poll(()=>page.evaluate(()=>window.boxPickup)).toEqual({gifts:18,life:4,credited:10});
  const after=await page.evaluate(()=>{
    const s=window.giftBoxGame.scene.getScene('EndlessScene');
    return {hud:s.nextLifeText.text,bonus:s.children.list.find(o=>o.name==='gift-box-bonus')?.text};
  });
  expect(after).toEqual({hud:'18/20  →  +1',bonus:'+10'});
  if(isMobile)await page.locator('.shell').screenshot({path:info.outputPath('gold-box-plus-ten.png'),scale:'css'});
});
