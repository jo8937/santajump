import test from 'node:test';
import assert from 'node:assert/strict';
import {Run,routeMotif,seedRandom,startingMotion,startingPlatform,planNext} from '../src/santa/endless/ascent.ts';
import {routeSlot,routeVariant,selectRunSeed,LAST_NEW_SEED} from '../src/santa/endless/routePatterns.ts';
const storage=()=>{const data=new Map;return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};};
test('new games change motif family even on repeated RNG, but explicit seed and practice stay isolated',()=>{
  const store=storage(),rng=()=>.1;
  const a=selectRunSeed(null,()=>store,false,rng),b=selectRunSeed(null,()=>store,false,rng);
  assert.notEqual(routeVariant(a),routeVariant(b));
  const c=selectRunSeed(null,()=>store,false,rng),d=selectRunSeed(null,()=>store,false,rng);
  assert.equal(new Set([a,b,c,d].map(routeVariant)).size,4);
  const e=selectRunSeed(null,()=>store,false,rng);
  assert.notEqual(routeVariant(d),routeVariant(e));
  assert.equal(selectRunSeed('77',()=>store,false,rng),77);
  assert.equal(store.getItem(LAST_NEW_SEED),String(e));
  selectRunSeed(null,()=>store,true,rng);
  assert.equal(store.getItem(LAST_NEW_SEED),String(e));
  assert.equal(selectRunSeed('4294967295',()=>store,false,rng),4294967295);
  assert.equal(selectRunSeed(null,()=>{throw Error('blocked')},false,rng),a);
});
test('four route families contain all four contiguous motifs but in distinct orders',()=>{
  const orders=new Set;
  for(let variant=0;variant<4;variant++){
    const seed=variant*0x40000000+77,ids=Array.from({length:16},(_,i)=>i+3);
    assert.deepEqual(ids.map(id=>routeSlot(id,seed)).sort((a,b)=>a-b),ids);
    const order=ids.map(id=>routeMotif(id,seed)).filter((m,i,all)=>i===0||m!==all[i-1]);
    assert.equal(order.length,4);
    orders.add(order.join(','));
    assert.equal(routeMotif(2,seed),'tutorial');
    assert.equal(routeMotif(19,seed),'open');
  }
  assert.equal(orders.size,4);
});
for(let variant=0;variant<4;variant++)test(`variant ${variant+1} replays 100 landings across 16 different seeded routes`,()=>{
  let bypass=0,blink=0;
  for(let n=0;n<16;n++){
    const seed=variant*0x40000000+n+1,view=[460,600,800][n%3],run=new Run(seed,view),rng=seedRandom(seed);
    let from=startingMotion(),base=startingPlatform,seenBlink=false,seenBoost=false;
    for(let id=1;id<=100;id++){
      const hint=planNext(from,id,rng,base);
      seenBlink ||=run.specials.some(p=>p.kind==='blink'&&routeMotif(-p.id,seed)==='blink-timing');
      seenBoost ||=Boolean(run.earlyShortcut);
      for(let t=0;t<115&&run.floor<id;t++)run.tick(t<hint.releaseAfter);
      assert.equal(run.floor,id,`seed ${seed}, row ${id}`);
      assert.deepEqual(run.player,hint.landed);
      assert.ok(!run.over&&!run.rescue);
      from=hint.landed;base=hint.platform;
    }
    bypass+=Number(seenBoost);blink+=Number(seenBlink);
  }
  assert.ok(blink>=12,`blink opportunity ${blink}/16`);
  assert.ok(bypass>=10,`validated bypass ${bypass}/16`);
});
