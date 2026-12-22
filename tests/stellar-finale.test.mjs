import test from 'node:test';
import assert from 'node:assert/strict';
import {Run,BOOST_SPEED,startingMotion,screenY,step,planSkillLedge} from '../src/santa/endless/ascent.ts';

function climb(r){
  const startLives=r.extraLives;
  let worm=0,maxWorld=0,skills={wall:0,air:0,dive:0},apices=[],launch,visited=0;
  let steady=0,maxLandingPan=0,bonuses=0,whiteGates=0,debrisNotices=0;
  while(!r.homeStarLanded&&visited++<260&&!r.over){
    const n=r.anchors.get(r.floor+1), from=r.floor;
    assert.ok(n,'generated successor '+r.floor);
    if(n.platform.skillHint){
      const approach=r.anchors.get(from);
      assert.ok(approach&&n.platform.y-approach.platform.y>=328,'a challenge ledge must exceed normal jump height');
    }
    const rec=n.stellarRecipe;
    for(let i=0;i<290&&r.floor===from&&!r.homeStarLanded;i++){
      const t=rec?.tap,before=r.heightCamera;
      r.tick(i<(rec?.hold??n.releaseAfter??10)||(t!==undefined&&i>=t&&i<rec.release));
      assert.ok(!r.reverseDive&&!r.boostLaunch?.dive,'the required route never uses diveback');
      if(n.platform.skillHint&&r.floor===n.platform.id)maxLandingPan=Math.max(maxLandingPan,r.heightCamera-before);
      if(n.platform.steadyStellar&&n.platform.skillHint){
        assert.ok(rec?.tap!==undefined,'the steady gate still needs a skill');
      }
      if(r.meteor?.started===r.frames&&r.highest>=70000){
        const pad=r.specials.find(p=>p.id===r.meteor.platformId);
        assert.ok(pad?.id<0,'only optional pads are targeted');
        if(pad.y>=70000){
          assert.ok(pad.stellarDebris,'only safe extra stellar side pads are targets');
          debrisNotices++;
        }
      }
      if(r.wormholeLaunch){
        launch=r.wormholeLaunch;worm++;
        assert.ok(launch.speed>BOOST_SPEED);
        apices.push(0);
      }
      if(launch) {
        apices[apices.length-1]=Math.max(apices.at(-1),r.player.y-launch.y);
        if(r.player.landed)launch=undefined;
      }
      assert.ok(r.extraLives>=startLives&&!r.rescue&&!r.over,'scripted route should not spend a hat');
      maxWorld=Math.max(maxWorld,r.platforms.length+r.specials.length);
    }
    assert.ok(r.floor>from||r.homeStarLanded,'landed beyond '+from+' at '+r.highest);
    if(n.platform.diveBonus&&r.floor===n.platform.id)bonuses++;
    if(n.platform.skillHint&&r.floor===n.platform.id){
      skills[n.platform.skillHint]++;
      if(n.platform.y>=88000&&n.platform.y<94000)assert.equal(n.platform.width,98);
      if(n.platform.y>=98000)whiteGates++;

      if(n.platform.steadyStellar){
        assert.equal(worm,1,'only the first gate after the first wormhole');
        steady++;
      }
    }
  }
  assert.ok(r.homeStarLanded);
  return {worm,skills,maxWorld,apices,steady,maxLandingPan,bonuses,whiteGates,debrisNotices};
}

for(const [seed,view] of [[1,480],[2,640],[77,480],[42,640],[1983,800],[2019,460],[12,360],[156,660]]){
  test(`stellar route clears without a rescue on seed ${seed}/${view}`,()=>{
    const r=new Run(seed,view,true,true,true);
    assert.ok(r.startPracticeAt(7000));
    assert.ok(r.stellarActive);
    assert.ok(!r.homeStarLanded);
    const {worm,skills,maxWorld,apices,steady,maxLandingPan,bonuses,whiteGates,debrisNotices}=climb(r);
    assert.ok(whiteGates>=2&&whiteGates<=3,`White Hole ledges: ${whiteGates}`);
    assert.ok(debrisNotices>0,'sees live stellar meteor warnings');
    assert.equal(steady,1);
    assert.ok(maxLandingPan<=5.51,String(maxLandingPan));
    assert.equal(worm,3);
    assert.ok(apices.every(y=>y>=2000&&y<=3000), JSON.stringify(apices));
    assert.ok(skills.wall>0&&skills.air>0&&skills.dive===0&&bonuses>0,JSON.stringify({skills,bonuses}));
    assert.ok(maxWorld<50);
    assert.equal(r.highest,100000);
    const sequel=r.nextSky();
    assert.equal(sequel.skyLap,2);
    assert.equal(sequel.scoreHeight,100000);
    assert.notEqual(sequel.mapSeed,r.mapSeed);
    assert.equal(sequel.extraLives,r.extraLives);
    assert.equal(sequel.gifts,r.gifts);
    assert.equal(sequel.skillPeak,70000);
    assert.equal(sequel.player.y,0);
  });
}

function approachPulsarGate(seed,view){
  const r=new Run(seed,view,true,true,true);
  assert.ok(r.startPracticeAt(7000));
  for(let row=0;row<44;row++){
    const n=r.anchors.get(r.floor+1),from=r.floor;
    assert.ok(n);
    if(n.platform.steadyStellar&&n.platform.skillHint)return {r,n};
    const rec=n.stellarRecipe;
    for(let i=0;i<250&&r.floor===from;i++){
      r.tick(i<(rec?.hold??n.releaseAfter)||(rec?.tap!==undefined&&i>=rec.tap&&i<rec.release));
      assert.ok(!r.rescue&&!r.over);
    }
    assert.ok(r.floor>from);
  }
  assert.fail('no first post-wormhole gate');
}

for(const [seed,view,move] of [[77,360,'air'],[2019,460,'wall']]){
  test(`the steady Pulsar gate needs height, accepts ${move}, and the camera chases in flight`,()=>{
    const {r,n}=approachPulsarGate(seed,view),from=r.floor;
    const base=r.platforms.find(p=>p.id===from);
    // No release timing of the normal (unskilled) jump reaches this shelf.
    for(let hold=1;hold<=64;hold++){
      let p=r.player;
      for(let i=0;i<110;i++){
        p=step(p,i<hold,[base,n.platform]);
        assert.ok(p.y<n.platform.y);
        if(p.landed)break;
      }
    }
    const rec=move==='wall'?planSkillLedge(r.player,base,n.platform.id,'wall',view)?.recipe:n.stellarRecipe;
    assert.ok(rec);
    const old=r.heightCamera;
    let chase=0,edge=0,seen=false,parked=false;
    for(let i=0;i<200&&r.floor===from;i++){
      const before=r.heightCamera;
      r.tick(i<rec.hold||i>=rec.tap&&i<rec.release);
      seen||=Boolean(move==='wall'?r.wallJump:r.airJump);
      parked||=r.parkedAnchors.some(a=>a.platform===base||a.platform===n.platform);
      if(!r.player.landed){
        chase=Math.max(chase,r.heightCamera-old);
        assert.ok(screenY(r.player.y,r.heightCamera,view)>30,'foreground follows the airborne player');
      }else edge=Math.abs(r.heightCamera-before);
      assert.ok(!r.rescue&&!r.over);
    }
    assert.ok(seen&&parked);
    assert.ok(chase>300,'the camera advances before the landing');
    assert.ok(edge<6,'settled landing should not release a camera snap');
    assert.ok(r.floor>=n.platform.id,'a higher actual touchdown is also valid');
  });
}

for(const [seed,view] of [[77,360],[1,480],[42,640],[2019,460],[12,360],[1983,800]]){
  test(`the optional dive return charges once and reconnects safely on ${seed}/${view}`,()=>{
    const r=new Run(seed,view,true,true,true);
    assert.ok(r.startPracticeAt(8000));
    const hats=r.extraLives;
    let landed,dived=false;
    for(let row=0;row<70&&!landed;row++){
      const n=r.anchors.get(r.floor+1),from=r.floor;
      assert.ok(n);
      const rec=n.diveRecipe??n.stellarRecipe;
      for(let i=0;i<260&&r.floor===from;i++){
        r.tick(i<(rec?.hold??n.releaseAfter)||(rec?.tap!==undefined&&i>=rec.tap&&i<rec.release));
        if(r.reverseDive)dived=true;
        assert.ok(r.extraLives>=hats&&!r.rescue&&!r.over);
      }
      assert.ok(r.floor>from);
      if(n.diveRecipe&&r.floor===n.platform.id)landed=n.platform;
    }
    assert.ok(dived&&landed?.diveBonus);
    assert.ok(!landed.skillHint);
    assert.equal(r.chargedDivePad,landed.id);
    r.tick(false);
    assert.equal(r.boostLaunch?.dive,true);
    assert.equal(r.boostLaunch?.platformId,landed.id);
    assert.equal(r.chargedDivePad,undefined);
    let apex=r.player.y;
    for(let i=0;i<180&&!r.player.landed;i++){
      r.tick(false);
      assert.ok(!r.boostLaunch?.dive&&!r.rescue&&!r.over);
      apex=Math.max(apex,r.player.y);
    }
    assert.ok(apex-landed.y>=980&&apex-landed.y<1010);
    assert.ok(r.player.landed&&r.player.y>landed.y);
  });
}

test('a dive pad charges at 2× and launches on the next world tick, not in the second landing substep',()=>{
  const r=new Run(77,640);
  const pad={id:88,x:95,y:81000,width:210,diveBonus:true};
  r.extend=()=>{};
  r.platforms=[pad];r.specials=[];
  r.highest=81002;r.heightCamera=80820;r.santaSpeed=2;
  r.player={...startingMotion(),y:81002,vy:-320,landed:false,cut:true};
  r.diveReturnedThisFlight=true; // Airborne dive was evaluated on the previous frame.
  r.tick(false);
  assert.equal(r.chargedDivePad,pad.id);
  assert.equal(r.boostLaunch,undefined);
  assert.ok(r.player.landed);
  r.tick(false);
  assert.equal(r.boostLaunch?.dive,true);
  assert.ok(r.player.vy>1500);
  r.tick(false);
  assert.equal(r.boostLaunch,undefined);
});

test('high ledges are solid regardless of skill history and do not cap the height or block later platforms',()=>{
  for(const target of ['wall','air','skip']){
    const r=new Run(77,600,false,true,true);
    r.extend=()=>{};
    const base={id:71,x:12,y:80700,width:376},hint={...base,id:72,y:81200,skillHint:target==='air'?'air':'wall'};
    const roof={...base,id:73,y:81350};
    r.platforms=[base,hint,roof];r.specials=[];
    const landing=target==='skip'?roof:hint;
    r.highest=hint.y-10;r.heightCamera=landing.y-300;r.floor=71;
    r.player={...startingMotion(),y:landing.y+4,vy:-420,landed:false,cut:true};
    r.tick(false);
    assert.equal(r.player.y,landing.y);
    assert.ok(r.player.landed);
    assert.equal(r.floor,landing.id);
    assert.equal(r.highest,landing.y);
    assert.ok(!r.wallJump&&!r.airJump);
  }
});

test('10,000m requires touchdown; 7,000m no longer triggers a clear',()=>{
  const r=new Run(77,600,false,true,true);
  r.extend=()=>{};
  r.highest=70000;r.heightCamera=69800;
  r.player={...startingMotion(),y:70002,vy:-220,landed:false,cut:true};
  r.tick(false);
  assert.ok(!r.homeStarLanded);
  r.highest=99960;r.heightCamera=99800;
  r.player={...r.player,y:99999,vy:300,landed:false};
  r.tick(false);
  assert.equal(r.highest,100000);
  assert.ok(!r.homeStarLanded);
  r.player={...r.player,y:100002,vy:-220,landed:false};
  r.tick(false);
  assert.ok(r.homeStarLanded);
});

test('black-hole lookback leaves a single fragile footing and never beyond 1.2 screens',()=>{
  const r=new Run(77,500,true,true,true);
  assert.ok(r.startPracticeAt(8800));
  const base=r.anchors.get(r.floor).platform;
  r.heightCamera=base.y;
  const shallow={id:5001,x:0,y:base.y-120,width:400};
  const deep={id:-5002,x:0,y:base.y-220,width:400};
  r.specials=[shallow,deep];r.visibleCamera=base.y-230;
  r.previouslyVisible=new Set([shallow,deep]);
  r.pruneBelowView();
  assert.ok(r.parkedSpecials.includes(shallow));
  assert.ok(!r.parkedSpecials.includes(deep));
  assert.equal(shallow.melt,2);
  assert.ok(shallow.meltFragile);
  assert.equal(screenY(shallow.y,base.y,500),520);
  r.heightCamera=base.y-70;
  r.refreshLookback();
  assert.ok(r.specials.includes(shallow));
  r.armFragileFooting(shallow);
  r.player={...startingMotion(),y:shallow.y};
  r.moveSanta(true,true,true);
  assert.ok(!r.specials.includes(shallow));
});

test('lap 2 retires an invisible ledge permanently and stops descent tracking',()=>{
  const first=new Run(1,600,false,true,true);
  first.highest=100000;first.homeStarLanded=true;
  const r=first.nextSky();
  const p=r.platforms[0];
  r.heightCamera=119;
  r.pruneBelowView();
  assert.ok(r.platforms.includes(p),'still partially on screen');
  r.heightCamera=124;
  r.pruneBelowView();
  assert.ok(!r.platforms.includes(p));
  assert.ok(!r.parkedAnchors.some(a=>a.platform===p));
  r.player={...startingMotion(),y:-38,landed:false,vy:-130};
  r.followDescent();
  assert.equal(r.heightCamera,124);
});
