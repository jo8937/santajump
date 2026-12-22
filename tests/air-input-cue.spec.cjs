const {test,expect}=require('@playwright/test');

test('Santa shows a local charge, acknowledges the first kick tap, and fills the separate hold bar',async({page,isMobile},info)=>{
  await page.addInitScript(()=>{
    Object.defineProperty(window,'Phaser',{configurable:true,set(p){
      Object.defineProperty(window,'Phaser',{value:p,configurable:true,writable:true});
      const Game=p.Game;p.Game=class extends Game{constructor(...a){super(...a);window.cueGame=this;}};
    }});
  });
  await page.goto('/?mode=endless&seed=77');
  await expect(page.getByRole('button',{name:'Sound: On'})).toBeVisible();
  await page.evaluate(()=>{
    const g=window.cueGame,s=g.scene.getScene('EndlessScene'),r=s.run;
    g.scene.pause('EndlessScene');
    r.extend=()=>{};r.highest=36000;r.heightCamera=35760;r.platforms=[];r.specials=[];r.giftItems=[];
    r.player={x:194,y:36025,direction:1,vy:-130,ticks:20,cut:true,landed:false};
    s.paint();
  });
  const state=()=>page.evaluate(()=>{
    const s=window.cueGame.scene.getScene('EndlessScene'),{charge,firstTap,hold}=s.airInputCue;
    return {charge:charge.visible,firstTap:firstTap.visible,hold:hold.visible,progress:s.run.airInputFeedback?.diveProgress,
      atSanta:charge.x===s.santa.x&&charge.y===s.santa.y&&charge.frame.name===s.santa.frame.name&&charge.angle===s.santa.angle};
  });
  expect(await state()).toEqual({charge:true,firstTap:false,hold:false,progress:0,atSanta:true});
  const shot=(name)=>isMobile?page.locator('.shell').screenshot({path:info.outputPath(name),scale:'css'}):undefined;
  await shot('double-jump-pompom.png');
  const step=(pattern)=>page.evaluate(pattern=>{
    const s=window.cueGame.scene.getScene('EndlessScene');for(const held of pattern)s.run.tick(held);s.paint();
  },pattern);
  await step([true]);
  expect(await state()).toMatchObject({charge:false,firstTap:false,hold:false});
  await page.evaluate(()=>{
    const s=window.cueGame.scene.getScene('EndlessScene');
    s.run.player={...s.run.player,y:36040,vy:-130};s.run.tick(false);
  });
  await step([true,false]);
  expect(await state()).toMatchObject({charge:false,firstTap:true,hold:false});
  await shot('last-kick-first-tap-near-santa.png');
  await step([true]);
  expect(await state()).toMatchObject({charge:false,firstTap:false,hold:false});
  await page.evaluate(()=>{
    const s=window.cueGame.scene.getScene('EndlessScene');
    s.run.player={...s.run.player,y:36080,vy:-140};
  });
  await step([true,true,true,true,true,true]);
  expect(await state()).toMatchObject({charge:false,firstTap:false,hold:false,progress:0});
  // The launch press cannot trigger Air Turn across the apex. The next
  // fresh tap is the one descent direction correction, then a new hold brakes.
  await step([false,true,false]);
  await step([true,true,true,true,true,true]);
  expect(await state()).toMatchObject({charge:false,firstTap:false,hold:true,progress:.5});
  await shot('diveback-hold-near-santa.png');
  await step([false]);
  expect(await state()).toMatchObject({charge:false,firstTap:false,hold:false,progress:0});
  await page.evaluate(()=>{
    const s=window.cueGame.scene.getScene('EndlessScene'),r=s.run,y=r.player.y-2;
    r.platforms=[{id:72,x:12,width:376,y}];r.player={...r.player,vy:-250};
    r.tick(false);s.paint();
  });
  expect(await state()).toMatchObject({charge:false,firstTap:false,hold:false});
  await step([true]);
  expect(await state()).toMatchObject({charge:true,firstTap:false,hold:false});
});

test('the charge colors only the original hat pompom, and tracks every animation frame and roll',async({page,isMobile},info)=>{
  await page.addInitScript(()=>Object.defineProperty(window,'Phaser',{configurable:true,set(p){
    Object.defineProperty(window,'Phaser',{value:p,configurable:true,writable:true});
    const Game=p.Game;p.Game=class extends Game{constructor(...a){super(...a);window.cueGame=this;}};
  }}));
  await page.goto('/?mode=endless&seed=77');
  await expect(page.getByRole('button',{name:'Sound: On'})).toBeVisible();
  const result=await page.evaluate(()=>{
    const game=window.cueGame,s=game.scene.getScene('EndlessScene');game.scene.pause('EndlessScene');
    const texture=s.textures.get('santa-pompom-charge'),pixels=texture.context.getImageData(0,0,720,97).data;
    const counts=Array(9).fill(0);let outside=0;
    for(let y=0;y<97;y++)for(let x=0;x<720;x++){
      if(!pixels[(y*720+x)*4+3])continue;
      const f=Math.floor(x/80),u=x%80;counts[f]++;
      if(f===4||y<12||y>32||(f<4?u<61:u>18))outside++;
    }
    const frameSync=[];
    s.santa.anims.stop();
    for(const f of [0,1,2,3,5,6,7,8]){
      s.santa.setFrame(f).setPosition(180,230).setScale(.6).setOrigin(.5,.5).setAngle(f*22);
      s.airInputCue.paint(s.santa,250,{airborneReady:true,firstTap:false,diveProgress:0});
      const c=s.airInputCue.charge;
      frameSync.push(c.visible&&c.frame.name===s.santa.frame.name&&c.angle===s.santa.angle&&c.x===s.santa.x&&c.y===s.santa.y&&c.originY===s.santa.originY);
    }
    return {counts,outside,frameSync};
  });
  expect(result.outside).toBe(0);
  expect(result.counts[4]).toBe(0);
  for(const f of [0,1,2,3,5,6,7,8])expect(result.counts[f]).toBeGreaterThan(60);
  expect(result.frameSync.every(Boolean)).toBe(true);
});
