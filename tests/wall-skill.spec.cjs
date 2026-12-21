const {test,expect}=require('@playwright/test');

test('the secret wall skill has only a visual cue and launches on a fresh tap after 400m',async({page,isMobile},info)=>{
  await page.addInitScript(()=>{
    Object.defineProperty(window,'Phaser',{configurable:true,set(p){
      Object.defineProperty(window,'Phaser',{value:p,configurable:true,writable:true});
      const Game=p.Game;p.Game=class extends Game{constructor(...args){super(...args);window.wallHudGame=this;}};
    }});
  });
  await page.goto('/?mode=endless&seed=77');
  await expect(page.getByRole('button',{name:'Sound: On'})).toBeVisible();
  const result=await page.evaluate(()=>{
    const g=window.wallHudGame,s=g.scene.getScene('EndlessScene');
    g.scene.pause('EndlessScene');s.started=true;
    const seed=s.seed,h=s.heightPx;
    const arm=altitude=>{
      const r=s.run=new s.run.constructor(seed,h);
      r.highest=altitude;
      r.heightCamera=altitude-190;
      r.player={x:25,y:altitude-8,direction:-1,vy:-70,ticks:12,cut:true,landed:false};
      s.pendingJump=false;s.accumulator=0;
      s.update(s.time.now,17);
      return r;
    };
    const tooEarly=arm(3999).wallContact;
    const r=arm(4000);
    const contact=r.wallContact;
    const cue=s.children.list.filter(o=>o.name==='wall-recovery-spark').length;
    s.pendingJump=true;s.accumulator=0;s.update(s.time.now,17);
    return {tooEarly,contact,leap:r.wallJump,vy:r.player.vy,cue,
      sparks:s.children.list.filter(o=>o.name==='wall-recovery-spark').length,
      rescue:r.rescue,dialogs:[...document.querySelectorAll('dialog[open]')].length};
  });
  expect(result.tooEarly).toBeUndefined();
  expect(result.contact.side).toBe('left');
  expect(result.cue).toBeGreaterThan(0);
  expect(result.leap.side).toBe('left');
  expect(result.vy).toBeGreaterThan(1130);
  expect(result.sparks).toBeGreaterThan(result.cue);
  expect(result.rescue).toBeUndefined();
  expect(result.dialogs).toBe(0);
  if(isMobile) await page.locator('canvas').screenshot({path:info.outputPath('wall-skill-spark.png'),scale:'css'});
});


test('Falling wall jump has a gold cue and leaves life stock untouched',async({page,isMobile},info)=>{
  await page.addInitScript(()=>{
    Object.defineProperty(window,'Phaser',{configurable:true,set(p){
      Object.defineProperty(window,'Phaser',{value:p,configurable:true,writable:true});
      const Game=p.Game;p.Game=class extends Game{constructor(...args){super(...args);window.wallHudGame=this;}};
    }});
  });
  await page.goto('/?mode=endless&seed=77');
  await expect(page.getByRole('button',{name:'Sound: On'})).toBeVisible();
  const result=await page.evaluate(()=>{
    const g=window.wallHudGame,s=g.scene.getScene('EndlessScene');
    g.scene.pause('EndlessScene');s.started=true;
    const seed=s.seed,h=s.heightPx;
    const arm=altitude=>{
      const r=s.run=new s.run.constructor(seed,h);
      r.highest=altitude;
      r.heightCamera=altitude-190;
      r.player={x:25,y:altitude-8,direction:-1,vy:-70,ticks:12,cut:true,landed:false};
      s.pendingJump=false;s.accumulator=0;
      s.update(s.time.now,17);
      return r;
    };
    const tooEarly=arm(3999).wallContact;
    const r=arm(4000);
    const contact=r.wallContact;
    const cue=s.children.list.filter(o=>o.name==='wall-recovery-spark').length;
    s.pendingJump=true;s.accumulator=0;s.update(s.time.now,17);
    return {tooEarly,contact,leap:r.wallJump,vy:r.player.vy,cue,
      sparks:s.children.list.filter(o=>o.name==='wall-recovery-spark').length,
      rescue:r.rescue,stock:r.extraLives,dialogs:[...document.querySelectorAll('dialog[open]')].length};
  });
  expect(result.tooEarly).toBeUndefined();
  expect(result.contact.side).toBe('left');
  expect(result.cue).toBeGreaterThan(0);
  expect(result.leap.side).toBe('left');
  expect(result.leap.recovery).toBe(true);
  expect(result.stock).toBe(3);
  expect(result.vy).toBeGreaterThan(1130);
  expect(result.sparks).toBeGreaterThan(result.cue);
  expect(result.rescue).toBeUndefined();
  expect(result.dialogs).toBe(0);
  if(isMobile) await page.locator('canvas').screenshot({path:info.outputPath('wall-recovery-spark.png'),scale:'css'});
});

test('the same press prioritizes a wall jump and does not consume Double jump',async({page,isMobile},info)=>{
  await page.addInitScript(()=>{
    Object.defineProperty(window,'Phaser',{configurable:true,set(p){
      Object.defineProperty(window,'Phaser',{value:p,configurable:true,writable:true});
      const Game=p.Game;p.Game=class extends Game{constructor(...a){super(...a);window.priorityGame=this;}};
    }});
  });
  await page.goto('/?mode=endless&seed=77');
  await expect(page.getByRole('button',{name:'Sound: On'})).toBeVisible();
  const first=await page.evaluate(()=>{
    const g=window.priorityGame,s=g.scene.getScene('EndlessScene'),r=s.run;
    g.scene.pause('EndlessScene');s.started=true;
    r.extend=()=>{};r.platforms=[];r.specials=[];r.highest=20000;r.heightCamera=19800;
    r.player={x:375,y:20040,direction:1,vy:-130,ticks:12,cut:true,landed:false};
    s.pendingJump=true;s.accumulator=0;s.update(s.time.now,17);
    return {wall:r.wallJump?.side,air:Boolean(r.airJump),airReady:r.airJumpReady,vy:r.player.vy};
  });
  expect(first).toEqual({wall:'right',air:false,airReady:true,vy:1250});
  if(isMobile)await page.locator('.shell').screenshot({path:info.outputPath('independent-wall-charge.png'),scale:'css'});
  const second=await page.evaluate(()=>{
    const s=window.priorityGame.scene.getScene('EndlessScene'),r=s.run;
    r.player={...r.player,x:230,vy:720};
    const step=held=>{s.pendingJump=held;s.accumulator=0;s.update(s.time.now,17);};
    step(false);
    step(true);
    return {wall:Boolean(r.wallJump),air:Boolean(r.airJump),airReady:r.airJumpReady,vy:r.player.vy};
  });
  expect(second).toEqual({wall:false,air:true,airReady:false,vy:858});
});
