import test from 'node:test';
import assert from 'node:assert/strict';
import {Run,planNext,screenY,seedRandom,startingMotion,startingPlatform,SPIKE_STUN_TICKS} from '../src/santa/endless/ascent.ts';
import {OuterWalker,OUTER_WALKER_METERS,OUTER_WALKER_END_METERS,OUTER_WALKER_ARRIVAL_FRAMES,OUTER_WALKER_COOLDOWN_FRAMES,WALKER_CORE_METERS,CORE_WALKER_COOLDOWN_FRAMES,OUTER_WALKER_MAX_AGE,OUTER_WALKER_MAX_FALL_SPEED,WALKER_MATERIALIZE_FRAMES,WALKER_FALL_LEFT,WALKER_FALL_RIGHT,walkerHasSolidBody,walkerBodyInView} from '../src/santa/endless/outerWalker.ts';

const peak=OUTER_WALKER_METERS*10;
const ledge={id:-111,x:69,y:peak+91,width:76,kind:'ice'};
const direction={top:peak+220,bottom:peak-390,ledges:[ledge],
  path:[{x:370,y:peak+90},{x:380,y:peak} ]};
const state=i=>({...direction,highest:i});

test('walker telegraphs from above, drops onto a side shelf, then recurs after cooldown',()=>{
  const walker=new OuterWalker(seedRandom(77));
  walker.tick(state(peak-1));
  assert.equal(walker.state,undefined);
  walker.tick(state(peak));
  assert.equal(OUTER_WALKER_METERS,3600);
  assert.equal(walker.state.phase,'arrival');
  assert.ok(walker.state.x>ledge.x&&walker.state.x<ledge.x+ledge.width);
  assert.ok(walker.state.y>direction.top);
  assert.equal(walker.contacts(walker.state,direction.top,direction.bottom),false);
  for(let f=1;f<OUTER_WALKER_ARRIVAL_FRAMES;f++){
    walker.tick(state(peak));
    assert.equal(walker.state.phase,'arrival');
    assert.equal(walker.contacts(walker.state,direction.top,direction.bottom),false);
  }
  assert.equal(OUTER_WALKER_ARRIVAL_FRAMES,72);
  walker.tick(state(peak));
  assert.equal(walker.state.phase,'drop');
  let entered=false;
  for(let f=0;f<OUTER_WALKER_MAX_AGE&&walker.state?.phase==='drop';f++){
    const prior=walker.state.y;
    walker.tick(state(peak));
    assert.ok(walker.state.y<prior);
    assert.ok(prior-walker.state.y<=OUTER_WALKER_MAX_FALL_SPEED/60+1e-8);
    entered ||= walker.state.y<direction.top&&walker.contacts(walker.state,direction.top,direction.bottom);
  }
  assert.ok(entered,'solid drop entered from beyond the top edge');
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
  for(let f=0;f<OUTER_WALKER_MAX_AGE&&walker.state;f++){
    const before=walker.state.y;walker.tick(state(peak));
    if(walker.state)assert.ok(before-walker.state.y<=OUTER_WALKER_MAX_FALL_SPEED/60+1e-8);
  }
  assert.equal(walker.state,undefined);
  assert.equal(walker.encounters,1);
  for(let f=1;f<OUTER_WALKER_COOLDOWN_FRAMES;f++){
    walker.tick(state(peak));
    assert.equal(walker.state,undefined);
  }
  walker.tick(state(peak));
  assert.equal(walker.state.phase,'arrival');
  assert.equal(walker.encounters,2);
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
  // Neither candidate facing may fall down through a canonical body above the shelf.
  walker.tick({...state(peak),path:[{x:107,y:ledge.y+150}]});
  assert.equal(walker.triggered,false);
  walker.tick(state(peak));
  assert.equal(walker.state.phase,'arrival');
  walker.tick({...state(peak),ledges:[]});
  assert.equal(walker.state.phase,'arrival','a lost shelf never cancels the already promised warning');
  assert.equal(walker.triggered,true);
});

test('a rising viewport starts the drop offscreen again and keeps an unsafe entry harmless',()=>{
  const good=new OuterWalker(seedRandom(15)),bad=new OuterWalker(seedRandom(15));
  good.tick(state(peak));bad.tick(state(peak));
  const scrolling={...state(peak),top:direction.top+155,bottom:direction.bottom+155};
  for(let n=0;n<OUTER_WALKER_ARRIVAL_FRAMES;n++){
    good.tick(scrolling);
    bad.tick({...scrolling,path:[{x:107,y:direction.top+125}]});
  }
  assert.equal(good.state.phase,'drop');
  assert.ok(good.state.y>scrolling.top);
  assert.equal(bad.state.phase,'drop');
  assert.equal(bad.state.pendingClearance,true);
  assert.equal(bad.state.y,scrolling.top+42);
  assert.equal(bad.encounters,1);
});

test('Core allows one certified free fall, preserves its warning, then uses the shorter cooldown',()=>{
  const walker=new OuterWalker(seedRandom(77));
  const high=WALKER_CORE_METERS*10;
  const arena={highest:high,top:high+410,bottom:high-230,ledges:[],path:[{x:200,y:high}]};
  walker.tick({...arena,highest:high-1});
  assert.equal(walker.state,undefined,'no free fall before the Core');
  walker.tick({...arena,path:[22,88,312,378].map(x=>({x,y:high}))});
  assert.equal(walker.state,undefined,'the last fallback cannot cross the main route');
  walker.tick(arena);
  assert.ok(walker.state.y>arena.top);
  assert.equal(walker.state.phase,'arrival');
  const first=walker.encounters;
  for(let f=1;f<OUTER_WALKER_ARRIVAL_FRAMES;f++){
    walker.tick(arena);
    assert.equal(walker.state.phase,'arrival');
    assert.equal(walker.encounters,first);
  }
  walker.tick(arena);
  assert.equal(walker.state.phase,'drop');
  let onScreen=false;
  for(let f=0;f<OUTER_WALKER_MAX_AGE&&walker.state;f++){
    const before=walker.state.y;
    walker.tick(arena);
    if(walker.state)assert.ok(before-walker.state.y<=OUTER_WALKER_MAX_FALL_SPEED/60+1e-8);
    onScreen ||= !!walker.state&&walker.contacts(walker.state,arena.top,arena.bottom);
    assert.equal(walker.encounters,first);
  }
  assert.ok(onScreen);
  assert.equal(walker.state,undefined);
  for(let f=1;f<CORE_WALKER_COOLDOWN_FRAMES;f++){
    walker.tick(arena);
    assert.equal(walker.state,undefined);
  }
  walker.tick(arena);
  assert.equal(walker.state.phase,'arrival');
  assert.equal(walker.encounters,first+1);
});

test('the Core free fall is recertified after the warning and stays out of the summit approach',()=>{
  const walker=new OuterWalker(seedRandom(77));
  const high=WALKER_CORE_METERS*10;
  const arena={highest:high,top:high+410,bottom:high-230,ledges:[],path:[{x:200,y:high}]};
  walker.tick(arena);
  const x=walker.state.x;
  for(let f=0;f<OUTER_WALKER_ARRIVAL_FRAMES;f++)walker.tick({...arena,path:[{x,y:high+200}]});
  assert.equal(walker.state.phase,'drop','newly blocked route still produces a harmless body');
  assert.equal(walker.state.pendingClearance,true);
  const summit=new OuterWalker(seedRandom(77)),top=OUTER_WALKER_END_METERS*10;
  summit.tick({...arena,highest:top-30,top,bottom:top-640});
  assert.equal(summit.state,undefined,'a free fall must not spawn over the summit itself');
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

test('real late-game climbs see repeated telegraphed drops without risking required jumps',()=>{
  let fallbackSeen=false;
  for(const view of [460,640,800]) for(const id of [1,4,7,8,12]){
    let appeared,walked=false,lastFrame=-Infinity,lastEncounter=0;
    const entered=new Set(),solid=new Set();
    const run=replay(Math.imul(id,2654435761),view,56000,live=>{
      const w=live.outerWalker.state;
      if(!w)return;
      const y=screenY(w.y,live.heightCamera,view);
      if(live.outerWalker.encounters!==lastEncounter){
        lastEncounter=live.outerWalker.encounters;
        appeared??=live.highest;
        assert.equal(w.phase,'arrival');
        assert.ok(y<0,'arrives overhead');
        assert.ok(live.frames-lastFrame>=OUTER_WALKER_COOLDOWN_FRAMES);
        lastFrame=live.frames;
        const p=live.specials.find(p=>p.id===w.platformId);
        assert.ok(p&&w.x>=p.x&&w.x<=p.x+p.width,'real optional support');
        if(p.kind==='walker-ledge'){
          const row=live.platforms.find(row=>row.y===p.y);
          assert.ok(row&&(p.x+p.width+56<=row.x||p.x>=row.x+row.width+56));
        }
      }
      if(w.phase==='drop'&&y>=0&&y<view)entered.add(live.outerWalker.encounters);
      fallbackSeen ||= !!w.pendingClearance;
      if(solid.has(live.outerWalker.encounters))assert.equal(walkerHasSolidBody(w),true,'ever-solid encounters never become clouds');
      if(walkerHasSolidBody(w))solid.add(live.outerWalker.encounters);
      walked ||= w.phase==='walking';
    });
    assert.ok(run.highest>=56000&&appeared>=peak&&appeared<peak+4200);
    assert.ok(entered.size>=3,'multiple dropping bodies are visible for seed '+id+' and viewport '+view);
    assert.ok(walked);
    assert.ok(solid.size>=3,'multiple real solid threats for seed '+id+' and viewport '+view);
    assert.ok(lastEncounter>=4,'multiple late-game walkers for seed '+id+' and viewport '+view);
  }
  assert.ok(fallbackSeen,'real route replay also exercises a deferred encounter');
});

test('contact behaves like a spike: hit pose freezes, stock revives right there, zero stock ends the run',()=>{
  for(const stock of [2,1,0]){
    const run=replay(77,640,39500,r=>walkerHasSolidBody(r.outerWalker.state)?false:undefined);
    const marker=run.outerWalker.state;
    assert.ok(walkerHasSolidBody(marker));
    run.stock=stock;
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
    if(stock<=1){
      assert.equal(run.over,true);
      assert.equal(run.extraLives,0);
      assert.equal(run.rescueFlight,undefined);
      continue;
    }
    assert.equal(run.rescue.cause,'walker');
    assert.equal(run.rescue.x,hit.x);
    assert.equal(run.rescue.y,hit.y);
    assert.equal(run.extraLives,1);
    const safe=run.platforms.find(p=>p.id===run.rescue.platformId);
    assert.ok(safe&&safe.id>=0);
    while(run.rescueFlight)run.tick(false);
    assert.deepEqual(run.outerWalker.state,frozen);
    assert.equal(run.player.y,safe.y);
  }
});


test('a reserved shelf above the viewport scrolls in during the warning without teleporting the drop',()=>{
  const higher={...ledge,y:direction.top+100};
  const start={...state(peak),ledges:[higher]};
  const good=new OuterWalker(seedRandom(15)),bad=new OuterWalker(seedRandom(15));
  good.tick(start);bad.tick(start);
  assert.equal(good.state.phase,'arrival');
  assert.equal(bad.state.phase,'arrival');
  const risen={...start,top:start.top+180,bottom:start.bottom+180};
  for(let n=0;n<OUTER_WALKER_ARRIVAL_FRAMES;n++){
    good.tick(risen);bad.tick(start);
  }
  assert.equal(bad.state.phase,'drop','still above the release height: fall without the shelf');
  assert.equal(bad.state.pendingClearance,true);
  assert.equal(bad.state.y,start.top+42);
  assert.equal(good.state.phase,'drop');
  assert.equal(good.state.y,risen.top+42);
  for(let n=0;n<120&&good.state?.phase==='drop';n++){
    const y=good.state.y;good.tick(risen);
    assert.ok(good.state.y<=y&&y-good.state.y<=2.001);
  }
  assert.equal(good.state.phase,'walking');
  assert.equal(good.state.y,higher.y);
});


test('materialization lasts 24 visible world ticks, stays harmless while overlapping, and never re-arms immunity',()=>{
  const walker=new OuterWalker(seedRandom(77));
  const high=WALKER_CORE_METERS*10;
  const arena={highest:high,top:high+410,bottom:high-230,ledges:[],path:[{x:200,y:high}]};
  walker.tick(arena);
  for(let f=0;f<OUTER_WALKER_ARRIVAL_FRAMES;f++)walker.tick(arena);
  assert.equal(walker.state.materializing,0);
  for(let i=0;i<6;i++){
    walker.tick(arena);assert.equal(walker.state.materializing,0,'offscreen does not consume grace');
  }
  // A rocket jump moves the viewport rapidly upward and can overlap the body immediately.
  const top=walker.state.y+150,bottom=top-640;
  const context={...arena,top,bottom};
  const overlap=()=>({...context,player:{x:walker.state.x,y:walker.state.y-10}});
  for(let f=1;f<=WALKER_MATERIALIZE_FRAMES+8;f++){
    walker.tick(overlap());
    assert.equal(walker.state.materializing,Math.min(f,WALKER_MATERIALIZE_FRAMES));
    assert.equal(walker.contacts(walker.state,top,bottom),false);
  }
  walker.tick({...context,player:{x:200,y:high}});
  assert.equal(walker.state.materializing,undefined);
  assert.equal(walker.contacts(walker.state,top,bottom),true);
  walker.tick(overlap());
  assert.equal(walker.state.materializing,undefined,'an already solid enemy cannot become immune again');
  assert.equal(walker.contacts(walker.state,top,bottom),true);
});


test('invalidated warning remains visible, replays the same lane and only arms after fresh route proof and separation',()=>{
  const walker=new OuterWalker(seedRandom(15));
  const input=state(peak);
  walker.tick(input);
  const x=walker.state.x;
  const blocked={...input,ledges:[],path:[{x,y:input.bottom+50}]};
  for(let f=0;f<OUTER_WALKER_ARRIVAL_FRAMES;f++){
    walker.tick(blocked);
    assert.ok(walker.state,'telegraph cannot disappear');
    assert.equal(walker.state.x,x);
  }
  assert.equal(walker.state.phase,'drop');
  assert.equal(walker.state.pendingClearance,true);
  for(let f=0;f<130;f++){
    const y=walker.state.y;
    walker.tick(blocked);
    assert.ok(walker.state);
    assert.equal(walker.state.x,x);
    assert.ok(y-walker.state.y>0&&y-walker.state.y<=2.001);
    assert.equal(walker.contacts(walker.state,input.top,input.bottom),false);
  }
  assert.equal(walker.state.materializing,WALKER_MATERIALIZE_FRAMES);
  assert.equal(walker.state.pendingClearance,true);
  walker.tick({...blocked,path:[]});
  assert.equal(walker.state.pendingClearance,true,'missing proof is not permission to collide');
  walker.tick({...input,ledges:[],player:{x,y:walker.state.y}});
  assert.equal(walker.state.pendingClearance,true,'do not arm on top of the player even with clearance');
  walker.tick({...input,ledges:[],player:{x:380,y:walker.state.y}});
  assert.equal(walker.state.pendingClearance,undefined);
  assert.equal(walker.state.materializing,undefined);
  assert.equal(walker.contacts(walker.state,input.top,input.bottom),true);
});

test('already visible dropping and walking bodies continue straight down when their support vanishes',()=>{
  for(const walk of [false,true]){
    const walker=new OuterWalker(seedRandom(15));
    const input=state(peak);walker.tick(input);
    for(let f=0;f<OUTER_WALKER_ARRIVAL_FRAMES;f++)walker.tick(input);
    for(let f=0;f<660&&(walk?walker.state.phase!=='walking':walker.state.materializing!==undefined);f++)walker.tick(input);
    assert.equal(walker.state.phase,walk?'walking':'drop');
    assert.equal(walker.state.materializing,undefined);
    const {x,y}=walker.state;
    walker.tick({...input,ledges:[],path:[]});
    assert.equal(walker.state.phase,'drop');
    assert.equal(walker.state.x,x);
    assert.ok(y-walker.state.y>0&&y-walker.state.y<=2.001);
    assert.equal(walker.state.pendingClearance,undefined);
    assert.equal(walker.contacts(walker.state,input.top,input.bottom),true);
    for(let f=0;f<10;f++){
      walker.tick({...input,ledges:[],path:[{x,y:input.bottom+50}]});
      assert.equal(walker.state.x,x);
      assert.equal(walker.contacts(walker.state,input.top,input.bottom),true);
    }
  }
});


test('falling walker reflects continuously at both walls without chasing or accelerating vertically',()=>{
  for(const side of [-1,1]){
    const walker=new OuterWalker(seedRandom(17));
    const x=side<0?WALKER_FALL_LEFT+.4:WALKER_FALL_RIGHT-.4;
    const input={...state(peak),path:[{x:200,y:peak+300}]};
    walker.state={phase:'falling',x,y:peak+100,direction:side,phaseFrame:2,frame:100,platformId:ledge.id};
    walker.fallSpeed=OUTER_WALKER_MAX_FALL_SPEED;
    assert.equal(walker.needsArmProof(100),false);
    const before=walker.state;
    walker.tick(input);
    assert.equal(walker.state.direction,-side);
    assert.ok(Math.abs(walker.state.x-before.x)<1.089,'mirror the overshoot instead of teleporting');
    assert.equal(walker.state.y,before.y-2);
    assert.equal(walker.state.materializing,undefined);
    assert.equal(walker.needsArmProof(105),false);
    for(let i=0;i<20;i++){
      const old=walker.state;
      walker.tick({...input,player:{x:side<0?390:10,y:old.y}});
      assert.equal(walker.state.direction,-side);
      assert.ok((walker.state.x-old.x)*-side>0);
      assert.ok(walker.state.x>=WALKER_FALL_LEFT&&walker.state.x<=WALKER_FALL_RIGHT);
      assert.equal(walker.state.y,old.y-2);
    }
  }
});

test('unarmed cloud checks the complete future reflected return before becoming solid',()=>{
  const walker=new OuterWalker(seedRandom(17));
  const input=state(peak);
  walker.state={phase:'falling',x:WALKER_FALL_RIGHT-.2,y:peak+120,direction:1,phaseFrame:9,frame:100,platformId:ledge.id,materializing:23};
  walker.fallSpeed=120;
  // No overlap at the wall; a required pose farther inside the arena is
  // blocked by the *reflected* future arc, not the old out-of-screen fall.
  const returnPoint={x:320,y:peak+7};
  walker.tick({...input,path:[returnPoint]});
  assert.equal(walker.state.direction,-1);
  assert.equal(walker.state.pendingClearance,true);
  assert.equal(walker.state.materializing,24);
  assert.equal(walker.contacts(walker.state,input.top,input.bottom),false);
  const blockedX=walker.state.x;
  for(let i=0;i<8;i++){
    walker.tick({...input,path:[returnPoint]});
    assert.equal(walker.state.pendingClearance,true);
    assert.ok(walker.state.x<blockedX);
  }
  walker.tick({...input,path:[]});
  assert.equal(walker.state.pendingClearance,true,'no proof must not arm the return arc');
  const x=walker.state.x,y=walker.state.y;
  const safe={...input,path:[{x:100,y:peak+200}]};
  walker.tick({...safe,player:{x,y}});
  assert.equal(walker.state.pendingClearance,true,'no sudden lethal overlap');
  walker.tick({...safe,player:{x:100,y:peak+200}});
  assert.equal(walker.state.pendingClearance,undefined);
  assert.equal(walker.contacts(walker.state,input.top,input.bottom),true);
  walker.tick({...input,path:[]});
  assert.equal(walkerHasSolidBody(walker.state),true);
});

test('Run requests the remaining canonical path at arming, not at subsequent solid wall bounces',()=>{
  const run=new Run(77,640);
  run.highest=peak+100;
  run.heightCamera=peak-100;
  run.player={...startingMotion(),x:200,y:peak,landed:false};
  const w=run.outerWalker;
  w.state={phase:'falling',x:WALKER_FALL_RIGHT-.1,y:peak+120,direction:1,phaseFrame:3,frame:200,platformId:ledge.id,materializing:23};
  w.fallSpeed=120;
  let calls=0;
  run.walkerPath=()=>{calls++;return [{x:320,y:peak+7}];};
  const top=peak+400,bottom=top-640;
  assert.equal(run.hitWalker(top,bottom,true),false);
  assert.equal(calls,1);
  assert.equal(w.state.direction,-1);
  assert.equal(w.state.pendingClearance,true);
  assert.equal(w.contacts(w.state,top,bottom),false);
});

test('the same full-body gate used by the renderer is exactly the contact gate',()=>{
  const walker=new OuterWalker(seedRandom(15));
  const base={phase:'drop',x:200,y:peak+80,direction:1,phaseFrame:40,frame:150,platformId:ledge.id};
  for(const [state,solid] of [
    [{...base,phase:'arrival'},false],
    [{...base,materializing:0},false],
    [{...base,materializing:24},false],
    [{...base,pendingClearance:true},false],
    [{...base,pendingClearance:true,materializing:24},false],
    [base,true],
    [{...base,phase:'walking'},true],
    [{...base,phase:'falling'},true],
  ]){
    walker.state=state;
    assert.equal(walkerHasSolidBody(state),solid);
    assert.equal(walkerBodyInView(state,direction.top,direction.bottom),true);
    assert.equal(walker.contacts(state,direction.top,direction.bottom),solid);
  }
  for(const y of [direction.top,direction.bottom-37]){
    walker.state={...base,y};
    assert.equal(walkerBodyInView(walker.state,direction.top,direction.bottom),false);
    assert.equal(walker.contacts(walker.state,direction.top,direction.bottom),false);
  }
  walker.state={...base,y:direction.bottom-22};
  assert.equal(walkerBodyInView(walker.state,direction.top,direction.bottom),true,'partially visible at bottom');
  assert.equal(walker.contacts(walker.state,direction.top,direction.bottom),true);
});

test('a previously solid body stays solid at both walls even with no fresh path proof',()=>{
  const input=state(peak);
  for(const side of [-1,1]){
    const walker=new OuterWalker(seedRandom(15));
    walker.state={phase:'falling',x:side<0?WALKER_FALL_LEFT+.2:WALKER_FALL_RIGHT-.2,
      y:peak+120,direction:side,phaseFrame:9,frame:100,platformId:ledge.id};
    walker.fallSpeed=120;
    walker.tick({...input,path:[]});
    assert.equal(walker.state.direction,-side);
    assert.equal(walkerHasSolidBody(walker.state),true);
    assert.equal(walker.contacts(walker.state,input.top,input.bottom),true);
  }
});
