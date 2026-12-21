const {test,expect}=require('@playwright/test');

async function boot(page){
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
    Object.defineProperty(window,'Phaser',{configurable:true,set(p){
      Object.defineProperty(window,'Phaser',{value:p,configurable:true,writable:true});
      const Game=p.Game;p.Game=class extends Game{constructor(...args){super(...args);window.spaceHopGame=this;}};
    }});
  });
  await page.goto('/?mode=endless&seed=77');
  await expect(page.getByRole('button',{name:'Sound: On'})).toBeVisible();
  return errors;
}

test('fresh airborne input at 2000m lights the aerial jump and marks an optional shelf',async({page,isMobile},info)=>{
  const errors=await boot(page);
  const canvas=page.locator('canvas');
  await page.evaluate(()=>{
    const s=window.spaceHopGame.scene.getScene('EndlessScene'),r=s.run;
    s.started=true;
    r.highest=20100;r.heightCamera=20010;r.giftItems=[];
    r.player={x:180,y:20095,direction:1,vy:-95,ticks:18,cut:true,landed:false};
    r.specials=[{id:-7104,x:245,y:20245,width:84,kind:'air-shelf'}];
    const tick=r.tick.bind(r);
    r.tick=held=>{
      tick(held);
      if(r.airJump) window.spaceHopLaunch={...r.airJump,velocity:r.player.vy};
    };
    s.paint();
  });
  await (isMobile?canvas.tap({position:{x:145,y:320}}):page.keyboard.press('Space'));
  await expect.poll(()=>page.evaluate(()=>{
    const s=window.spaceHopGame.scene.getScene('EndlessScene');
    return {event:window.spaceHopLaunch,shelf:s.platforms.some(p=>p.visible&&p.x===245&&p.tintTopLeft===0xf3f7fc)&&!s.marks.some(m=>m.visible&&m.text==='↟'),stars:s.children.list.filter(o=>o.name==='air-skill-spark').length,last:s.run.airJumpReady};
  })).toMatchObject({event:{velocity:858},shelf:true,last:false});
  if(isMobile) await canvas.screenshot({path:info.outputPath('space-hop.png'),scale:'css'});
  expect(errors).toEqual([]);
});

test('falling parcel is rendered during descent and can award the same gift milestone',async({page},info)=>{
  const errors=await boot(page);
  const result=await page.evaluate(()=>{
    const game=window.spaceHopGame,s=game.scene.getScene('EndlessScene'),r=s.run;
    game.scene.pause('EndlessScene');
    r.highest=8500;r.heightCamera=8300;
    r.gifts=9;r.giftItems=[];r.specials=[];
    r.player={x:198,y:8500,vy:-35,direction:1,ticks:8,cut:true,landed:false};
    r.fallingGift.warning={x:200,at:r.frames+1};
    s.started=true;s.accumulator=0;s.update(s.time.now,17);
    const launched={...r.fallingGift.parcel};
    r.fallingGift.parcel={...launched,x:200,y:r.player.y+29};
    s.paint();
    const before=s.giftPool.some(p=>p.visible&&p.x===r.fallingGift.parcel.x&&p.y===s.screenY(r.fallingGift.parcel.y));
    s.accumulator=0;s.update(s.time.now,17);
    return {before,launch:launched.id,parcel:r.fallingGift.parcel,gifts:r.gifts,stock:r.extraLives,
      awarded:s.children.list.filter(o=>o.name==='life-award-star').length};
  });
  expect(result).toMatchObject({before:true,launch:-100000000,parcel:undefined,gifts:10,stock:4});
  expect(result.awarded).toBeGreaterThan(1);
  expect(errors).toEqual([]);
});

test('spike contact uses the Classic hit frame before a same-place upward rescue',async({page,isMobile},info)=>{
  const errors=await boot(page);
  const impact=await page.evaluate(()=>{
    const game=window.spaceHopGame,s=game.scene.getScene('EndlessScene'),r=s.run;
    game.scene.pause('EndlessScene');
    r.specials=[{id:-303,x:129,y:92,width:142,kind:'spike'}];
    r.player={x:198,y:92,vy:0,direction:1,ticks:0,cut:false,landed:true};
    r.highest=105;r.heightCamera=0;s.started=true;s.accumulator=0;
    s.update(s.time.now,17);
    return {stun:r.spikeStun,frame:Number(s.santa.frame.name),rescue:r.rescue,stock:r.extraLives};
  });
  expect(impact.stun).toMatchObject({platformId:-303,y:92,totalTicks:12});
  expect(impact.frame).toBe(4);
  expect(impact.rescue).toBeUndefined();
  expect(impact.stock).toBe(3);
  if(isMobile) await page.locator('canvas').screenshot({path:info.outputPath('spike-classic-hit.png'),scale:'css'});
  const launch=await page.evaluate(()=>{
    const s=window.spaceHopGame.scene.getScene('EndlessScene'),r=s.run;
    for(let n=0;n<15&&r.spikeStun;n++){s.accumulator=0;s.update(s.time.now,17);}
    const event={...r.rescue};
    s.accumulator=0;s.update(s.time.now,17);
    return {event,height:r.player.y,phase:r.rescueFlight?.phase,stock:r.extraLives};
  });
  expect(launch).toMatchObject({event:{x:impact.stun.x,y:impact.stun.y,remainingLives:2},phase:'rise',stock:2});
  expect(launch.height).toBeGreaterThan(impact.stun.y);
  expect(errors).toEqual([]);
});
