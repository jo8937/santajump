import test from 'node:test';
import assert from 'node:assert/strict';
import {Run} from '../src/santa/endless/ascent.ts';

function finishJump(run,anchor,{tapOffset=0,positionOffset=0,holdOffset=0}={}){
  const from=run.floor,recipe=anchor.stellarRecipe;
  const tap=recipe?.tap===undefined?undefined:recipe.tap+tapOffset;
  const release=recipe?.release===undefined?undefined:recipe.release+tapOffset;
  if(positionOffset)run.player={...run.player,x:run.player.x+positionOffset};
  for(let i=0;i<290&&run.floor===from&&!run.over&&!run.homeStarLanded;i++) {
    run.tick(i<(recipe?.hold??anchor.releaseAfter??10)+holdOffset||(tap!==undefined&&i>=tap&&i<release));
  }
  return run.floor===anchor.platform.id&&!run.over;
}

test('certified routes climb from 0 to 10,000m without spending a hat',()=>{
  for(const [seed,view] of [[1,360],[2,460],[3,640],[42,800],[77,460],[2026,640],[0x4000004d,460],[0x8000004d,640],[0xc000004d,800]]){
    const run=new Run(seed,view,false,true,true);
    const lives=run.extraLives;
    let rest=0,finals=0;
    for(let row=0;row<880&&!run.homeStarLanded;row++){
      const anchor=run.anchors.get(run.floor+1);
      if(anchor===undefined&&run.highest>=99700)break;
      assert.ok(anchor,`seed ${seed} next row at ${run.highest}`);
      if(anchor.platform.y>=67500&&anchor.platform.y<70000&&anchor.platform.width===82)rest++;
      if(anchor.platform.y>=98000&&anchor.platform.skillHint)finals++;
      assert.ok(finishJump(run,anchor)||run.homeStarLanded,`seed ${seed}, row ${row}, ${run.highest/10}m`);
      assert.ok(run.extraLives>=lives&&!run.rescue);
    }
    assert.ok(run.homeStarLanded,`summit contact for seed ${seed}`);
    assert.ok(rest>=2,'regular 82px breathers');
    assert.ok(finals>=2&&finals<=3,`physical White Hole ledges: ${finals}`);
  }
});

test('Black Hole first skill landing has more room for nearby button timing and launch offsets',()=>{
  let successful=0,total=0;
  for(const [seed,view] of [[1,460],[2,640],[12,360],[77,800]])
    for(const change of [{tapOffset:-2},{tapOffset:2},{positionOffset:-10},{positionOffset:10}]){
      const run=new Run(seed,view,true,true,true);
      assert.ok(run.startPracticeAt(8800));
      for(let row=0;row<65;row++){
        const anchor=run.anchors.get(run.floor+1);
        assert.ok(anchor);
        if(anchor.platform.skillHint&&anchor.platform.y>=88000&&anchor.platform.y<94000){
          assert.equal(anchor.platform.width,98);
          assert.equal(anchor.platform.skillHint,'air');
          assert.ok(anchor.platform.y-run.player.y>=328,'still above unassisted full-hold range');
          successful+=Number(finishJump(run,anchor,change));total++;
          break;
        }
        assert.ok(finishJump(run,anchor));
      }
    }
  assert.equal(total,16);
  assert.ok(successful>=11,`${successful}/${total} perturbed controls succeeded`);
});
