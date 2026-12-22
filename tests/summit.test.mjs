import test from 'node:test';
import assert from 'node:assert/strict';
import {HOME_STAR_Y,Run,planNext,seedRandom,startingMotion,startingPlatform} from '../src/santa/endless/ascent.ts';
import {SKY_BANDS,stageAt} from '../src/santa/endless/skyBands.ts';
import {andromedaLaunchFrame,ANDROMEDA_LAUNCH_MS} from '../src/santa/scenes/andromedaLaunch.ts';

for(const speed of [1,2])test(`passing 7000m while rising does not clear; landing on the last pad does at ${speed}×`,()=>{
  for(const x of [24,195,376]){
    const r=new Run(77,640,false,true);
    r.extend=()=>{};r.platforms=[];r.specials=[];
    r.highest=HOME_STAR_Y-30;r.heightCamera=HOME_STAR_Y-270;r.santaSpeed=speed;
    r.player={...startingMotion(),x,y:HOME_STAR_Y-3,vy:310,landed:false,cut:true};
    r.tick(false);
    assert.equal(r.highest,HOME_STAR_Y);
    assert.equal(r.homeStarLanded,false);
    assert.throws(()=>r.nextSky(),/landing/);
    assert.ok(r.summitPlatform);
    r.player={...r.player,x,y:HOME_STAR_Y+2,vy:-340,landed:false};
    r.tick(false);
    assert.equal(r.homeStarLanded,true);
    assert.equal(r.player.y,HOME_STAR_Y);
    assert.equal(r.player.landed,true);
    const next=r.nextSky();
    assert.equal(next.highest,0);
    assert.equal(next.scoreHeight,HOME_STAR_Y);
    assert.notEqual(next.mapSeed,r.mapSeed);
  }
});

test('practice stage checkpoints have real seeded footing, nearby continuation, and fresh stock',()=>{
  for(const b of SKY_BANDS.slice(1)){
    const r=new Run(77,640,true,true);
    assert.equal(r.startPracticeAt(b.at),true,b.id);
    assert.ok(r.player.landed,b.id);
    assert.ok(r.platforms.some(p=>p.id===r.floor&&p.y===r.player.y),b.id);
    assert.ok(r.platforms.some(p=>p.id>r.floor&&p.y>r.player.y),b.id);
    assert.equal(stageAt(r.highest/10).id,b.id);
    assert.equal(r.frames,0);
    assert.equal(r.extraLives,99);
    assert.equal(r.gifts,0);
    assert.equal(r.homeStarLanded,false);
  }
  const publicRun=new Run(77,640,false,true);
  assert.equal(publicRun.startPracticeAt(4400),false);
  assert.equal(publicRun.highest,0);
});

test('cinematic starts at Santa, accelerates the sky and shrinks into a single star',()=>{
  const origin={x:188,y:510},w=400,h=640,at=t=>andromedaLaunchFrame(t*ANDROMEDA_LAUNCH_MS,w,h,origin);
  assert.deepEqual([at(0).x,at(0).y],[origin.x,origin.y]);
  assert.ok(at(.4).y<origin.y);
  assert.ok(at(.4).travel-at(.2).travel>at(.2).travel-at(0).travel);
  assert.ok(at(.75).rotation>360);
  const end=at(1);
  assert.deepEqual([end.x,end.y],[end.portal.x,end.portal.y]);
  assert.ok(end.scale<.05);
  assert.equal(end.alpha,0);
});

test('the canonical path actually connects the final Andromeda segment to the summit pad',()=>{
  for(const [seed,view,speed] of [[1,460,1],[77,640,2],[2019,800,1]]){
    const r=new Run(seed,view,true,true);
    assert.ok(r.startPracticeAt(5600));
    let moved=0;
    while(!r.homeStarLanded&&moved<150){
      const next=r.anchors.get(r.floor+1);
      assert.ok(next,`${seed}: successor ${r.floor+1}`);
      const from=r.floor;
      const terminal=next.platform.y>=HOME_STAR_Y;
      if(terminal)r.santaSpeed=speed;
      for(let i=0;i<125&&r.floor===from&&!r.homeStarLanded;i++){
        // Canonical odd input lengths are authored at 1×. The final pad
        // spans the playfield, so a held launch at either speed reaches it.
        r.tick(terminal?i<50:i<next.releaseAfter);
      }
      assert.ok(r.floor>from||r.homeStarLanded,`${seed}: contact after ${from}`);
      moved++;
    }
    assert.equal(r.homeStarLanded,true);
    assert.equal(r.highest,HOME_STAR_Y);
  }
});

test('final core narrows ordinary pads and raises median step gaps without removing safe rests',()=>{
  const {open,core}=sampleCorePlan();
  const median=xs=>xs.slice().sort((a,b)=>a-b)[Math.floor(xs.length/2)];
  assert.ok(core.length>100);
  assert.ok(median(core.map(r=>r.width))<=median(open.map(r=>r.width))-7);
  assert.ok(median(core.map(r=>r.gap))>=median(open.map(r=>r.gap))+3);
  assert.ok(core.some(r=>r.width===182));
});

function sampleCorePlan(){
  const open=[],core=[];
  for(const seed of [1,2,7,14,77,2019]){
    let base=startingPlatform,pose=startingMotion();
    const rng=seedRandom(seed);
    for(let id=1;base.y<70000&&id<620;id++){
      const next=planNext(pose,id,rng,base);
      const feel={width:next.platform.width,gap:next.platform.y-base.y};
      if(base.y>=52000&&base.y<56000)open.push(feel);
      if(base.y>=56000&&next.platform.y<70000)core.push(feel);
      ({platform:base,landed:pose}=next);
    }
  }
  return {open,core};
}

test('6000m never ends the run; later bands increase certified precision and track mixed routes',()=>{
  const rates=[new Map(),new Map(),new Map()];
  const combos=new Set(['moving-ice','moving-blink','crumble-boost']);
  for(const [seed,view] of [[4,460],[77,640],[2019,800]]){
    const r=new Run(seed,view,true,true);
    r.startPracticeAt(5600);
    for(let moves=0;!r.homeStarLanded&&moves<150;moves++){
      const before=r.floor,next=r.anchors.get(before+1);
      assert.ok(next);
      if(r.highest>=60000&&r.highest<67500){
        assert.equal(r.homeStarLanded,false);
        assert.equal(r.summitPlatform,undefined);
      }
      for(const p of r.specials){
        if(p.y<56000||p.y>=HOME_STAR_Y||p.kind.endsWith('-shelf')||p.kind==='walker-ledge')continue;
        const band=p.y>=67500?2:p.y>=62000?1:0;
        rates[band].set(seed+':'+p.id,p.kind);
      }
      const terminal=next.platform.y>=HOME_STAR_Y;
      for(let i=0;i<125&&r.floor===before&&!r.homeStarLanded;i++)
        r.tick(terminal?i<50:i<next.releaseAfter);
      assert.ok(r.floor>before||r.homeStarLanded);
      assert.equal(r.walkerHit,undefined);
    }
    assert.ok(r.homeStarLanded);
  }
  for (const [band,counts] of rates.entries()){
    assert.ok(counts.size>=6,'enough generated options in band '+band);
    assert.ok([...counts.values()].filter(k=>combos.has(k)).length>=(band===2?1:3),'composite options in band '+band);
  }
  const fraction=counts=>[...counts.values()].filter(k=>combos.has(k)).length/counts.size;
  assert.ok(fraction(rates[2])<.60,'last orbit alternates compound and single-effect options');
});
