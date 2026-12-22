const {test,expect}=require('@playwright/test');

test('fall rescue follows the jump monotonically and holds the settled landing frame',async({page,isMobile},info)=>{
  await page.addInitScript(()=>{
    Object.defineProperty(window,'Phaser',{configurable:true,set(p){
      Object.defineProperty(window,'Phaser',{value:p,configurable:true,writable:true});
      const Game=p.Game;p.Game=class extends Game{constructor(...args){super(...args);window.viewportRescueGame=this;}};
    }});
  });
  await page.goto('/?mode=endless&seed=77');
  await expect(page.getByRole('button',{name:'Sound: On'})).toBeVisible();
  const proof=await page.evaluate(()=>{
    const g=window.viewportRescueGame,s=g.scene.getScene('EndlessScene'),r=s.run;
    g.scene.pause('EndlessScene');s.started=true;
    for(let id=1;id<=15;id++){
      const hint=r.anchors.get(id);
      for(let t=0;t<115&&r.floor<id;t++)r.tick(t<hint.releaseAfter);
    }
    const max=r.heightCamera;
    r.heightCamera=Math.max(0,max-s.heightPx*.42);
    const before=r.heightCamera,heightBefore=r.highest,stockBefore=r.extraLives;
    s.paint();
    r.player={...r.player,y:before-s.heightPx,vy:-330,landed:false,cut:true};
    s.accumulator=0;s.update(s.time.now,17);
    const id=r.rescueFlight?.targetId, alt=r.rescueFlight?.alternateId;
    const platform=r.platforms.find(p=>p.id===id);
    function sy(n){
      const p=r.platforms.find(p=>p.id===n);
      return p?s.screenY(p.y):null;
    }
    const after=r.heightCamera;
    let early=after,earlyY=s.santa.y;
    for(let i=0;i<22;i++){
      s.accumulator=0;s.update(s.time.now,17);
      if(i===4){early=r.heightCamera;earlyY=s.santa.y;}
    }
    return {before,after,early,earlyY,during:r.heightCamera,main:sy(id),alt:sy(alt),height:s.heightPx,
      max,chosen:platform?.id,spent:r.extraLives===stockBefore-1,previousHighest:heightBefore,highest:r.highest};
  });
  expect(proof.max).toBeGreaterThan(proof.before);
  expect(proof.after).toBe(proof.before);
  expect(proof.early-proof.before).toBeGreaterThan(proof.height*.005);
  expect(proof.earlyY).toBeGreaterThan(proof.height*.5);
  expect(proof.during).toBeGreaterThan(proof.before);
  expect(proof.during-proof.before).toBeLessThan(proof.height*.17);
  expect(proof.chosen).toBeGreaterThan(0);
  expect(proof.main).toBeGreaterThanOrEqual(0);
  expect(proof.main).toBeLessThan(proof.height);
  if(proof.alt!==null)expect(proof.alt).toBeLessThan(proof.height);
  expect(proof.spent).toBe(true);
  expect(proof.highest).toBe(proof.previousHighest);
  if(isMobile)await page.locator('canvas').screenshot({path:info.outputPath('current-screen-star-rescue.png'),scale:'css'});
  const landing=await page.evaluate(()=>{
    const s=window.viewportRescueGame.scene.getScene('EndlessScene'),r=s.run;
    let last=r.heightCamera,jolt=0,backward=false,settled;
    for(let i=0;r.rescueFlight&&i<100;i++){
      s.accumulator=0;s.update(s.time.now,17);
      backward ||= r.heightCamera<last-.000001;
      if(r.rescueFlight?.phase==='descent'&&settled===undefined)settled=r.heightCamera;
      jolt=Math.max(jolt,Math.abs(r.heightCamera-last));last=r.heightCamera;
    }
    return {camera:r.heightCamera,target:r.rescueLanding?.platformId,jolt,backward,settled};
  });
  expect(landing.camera).toBeGreaterThan(proof.before);
  expect(landing.camera).toBe(landing.settled);
  expect(landing.backward).toBe(false);
  expect(landing.target).toBe(proof.chosen);
  expect(landing.jolt).toBeLessThan(proof.height*.052);
});

test('when only melting pads are visible, star rescue smoothly pans to the next sound footing',async({page,isMobile},info)=>{
  await page.addInitScript(()=>{
    Object.defineProperty(window,'Phaser',{configurable:true,set(p){
      Object.defineProperty(window,'Phaser',{value:p,configurable:true,writable:true});
      const Game=p.Game;p.Game=class extends Game{constructor(...args){super(...args);window.viewportRescueGame=this;}};
    }});
  });
  await page.goto('/?mode=endless&seed=77');
  await expect(page.getByRole('button',{name:'Sound: On'})).toBeVisible();
  const proof=await page.evaluate(()=>{
    const g=window.viewportRescueGame,s=g.scene.getScene('EndlessScene'),r=s.run,v=s.heightPx;
    g.scene.pause('EndlessScene');s.started=true;r.extend=()=>{};
    const start=3400,top=start+v*.8;
    const p={id:35,x:50,y:top-v*.55,width:100,melt:1};
    const gone={id:36,x:40,y:top-v*.2,width:115,melt:3};
    const above={id:37,x:145,y:top+20,width:105};const following={id:38,x:237,y:top+120,width:85};
    const farther={id:39,x:204,y:top+230,width:102};
    r.highest=top+25;r.heightCamera=start;
    r.platforms=[p,gone,above,following,farther];r.specials=[];r.giftItems=[];r.anchors.clear();
    for(const f of r.platforms)r.anchors.set(f.id,{platform:f,pose:{...r.player,x:f.x+44,y:f.y,landed:true,ticks:0,vy:0}});
    r.player={...r.player,y:start-v,x:101,vy:-330,landed:false,cut:true};
    s.accumulator=0;s.update(s.time.now,17);
    const afterEvent=r.heightCamera,selected=r.rescue?.platformId;
    let prior=afterEvent,biggest=0;
    for(let frame=0;frame<37;frame++){
      s.accumulator=0;s.update(s.time.now,17);
      biggest=Math.max(biggest,r.heightCamera-prior);prior=r.heightCamera;
    }
    return {before:start,afterEvent,selected,afterPan:r.heightCamera,screen:s.screenY(above.y),view:v,
      jumpVisible:s.santa.y>=0&&s.santa.y<v,maxStep:biggest,fragileUnused:p.meltBreakAt===undefined};
  });
  expect(proof.afterEvent).toBe(proof.before);
  expect(proof.selected).toBe(37);
  expect(proof.afterPan).toBeGreaterThan(proof.before);
  expect(proof.screen).toBeGreaterThan(0);
  expect(proof.screen).toBeLessThan(proof.view);
  expect(proof.maxStep).toBeLessThan(proof.view*.055);
  expect(proof.jumpVisible).toBe(true);
  expect(proof.fragileUnused).toBe(true);
  if(isMobile)await page.locator('canvas').screenshot({path:info.outputPath('rise-to-stable-rescue.png'),scale:'css'});
});
