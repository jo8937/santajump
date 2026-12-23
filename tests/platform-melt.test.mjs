import test from 'node:test';
import assert from 'node:assert/strict';
import {Run, screenY, startingMotion, startingPlatform, FRAGILE_FOOTING_FRAMES} from '../src/santa/endless/ascent.ts';

function fixture(kind) {
  const r=new Run(42,600);
  r.extend=()=>{};
  r.highest=1350;
  const p={id:kind?-37:6,x:92,y:600,width:132,...(kind?{kind}:{})};
  const a={platform:p,pose:{...startingMotion(),x:128,y:p.y}};
  if(!kind){
    r.platforms=[p];
    r.anchors.set(p.id,a);
  }else{
    r.platforms=[];
    r.specials=[p];
  }
  r.lookbackWide=true;
  const pan=camera=>{
    r.heightCamera=camera;
    r.pruneBelowView();
  };
  const active=()=>r.platforms.includes(p)||r.specials.includes(p);
  const parked=()=>r.parkedAnchors.some(a=>a.platform===p)||r.parkedSpecials.includes(p);
  return {r,p,a,pan,active,parked};
}

for(const kind of [undefined,'ice']){
  test(`three observed shallow exits remove the ${kind??'required'} surface without changing support geometry`,()=>{
    const {r,p,pan,active,parked}=fixture(kind);
    pan(450);
    const original={x:p.x,y:p.y,width:p.width,kind:p.kind};
    for(let n=1;n<=3;n++){
      pan(720);
      assert.equal(screenY(p.y,r.heightCamera,600),600,'fully below, not a partial top');
      assert.equal(p.melt,n);
      assert.ok(!active());
      if(n<3)assert.ok(parked());
      pan(725);pan(725);pan(710);
      assert.equal(p.melt,n,'no repeat from ticks or downward panning');
      pan(450);
      assert.equal(active(),n<3);
      assert.deepEqual({x:p.x,y:p.y,width:p.width,kind:p.kind},original);
    }
    assert.ok(!parked());
    assert.equal(r.meltVisits.has(p),false);
    assert.notEqual(r.lastRetiredAnchor?.platform,p);
    assert.ok(!r.anchors.has(p.id)||r.anchors.get(p.id).platform!==p);
  });
}

test('a parked platform ages once more at exactly 1.5 screens but not repeatedly',()=>{
  const {r,p,pan,active,parked}=fixture('ice');
  pan(450);pan(721);
  assert.equal(p.melt,1);
  pan(1019);
  assert.equal(p.melt,1);
  pan(1020);
  assert.equal(screenY(p.y,r.heightCamera,600),900);
  assert.equal(p.melt,2);
  assert.ok(parked());
  for(const c of [1020,1040,1022,1030,1020])pan(c);
  assert.equal(p.melt,2);
  pan(450);
  assert.ok(active());
  assert.equal(r.meltVisits.has(p),false);
  pan(900);pan(1020);pan(450);
  assert.equal(p.melt,3);
  assert.ok(!active()&&!parked());
});

test('one fast camera step across both thresholds is one shallow and one deep stage',()=>{
  const {p,pan,active}=fixture();
  pan(450);
  pan(1070);
  assert.equal(p.melt,2);
  assert.ok(!active());
  pan(450);
  assert.ok(active());
});

test('never observed geometry does not melt even after entering the deep band',()=>{
  const {r,p,pan,active,parked}=fixture('boost');
  pan(1040);pan(1050);
  assert.equal(p.melt,undefined);
  assert.equal(r.meltVisits.has(p),false);
  assert.ok(!active()&&parked());
  pan(450);
  assert.ok(active());
  pan(719);
  assert.ok(screenY(p.y,r.heightCamera,600)<600);
  assert.equal(p.melt,undefined);
  pan(721);
  assert.equal(p.melt,1);
});

for(const [kind,speed] of [[undefined,1],['ice',2]]){
  test(`one real landing gives a legal jump from a deep ${kind??'required'} board at ${speed}×, then it never supports again`,()=>{
    const {r,p,pan,active,parked}=fixture(kind);
    pan(450);pan(1040);pan(450);
    assert.equal(p.melt,2);assert.equal(p.meltFragile,true);
    r.santaSpeed=speed;
    r.player={...startingMotion(),x:110,y:p.y+70,vy:-90,cut:true,landed:false};
    r.tick(false);
    assert.equal(p.meltBreakAt,undefined,'nearby visual pass is not a landing');
    assert.ok(active());
    r.player={...startingMotion(),x:110,y:p.y+1,vy:-280,cut:true,landed:false};
    r.tick(false);
    assert.equal(r.player.landed,true);
    assert.equal(r.player.y,p.y);
    assert.equal(p.meltBreakAt,r.frames+FRAGILE_FOOTING_FRAMES);
    r.tick(true);
    assert.ok(r.player.vy>300&&r.player.y>p.y,'full launch impulse survives melting');
    assert.equal(p.melt,3);
    assert.ok(!active()&&!parked());
    r.player={...startingMotion(),x:110,y:p.y+1,vy:-280,cut:true,landed:false};
    r.tick(false);
    assert.equal(r.player.landed,false);
    pan(720);pan(450);
    assert.ok(!active()&&!parked(),'the spent board is not restored after another pan');
  });
}

test('a used deep board breaks on the deadline; a twice-shallow board never arms',()=>{
  for(const deep of [true,false]){
    const {r,p,pan,active}=fixture();
    pan(450);
    if(deep){pan(1040);pan(450);}else{pan(730);pan(450);pan(730);pan(450);}
    assert.equal(p.melt,2);
    r.player={...startingMotion(),x:110,y:p.y+1,vy:-160,cut:true,landed:false};
    r.tick(false);
    assert.equal(r.player.landed,true);
    if(deep)assert.equal(p.meltBreakAt,r.frames+20);
    else assert.equal(p.meltBreakAt,undefined);
    for(let f=1;f<FRAGILE_FOOTING_FRAMES;f++){
      r.tick(false);
      assert.ok(active()&&r.player.landed);
    }
    r.tick(false);
    assert.equal(active(),!deep);
    assert.equal(r.player.landed,!deep);
  }
});

test('rescue prefers a stable primary over a newly returned fragile board even near Santa',()=>{
  const {r,p,pan}=fixture();
  pan(450);pan(1040);pan(450);
  const safe={id:p.id+1,x:160,y:710,width:115};
  const next={id:p.id+2,x:230,y:820,width:115};
  for(const row of [safe,next]){
    r.platforms.push(row);
    r.anchors.set(row.id,{platform:row,pose:{...startingMotion(),x:row.x+35,y:row.y}});
  }
  r.player={...startingMotion(),x:125,y:120,landed:false};
  assert.equal(r.recover(false),true);
  assert.equal(r.rescue.platformId,safe.id);
  assert.equal(p.meltBreakAt,undefined,'unused alternate has not been consumed');
});
test('the starting platform remains new in another run or sky',()=>{
  const first=new Run(77,600);
  const board=first.platforms[0];
  first.heightCamera=121;
  first.pruneBelowView();
  assert.equal(board.melt,1);
  assert.notEqual(board,startingPlatform);
  assert.equal(startingPlatform.melt,undefined);
  const retry=new Run(77,600);
  assert.notEqual(retry.platforms[0],board);
  assert.equal(retry.platforms[0].melt,undefined);
  assert.equal(retry.anchors.get(0).platform,retry.platforms[0]);
});

test('a melted rescue checkpoint cannot rematerialize even if a stale impact-rescue anchor is supplied',()=>{
  const {r,p,a,pan,active}=fixture();
  pan(450);pan(1070);pan(450);pan(721);
  assert.equal(p.melt,3);
  assert.ok(!active());
  const next={id:p.id+1,x:200,y:730,width:110};
  r.platforms=[next];
  r.anchors.set(next.id,{platform:next,pose:{...startingMotion(),x:230,y:next.y}});
  r.lastRetiredAnchor=a; // simulate an old pointer, not a live platform
  const before=r.extraLives;
  assert.equal(r.recover(false,{x:204,y:420}),false);
  assert.equal(r.extraLives,before);
  assert.ok(!active());
});

test('the final melt removes a surviving linked gift and any meteor marker',()=>{
  const {r,p,pan,active,parked}=fixture('moving');
  pan(450);pan(730);pan(450);pan(730);pan(450);
  assert.equal(p.melt,2);
  r.giftItems=[{id:p.id,x:128,y:p.y+34}];
  r.meteor={platformId:p.id,started:0,impact:100,fromLeft:true};
  pan(721); // the parcel itself is not yet below the viewport
  assert.deepEqual(r.giftItems,[]);
  assert.equal(r.meteor,undefined);
  assert.ok(!active()&&!parked());
});

for(const [kind,speed,leave] of [[undefined,1,true],['ice',2,false]]){
  test(`shallow ${kind??'required'} board permits exactly two return landings at ${speed}×`,()=>{
    const {r,p,pan,active,parked}=fixture(kind);
    pan(450);pan(730);pan(450);
    r.santaSpeed=speed;
    const land=()=>{
      r.player={...startingMotion(),x:110,y:p.y+1,vy:-180,cut:true,landed:false};
      r.tick(false);
      assert.equal(r.player.landed,true);
    };
    land();
    assert.equal(p.meltUses,1);
    assert.equal(p.meltBreakAt,undefined);
    r.tick(false);r.tick(false);
    assert.equal(p.meltUses,1,'walking does not consume another use');
    r.tick(true);
    assert.ok(active()&&!r.player.landed);
    land();
    assert.equal(p.meltUses,2);
    assert.equal(p.meltBreakAt,r.frames+FRAGILE_FOOTING_FRAMES);
    if(leave){r.tick(true);assert.ok(r.player.vy>0);}else{
      for(let f=0;f<FRAGILE_FOOTING_FRAMES;f++)r.tick(false);
    }
    assert.equal(p.melt,3);
    assert.ok(!active()&&!parked());
    r.player={...startingMotion(),x:110,y:p.y+1,vy:-180,cut:true,landed:false};
    r.tick(false);
    assert.equal(r.player.landed,false);
    pan(730);pan(450);
    assert.ok(!active()&&!parked());
  });
}
