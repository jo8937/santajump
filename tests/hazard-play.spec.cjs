const {test,expect}=require('@playwright/test');

test('original icicles, phase-readable blink platforms and a real fast boost render in the game',async({page,isMobile},info)=>{
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(()=>{
    Object.defineProperty(window,'Phaser',{configurable:true,set(p){
      Object.defineProperty(window,'Phaser',{value:p,configurable:true,writable:true});
      const Game=p.Game;p.Game=class extends Game{constructor(...args){super(...args);window.hazardGame=this;}};
    }});
  });
  await page.goto('/?mode=endless&seed=77');
  await expect(page.getByRole('button',{name:'Sound: On'})).toBeVisible();
  const state=await page.evaluate(()=>{
    const s=window.hazardGame.scene.getScene('EndlessScene'),r=s.run;
    window.hazardGame.scene.pause('EndlessScene');
    r.highest=160;r.heightCamera=0;
    r.specials=[
      {id:-77,x:230,y:278,width:137,kind:'spike'},
      {id:-78,x:42,y:220,width:66,kind:'blink'},
      {id:-79,x:278,y:154,width:77,kind:'moving-blink',originX:278,travel:12},
      {id:-80,x:79,y:95,width:77,kind:'crumble-boost'},
    ];
    r.giftItems=[];
    // At this frame the blink lane is visible only as a ghost.
    r.frames=(170-78*37%246+246)%246;
    s.paint();
    const ghost=s.platforms.find(i=>i.visible&&i.x===42&&i.displayWidth===66);
    const ghostAlpha=ghost.alpha;
    const spikes=s.spikeTiles.filter(i=>i.visible).map(i=>({key:i.texture.key,x:i.x,right:i.x+i.displayWidth}));
    const mixed=s.marks.filter(i=>i.visible).map(i=>i.text);
    return {ghostAlpha,spikes,mixed};
  });
  expect(state.ghostAlpha).toBeLessThan(.3);
  expect(state.spikes.length).toBeGreaterThan(0);
  expect(state.spikes.every(i=>i.key==='icespear'&&i.x>268&&i.right<329)).toBe(true);
  expect(state.mixed).toEqual(expect.arrayContaining(['◷','↔ ◷','⌁ ↑']));
  if(isMobile) await page.locator('canvas').screenshot({path:info.outputPath('early-gimmicks.png'),scale:'css'});
  const result=await page.evaluate(()=>{
    const s=window.hazardGame.scene.getScene('EndlessScene'),r=s.run;
    s.started=true;
    r.highest=0;r.heightCamera=0;
    r.specials=[{id:-82,x:112,y:60,width:115,kind:'boost'}];
    r.player={x:170,y:60,direction:1,vy:0,ticks:0,cut:false,landed:true};
    s.update(s.time.now,18);
    const launch=r.boostLaunch;
    const vy=r.player.vy;
    for(let i=0;i<59;i++) s.update(s.time.now,1000/60);
    return {launch,vy,highest:r.highest};
  });
  expect(result.launch.platformId).toBe(-82);
  expect(result.vy).toBeGreaterThan(1300);
  expect(result.highest).toBeGreaterThan(710);
  expect(errors).toEqual([]);
});


test('gold arrows launch from contact while discreet shortcut destinations do not',async({page,isMobile},info)=>{
  await page.addInitScript(()=>{
    Object.defineProperty(window,'Phaser',{configurable:true,set(p){
      Object.defineProperty(window,'Phaser',{value:p,configurable:true,writable:true});
      const Game=p.Game;p.Game=class extends Game{constructor(...a){super(...a);window.boostColorGame=this;}};
    }});
  });
  await page.goto('/?mode=endless&seed=77');
  await expect(page.getByRole('button',{name:'Sound: On'})).toBeVisible();
  const got=await page.evaluate(()=>{
    const g=window.boostColorGame,s=g.scene.getScene('EndlessScene'),r=s.run;
    g.scene.pause('EndlessScene');r.extend=()=>{};
    const shelves=[{id:-38,x:55,y:120,width:86,kind:'boost'},
      {id:-39,x:150,y:120,width:81,kind:'long-shelf'},
      {id:-40,x:250,y:120,width:86,kind:'crumble-boost'}];
    const position=x=>({x,y:120,vy:0,ticks:0,cut:false,landed:true,direction:1});
    s.run.player=position(187);r.platforms=[];r.specials=shelves.slice();s.paint();
    const codes=shelves.map(p=>{
      const tile=s.platforms.find(o=>o.visible&&o.x===p.x);
      return {tint:tile.tintTopLeft,height:tile.displayHeight,mark:s.marks.find(o=>o.visible&&o.x===p.x+p.width/2)?.text??null};
    });
    const speed=shelf=>{
      r.player=position(shelf.x+shelf.width/2);r.tick(false);
      return {speed:r.player.vy,landed:r.player.landed};
    };
    const motion=shelves.map(speed);
    // Restore the displayed starting pose for the comparison capture.
    r.player=position(187);r.highest=130;r.heightCamera=0;s.paint();
    return {codes,motion};
  });
  expect(got.codes).toEqual([{tint:0xffdf92,height:20,mark:'↑'},{tint:0xf3f7fc,height:24,mark:null},{tint:0xffdf92,height:20,mark:'⌁ ↑'}]);
  expect(got.motion[0].speed).toBeGreaterThan(1300);
  expect(got.motion[1]).toMatchObject({speed:0,landed:true});
  expect(got.motion[2].speed).toBeGreaterThan(1300);
  if(isMobile)await page.locator('canvas').screenshot({path:info.outputPath('gold-boost-discreet-shelf.png'),scale:'css'});
});
