const {expect,test}=require('@playwright/test');

for(const speed of [1,2])test(`shared fall camera restores visible geometry on a normal or spring descent / ${speed}×`,async({page,isMobile},info)=>{
  await page.addInitScript(()=>{
    Object.defineProperty(window,'Phaser',{configurable:true,set(p){
      Object.defineProperty(window,'Phaser',{value:p,configurable:true,writable:true});
      const G=p.Game;p.Game=class extends G{constructor(...a){super(...a);window.fallFollowGame=this;}};
    }});
  });
  await page.goto('/?mode=endless&seed=17');
  await expect(page.getByRole('button',{name:'Sound: On'})).toBeVisible();
  const button=page.getByRole('button',{name:'Double Santa speed'});
  if(speed===2){
    if(isMobile)await button.tap();else await button.click();
  }
  await expect(button).toHaveText(speed+'×');
  const proof=await page.evaluate(()=>{

    const g=window.fallFollowGame,s=g.scene.getScene('EndlessScene'),r=s.run;
    g.scene.pause('EndlessScene');s.started=true;r.extend=()=>{};
    const view=s.heightPx,peak=1100;
    const p={id:8,x:50,y:peak-view*.7+36,width:190};
    const last={id:10,x:310,y:1000,width:90};
    r.player={x:338,y:last.y,landed:true,direction:1,vy:0,ticks:0,cut:false};
    r.heightCamera=last.y-view*.36;r.platforms=[p,last];r.specials=[];
    r.anchors.set(p.id,{platform:p,pose:{...r.player,x:145,y:p.y}});
    r.anchors.set(last.id,{platform:last,pose:r.player});
    const tick=()=>{s.accumulator=0;s.update(s.time.now,17);};
    tick();
    r.heightCamera=peak;
    r.player={...r.player,x:35,y:peak+view*.16,vy:-380,direction:1,landed:false,cut:true};
    r.highest=r.player.y;
    s.sceneryHeight=r.highest;
    const record=r.highest;
    tick();
    const waited=r.heightCamera===peak;
    let hidden=!r.platforms.includes(p)&&s.screenY(p.y)>=view;
    let visible=false,beforeContact=false;
    for(let i=0;i<125&&!r.player.landed;i++){
      tick();
      const y=s.screenY(p.y);
      if(!r.platforms.includes(p)&&y>=view)hidden=true;
      if(hidden&&y<view&&r.platforms.includes(p)){
        visible ||= s.platforms.some(o=>o.visible&&o.x===p.x&&o.y===y);
        beforeContact ||= r.player.y>p.y;
      }
    }
    const result={waited,hidden,visible,beforeContact,landed:r.player.landed&&r.player.y===p.y,
      stillRecord:r.highest===record&&s.sceneryHeight>=record-.001,normalCamera:r.heightCamera<peak,
      lives:r.extraLives};
    const pad={id:-18,x:0,y:520,width:400,kind:'boost'};
    r.platforms=[];r.specials=[pad];r.parkedAnchors=[];r.parkedSpecials=[];
    r.player={x:217,y:pad.y,landed:true,direction:1,vy:0,ticks:0,cut:false};
    r.heightCamera=Math.max(0,pad.y-view*.36);r.resetLookback();
    let launched=false,out=false,returned=false;
    for(let i=0;i<190&&!r.over;i++){
      tick();
      launched ||= !!r.boostLaunch;
      if(!r.specials.includes(pad)){
        if(s.screenY(pad.y)>=view)out=true;
      }else if(out&&s.screenY(pad.y)<view&&r.player.y>pad.y){
        returned=s.platforms.some(o=>o.visible&&o.x===pad.x&&o.y===s.screenY(pad.y));
        break;
      }
    }
    return {...result,launched,out,returned};
  });
  expect(proof).toMatchObject({waited:true,hidden:true,visible:true,beforeContact:true,landed:true,stillRecord:true,
    normalCamera:true,lives:3,launched:true,out:true,returned:true});
  if(isMobile) await page.locator('canvas').screenshot({path:info.outputPath(`shared-fall-${speed}x.png`),scale:'css'});
});
