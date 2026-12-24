const {test,expect}=require('@playwright/test');

test('late walker telegraphs, physically drops in, and contact triggers Classic-style damage',async({page,isMobile},info)=>{
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
    Object.defineProperty(window,'Phaser',{configurable:true,set(p){
      Object.defineProperty(window,'Phaser',{value:p,configurable:true,writable:true});
      const Game=p.Game;p.Game=class extends Game{constructor(...args){super(...args);window.walkerGame=this;}};
    }});
  });
  await page.goto('/?mode=endless&seed=77');
  await expect(page.getByRole('button',{name:'Sound: On'})).toBeVisible();
  const animation=await page.evaluate(()=>{
    const g=window.walkerGame,s=g.scene.getScene('EndlessScene'),r=s.run;
    g.scene.pause('EndlessScene');
    r.highest=36080;r.heightCamera=35800;
    r.player={...r.player,x:106,y:36058};
    r.platforms=[{id:6001,x:61,y:36058,width:102}];
    r.specials=[{id:-6002,x:230,y:36100,width:100,kind:'walker-ledge'}];
    const top=r.heightCamera+s.heightPx*.8;
    const input={highest:r.highest,top,bottom:top-s.heightPx,ledges:r.specials,path:[{x:90,y:36040}]};
    const walker=r.outerWalker;
    walker.tick(input);s.paint();
    const cueIsNotBody=!s.outerWalkerBody.visible&&walker.state.phase==='arrival';
    const beginsAbove=s.screenY(walker.state.y)<0;
    let warning=0;
    for(;warning<130&&walker.state?.phase==='arrival';warning++)walker.tick(input);
    let maxStep=0;
    for(let i=0;i<150&&walker.state.materializing!==undefined;i++){
      const prev=walker.state.y;walker.tick(input);maxStep=Math.max(maxStep,prev-walker.state.y);
    }
    s.paint();
    return {cueIsNotBody,beginsAbove,warning,maxStep,key:s.outerWalkerBody.texture.key,drop:walker.state.phase==='drop',
      frame:Number(s.outerWalkerBody.frame.name),visible:s.outerWalkerBody.visible};
  });
  expect(animation).toMatchObject({cueIsNotBody:true,beginsAbove:true,warning:72,key:'outer-walker',drop:true,frame:3,visible:true});
  expect(animation.maxStep).toBeLessThanOrEqual(2.001);
  if(isMobile) await page.locator('canvas').screenshot({path:info.outputPath('outer-walker-uranus.png'),scale:'css'});
  const walk=await page.evaluate(()=>{
    const s=window.walkerGame.scene.getScene('EndlessScene'),r=s.run,walker=r.outerWalker;
    const top=r.heightCamera+s.heightPx*.8;
    const input={highest:r.highest,top,bottom:top-s.heightPx,ledges:r.specials,path:[{x:90,y:36040}]};
    for(let i=0;i<660&&walker.state?.phase==='drop';i++)walker.tick(input);
    const frames=[],x=walker.state?.x;
    for(let i=0;i<21&&walker.state?.phase==='walking';i++){
      s.paint();frames.push(Number(s.outerWalkerBody.frame.name));walker.tick(input);
    }
    s.paint();
    return {frames:[...new Set(frames)],moved:walker.state?.x!==x,
      phase:walker.state?.phase,visible:s.outerWalkerBody.visible,
      size:[s.outerWalkerBody.displayWidth,s.outerWalkerBody.displayHeight]};
  });
  expect(walk).toEqual({frames:[0,1,2],moved:true,phase:'walking',visible:true,size:[54,54]});
  if(isMobile) await page.locator('canvas').screenshot({path:info.outputPath('outer-walker-walking.png'),scale:'css'});
  const hit=await page.evaluate(()=>{
    const s=window.walkerGame.scene.getScene('EndlessScene');
    // Start a new ordinary run state so the impact has real canonical anchors.
    const r=s.run=new s.run.constructor(s.seed,s.heightPx);
    r.specials=[{id:-6300,x:120,y:95,width:140,kind:'walker-ledge'}];
    r.player={x:199,y:95,vy:0,direction:1,ticks:0,cut:false,landed:true};
    r.outerWalker.state={phase:'falling',x:200,y:98,direction:1,platformId:-6300,phaseFrame:4,frame:56};
    s.paint();const fallFrame=Number(s.outerWalkerBody.frame.name);
    s.started=true;s.accumulator=0;s.update(s.time.now,17);
    const at=r.spikeStun;
    const deathFrame=Number(s.santa.frame.name);
    for(let i=0;i<14&&r.spikeStun;i++){s.accumulator=0;s.update(s.time.now,17);}
    return {fallFrame,deathFrame,stun:at,rescue:r.rescue,stock:r.extraLives};
  });
  expect(hit.fallFrame).toBe(3);
  expect(hit.deathFrame).toBe(4);
  expect(hit.stun.cause).toBe('walker');
  expect(hit.rescue).toMatchObject({cause:'walker',x:hit.stun.x,y:hit.stun.y,remainingLives:1});
  expect(hit.stock).toBe(1);
  expect(errors).toEqual([]);
});


test('Core warning and falling sprite remain visible even without a side shelf',async({page})=>{
  await page.addInitScript(()=>{
    Object.defineProperty(window,'Phaser',{configurable:true,set(p){
      Object.defineProperty(window,'Phaser',{value:p,configurable:true,writable:true});
      const Game=p.Game;p.Game=class extends Game{constructor(...args){super(...args);window.walkerGame=this;}};
    }});
  });
  await page.goto('/?mode=endless&seed=77');
  await expect(page.getByRole('button',{name:'Sound: On'})).toBeVisible();
  const observed=await page.evaluate(()=>{
    const g=window.walkerGame,s=g.scene.getScene('EndlessScene'),r=s.run;
    g.scene.pause('EndlessScene');
    r.highest=56400;r.heightCamera=56000;
    const walker=r.outerWalker,top=r.heightCamera+s.heightPx*.8;
    const input={highest:r.highest,top,bottom:top-s.heightPx,ledges:[],path:[{x:200,y:56400}]};
    walker.tick(input);
    s.paint();
    const visibleOnCue=s.outerWalkerBody.visible;
    for(let i=0;i<72;i++)walker.tick(input);
    const startedAbove=s.screenY(walker.state.y)<0;
    for(let i=0;i<150&&walker.state.materializing!==undefined;i++)walker.tick(input);
    s.paint();
    return {visibleOnCue,startedAbove,phase:walker.state.phase,texture:s.outerWalkerBody.texture.key,
      frame:Number(s.outerWalkerBody.frame.name),visible:s.outerWalkerBody.visible};
  });
  expect(observed).toEqual({visibleOnCue:false,startedAbove:true,phase:'drop',texture:'outer-walker',frame:3,visible:true});
});

test('rift warning, eye-cloud entrance and overlap-safe immediate arming are connected to the game',async({page,isMobile},info)=>{
  await page.addInitScript(()=>{
    Object.defineProperty(window,'Phaser',{configurable:true,set(p){
      Object.defineProperty(window,'Phaser',{value:p,writable:true,configurable:true});
      const Game=p.Game;p.Game=class extends Game{constructor(...args){super(...args);window.walkerGame=this;}};
    }});
  });
  await page.goto('/?mode=endless&seed=77');
  await expect(page.getByRole('button',{name:'Sound: On'})).toBeVisible();
  const cue=await page.evaluate(()=>{
    const g=window.walkerGame,s=g.scene.getScene('EndlessScene'),r=s.run;
    g.scene.pause('EndlessScene');
    r.highest=36080;r.heightCamera=35800;
    r.player={...r.player,x:106,y:36058};
    r.specials=[{id:-6002,x:230,y:36100,width:100,kind:'walker-ledge'}];
    const top=r.heightCamera+s.heightPx*.8;
    const input={highest:r.highest,top,bottom:top-s.heightPx,ledges:r.specials,path:[{x:90,y:36040}]};
    r.outerWalker.tick(input);
    for(let i=0;i<55;i++)r.outerWalker.tick(input);
    s.paint();
    return {phase:r.outerWalker.state.phase,visible:s.outerWalkerBody.visible,graphics:s.outerWalkerGlow.commandBuffer.length};
  });
  expect(cue.phase).toBe('arrival');expect(cue.visible).toBe(false);expect(cue.graphics).toBeGreaterThan(80);
  if(isMobile)await page.locator('canvas').screenshot({path:info.outputPath('cthulhu-rift.png'),scale:'css'});
  const entrance=await page.evaluate(()=>{
    const s=window.walkerGame.scene.getScene('EndlessScene'),r=s.run;
    const top=r.heightCamera+s.heightPx*.8;
    const input={highest:r.highest,top,bottom:top-s.heightPx,ledges:r.specials,path:[{x:90,y:36040}]};
    const w=r.outerWalker;
    for(let i=0;i<150&&w.state.materializing<15;i++)w.tick(input);
    s.paint();
    return {phase:w.state.phase,visible:s.outerWalkerBody.visible,cloudCommands:s.outerWalkerGlow.commandBuffer.length,nonlethal:!w.contacts(w.state,top,top-s.heightPx)};
  });
  expect(entrance).toMatchObject({phase:'drop',visible:false,nonlethal:true});expect(entrance.cloudCommands).toBeGreaterThan(80);
  if(isMobile)await page.locator('canvas').screenshot({path:info.outputPath('cthulhu-materializing.png'),scale:'css'});
  const hit=await page.evaluate(()=>{
    const s=window.walkerGame.scene.getScene('EndlessScene');
    const r=s.run=new s.run.constructor(s.seed,s.heightPx);
    r.santaSpeed=2;r.extend=()=>{};r.walkerPath=()=>[{x:80,y:95}];r.frames=3;s.started=true;
    r.outerWalker.state={phase:'falling',x:200,y:130,direction:1,platformId:-6300,phaseFrame:4,frame:90,materializing:23};
    const tick=()=>{s.accumulator=0;s.update(s.time.now,17);};
    r.player={...r.player,x:199,y:95,vy:1100,landed:false,cut:true};tick();
    s.paint();const protectedRise={hit:!!r.walkerHit,materializing:r.outerWalker.state.materializing,vy:r.player.vy,bodyVisible:s.outerWalkerBody.visible};
    r.player={...r.player,x:80,y:95,vy:0,landed:false,cut:true};tick();
    s.paint();const armed=r.outerWalker.state.materializing===undefined;
    const instantSolid={visible:s.outerWalkerBody.visible,alpha:s.outerWalkerBody.alpha,contact:r.outerWalker.contacts(r.outerWalker.state,s.screenY(0),s.screenY(0)-s.heightPx)};
    r.player={...r.player,x:r.outerWalker.state.x,y:r.outerWalker.state.y,vy:0,landed:false,cut:true};tick();
    return {protectedRise,armed,instantSolid,ordinaryHit:!!r.walkerHit};
  });
  expect(hit.protectedRise).toMatchObject({hit:false,materializing:24,bodyVisible:false});expect(hit.protectedRise.vy).toBeGreaterThan(0);
  expect(hit.armed).toBe(true);expect(hit.instantSolid).toEqual({visible:true,alpha:1,contact:true});expect(hit.ordinaryHit).toBe(true);
});

test('announced Cthulhu survives failed reproof and lost support, remaining visibly harmless until safe',async({page,isMobile},info)=>{
  await page.addInitScript(()=>{
    Object.defineProperty(window,'Phaser',{configurable:true,set(p){
      Object.defineProperty(window,'Phaser',{value:p,writable:true,configurable:true});
      const Game=p.Game;p.Game=class extends Game{constructor(...args){super(...args);window.walkerGame=this;}};
    }});
  });
  await page.goto('/?mode=endless&seed=77');
  await expect(page.getByRole('button',{name:'Sound: On'})).toBeVisible();
  const initial=await page.evaluate(()=>{
    const g=window.walkerGame,s=g.scene.getScene('EndlessScene'),r=s.run;
    g.scene.pause('EndlessScene');
    r.highest=36080;r.heightCamera=35800;
    r.player={...r.player,x:106,y:36058};
    r.specials=[{id:-6002,x:230,y:36100,width:100,kind:'walker-ledge'}];
    const top=r.heightCamera+s.heightPx*.8,bottom=top-s.heightPx,w=r.outerWalker;
    const input={highest:r.highest,top,bottom,ledges:r.specials,path:[{x:90,y:36040}]};
    w.tick(input);const x=w.state.x;
    r.specials=[];
    const blocked={...input,ledges:[],path:[{x,y:bottom+30}]};
    for(let i=0;i<72;i++)w.tick(blocked);
    const released=w.state?.phase==='drop'&&w.state.pendingClearance&&w.state.x===x;
    let monotone=true;
    for(let i=0;i<140&&w.state?.materializing!==24;i++){
      const y=w.state.y;w.tick(blocked);
      monotone&&=w.state?.x===x&&w.state.y<y&&y-w.state.y<=2.001;
    }
    s.paint();
    return {released,monotone,visible:s.outerWalkerBody.visible,cloudCommands:s.outerWalkerGlow.commandBuffer.length,
      harmless:!w.contacts(w.state,top,bottom),pending:w.state.pendingClearance,encounters:w.encounters};
  });
  expect(initial).toMatchObject({released:true,monotone:true,visible:false,harmless:true,pending:true,encounters:1});
  expect(initial.cloudCommands).toBeGreaterThan(80);
  if(isMobile)await page.locator('canvas').screenshot({path:info.outputPath('cthulhu-persistent-ghost.png'),scale:'css'});
  const recovered=await page.evaluate(()=>{
    const s=window.walkerGame.scene.getScene('EndlessScene'),r=s.run,w=r.outerWalker;
    const top=r.heightCamera+s.heightPx*.8,bottom=top-s.heightPx;
    const input={highest:r.highest,top,bottom,ledges:[],path:[{x:90,y:36040}]};
    // Route is safe now, but the character must separate too.
    w.tick({...input,player:{x:w.state.x,y:w.state.y}});
    const overlapping=!w.contacts(w.state,top,bottom);
    w.tick({...input,player:{x:90,y:36040}});s.paint();
    return {overlapping,visible:s.outerWalkerBody.visible,alpha:s.outerWalkerBody.alpha,
      solid:w.contacts(w.state,top,bottom),encounters:w.encounters};
  });
  expect(recovered).toMatchObject({overlapping:true,visible:true,alpha:1,solid:true,encounters:1});
  if(isMobile)await page.locator('canvas').screenshot({path:info.outputPath('cthulhu-persistent-solid.png'),scale:'css'});
});

test('falling Cthulhu reflects at a wall, flips the sprite, and keeps descending inside the screen',async({page,isMobile},info)=>{
  await page.addInitScript(()=>{
    Object.defineProperty(window,'Phaser',{configurable:true,set(p){
      Object.defineProperty(window,'Phaser',{value:p,writable:true,configurable:true});
      const Game=p.Game;p.Game=class extends Game{constructor(...args){super(...args);window.walkerGame=this;}};
    }});
  });
  await page.goto('/?mode=endless&seed=77');
  await expect(page.getByRole('button',{name:'Sound: On'})).toBeVisible();
  const observed=await page.evaluate(()=>{
    const g=window.walkerGame,s=g.scene.getScene('EndlessScene'),r=s.run;
    g.scene.pause('EndlessScene');
    r.highest=36080;r.heightCamera=35800;
    const w=r.outerWalker,top=r.heightCamera+s.heightPx*.8,bottom=top-s.heightPx;
    r.player={...r.player,x:95,y:top-200};
    const input={highest:r.highest,top,bottom,ledges:[],path:[{x:95,y:top-50}],player:r.player};
    const cases=[];
    for(const side of [-1,1]){
      w.state={phase:'falling',x:side<0?18.4:381.6,y:top-210,direction:side,phaseFrame:25,frame:150,platformId:-100};
      w.fallSpeed=120;s.paint();const start={x:w.state.x,y:w.state.y,flip:s.outerWalkerBody.flipX};
      w.tick(input);s.paint();
      const atWall={x:w.state.x,y:w.state.y,direction:w.state.direction,flip:s.outerWalkerBody.flipX,visible:s.outerWalkerBody.visible,alpha:s.outerWalkerBody.alpha};
      for(let i=0;i<20;i++)w.tick(input);
      s.paint();
      cases.push({side,start,atWall,finish:{x:w.state.x,y:w.state.y,visible:s.outerWalkerBody.visible,flip:s.outerWalkerBody.flipX}});
    }
    return cases;
  });
  for(const {side,start,atWall,finish} of observed){
    expect(atWall.direction).toBe(-side);
    expect(atWall.flip).toBe(!start.flip);expect(atWall.visible).toBe(true);expect(atWall.alpha).toBe(1);
    expect(Math.abs(atWall.x-start.x)).toBeLessThan(1.089);
    expect(atWall.y).toBe(start.y-2);
    expect((finish.x-atWall.x)*-side).toBeGreaterThan(20);
    expect(finish.visible).toBe(true);expect(finish.flip).toBe(atWall.flip);
  }
  if(isMobile)await page.locator('canvas').screenshot({path:info.outputPath('cthulhu-wall-return.png'),scale:'css'});
});

test('unarmed reflection stays a cloud until the full return is certified, then keeps its body',async({page,isMobile},info)=>{
  await page.addInitScript(()=>{
    Object.defineProperty(window,'Phaser',{configurable:true,set(p){
      Object.defineProperty(window,'Phaser',{value:p,writable:true,configurable:true});
      const Game=p.Game;p.Game=class extends Game{constructor(...args){super(...args);window.walkerGame=this;}};
    }});
  });
  await page.goto('/?mode=endless&seed=77');
  await expect(page.getByRole('button',{name:'Sound: On'})).toBeVisible();
  const blocked=await page.evaluate(()=>{
    const g=window.walkerGame,s=g.scene.getScene('EndlessScene'),r=s.run;
    g.scene.pause('EndlessScene');
    r.highest=36080;r.heightCamera=35800;
    const w=r.outerWalker,top=s.screenY(0),bottom=top-s.heightPx;
    r.player={...r.player,x:95,y:top-220};
    w.state={phase:'falling',x:381.6,y:top-170,direction:1,phaseFrame:25,frame:150,platformId:-100,materializing:23};
    w.fallSpeed=120;s.paint();const before=s.outerWalkerBody.visible;
    const input={highest:r.highest,top,bottom,ledges:[],path:[{x:320,y:top-283}],player:r.player};
    w.tick(input);
    for(let i=0;i<20;i++)w.tick(input);
    s.paint();
    return {before,body:s.outerWalkerBody.visible,cloud:s.outerWalkerGlow.commandBuffer.length,
      direction:w.state.direction,protected:w.state.pendingClearance,hit:w.contacts(w.state,top,bottom)};
  });
  expect(blocked).toMatchObject({before:false,body:false,direction:-1,protected:true,hit:false});
  expect(blocked.cloud).toBeGreaterThan(80);
  if(isMobile)await page.locator('canvas').screenshot({path:info.outputPath('cthulhu-eye-cloud.png'),scale:'css'});
  const armed=await page.evaluate(()=>{
    const s=window.walkerGame.scene.getScene('EndlessScene'),r=s.run,w=r.outerWalker;
    const top=s.screenY(0),bottom=top-s.heightPx;
    w.tick({highest:r.highest,top,bottom,ledges:[],path:[{x:95,y:top-50}],player:{x:95,y:top-220}});s.paint();
    return {body:s.outerWalkerBody.visible,alpha:s.outerWalkerBody.alpha,hit:w.contacts(w.state,top,bottom)};
  });
  expect(armed).toEqual({body:true,alpha:1,hit:true});
  if(isMobile)await page.locator('canvas').screenshot({path:info.outputPath('cthulhu-eye-cloud-solid.png'),scale:'css'});
});

test('partial bottom visibility matches contact bounds and stellar stage never shows a stale solid walker',async({page})=>{
  await page.addInitScript(()=>{
    Object.defineProperty(window,'Phaser',{configurable:true,set(p){
      Object.defineProperty(window,'Phaser',{value:p,writable:true,configurable:true});
      const Game=p.Game;p.Game=class extends Game{constructor(...args){super(...args);window.walkerGame=this;}};
    }});
  });
  await page.goto('/?mode=endless&seed=77');
  await expect(page.getByRole('button',{name:'Sound: On'})).toBeVisible();
  const observed=await page.evaluate(()=>{
    const g=window.walkerGame,s=g.scene.getScene('EndlessScene'),r=s.run;
    g.scene.pause('EndlessScene');
    r.highest=36080;r.heightCamera=35800;
    const w=r.outerWalker,top=s.screenY(0),bottom=top-s.heightPx;
    w.state={phase:'falling',x:200,y:bottom-22,direction:1,phaseFrame:25,frame:150,platformId:-100};
    s.paint();
    const partial={body:s.outerWalkerBody.visible,hit:w.contacts(w.state,top,bottom)};
    w.state.y=bottom-37;s.paint();
    const gone={body:s.outerWalkerBody.visible,hit:w.contacts(w.state,top,bottom)};
    w.state.y=top-180;r.highest=70000;s.paintOuterWalker();
    return {partial,gone,stellar:r.stellarActive,staleBody:s.outerWalkerBody.visible};
  });
  expect(observed).toEqual({partial:{body:true,hit:true},gone:{body:false,hit:false},stellar:true,staleBody:false});
});

test('a materialized body never returns to eye cloud when a wall or lost ledge changes motion',async({page,isMobile},info)=>{
  await page.addInitScript(()=>{
    Object.defineProperty(window,'Phaser',{configurable:true,set(p){
      Object.defineProperty(window,'Phaser',{value:p,configurable:true,writable:true});
      const Game=p.Game;p.Game=class extends Game{constructor(...args){super(...args);window.walkerGame=this;}};
    }});
  });
  await page.goto('/?mode=endless&seed=77');
  await expect(page.getByRole('button',{name:'Sound: On'})).toBeVisible();
  const observed=await page.evaluate(()=>{
    const g=window.walkerGame,s=g.scene.getScene('EndlessScene'),r=s.run;
    g.scene.pause('EndlessScene');
    r.highest=36080;r.heightCamera=35800;
    const w=r.outerWalker,top=s.screenY(0),bottom=top-s.heightPx;
    const input={highest:r.highest,top,bottom,ledges:[],path:[],player:{x:95,y:top-220}};
    r.player={...r.player,x:95,y:top-220};
    // A certified actor no longer needs any path proof at subsequent walls.
    w.state={phase:'falling',x:381.6,y:top-170,direction:1,phaseFrame:25,frame:150,platformId:-100};
    w.fallSpeed=120;s.paint();const before=s.outerWalkerBody.visible;
    w.tick(input);s.paint();const bounced={body:s.outerWalkerBody.visible,alpha:s.outerWalkerBody.alpha,
      hit:w.contacts(w.state,top,bottom),direction:w.state.direction};
    w.state={phase:'walking',x:280,y:top-210,direction:1,phaseFrame:25,frame:200,platformId:-100};
    s.paint();const prior=w.state.y;w.tick(input);s.paint();
    return {before,bounced,drop:{body:s.outerWalkerBody.visible,alpha:s.outerWalkerBody.alpha,
      hit:w.contacts(w.state,top,bottom),phase:w.state.phase,delta:prior-w.state.y}};
  });
  expect(observed.before).toBe(true);
  expect(observed.bounced).toEqual({body:true,alpha:1,hit:true,direction:-1});
  expect(observed.drop).toMatchObject({body:true,alpha:1,hit:true,phase:'drop'});
  expect(observed.drop.delta).toBeGreaterThan(0);expect(observed.drop.delta).toBeLessThan(2.001);
  if(isMobile)await page.locator('canvas').screenshot({path:info.outputPath('cthulhu-solid-no-revert.png'),scale:'css'});
});
