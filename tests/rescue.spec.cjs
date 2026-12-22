const {test,expect}=require('@playwright/test');

test('gift milestone, star flight, live landing choice and final game over',async({page,isMobile},info)=>{
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
    Object.defineProperty(window,'Phaser',{configurable:true,set(p){
      Object.defineProperty(window,'Phaser',{value:p,writable:true,configurable:true});
      const Game=p.Game;
      p.Game=class extends Game{constructor(...args){super(...args);window.rescueGame=this;}};
    }});
  });
  await page.goto('/?mode=endless&seed=77');
  await expect(page.getByRole('button',{name:'Sound: On'})).toBeVisible();
  const canvas=page.locator('canvas');
  const scene=()=>page.evaluate(()=>{
    const s=window.rescueGame.scene.getScene('EndlessScene');
    const {run}=s;
    const support=run.platforms.find(p=>p.y===run.player.y && run.player.x>p.x-15 && run.player.x<p.x+p.width+15);
    return {text:s.nextLifeText.text,count:s.lifeHats.filter(h=>h.visible&&h.alpha===1).length,stock:run.extraLives,overflow:s.lifeCount.visible?s.lifeCount.text:null,gifts:run.gifts,bgm:s.soundBgm.isPlaying,
      flight:run.rescueFlight??null,over:run.over,landing:window.rescueLanding,f:run.frames,hint:s.rescueHint.visible?s.rescueHint.text:'',lastSupport:support?.id,
      awardStars:s.children.list.filter(o=>o.name==='life-award-star').length, sparks:s.children.list.filter(o=>o.name==='rescue-star').length, spentAt:window.spentAt, burstAt:window.burstAt, y:s.santa.y, height:s.heightPx};
  });
  await page.evaluate(()=>{
    const s=window.rescueGame.scene.getScene('EndlessScene');
    const r=s.run;
    r.gifts=9;r.lifeThreshold=10;r.stock=3;
    r.giftItems=[{id:9821,x:r.player.x,y:r.player.y+28}];
    const spend=s.lifeAward.spend.bind(s.lifeAward),burst=s.burstRescue.bind(s);
    s.lifeAward.spend=(...a)=>{window.spentAt=s.time.now;return spend(...a);};
    s.burstRescue=(...a)=>{window.burstAt=s.time.now;return burst(...a);};
    const tick=r.tick.bind(r);
    window.rescueCameraTrace=[];
    r.tick=held=>{
      const flying=Boolean(r.rescueFlight);
      tick(held);
      if(flying||r.rescue)window.rescueCameraTrace.push({camera:r.heightCamera,phase:r.rescueFlight?.phase??'landed',
        feet:s.screenY(r.player.y),view:s.heightPx});
      if (r.rescueLanding) {
        window.rescueLanding={...r.rescueLanding,bgm:s.soundBgm.isPlaying,stock:r.extraLives,over:r.over};
        // Freeze each observed landing while the browser checks the HUD.
        window.rescueGame.scene.pause('EndlessScene');
      }
    };
    s.paint();
  });
  expect(await scene()).toMatchObject({text:'9 / 10',gifts:9,count:3,stock:3});
  await (isMobile?canvas.tap({position:{x:130,y:350}}):page.keyboard.press('Space'));
  await expect.poll(scene).toMatchObject({text:'10 / 20',gifts:10,stock:4,overflow:'+4',bgm:true});
  await expect.poll(async()=>(await scene()).awardStars).toBeGreaterThan(1);
  const fall=(first)=>page.evaluate(first=>{
    const s=window.rescueGame.scene.getScene('EndlessScene');
    const r=s.run;
    if(first){
      const verified=r.platforms[Math.min(4,r.platforms.length-1)];
      r.highest=verified.y;
      r.heightCamera=Math.max(0,verified.y-s.heightPx*.36);
    }
    r.player={...r.player,y:r.heightCamera-s.heightPx,vy:-7,landed:false,cut:true};
  },first);
  await fall(true);
  await expect.poll(scene,{intervals:[20,40,80]}).toMatchObject({flight:{phase:'rise'},count:3,gifts:10,bgm:true});
  await expect.poll(async()=>(await scene()).sparks).toBeGreaterThan(3);
  const sequence=await scene();
  expect(sequence.burstAt-sequence.spentAt).toBeGreaterThanOrEqual(90);
  await page.locator('.shell').screenshot({path:info.outputPath('star-rescue-rise.png'),scale:'css'});
  await expect.poll(async()=>((await scene()).y/(await scene()).height),{intervals:[25,35,60]}).toBeLessThan(.26);
  await expect.poll(scene,{intervals:[25,45,70]}).toMatchObject({flight:{phase:'descent'}});
  const initial=(await scene()).flight;
  const alternate=isMobile;
  let expected=initial.targetId;
  if(alternate){
    expect(initial.alternateId).toBeGreaterThanOrEqual(0);
    await canvas.tap({position:{x:130,y:350}});
    expected=initial.alternateId;
  }
  await expect.poll(scene).toMatchObject({landing:{platformId:expected},hint:'Safe landing',gifts:10,count:3,bgm:true});
  await expect(page.getByRole('heading',{name:'Run over'})).toBeHidden();
  const cameraTrace=await page.evaluate(()=>window.rescueCameraTrace);
  expect(cameraTrace).toHaveLength(85);
  const first=cameraTrace[0],landedFrame=cameraTrace.at(-1);
  expect(cameraTrace[5].camera).toBeGreaterThan(first.camera);
  expect(landedFrame.camera).toBeGreaterThan(first.camera);
  expect(landedFrame.phase).toBe('landed');
  expect(landedFrame.feet).toBeGreaterThanOrEqual(0);
  expect(landedFrame.feet).toBeLessThan(landedFrame.view);
  expect(cameraTrace.every(({camera},i)=>i===0||camera>=cameraTrace[i-1].camera)).toBe(true);
  expect(cameraTrace.filter(({phase})=>phase==='descent').every(({camera})=>camera===landedFrame.camera)).toBe(true);
  const landed=await scene();
  await page.evaluate(()=>window.rescueGame.scene.resume('EndlessScene'));
  await expect.poll(async()=>(await scene()).f).toBeGreaterThan(landed.landing.frame+2);
  for(const stock of [2,1]){
    await fall(false);
    await page.evaluate(()=>window.rescueGame.scene.resume('EndlessScene'));
    await expect.poll(scene).toMatchObject({landing:{stock,bgm:true,over:false},count:stock});
  }
  await fall(false);
  await page.evaluate(()=>window.rescueGame.scene.resume('EndlessScene'));
  await expect(page.getByRole('heading',{name:'Run over'})).toBeVisible();
  await expect.poll(scene).toMatchObject({gifts:10,stock:0,count:0,bgm:false,flight:null,over:true});
  if(isMobile)await page.locator(".shell").screenshot({path:info.outputPath("SantaJump-마지막-모자.png"),scale:"css"});
  expect(errors).toEqual([]);
});
