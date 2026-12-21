const {test,expect}=require('@playwright/test');

test('holding one button in the early ascent earns the long jump cue on desktop and touch',async({page,isMobile},info)=>{
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
    Object.defineProperty(window,'Phaser',{configurable:true,set(p){
      Object.defineProperty(window,'Phaser',{value:p,configurable:true,writable:true});
      const Game=p.Game;p.Game=class extends Game{constructor(...args){super(...args);window.holdSkillGame=this;}};
    }});
  });
  await page.goto('/?mode=endless&seed=77');
  await expect(page.getByRole('button',{name:'Sound: On'})).toBeVisible();
  await page.evaluate(()=>{
    const s=window.holdSkillGame.scene.getScene('EndlessScene'),r=s.run;
    r.highest=12010;r.heightCamera=11895;r.giftItems=[];r.specials=[];
    r.player={x:165,y:12000,direction:1,vy:0,ticks:0,cut:false,landed:true};
    r.platforms=[{id:701,x:106,y:12000,width:215},{id:702,x:240,y:12360,width:80,kind:'long-shelf'}];
    const tick=r.tick.bind(r);
    r.tick=h=>{
      tick(h);
      if(r.longJump&&!window.holdSignal) window.holdSignal={...r.longJump,vy:r.player.vy};
    };
    s.paint();
  });
  const canvas=page.locator('canvas');
  let pointer;
  if(isMobile){
    pointer=await page.context().newCDPSession(page);
    const box=await canvas.boundingBox();
    await pointer.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x+115,y:box.y+305}]});
  }else await page.keyboard.down('Space');
  try{
    await expect.poll(()=>page.evaluate(()=>{
      const s=window.holdSkillGame.scene.getScene('EndlessScene');
      return {signal:window.holdSignal,shelf:s.platforms.some(p=>p.visible&&p.x===240&&p.tintTopLeft===0xf3f7fc)&&!s.marks.some(m=>m.visible&&m.text==='⇧'),stars:s.children.list.filter(o=>o.name==='air-skill-spark').length};
    }),{intervals:[20,35,60]}).toMatchObject({signal:{vy:expect.any(Number)},shelf:true});
    if(isMobile) await canvas.screenshot({path:info.outputPath('long-jump-cue.png'),scale:'css'});
  }finally{
    if(pointer) await pointer.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    else await page.keyboard.up('Space');
  }
  expect(errors).toEqual([]);
});
