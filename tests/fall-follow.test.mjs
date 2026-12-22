import test from 'node:test';
import assert from 'node:assert/strict';
import {Run,screenY,startingMotion} from '../src/santa/endless/ascent.ts';
import {lowestLookbackY,LOOKBACK_OPTIONAL_LIMIT,LOOKBACK_REQUIRED_LIMIT} from '../src/santa/endless/lookback.ts';

test('lookback is measured from the peak viewport edge, with a bounded narrow-screen spring extension',()=>{
  assert.equal(lowestLookbackY(1000,600,.2),580);
  assert.equal(lowestLookbackY(1000,600,.2,true),280);
  assert.equal(lowestLookbackY(1000,460,.2,true),448);
  assert.equal(lowestLookbackY(1000,460,.2,true,330),293.2);
  assert.equal(lowestLookbackY(4000,300,.2,true,0),2840);
});

const near=(actual,expected,tolerance=.5)=>assert.ok(Math.abs(actual-expected)<tolerance,`${actual} vs ${expected}`);
function anchor(r,p){
  r.anchors.set(p.id,{platform:p,pose:{...startingMotion(),x:p.x+p.width/2,y:p.y}});
}

function fixture(view,speed,miss=false){
  const r=new Run(77,view),peak=1100,floor=lowestLookbackY(peak,view,.2);
  const shelf={id:8,x:50,y:floor+36,width:190};
  const footing={id:10,x:310,y:1000,width:90};
  r.extend=()=>{};
  r.player={...startingMotion(),x:338,y:1000};
  r.platforms=[shelf,footing];r.specials=[];r.santaSpeed=speed;
  anchor(r,shelf);anchor(r,footing);
  r.heightCamera=1000-view*.36;r.tick(false);
  if(miss)r.platforms=[shelf];
  r.heightCamera=peak;
  r.player={...r.player,x:miss?300:35,y:peak+view*.16,vy:-380,direction:1,landed:false,cut:true};
  return {r,shelf,footing,peak,floor};
}

for(const [view,speed] of [[460,1],[640,1],[800,2],[460,2]]){
  test(`dead zone and ordinary recovery below the last footing use visible primary geometry ${view}px / ${speed}×`,()=>{
    const {r,shelf,footing,peak,floor}=fixture(view,speed);
    r.tick(false);
    assert.equal(r.heightCamera,peak,'camera stays still in the central screen');
    assert.ok(!r.platforms.includes(shelf));
    assert.ok(r.parkedAnchors.some(a=>a.platform===shelf));
    let visibleAgain=false,nearbyBeforeContact=false;
    for(let i=0;i<125&&!r.player.landed;i++){
      const camera=r.heightCamera;
      r.tick(false);
      assert.ok(camera-r.heightCamera<=Math.max(24,view*.045)*speed+.001);
      if(r.platforms.includes(shelf)){
        assert.ok(screenY(shelf.y,r.heightCamera,view)<view);
        visibleAgain=true;
        nearbyBeforeContact ||= r.player.y>shelf.y;
      }
    }
    assert.ok(visibleAgain&&nearbyBeforeContact);
    assert.equal(r.player.landed,true);
    assert.equal(r.player.y,shelf.y);
    assert.ok(r.player.y<footing.y);
    assert.ok(r.heightCamera>=floor+view*.2-2.01);
    assert.equal(r.extraLives,2);
    assert.equal(r.rescue,undefined);
  });
}

test('an ordinary miss stops at the peak-relative horizon and still loses; intact optional returns without old gifts',()=>{
  const {r,shelf,peak,floor}=fixture(640,1,true);
  const option={id:-8,x:5,y:shelf.y,width:65,kind:'ice'};
  const broken={id:-9,x:5,y:shelf.y+15,width:65,kind:'crumble',breakAt:r.frames+4};
  r.specials=[option,broken];
  r.giftItems=[{id:8,x:155,y:shelf.y+34}];
  r.stock=0;
  r.tick(false);
  assert.ok(!r.specials.includes(option));
  let optionReturned=false;
  for(let i=0;i<180&&!r.over;i++){
    r.tick(false);
    assert.ok(!r.specials.includes(broken));
    optionReturned ||= r.specials.includes(option);
  }
  assert.ok(optionReturned);
  assert.ok(r.heightCamera<peak);
  near(r.heightCamera,floor+640*.2-2);
  assert.equal(r.over,true);
  assert.equal(r.gifts,0);
  assert.equal(r.giftItems.length,0);
});

test('a destroyed meteor platform is not brought back by camera rewind',()=>{
  const r=new Run(77,600),p={id:-8,x:20,y:685,width:90};
  r.extend=()=>{};r.specials=[p];r.player={...startingMotion(),x:322,y:760,vy:0,cut:true,landed:false};
  r.heightCamera=630;r.highest=760;
  r.meteor={started:0,impact:1,platformId:p.id,fromLeft:true};
  r.tick(false);
  assert.equal(r.meteorImpact?.y,p.y);
  assert.ok(!r.specials.includes(p));
  r.heightCamera=1040;r.player={...r.player,y:1060,vy:-360};
  for(let f=0;f<60&&!r.over;f++)r.tick(false);
  assert.ok(!r.specials.includes(p)&&!r.parkedSpecials.includes(p));
});

for(const [view,speed] of [[360,1],[460,2],[640,1],[800,2]]){
  test(`a real spring keeps its lower elevation in the shared buffer at ${view}px / ${speed}×`,()=>{
    const r=new Run(77,view);
    const p={id:-8,x:0,y:520,width:400,kind:'boost'};
    r.extend=()=>{};r.platforms=[];r.specials=[p];r.santaSpeed=speed;
    r.player={...startingMotion(),x:200,y:p.y};
    r.heightCamera=Math.max(0,p.y-view*.36);
    let launched=false,off=false,back=false,firstHeight;
    for(let i=0;i<190&&!r.over;i++){
      r.tick(false);
      if(r.boostLaunch)launched=true;
      if(!r.specials.includes(p)){
        off=true;
        assert.ok(screenY(p.y,r.heightCamera,view)>=view);
      }else if(off){
        back=true;firstHeight=r.player.y;
        assert.ok(screenY(p.y,r.heightCamera,view)<view);
        break;
      }
    }
    assert.ok(launched&&off&&back);
    assert.ok(firstHeight>p.y);
    assert.equal(r.extraLives,2);
  });
}

test('lookback storage remains capped under crowded input',()=>{
  const r=new Run(20,600);r.extend=()=>{};
  r.platforms=[];r.specials=[];r.heightCamera=1000;r.highest=1100;
  for(let n=1;n<=90;n++){
    const p={id:n,x:20,y:600+n*2,width:60};
    r.platforms.push(p);anchor(r,p);
    r.specials.push({...p,id:-n,kind:'ice'});
  }
  r.pruneBelowView();
  assert.ok(r.parkedAnchors.length<=LOOKBACK_REQUIRED_LIMIT);
  assert.ok(r.parkedSpecials.length<=LOOKBACK_OPTIONAL_LIMIT);
  assert.equal(r.platforms.length+r.specials.length,0);
});
