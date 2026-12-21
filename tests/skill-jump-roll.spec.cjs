const {test,expect}=require('@playwright/test');

async function launch(page,kind){
  await page.addInitScript(()=>{
    Object.defineProperty(window,'Phaser',{configurable:true,set(p){
      Object.defineProperty(window,'Phaser',{value:p,configurable:true,writable:true});
      const Game=p.Game;p.Game=class extends Game{constructor(...a){super(...a);window.rollGame=this;}};
    }});
  });
  await page.goto('/?mode=endless&seed=77');
  await expect(page.getByRole('button',{name:'Sound: On'})).toBeVisible();
  return page.evaluate(kind=>{
    const game=window.rollGame,s=game.scene.getScene('EndlessScene'),r=s.run;
    game.scene.pause('EndlessScene');s.started=true;
    const base=s.time.now;
    window.rollClock=base;
    const peak=kind==='air'?28100:kind==='wall'?16000:32000;
    r.highest=peak;r.heightCamera=peak-150;
    r.extend=()=>{};
    r.platforms=[];r.specials=[];
    if(kind==='recovery')r.wallBoost.spend();
    r.player={x:kind==='air'?200:375,y:peak-8,direction:1,vy:-95,ticks:18,cut:true,landed:false};
    const advance=(offset,input)=>{
      s.time.now=base+offset;s.accumulator=0;s.pendingJump=input;s.update(s.time.now,17);
    };
    advance(0,false);
    advance(17,true);
    const launched=kind==='air'?r.airJump:r.wallJump;
    const velocity=r.player.vy,stock=r.extraLives;
    const fx=s.skillJumpPresentation;
    const color=fx.spin?.color;
    for(let t=34;t<=136;t+=17)advance(t,false);
    return {launched,velocity,stock,color,angle:s.santa.angle,origin:s.santa.originY,
      points:fx.points.length,drawn:fx.trail?.commandBuffer.length??0};
  },kind);
}
for(const [kind,speed,color] of [['air',858,0xd5a7ff],['wall',1250,0x80e8ff],['recovery',1250,0xffce68]]){
  test(`${kind} skill spins Santa once and paints a bounded world trail without changing physics`,async({page,isMobile},info)=>{
    const active=await launch(page,kind);
    expect(active.launched).toBeTruthy();
    expect(active.velocity).toBe(speed);
    expect(active.stock).toBe(1);
    expect(active.color).toBe(color);
    expect(active.angle*(kind==='air'?1:-1)).toBeGreaterThan(100);
    expect(active.origin).toBe(.5);
    expect(active.points).toBeGreaterThan(2);
    expect(active.points).toBeLessThanOrEqual(16);
    expect(active.drawn).toBeGreaterThan(10);
    if(isMobile&&kind==='air') await page.locator('canvas').screenshot({path:info.outputPath('skill-jump-tail.png'),scale:'css'});
    const after=await page.evaluate(()=>{
      const s=window.rollGame.scene.getScene('EndlessScene'),fx=s.skillJumpPresentation;
      const sample=offset=>{
        s.time.now=window.rollClock+offset;s.accumulator=0;s.update(s.time.now,17);
        return {angle:s.santa.angle,origin:s.santa.originY,points:fx.points.length};
      };
      for(let t=153;t<238;t+=17)sample(t);
      const pastHalf=sample(238);
      const ended=sample(360),clear=sample(800);
      return {pastHalf,ended,clear};
    });
    expect(after.pastHalf.angle*(kind==='air'?1:-1)).toBeLessThan(-5);
    expect(after.ended.angle).toBe(0);
    expect(after.ended.origin).toBe(.92);
    expect(after.clear.points).toBe(0);
  });
}
test('reduced motion keeps the skill usable without rotation or a moving trail',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  const active=await launch(page,'air');
  expect(active.launched).toBeTruthy();
  expect(active.velocity).toBe(858);
  expect(active.angle).toBe(0);
  expect(active.points).toBe(0);
  expect(active.drawn).toBe(0);
});
