import test from 'node:test';
import assert from 'node:assert/strict';
import {Run,planNext,screenY,seedRandom,startingMotion,startingPlatform,SPIKE_STUN_TICKS} from '../src/santa/endless/ascent.ts';
import {OuterWalker,OUTER_WALKER_METERS,OUTER_WALKER_ARRIVAL_FRAMES} from '../src/santa/endless/outerWalker.ts';

const peak=OUTER_WALKER_METERS*10;
const ledge={id:-111,x:69,y:peak+91,width:76,kind:'ice'};
const direction={top:peak+220,bottom:peak-390,ledges:[ledge],
  path:[{x:370,y:peak+90},{x:380,y:peak} ]};
const state=i=>({...direction,highest:i});

test('Uranus walker arrives above the visible floor, walks continuously over an edge, falls, and never respawns',()=>{
  const walker=new OuterWalker(seedRandom(77));
  walker.tick(state(peak-1));
  assert.equal(walker.state,undefined);
  walker.tick(state(peak));
  assert.equal(OUTER_WALKER_METERS,3600);
  assert.equal(walker.state.phase,'arrival');
  assert.ok(walker.state.x>ledge.x&&walker.state.x<ledge.x+ledge.width);
  assert.equal(walker.contacts(walker.state,direction.top,direction.bottom),false);
  for(let f=0;f<OUTER_WALKER_ARRIVAL_FRAMES;f++) walker.tick(state(peak));
  assert.equal(walker.state.phase,'walking');
  assert.equal(walker.contacts(walker.state,direction.top,direction.bottom),true);
  const start=walker.state.x,sign=walker.state.direction;
  for(let f=0;f<90&&walker.state?.phase==='walking';f++){
    const before=walker.state.x;
    walker.tick(state(peak));
    assert.ok((walker.state.x-before)*sign>0);
    assert.equal(walker.state.y,ledge.y);
  }
  assert.equal(walker.state.phase,'falling');
  assert.ok(Math.abs(walker.state.x-start)>40);
  const departure=walker.state.y;
  walker.tick(state(peak));
  assert.ok(walker.state.y<departure);
  assert.equal(walker.contacts(walker.state,direction.top,direction.bottom),true);
  for(let f=0;f<250;f++)walker.tick(state(peak));
  assert.equal(walker.state,undefined);
  assert.equal(walker.triggered,true);
});

test('unsafe routes, ghost supports, and meteors cannot be selected for the encounter',()=>{
  const walker=new OuterWalker(seedRandom(15));
  walker.tick({...state(peak),unavailableId:ledge.id});
  assert.equal(walker.triggered,false);
  walker.tick({...state(peak),ledges:[{...ledge,kind:'blink'}]});
  assert.equal(walker.triggered,false);
  const crossing=Array.from({length:10},(_,i)=>({x:61+i*12,y:ledge.y}));
  walker.tick({...state(peak),path:crossing});
  assert.equal(walker.triggered,false);
  walker.tick(state(peak));
  assert.equal(walker.state.phase,'arrival');
  walker.tick({...state(peak),ledges:[]});
  assert.equal(walker.state,undefined);
  assert.equal(walker.triggered,true);
});

function replay(seed,view,goal,visit) {
  const run=new Run(seed,view),rng=seedRandom(seed);
  let prev=startingMotion(),base=startingPlatform;
  for(let id=1;id<=600&&run.highest<goal;id++){
    const hint=planNext(prev,id,rng,base);
    for(let f=0;f<115&&run.floor<id;f++){
      run.tick(f<hint.releaseAfter);
      assert.equal(run.walkerHit,undefined);
      if(visit?.(run)===false)return run;
    }
    assert.equal(run.floor,id,'required route still reaches its real next platform');
    assert.deepEqual(run.player,hint.landed);
    prev=hint.landed;base=hint.platform;
  }
  return run;
}

test('on the real primary route the encounter is visible near 3600m and never hits canonical motion',()=>{
  for(const view of [460,640,800]) for(const id of [1,4,7,8,12,21,25,32]){
    let appeared,walked=false,dropped=false;
    const run=replay(Math.imul(id,2654435761),view,41200,live=>{
      const w=live.outerWalker.state;
      if(!w)return;
      if(appeared===undefined){
        appeared=live.highest;
        const y=screenY(w.y,live.heightCamera,view);
        assert.ok(y>view*.07&&y<view*.55,'initial arrival occupies visible playfield');
        const p=live.specials.find(p=>p.id===w.platformId);
        assert.ok(p&&w.x>=p.x&&w.x<=p.x+p.width&&w.y===p.y,'real optional support');
        if(p.kind==='walker-ledge'){
          const row=live.platforms.find(row=>row.y===p.y);
          assert.ok(row&&(p.x+p.width+56<=row.x||p.x>=row.x+row.width+56));
        }
      }
      walked ||= w.phase==='walking';
      dropped ||= w.phase==='falling';
    });
    assert.ok(run.highest>=41200&&appeared>=peak&&appeared<peak+650);
    assert.ok(walked);
    if(view>=640)assert.ok(dropped,'full walk is visible at normal height');
  }
});

test('contact behaves like a spike: hit pose freezes, stock revives right there, zero stock ends the run',()=>{
  for(const withStock of [true,false]){
    const run=replay(77,640,39500,r=>r.outerWalker.state?.phase==='walking'?false:undefined);
    const marker=run.outerWalker.state;
    assert.ok(marker?.phase==='walking');
    run.stock=withStock?1:0;
    run.player={...startingMotion(),x:marker.x,y:marker.y};
    run.tick(false);
    assert.ok(run.walkerHit);
    assert.equal(run.spikeStun.cause,'walker');
    assert.equal(run.over,false);
    const hit=run.walkerHit, frozen={...run.outerWalker.state};
    for(let f=1;f<SPIKE_STUN_TICKS;f++){
      run.tick(false);
      assert.deepEqual(run.outerWalker.state,frozen);
      assert.equal(run.frames,hit.frame);
      assert.equal(run.over,false);
    }
    run.tick(false);
    assert.equal(run.spikeStun,undefined);
    if(!withStock){assert.equal(run.over,true);continue;}
    assert.equal(run.rescue.cause,'walker');
    assert.equal(run.rescue.x,hit.x);
    assert.equal(run.rescue.y,hit.y);
    assert.equal(run.extraLives,0);
    const safe=run.platforms.find(p=>p.id===run.rescue.platformId);
    assert.ok(safe&&safe.id>=0);
    while(run.rescueFlight)run.tick(false);
    assert.deepEqual(run.outerWalker.state,frozen);
    assert.equal(run.player.y,safe.y);
  }
});
