const {test,expect}=require('@playwright/test');
test('offscreen-aged platforms look thinner in opacity and drip below the intact landing line',async({page,isMobile},info)=>{
  await page.addInitScript(()=>{
    Object.defineProperty(window,'Phaser',{configurable:true,set(p){
      Object.defineProperty(window,'Phaser',{value:p,configurable:true,writable:true});
      const G=p.Game;p.Game=class extends G{constructor(...a){super(...a);window.meltTestGame=this;}};
    }});
  });
  await page.goto('/?mode=endless&seed=77');
  await expect(page.getByRole('button',{name:'Sound: On'})).toBeVisible();
  const result=await page.evaluate(()=>{
    const g=window.meltTestGame,s=g.scene.getScene('EndlessScene'),r=s.run;
    g.scene.pause('EndlessScene');
    r.highest=1450;r.heightCamera=960;r.specials=[];r.giftItems=[];
    const rows=[{id:81,x:28,y:1250,width:98},{id:82,x:152,y:1250,width:98},{id:83,x:276,y:1250,width:98}];
    r.platforms=rows;
    r.player={...r.player,x:199,y:1290};
    s.paint();
    const baseline=s.gimmickGraphic.commandBuffer.length;
    rows[1].melt=1;rows[2].melt=2;
    s.paint();
    return {baseline,drips:s.gimmickGraphic.commandBuffer.length,tiles:rows.map(p=>{
      const i=s.platforms.find(tile=>tile.visible&&tile.x===p.x);
      return {alpha:i.alpha,tint:i.tintTopLeft,origin:i.originY,height:i.displayHeight,top:i.y};
    })};
  });
  expect(result.drips).toBeGreaterThan(result.baseline+15);
  expect(result.tiles.map(x=>x.alpha)).toEqual([1,.82,.53]);
  expect(result.tiles.map(x=>x.tint)).toEqual([0xffffff,0xd4edfa,0xadddf2]);
  expect(result.tiles.every(x=>x.origin===0&&x.height===20&&x.top===result.tiles[0].top)).toBe(true);
  if(isMobile)await page.locator('canvas').screenshot({path:info.outputPath('platform-melt-phases.png'),scale:'css'});
  const broke=await page.evaluate(()=>{
    const s=window.meltTestGame.scene.getScene('EndlessScene');
    s.run.platforms.pop();
    s.paint();
    return {drops:s.children.list.filter(o=>o.name==='melt-drop').length,
      plate:s.platforms.some(p=>p.visible&&p.x===276)};
  });
  expect(broke).toEqual({drops:5,plate:false});
});

for(const deep of [true,false])test(`a ${deep?'deep':'shallow'} returned platform permits ${deep?1:2} jumps before melting`,async({page,isMobile},info)=>{
  await page.addInitScript(()=>{
    Object.defineProperty(window,'Phaser',{configurable:true,set(p){
      Object.defineProperty(window,'Phaser',{value:p,configurable:true,writable:true});
      const G=p.Game;p.Game=class extends G{constructor(...a){super(...a);window.meltTestGame=this;}};
    }});
  });
  await page.goto('/?mode=endless&seed=77');
  await expect(page.getByRole('button',{name:'Sound: On'})).toBeVisible();
  const trace=await page.evaluate(deep=>{
    const g=window.meltTestGame,s=g.scene.getScene('EndlessScene'),r=s.run;
    g.scene.pause('EndlessScene');s.started=true;r.extend=()=>{};
    const p={id:-811,x:150,y:800,width:105,kind:'walker-ledge'};
    r.platforms=[];r.specials=[p];r.highest=1600;
    const view=s.heightPx;
    function frame(at){
      r.heightCamera=p.y+view*(at-.8);
      r.player={...r.player,x:40,y:r.heightCamera+view*.27,vy:0,landed:false,cut:true};
      s.accumulator=0;s.update(s.time.now,17);
    }
    frame(.75);
    r.lookbackWide=true;
    frame(1.1);
    const shallow={melt:p.melt,hidden:!r.specials.includes(p)};
    if(deep)frame(1.57);
    frame(.88);
    const returned={melt:p.melt,fragile:p.meltFragile,visible:s.platforms.some(i=>i.visible&&i.x===p.x)};
    function land(){
      r.player={...r.player,x:186,y:p.y+2,vy:-200,landed:false,cut:true};
      s.accumulator=0;s.update(s.time.now,17);
    }
    land();
    const first={landed:r.player.landed,expires:p.meltBreakAt!==undefined,uses:p.meltUses};
    if(!deep){
      s.pendingJump=true;s.accumulator=0;s.update(s.time.now,17);
      if(!r.specials.includes(p))throw Error('first shallow landing removed the board');
      land();
    }
    const landed={landed:r.player.landed,expires:p.meltBreakAt!==undefined,uses:p.meltUses};
    s.pendingJump=true;s.accumulator=0;s.update(s.time.now,17);
    return {shallow,returned,first,landed,left:{missing:!r.specials.includes(p),v:r.player.vy},drops:s.children.list.filter(o=>o.name==='melt-drop').length};
  },deep);
  expect(trace.shallow).toEqual({melt:1,hidden:true});
  expect(trace.returned).toEqual({melt:deep?2:1,fragile:deep?true:undefined,visible:true});
  expect(trace.first).toEqual({landed:true,expires:deep,uses:1});
  expect(trace.landed).toEqual({landed:true,expires:true,uses:deep?1:2});
  expect(trace.left.missing).toBe(true);
  expect(trace.left.v).toBeGreaterThan(0);
  expect(trace.drops).toBeGreaterThan(0);
});
