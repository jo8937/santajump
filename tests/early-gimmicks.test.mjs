import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BOOST_SPEED, PLATFORM_WIDTHS, Run, SPIKE_STUN_TICKS, SPIKE_RUNWAY_METERS, blinkState,
  planNext, routeMotif, seedRandom, startingMotion, startingPlatform, step, spikeBounds, verifyRunway,
} from '../src/santa/endless/ascent.ts';

function initial(seed=77,view=640) {
  const run=new Run(seed,view),rand=seedRandom(seed);
  let pose=startingMotion(),base=startingPlatform;
  return {
    run,
    ascend(id) {
      const next=planNext(pose,id,rand,base);
      for(let tick=0;tick<115&&run.floor<id;tick++){
        run.tick(tick<next.releaseAfter);
        assert.equal(run.spikeHit,undefined,'required route avoids spike damage');
      }
      assert.equal(run.floor,id,'required landing');
      assert.deepEqual(run.player,next.landed);
      pose=next.landed;base=next.platform;
      return next;
    }
  };
}

test('four early motifs have readable rhythms, real wall rebounds, and four widths',()=>{
  const widths=new Set;
  let spikes=0, blink=0, bypass=0, walls=0, earlySizes=0;
  for(let seed=1;seed<=120;seed++){
    const {run,ascend}=initial(seed);
    const options=new Map;
    let prior=startingMotion(), bounces=0;
    const rhythm=[],firstWidths=[];
    for(let id=1;id<=45;id++){
      const hint=ascend(id);
      if(routeMotif(id)==='short-short-long'){rhythm.push(hint.platform.y-prior.y);firstWidths.push(hint.platform.width);}
      if(routeMotif(id)==='wall-rebound'&&prior.direction!==hint.landed.direction)bounces++;
      if(id>=3&&id<=18) widths.add(hint.platform.width);
      for(const p of run.specials)options.set(-p.id,p.kind);
      prior=hint.landed;
    }
    assert.ok(rhythm[2]>Math.max(rhythm[0],rhythm[1])+15,'a higher third jump');
    earlySizes+=Number(firstWidths[0]===74&&firstWidths[1]===56&&firstWidths[2]===114);
    walls+=Number(bounces>0);
    spikes+=Number([...options].some(([id,kind])=>id<=9&&kind==='spike'));
    blink+=Number([...options].some(([i,k])=>i<=13&&k==='blink'));
    bypass+=Number([...options].some(([i,k])=>i<=18&&k==='boost'));
  }
  assert.equal(walls,120);
  assert.ok(earlySizes>=115);
  assert.equal(spikes,0);
  assert.ok(blink>=115,'early timing opportunities');
  assert.ok(bypass>=100,'early validated fast paths');
  assert.deepEqual([...widths].sort((a,b)=>a-b),[...PLATFORM_WIDTHS]);
});

test('blink visibly warns, loses support without a phantom jump, and becomes solid again',()=>{
  const p={id:-12,x:110,y:130,width:100,kind:'blink'};
  const firstGhost=Array.from({length:492},(_,i)=>i+1).find(i=>blinkState(p,i-1).phase==='fading'&&blinkState(p,i).phase==='ghost');
  const lastFade=blinkState(p,firstGhost-1);
  assert.equal(lastFade.solid,true);
  assert.ok(lastFade.alpha>=.60);
  assert.deepEqual(blinkState(p,firstGhost),{solid:false,phase:'ghost',alpha:.28});
  const nextSolid=Array.from({length:246},(_,i)=>firstGhost+i).find(i=>blinkState(p,i).solid);
  assert.ok(nextSolid-firstGhost>=90);
  const fixture=(frame,landed)=>{
    const run=new Run(8);run.specials=[{...p}];run.frames=frame;
    run.player={x:152,y:p.y+(landed?0:1),direction:1,vy:landed?0:-110,ticks:4,cut:false,landed};
    return run;
  };
  const lost=fixture(firstGhost-1,true);
  lost.tick(true);
  assert.equal(lost.player.landed,false);
  assert.ok(lost.player.vy<0);
  const ghost=fixture(firstGhost+2,false);
  ghost.tick(false);
  assert.equal(ghost.player.landed,false);
  const real=fixture(nextSolid-1,false);
  real.tick(false);
  assert.equal(real.player.landed,true);
  assert.equal(real.player.y,p.y);
});

test('only the middle of the long spike runway hurts, with a real walking hit and safe ends',()=>{
  const pad={id:-3,x:40,y:120,width:126,kind:'spike'};
  assert.deepEqual(spikeBounds(pad),{x:91,width:24});
  const on=(x,y,vy,landed=false,withRescue=true)=>{
    const run=new Run(8);run.specials=[pad];
    if(!withRescue)run.stock=0;
    run.player={x,y,vy,direction:1,ticks:8,cut:!landed,landed};
    run.tick(false);
    return run;
  };
  const upward=on(103,119,280);
  assert.equal(upward.spikeHit,undefined);
  assert.equal(upward.over,false);
  for(const x of [57,144]){
    const end=on(x,121,-240);
    assert.equal(end.player.landed,true);
    assert.equal(end.player.y,pad.y);
    assert.equal(end.spikeHit,undefined);
  }
  const center=on(103,121,-250);
  assert.equal(center.spikeHit.platformId,pad.id);
  assert.equal(center.spikeStun.ticksLeft,SPIKE_STUN_TICKS);
  assert.equal(center.over,false);
  const walk=on(75,120,0,true,false);
  assert.equal(walk.spikeHit.platformId,pad.id);
  assert.equal(walk.over,false);
  for(let f=0;f<SPIKE_STUN_TICKS;f++)walk.tick(false);
  assert.equal(walk.over,true);
});

test('a spike hit freezes the actual death pose, then rescues upward from that exact spot',()=>{
  const {run,ascend}=initial(77,640);
  let pad;
  for(let i=1;i<240&&!pad;i++){
    ascend(i);
    pad=run.specials.find(p=>p.kind==='spike');
  }
  assert.ok(pad);
  run.player={...startingMotion(),x:pad.x+pad.width/2,y:pad.y+1,vy:-150,landed:false};
  run.tick(false);
  assert.ok(run.spikeHit);
  assert.ok(run.spikeStun);
  const {x,y,frame}=run.spikeHit,peak=run.highest,gifts=run.gifts,stock=run.extraLives;
  const samePose={...run.player};
  for(let tick=1;tick<SPIKE_STUN_TICKS;tick++){
    run.tick(true);
    assert.equal(run.frames,frame);
    assert.deepEqual(run.player,samePose);
    assert.equal(run.highest,peak);
    assert.equal(run.gifts,gifts);
    assert.equal(run.extraLives,stock);
    assert.equal(run.rescue,undefined);
  }
  run.tick(true);
  assert.equal(run.spikeStun,undefined);
  assert.equal(run.rescue?.cause,'spike');
  assert.equal(run.rescue?.x,x);
  assert.equal(run.rescue?.y,y);
  assert.equal(run.extraLives,stock-1);
  const safe=run.platforms.find(p=>p.id===run.rescue.platformId);
  assert.ok(safe&&safe.id>=0);
  run.tick(true);
  assert.ok(run.player.y>y);
  for(let tick=1;tick<100&&run.rescueFlight;tick++)run.tick(true);
  assert.equal(run.over,false);
  assert.equal(run.player.y,safe.y);
  assert.equal(run.rescueLanding?.platformId,safe.id);
});

test('seeded midgame spike runways can be approached, tapped across, then rejoin the true main path',()=>{
  for(const seed of [1,5,77,120,2026]){
    const {run,ascend}=initial(seed,640);
    let base=startingPlatform,checked=false;
    for(let id=1;id<=240;id++){
      const pad=run.specials.find(p=>p.kind==='spike'&&-p.id===id);
      if(!pad){base=ascend(id).platform;continue;}
      const main=run.platforms.find(p=>p.id===id);
      assert.ok(main&&pad.width>=126&&pad.y>=SPIKE_RUNWAY_METERS*10);
      const route=verifyRunway(run.player,base,main,pad,true,undefined,run.specials);
      assert.ok(route&&route.hop>=3&&route.hop<=5,'a quick tap crosses');
      const initialStock=run.extraLives;
      const move=(ticks,hold=0)=>{
        for(let t=0;t<ticks;t++){
          run.tick(t<hold);
          assert.equal(run.spikeHit,undefined);
          assert.equal(run.over,false);
        }
      };
      move(route.wait);move(route.approach,route.hold);
      assert.ok(run.player.landed&&run.player.y===pad.y);
      const firstSide=Math.sign(run.player.x-(pad.x+pad.width/2));
      move(route.walk);
      const farWingByHold=(()=>{
        let normal=run.player;
        for(let i=0;i<102;i++){
          normal=step(normal,i<26,[...run.platforms,...run.specials]);
          if(normal.landed||normal.y<pad.y-2)break;
        }
        const center=pad.x+pad.width/2;
        return normal.landed&&normal.y===pad.y&&normal.x>pad.x-15&&normal.x<pad.x+pad.width+15&&
          Math.sign(normal.x-center)===-firstSide&&Math.abs(normal.x-center)>=27;
      })();
      assert.equal(farWingByHold,false,'held jump cannot substitute the short hop from the marker');
      move(route.cross,route.hop);
      assert.ok(run.player.landed&&run.player.y===pad.y);
      assert.equal(Math.sign(run.player.x-(pad.x+pad.width/2)),-firstSide);
      move(route.exitWait);move(route.exit,route.exitHold);
      assert.ok(run.player.landed&&run.player.y===main.y);
      assert.equal(run.floor,main.id);
      assert.equal(run.extraLives,initialStock);
      checked=true;break;
    }
    assert.ok(checked,'a midgame playable runway exists');
  }
});

test('the offered bypass launches visibly stronger and skips real required steps on the live model',()=>{
  assert.ok(BOOST_SPEED>=1300);
  for(const seed of [1,2,3,5,77]){
    const {run,ascend}=initial(seed,640);
    let planned;
    for(let id=1;id<=18;id++){
      const pad=run.specials.find(p=>p.kind==='boost'&&-p.id===id);
      if(pad){
        const recipe=run.earlyShortcut;
        assert.equal(recipe.platformId,pad.id);
        assert.ok(recipe,'offered pad keeps its known real bypass');
        const startY=pad.y;
        const startFrame=run.frames;
        for(let j=0;j<recipe.wait;j++)run.tick(false);
        for(let j=0;j<recipe.approach;j++)run.tick(j<recipe.hold);
        assert.equal(run.player.y,pad.y);
        assert.equal(run.player.landed,true);
        run.tick(false);
        assert.equal(run.boostLaunch?.platformId,pad.id);
        let peak=run.player.y;
        for(let frame=1;frame<160&&!run.player.landed;frame++){
          run.tick(false);peak=Math.max(peak,run.player.y);
        }
        assert.ok(peak-startY>650,'big boost');
        assert.equal(run.floor,recipe.targetId);
        assert.ok(run.floor-id>=2,'at least a full mandatory step skipped');
        const actualTime=run.frames-startFrame;
        const normal=initial(seed,640);
        for(let i=1;i<id;i++)normal.ascend(i);
        const normalStart=normal.run.frames;
        for(let i=id;i<=run.floor;i++)normal.ascend(i);
        assert.ok(actualTime<normal.run.frames-normalStart,'skip saves time versus main route');
        planned=true;
        break;
      }
      ascend(id);
    }
    assert.equal(planned,true,'fixture seed surfaces its early bypass');
  }
});

test('mixed variants unlock in stages at 400m, 800m and 1,200m',()=>{
  const minY={'moving-ice':4000,'moving-blink':8000,'crumble-boost':12000};
  const seen=new Set;
  for(let seed=1;seed<=12;seed++){
    const {run,ascend}=initial(seed);
    for(let id=1;id<=165;id++){
      ascend(id);
      for(const p of run.specials) if(p.kind in minY){
        assert.ok(p.y>=minY[p.kind],p.kind+' locked early');
        seen.add(p.kind);
      }
    }
  }
  assert.deepEqual([...seen].sort(),Object.keys(minY).sort());
});

test('late mixed pads combine their original effects',()=>{
  const ice={id:-55,x:100,y:120,width:120,kind:'moving-ice',originX:100,travel:20};
  const mixed=new Run(42);mixed.specials=[ice];
  mixed.player={...startingMotion(),x:146,y:120};
  mixed.tick(false);
  assert.ok(mixed.player.x>150,'moving support plus ice slide');
  const boost={id:-70,x:40,y:170,width:100,kind:'crumble-boost'};
  const melting=new Run(42);melting.specials=[boost];
  melting.player={...startingMotion(),x:80,y:172,vy:-250,landed:false};
  melting.tick(false);
  assert.ok(boost.breakAt>melting.frames);
  melting.tick(false);
  assert.equal(melting.boostLaunch?.platformId,boost.id);
  assert.ok(melting.player.vy>1300);
  melting.player={...startingMotion()}; // keep the fixture away from other hazards after testing the launch.
  for(let j=0;j<50;j++)melting.tick(false);
  assert.equal(melting.specials.some(p=>p.id===boost.id),false);
});
