const {test,expect}=require('@playwright/test');
const {buildSync}=require('esbuild');
const path=require('node:path');
const component=buildSync({
  entryPoints:[path.join(__dirname,'../src/santa/scenes/stageStamp.ts')],
  bundle:true,format:'iife',globalName:'SJStampTest',write:false,
}).outputFiles[0].text;

async function boot(page){
  await page.addInitScript({content:component+'\n;window.SJStampTest=SJStampTest;'});
  await page.addInitScript(()=>{
    Object.defineProperty(window,'Phaser',{
      configurable:true,
      set(engine){
        Object.defineProperty(window,'Phaser',{value:engine,writable:true,configurable:true});
        const Game=engine.Game;
        engine.Game=class extends Game{
          constructor(...args){super(...args);window.stampTestGame=this;}
        };
      },
    });
  });
  await page.goto('/?mode=endless&seed=77');
  await expect(page.getByRole('button',{name:'Sound: On'})).toBeVisible();
}

test('travel stamps use distinct actual photo crops and clear the score and lives', async({page,isMobile},info)=>{
  await boot(page);
  const stages=[
    [0,'snowfield','Nordic Village'],[400,'mountains','Snowcap Ridge'],[800,'glacier','Glacier Valley'],
    [1200,'clouds','Snowcloud Belt'],[1600,'aurora','Aurora Arc'],[2000,'moon','Lunar Reach'],
    [2400,'mars','Red Dust'],[2800,'jupiter','Jupiter Storm'],[3200,'saturn','Saturn Rings'],
    [3600,'uranus','Tilted Uranus'],[4000,'neptune','Neptune Winds'],[4400,'deep','Deep Space'],
    [4800,'galaxies','Distant Galaxies'],[5200,'andromeda','Andromeda'],[5600,'andromeda-core','Andromeda Core'],
    [6200,'andromeda-rift','Andromeda Rift'],[6750,'last-orbit','Last Orbit'],
  ];
  await page.evaluate(()=>{
    const game=window.stampTestGame,s=game.scene.getScene('EndlessScene');
    game.scene.pause('EndlessScene');
    s.stageStamp?.hide();
    s.stageBanner.setVisible(false);
    window.stampForQA=new SJStampTest.StageStamp(s,s.widthPx,false);
  });
  const pixels=[];
  for(const [m,id,title] of stages){
    const result=await page.evaluate(({m,id,title})=>{
      const s=window.stampTestGame.scene.getScene('EndlessScene'),stamp=window.stampForQA;
      const y=m*10;
      s.run.highest=y;s.run.heightCamera=Math.max(0,y-220);
      s.run.player={...s.run.player,x:212,y};
      s.run.platforms=[{x:120,y,width:130},{x:22,y:y+138,width:93},{x:260,y:y+248,width:107}];
      s.run.giftItems=[];s.run.specials=[];
      s.paint();
      s.stageStamp?.hide();
      s.stageBanner.setVisible(false);
      stamp.show({at:m,id,title,colors:['#17283a','#2c4d62','#677694']},1000);
      stamp.paint(1470);
      const bitmap=stamp.panel.texture.context.getImageData(16,16,135,68).data;
      let hash=2166136261;
      for(const c of bitmap)hash=Math.imul(hash^c,16777619);
      return {title:stamp.title.text,scale:stamp.title.scaleX,visible:stamp.card.visible,hash,
        x:stamp.card.x,y:stamp.card.y,scoreBottom:s.label.y+s.label.height,hatX:s.lifeHats[0].x};
    },{m,id,title});
    expect(result.title).toBe(title);
    expect(result.visible).toBe(true);
    expect(result.scale).toBeGreaterThanOrEqual(.83);
    expect(result.y-26).toBeGreaterThan(result.scoreBottom);
    expect(result.x+108).toBeLessThan(Math.min(310,result.hatX));
    pixels.push(result.hash);
    if(isMobile&&[0,800,1600,2800,3200,5200,5600].includes(m)){
      await page.locator('canvas').screenshot({path:info.outputPath('travel-stamp-'+id+'.png'),scale:'css'});
    }
  }
  expect(new Set(pixels).size).toBe(stages.length);
});

test('travel stamp glides in and expires; reduced motion shows the same card without travel',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await boot(page);
  const result=await page.evaluate(()=>{
    const game=window.stampTestGame,s=game.scene.getScene('EndlessScene');
    game.scene.pause('EndlessScene');
    const zone={at:1600,id:'aurora',title:'Aurora Arc',colors:['#040810','#1c5956','#4e888a']};
    const normal=new SJStampTest.StageStamp(s,s.widthPx,false);
    const reduced=new SJStampTest.StageStamp(s,s.widthPx,true);
    const sample=(stamp,ms)=>{
      stamp.paint(ms);
      return {x:stamp.card.x,y:stamp.card.y,alpha:stamp.card.alpha,visible:stamp.card.visible};
    };
    normal.show(zone,1000);reduced.show(zone,1000);
    const moving=[1000,1330,2870,3040].map(ms=>sample(normal,ms));
    const still=[1000,1330,2870,3040].map(ms=>sample(reduced,ms));
    normal.show(zone,4000);normal.hide();
    return {moving,still,hide:normal.card.visible};
  });
  expect(result.moving[0].x).toBeLessThan(result.moving[1].x);
  expect(result.moving[2].x).toBeGreaterThan(result.moving[1].x);
  expect(result.moving[1].alpha).toBe(1);
  expect(result.moving[3].visible).toBe(false);
  expect(new Set(result.still.map(s=>s.x)).size).toBe(1);
  expect(new Set(result.still.map(s=>s.y)).size).toBe(1);
  expect(result.still[1].alpha).toBe(1);
  expect(result.still[3].visible).toBe(false);
  expect(result.hide).toBe(false);
});
