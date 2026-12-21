const {test,expect}=require('@playwright/test');

test('the secret wall skill has only a visual cue and launches on a fresh tap after 1600m',async({page,isMobile},info)=>{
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
    const tooEarly=arm(15999).wallContact;
    const r=arm(16000);
    const contact=r.wallContact;
    const cue=s.children.list.filter(o=>o.name==='wall-skill-spark').length;
    s.pendingJump=true;s.accumulator=0;s.update(s.time.now,17);
    return {tooEarly,contact,leap:r.wallJump,vy:r.player.vy,cue,
      sparks:s.children.list.filter(o=>o.name==='wall-skill-spark').length,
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


test('Saturn fall recovery has a gold cue and leaves life stock untouched',async({page,isMobile},info)=>{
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
      r.wallBoost.spend();
      r.heightCamera=altitude-190;
      r.player={x:25,y:altitude-8,direction:-1,vy:-70,ticks:12,cut:true,landed:false};
      s.pendingJump=false;s.accumulator=0;
      s.update(s.time.now,17);
      return r;
    };
    const tooEarly=arm(31999).wallContact;
    const r=arm(32000);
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
