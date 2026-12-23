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
    for(let i=0;i<130&&s.screenY(walker.state.y)<90;i++){
      const prev=walker.state.y;walker.tick(input);maxStep=Math.max(maxStep,prev-walker.state.y);
    }
    s.paint();
    return {cueIsNotBody,beginsAbove,warning,maxStep,key:s.outerWalkerBody.texture.key,drop:walker.state.phase==='drop',
      frame:Number(s.outerWalkerBody.frame.name),visible:s.outerWalkerBody.visible};
  });
  expect(animation).toMatchObject({cueIsNotBody:true,beginsAbove:true,warning:48,key:'outer-walker',drop:true,frame:3,visible:true});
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
    for(let i=0;i<48;i++)walker.tick(input);
    const startedAbove=s.screenY(walker.state.y)<0;
    for(let i=0;i<80&&s.screenY(walker.state.y)<50;i++)walker.tick(input);
    s.paint();
    return {visibleOnCue,startedAbove,phase:walker.state.phase,texture:s.outerWalkerBody.texture.key,
      frame:Number(s.outerWalkerBody.frame.name),visible:s.outerWalkerBody.visible};
  });
  expect(observed).toEqual({visibleOnCue:false,startedAbove:true,phase:'drop',texture:'outer-walker',frame:3,visible:true});
});
