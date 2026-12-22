const {test,expect}=require('@playwright/test');
test('challenge skies blend behind the normal game and never replace the standard finale',async({page},info)=>{
  await page.addInitScript(()=>{
    Object.defineProperty(window,'Phaser',{configurable:true,set(engine){
      Object.defineProperty(window,'Phaser',{value:engine,writable:true,configurable:true});
      const Game=engine.Game;
      engine.Game=class extends Game {constructor(...args){super(...args);window.challengeTestGame=this;}};
    }});
  });
  await page.emulateMedia({reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto('/?mode=endless&seed=77');
  await expect(page.getByRole('button',{name:'Sound: On'})).toBeVisible();
  const sample=(meters,enable,time=0)=>page.evaluate(({meters,enable,time})=>{
    const game=window.challengeTestGame,s=game.scene.getScene('EndlessScene');
    game.scene.pause('EndlessScene');
    s.scenery.paint(meters*10,meters*10-200,time,enable);
    return s.scenery.challenge.layers.filter(p=>p.visible).map(p=>({
      key:p.texture.key,alpha:p.alpha,y:p.y,behind:p.depth<s.santa.depth
    }));
  },{meters,enable,time});
  expect(await sample(7050,false)).toEqual([]);
  expect(await sample(6999,true)).toEqual([]);
  for(const [meters,stage] of [[7140,'pulsar'],[8140,'magnetar'],[8940,'black-hole'],[9940,'white-hole']]){
    const present=await sample(meters,true);
    expect(present).toMatchObject([{key:'challenge-sky-v1-'+stage,alpha:1,behind:true}]);
    expect(await sample(meters,true,4000)).toEqual(present);
    await page.locator('canvas').screenshot({path:info.outputPath(stage+'.png')});
  }
  expect(await sample(8070,true)).toMatchObject([
    {key:'challenge-sky-v1-pulsar',alpha:1},{key:'challenge-sky-v1-magnetar',alpha:.5}
  ]);
  expect(await sample(7000,false)).toEqual([]);
  expect(errors).toEqual([]);
});
