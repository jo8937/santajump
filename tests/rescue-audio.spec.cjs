const {test,expect}=require('@playwright/test');

for(const [mode,clicks,volume] of [['On',0,.78],['Quiet',1,.08],['Muted',2,null]]){
  test(`star rescue cue follows the ${mode} setting and plays only with the burst`,async({page,isMobile})=>{
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>{
      Object.defineProperty(window,'Phaser',{configurable:true,set(p){
        Object.defineProperty(window,'Phaser',{value:p,configurable:true,writable:true});
        const Game=p.Game;p.Game=class extends Game{constructor(...a){super(...a);window.rescueAudioGame=this;}};
      }});
    });
    await page.goto('/?mode=endless&seed=77');
    const button=page.locator('#endless-audio');
    await expect(button).toHaveAccessibleName('Sound: On');
    for(let i=0;i<clicks;i++)await button.click();
    await expect(button).toHaveAccessibleName('Sound: '+mode);
    await page.evaluate(()=>{
      const s=window.rescueAudioGame.scene.getScene('EndlessScene');
      const calls=window.starCalls={sounds:[],burstAt:null,cached:s.cache.audio.exists('star-rescue'),key:s.soundRescue.key};
      const play=s.soundRescue.play.bind(s.soundRescue),burst=s.burstRescue.bind(s);
      s.soundRescue.play=(config)=>{calls.sounds.push({volume:config.volume,at:s.time.now});return play(config);};
      s.burstRescue=(...a)=>{calls.burstAt=s.time.now;return burst(...a);};
    });
    const canvas=page.locator('canvas');
    if(isMobile) await canvas.tap({position:{x:150,y:310}});else await canvas.click({position:{x:150,y:310}});
    await expect.poll(()=>page.evaluate(()=>window.rescueAudioGame.scene.getScene('EndlessScene').run.frames)).toBeGreaterThan(0);
    expect(await page.evaluate(()=>window.starCalls.sounds)).toEqual([]);
    await page.evaluate(()=>{
      const s=window.rescueAudioGame.scene.getScene('EndlessScene'),r=s.run;
      r.player={...r.player,y:r.heightCamera-s.heightPx,vy:-10,landed:false,cut:true};
    });
    await expect.poll(()=>page.evaluate(()=>window.starCalls.burstAt)).not.toBeNull();
    const event=await page.evaluate(()=>window.starCalls);
    expect(event.cached).toBe(true);
    expect(event.key).toBe('star-rescue');
    if(volume===null)expect(event.sounds).toEqual([]);
    else expect(event.sounds).toEqual([{volume,at:event.burstAt}]);
    expect(errors).toEqual([]);
  });
}
