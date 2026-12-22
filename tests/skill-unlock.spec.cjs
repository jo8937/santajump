const {test,expect}=require('@playwright/test');

async function boot(page){
  await page.addInitScript(()=>{
    Object.defineProperty(window,'Phaser',{configurable:true,set(p){
      Object.defineProperty(window,'Phaser',{value:p,configurable:true,writable:true});
      const Game=p.Game;p.Game=class extends Game{constructor(...a){super(...a);window.skillFxGame=this;}};
    }});
  });
  await page.goto('/?mode=endless&seed=77');
  await expect(page.getByRole('button',{name:'Sound: On'})).toBeVisible();
  await page.evaluate(()=>{
    const g=window.skillFxGame,s=g.scene.getScene('EndlessScene');
    g.scene.pause('EndlessScene');s.started=true;
    window.unlockCalls=[];
    const play=s.soundUnlock.play.bind(s.soundUnlock);
    s.soundUnlock.play=(options)=>{window.unlockCalls.push(options.volume);return play(options);};
    window.crossSkill=(meters)=>{
      const r=s.run;
      r.extend=()=>{};r.platforms=[];r.specials=[];r.giftItems=[];r.giftFever.finish();
      const goal=meters*10;
      r.highest=goal-1;r.heightCamera=goal-160;
      r.player={...r.player,x:202,y:goal-1,vy:260,landed:false,cut:true};
      s.paint();
      s.accumulator=0;s.update(s.time.now,17);
      s.time.now+=76;s.paint();
      return {peak:r.skillPeak,commands:s.skillUnlock.gfx.commandBuffer.length,
        keys:[...document.querySelectorAll('.skill-unlocking')].map(e=>e.dataset.skill),
        visible:[...document.querySelectorAll('#unlocked-skills [data-skill]:not([hidden])')].map(e=>e.dataset.skill),
        calls:[...window.unlockCalls],cached:s.cache.audio.exists('skill-unlock')};
    };
  });
}
test('a newly unlocked skill gathers light around Santa and highlights just its badge once',async({page,isMobile},info)=>{
  await boot(page);
  const first=await page.evaluate(()=>window.crossSkill(2000));
  expect(first.peak).toBeGreaterThanOrEqual(20000);
  expect(first.commands).toBeGreaterThan(30);
  expect(first.visible).toEqual(['wall','air','dive']);
  expect(first.keys).toEqual(['dive']);
  expect(first.calls).toEqual([.66]);
  expect(first.cached).toBe(true);
  await expect(page.getByRole('img',{name:'Air Turn'})).toHaveCSS('animation-name','skill-unlock-badge');
  if(isMobile){
    await page.locator('.skill-unlocking').evaluate(icon=>icon.getAnimations().forEach(a=>{a.pause();a.currentTime=65;}));
    await page.locator('.shell').screenshot({path:info.outputPath('skill-unlock-focus.png'),scale:'css'});
  }
  const carry=await page.evaluate(()=>{
    const s=window.skillFxGame.scene.getScene('EndlessScene');
    for(let i=0;i<5;i++){s.accumulator=0;s.update(s.time.now,17);}
    const initialCalls=window.unlockCalls.length;
    s.run.heightCamera=99730;
    s.run.player={...s.run.player,x:190,y:100002,vy:-210,landed:false,cut:true};
    s.run.tick(false);
    const next=s.run.nextSky();
    s.resetRun(next.mapSeed,next);
    s.started=true;s.accumulator=0;s.update(s.time.now,17);
    return {initialCalls,total:window.unlockCalls.length,keys:document.querySelectorAll('.skill-unlocking').length,
      visible:document.querySelectorAll('#unlocked-skills [data-skill]:not([hidden])').length};
  });
  expect(carry).toEqual({initialCalls:1,total:1,keys:0,visible:4});
});

test('skill discovery honors quiet, mute and reduced motion',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await boot(page);
  await page.getByRole('button',{name:'Sound: On'}).click();
  const quiet=await page.evaluate(()=>window.crossSkill(500));
  expect(quiet.calls).toEqual([.07]);
  expect(quiet.keys).toEqual(['wall']);
  expect(quiet.commands).toBeGreaterThan(0);
  expect(quiet.commands).toBeLessThan(25);
  await expect(page.getByRole('img',{name:'Wall Jump'})).toHaveCSS('animation-name','none');
  await page.getByRole('button',{name:'Sound: Quiet'}).click();
  const muted=await page.evaluate(()=>window.crossSkill(1000));
  expect(muted.calls).toEqual([.07]);
  expect(muted.keys).toContain('air');
  expect(muted.commands).toBeGreaterThan(0);
});

test('each new skill has a short non-modal comic name popup, then clears',async({page,isMobile},info)=>{
  await boot(page);
  const skills=[[500,'WALL JUMP','#8ee8ff'],[1000,'DOUBLE JUMP','#e4ccff'],[2000,'AIR TURN','#ffbc73'],[3000,'SKY STEP','#b2fff0']];
  for(const [m,name,color] of skills){
    const popup=await page.evaluate(([m,name])=>{
      window.crossSkill(m);
      const s=window.skillFxGame.scene.getScene('EndlessScene'),p=s.skillPopup;
      s.time.now+=160;s.paint();
      const start=s.run.frames;
      s.accumulator=0;s.update(s.time.now,17);
      return {visible:p.card.visible,name:p.title.text,caption:p.eyebrow.text,color:p.title.style.color,
        x:p.card.x,y:p.card.y,scale:p.card.scaleX,alpha:p.card.alpha,angle:p.card.angle,
        noninteractive:!p.card.input,advanced:s.run.frames>start};
    },[m,name]);
    expect(popup).toMatchObject({visible:true,name,caption:'SKILL UNLOCKED!',color,alpha:1,noninteractive:true,advanced:true});
    expect(popup.x).toBeGreaterThan(180);
    expect(popup.y).toBeGreaterThanOrEqual(175);
    expect(popup.angle).toBe(-5);
    if(isMobile)await page.locator('.shell').screenshot({path:info.outputPath(name.toLowerCase().replaceAll(' ','-')+'.png'),scale:'css'});
    const expired=await page.evaluate(()=>{
      const s=window.skillFxGame.scene.getScene('EndlessScene');
      s.time.now+=1300;s.paint();
      return s.skillPopup.card.visible;
    });
    expect(expired).toBe(false);
  }
  expect(await page.evaluate(()=>window.unlockCalls.length)).toBe(4);
  await page.evaluate(()=>{
    const s=window.skillFxGame.scene.getScene('EndlessScene');
    s.resetRun(s.seed);
  });
  expect(await page.evaluate(()=>window.skillFxGame.scene.getScene('EndlessScene').skillPopup.card.visible)).toBe(false);
});

test('reduced motion popup is readable but does not slide or zoom',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await boot(page);
  const result=await page.evaluate(()=>{
    window.crossSkill(500);
    const s=window.skillFxGame.scene.getScene('EndlessScene'),p=s.skillPopup;
    const a=[p.card.x,p.card.y,p.card.scaleX,p.card.angle];
    s.time.now+=220;s.paint();
    const b=[p.card.x,p.card.y,p.card.scaleX,p.card.angle];
    return {a,b,visible:p.card.visible,title:p.title.text,alpha:p.card.alpha};
  });
  expect(result.a).toEqual(result.b);
  expect(result.a.slice(2)).toEqual([1,0]);
  expect(result).toMatchObject({visible:true,title:'WALL JUMP',alpha:1});
});

test('the first arcade callout fits over a real seeded ascent with platforms intact',async({page,isMobile},info)=>{
  await boot(page);
  const proof=await page.evaluate(()=>{
    const s=window.skillFxGame.scene.getScene('EndlessScene'),r=s.run;
    for(let id=1;id<70&&r.highest<5000;id++){
      const next=r.anchors.get(id);
      if(!next)throw Error('missing seeded anchor');
      for(let tick=0;tick<140&&r.floor<id&&r.highest<5000;tick++){
        const prior=r.skillPeak;
        r.tick(tick<next.releaseAfter);
        s.showNewSkills(prior);
      }
    }
    s.time.now+=210;s.paint();
    const p=s.skillPopup;
    return {height:r.highest,active:p.card.visible,title:p.title.text,
      platforms:s.platforms.filter(x=>x.visible).length,over:r.over,landings:r.floor};
  });
  expect(proof.height).toBeGreaterThanOrEqual(5000);
  expect(proof).toMatchObject({active:true,title:'WALL JUMP',over:false});
  expect(proof.platforms).toBeGreaterThan(2);
  expect(proof.landings).toBeGreaterThan(5);
  if(isMobile)await page.locator('.shell').screenshot({path:info.outputPath('wall-jump-real-ascent.png'),scale:'css'});
});

test('the next skill hurdle tracks world height, flashes once when crossed, and never collides',async({page,isMobile},info)=>{
  await boot(page);
  const sightings=await page.evaluate(()=>{
    const s=window.skillFxGame.scene.getScene('EndlessScene'),r=s.run,h=s.skillHurdle;
    const result=[];
    for(const meters of [500,1000,2000,3000]){
      const goal=meters*10;
      r.highest=goal-50;r.heightCamera=goal-200;r.player={...r.player,y:goal-50,vy:0,landed:false};
      const initial=r.platforms.length+r.specials.length;
      s.paint();
      const before={label:h.label.text,visible:h.label.visible,y:h.label.y,depth:h.gfx.depth,commands:h.gfx.commandBuffer.length};
      r.heightCamera+=30;s.paint();
      const moved=h.label.y-before.y;
      const prior=r.platforms.length+r.specials.length;
      window.crossSkill(meters);
      const after={label:h.label.visible,commands:h.gfx.commandBuffer.length,flash:h.flash?.altitude};
      s.time.now+=510;s.paint();
      result.push({before,moved,after,expired:h.gfx.commandBuffer.length===0,unchanged:initial===prior});
    }
    return result;
  });
  for(const [i,meters] of [500,1000,2000,3000].entries()){
    const x=sightings[i];
    expect(x.before).toMatchObject({label:meters+' m',visible:true,depth:-.35});
    expect(x.before.commands).toBeGreaterThan(10);
    expect(x.moved).toBe(30);
    expect(x.unchanged).toBe(true);
    expect(x.after).toMatchObject({label:false,flash:meters*10});
    expect(x.after.commands).toBeGreaterThan(10);
    expect(x.expired).toBe(true);
  }
  const check=await page.evaluate(()=>{
    const s=window.skillFxGame.scene.getScene('EndlessScene');
    s.resetRun(s.seed);
    const r=s.run;
    // Replay actual seeded safe jumps until the first hurdle enters view.
    for(let id=1;id<80&&r.highest<4900;id++){
      const next=r.anchors.get(id);
      for(let tick=0;tick<140&&r.floor<id&&r.highest<4900;tick++)r.tick(tick<next.releaseAfter);
    }
    s.paint();
    return {shown:s.skillHurdle.label.visible,label:s.skillHurdle.label.text,over:r.over,platforms:r.platforms.length};
  });
  expect(check).toMatchObject({shown:true,label:'500 m',over:false});
  expect(check.platforms).toBeGreaterThan(0);
  if(isMobile)await page.locator('.shell').screenshot({path:info.outputPath('skill-hurdle.png'),scale:'css'});
  await page.goto('/?mode=endless&practice=1&seed=77');
  await expect(page.locator('#unlocked-skills [data-skill]:visible')).toHaveCount(4);
  expect(await page.evaluate(()=>window.skillFxGame.scene.getScene('EndlessScene').skillHurdle.gfx.commandBuffer.length)).toBe(0);
});
