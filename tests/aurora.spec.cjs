const {test,expect}=require('@playwright/test');

async function observeGame(page) {
  await page.addInitScript(()=>{
    Object.defineProperty(window,'Phaser',{
      configurable:true,
      set(engine){
        Object.defineProperty(window,'Phaser',{value:engine,writable:true,configurable:true});
        const Game=engine.Game;
        engine.Game=class extends Game {
          constructor(...args){super(...args);window.auroraTestGame=this;}
        };
      },
    });
  });
}

test('the photographic aurora drifts in two layers behind unchanged game objects',async({page,isMobile},info)=>{
  await observeGame(page);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto('/?mode=endless&seed=77');
  await expect(page.getByRole('button',{name:'Sound: On'})).toBeVisible();
  await page.evaluate(()=>{
    const game=window.auroraTestGame;
    const s=game.scene.getScene('EndlessScene');
    game.scene.pause('EndlessScene');
    s.run.highest=17400;
    s.run.heightCamera=17170;
    s.run.platforms=[{x:165,y:17390,width:110},{x:32,y:17550,width:100},{x:245,y:17700,width:95}];
    s.run.giftItems=[];
    s.run.specials=[];
    s.run.player={...s.run.player,x:215,y:17400};
    s.paint();
  });
  const sample=ms=>page.evaluate(time=>{
    const s=window.auroraTestGame.scene.getScene('EndlessScene');
    s.scenery.paint(17400,17170,time);
    const {curtain,curtainEcho}=s.scenery.vfx;
    const sky=s.scenery.layers[0].sky.texture.context;
    const pixels=sky.getImageData(0,0,sky.canvas.width,sky.canvas.height).data;
    let greenPixels=0;
    for(let i=0;i<pixels.length;i+=4) if(pixels[i+1]>pixels[i]+20&&pixels[i+1]>pixels[i+2]+16) greenPixels++;
    const ctx=curtain.texture.context;
    const probe=(x,y)=>Array.from(ctx.getImageData(x,y,1,1).data);
    return {matte:{small:probe(49,70),core:probe(74,89),gap:probe(124,83)},x:curtain.x,y:curtain.y,echo:curtainEcho.x,tilt:curtain.rotation,greenPixels,visible:curtain.visible&&curtainEcho.visible,
      label:s.stageBanner.text,front:[s.santa.x,s.santa.y,s.platforms[0].x,s.platforms[0].y,s.run.frames],
      depths:[s.scenery.layers[0].sky.depth,curtain.depth,s.santa.depth]};
  },ms);
  const before=await sample(0);
  if(isMobile) await page.locator('canvas').screenshot({path:info.outputPath('aurora-phase-one.png'),scale:'css'});
  const after=await sample(3000);
  if(isMobile) await page.locator('canvas').screenshot({path:info.outputPath('aurora-phase-two.png'),scale:'css'});
  expect(before.visible).toBe(true);
  expect(after.visible).toBe(true);
  expect(after.label).toContain('Aurora Arc');
  expect(after.x-before.x).toBeGreaterThan(12);
  expect(after.x-before.x).toBeLessThan(30);
  expect(after.y).toBeGreaterThan(before.y);
  expect(after.echo).toBeLessThan(before.echo);
  expect(after.tilt).toBeGreaterThan(before.tilt);
  // The photographed core used to contain a near-transparent pinhole.
  expect(before.matte.core[3]).toBeGreaterThan(175);
  expect(before.matte.core[1]-before.matte.core[0]).toBeGreaterThan(30);
  expect(before.matte.small[3]).toBeGreaterThan(175);
  expect(before.matte.gap[3]).toBeLessThan(20);
  expect(after.matte).toEqual(before.matte);
  expect(before.greenPixels).toBe(0);
  expect(after.greenPixels).toBe(0);
  expect(after.front).toEqual(before.front);
  expect(after.depths[0]).toBeLessThan(after.depths[1]);
  expect(after.depths[1]).toBeLessThan(after.depths[2]);
  expect(errors).toEqual([]);
});

test('village lingers, air haze ends before aurora, and orbital skies meet spatially',async({page,isMobile},info)=>{
  await observeGame(page);
  await page.goto('/?mode=endless&seed=77');
  await expect(page.getByRole('button',{name:'Sound: On'})).toBeVisible();
  await page.evaluate(()=>window.auroraTestGame.scene.pause('EndlessScene'));
  const sample=async(m,shot)=>{
    const data=await page.evaluate(m=>{
      const s=window.auroraTestGame.scene.getScene('EndlessScene');
      const bg=s.scenery,y=m*10;
      s.run.highest=y;s.run.heightCamera=Math.max(0,y-220);
      s.run.platforms=[{x:163,y:y-2,width:106},{x:43,y:y+140,width:95},{x:245,y:y+258,width:90}];
      s.run.player={...s.run.player,x:210,y};
      s.run.giftItems=[];s.run.specials=[];
      s.paint();
      const snap=slot=>{
        const ctx=slot.sky.texture.context, h=slot.sky.frame.height;
        if(!ctx) return {visible:false};
        const px=(x,y)=>Array.from(ctx.getImageData(x,y,1,1).data);
        return {y:slot.sky.y,height:slot.sky.displayHeight,
          scale:slot.sky.displayHeight/h,visible:slot.sky.visible,
          rgb:[[20,80],[100,150],[160,260]].map(([x,y])=>px(x,y)),
          alpha:[339,355,379,h-1].map(row=>row<h?px(100,row)[3]:0)};
      };
      return {ground:bg.ground.y,groundOn:bg.ground.visible,h:s.heightPx,haze:bg.terrainHaze.visible,
        bridge:{y:bg.orbitalBridge.y,a:bg.orbitalBridge.alpha,visible:bg.orbitalBridge.visible},
        low:snap(bg.layers[0]),high:snap(bg.layers[1])};
    },m);
    if(isMobile&&shot) await page.locator('canvas').screenshot({path:info.outputPath(shot+'.png'),scale:'css'});
    return data;
  };
  const base=await sample(0,'village-00'),first=await sample(20,'village-20'),last=await sample(40,'village-40');
  expect(first.ground-base.ground).toBeLessThan(base.h*.015);
  expect(last.ground-base.ground).toBeLessThan(base.h*.07);
  expect(base.haze&&first.haze&&last.haze).toBe(true);
  const aurora=await sample(1600);
  expect(aurora.haze||aurora.bridge.visible).toBe(false);

  const moon=await sample(2000,'moon'),rise1=await sample(2240),mid1=await sample(2272.5,'moon-mars-mid'),late1=await sample(2320,'moon-mars-late');
  const lastIncoming=await sample(2399.99),mars=await sample(2400,'mars');
  const mid2=await sample(2672.5,'mars-jupiter-mid'),late2=await sample(2720,'mars-jupiter-late');
  const lastIncoming2=await sample(2799.99),jupiter=await sample(2800,'jupiter');
  expect(moon.bridge.visible||mars.bridge.visible||jupiter.bridge.visible).toBe(false);
  expect(rise1.high.y).toBeLessThan(mid1.high.y);
  expect(mid1.high.y).toBeLessThan(late1.high.y);
  expect(mid2.high.y).toBeLessThan(late2.high.y);
  for(const p of [mid1,mid2]){
    expect(p.bridge.visible).toBe(true);
    expect(p.bridge.a).toBeGreaterThan(.85);
    expect(p.high.height-p.h).toBeGreaterThan(p.h*.2);
    expect(p.high.alpha[0]).toBeGreaterThan(235);
    expect(p.high.alpha[1]).toBeLessThan(p.high.alpha[0]);
    expect(p.high.alpha[2]).toBeLessThan(p.high.alpha[1]);
    expect(p.high.alpha[3]).toBeLessThan(4);
  }
  expect(lastIncoming.high.scale).toBeCloseTo(mars.low.scale,6);
  expect(lastIncoming2.high.scale).toBeCloseTo(jupiter.low.scale,6);
  expect(lastIncoming.high.rgb).toEqual(mars.low.rgb);
  expect(lastIncoming2.high.rgb).toEqual(jupiter.low.rgb);
});
