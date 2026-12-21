const {test,expect}=require('@playwright/test');

test('a held second jump turns into a reverse dive with keyboard and touch',async({page,isMobile},info)=>{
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
    r.platforms=[{id:71,x:70,y:27945,width:170}];r.specials=[];r.giftItems=[];
    r.player={x:155,y:27962,direction:1,vy:-95,ticks:18,cut:true,landed:false};
    const tick=r.tick.bind(r);
    r.tick=h=>{
      if(window.diveProof){r.reverseDive=undefined;return;}
      tick(h);
      if(r.airJump)window.airProof={direction:r.player.direction,vy:r.player.vy};
      if(r.reverseDive){
        window.diveProof={direction:r.player.direction,vy:r.player.vy,stock:r.extraLives};
        window.diveGame.scene.pause('EndlessScene');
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
    await expect.poll(()=>page.evaluate(()=>window.diveProof)).toEqual({direction:-1,vy:-720,stock:3});
    const fx=await page.evaluate(()=>{
      const s=window.diveGame.scene.getScene('EndlessScene'),f=s.skillJumpPresentation;
      return {tint:f.spin.color,settled:!!f.divePose};
    });
    expect(fx).toEqual({tint:0xffbc73,settled:true});
    await expect(page.getByRole('img',{name:'Reverse dive'})).toBeVisible();
    if(isMobile) await page.locator('.shell').screenshot({path:info.outputPath('reverse-dive.png'),scale:'css'});
  }finally{
    if(pointer)await pointer.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    else await page.keyboard.up('Space');
  }
});
