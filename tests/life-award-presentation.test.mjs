import test from 'node:test';
import assert from 'node:assert/strict';
import {LifeAwardPresentation} from '../src/santa/scenes/lifeAwardPresentation.ts';

function create(reducedMotion=false) {
  const sounds=[], timers=[], tweens=[];
  const scene={
    sys:{canvas:{width:400,height:700}},
    sound:{add(key){
      const sound={key,calls:[],play(config){this.calls.push(config)},stop(){},destroy(){this.destroyed=true}};
      sounds.push(sound);return sound;
    }},
    time:{delayedCall(delay,fire){
      const timer={delay,fire,remove(){this.removed=true}};
      timers.push(timer);return timer;
    }},
    add:{graphics({x,y}){
      return {x,y,setDepth(){return this},lineStyle(){return this},strokeCircle(){return this},destroy(){this.destroyed=true}};
    },image(x,y,key){
      return {x,y,key,setDisplaySize(){return this},setTint(){return this},setDepth(){return this},destroy(){this.destroyed=true}};
    }},
    tweens:{add(args){tweens.push(args)},killTweensOf(){}},
  };
  return {award:new LifeAwardPresentation(scene,reducedMotion),sounds,timers,tweens};
}

test('life reward plays a distinct ascending two-note cue at the current volume',()=>{
  const {award,sounds,timers,tweens}=create();
  award.play(387,79,.08);
  assert.ok(sounds.every(s=>s.key==='gift-chime'));
  assert.equal(sounds[0].calls.length,1);
  assert.equal(sounds[1].calls.length,0);
  assert.ok(timers[0].delay>80&&timers[0].delay<160);
  timers[0].fire();
  assert.ok(sounds[1].calls[0].rate > sounds[0].calls[0].rate);
  assert.ok(sounds.every(s=>s.calls[0].volume>0&&s.calls[0].volume<.08));
  assert.equal(tweens.length,7);
  assert.ok(tweens.every(t=>t.targets.name==='life-award-star'&&t.x<400&&Math.abs(t.x-387)<32&&Math.abs(t.y-79)<38));
  award.destroy();
  assert.ok(sounds.every(s=>s.destroyed));
  assert.ok(tweens.every(t=>t.targets.destroyed));
});

test('muting or pausing cancels the delayed note, while muted rewards still show',()=>{
  const {award,sounds,timers,tweens}=create();
  award.play(80,80,1);
  award.silence();
  assert.equal(timers[0].removed,true);
  award.play(80,80,0);
  assert.equal(timers.length,1);
  assert.equal(sounds.flatMap(s=>s.calls).length,1);
  assert.equal(tweens.length,14);
});

test('reduced motion shows two stationary flashes and keeps volume independent',()=>{
  const {award,sounds,timers,tweens}=create(true);
  award.play(350,70,.3);
  assert.equal(tweens.length,2);
  assert.ok(tweens.every(({x,y,targets})=>x===targets.x&&y===targets.y));
  assert.equal(timers.length,1);
  assert.equal(sounds[0].calls.length,1);
});

test('spending life quietly dissolves the old icon inside HUD bounds and leaves no particles after reset',()=>{
  const {award,sounds,timers,tweens}=create();
  award.spend(398,3);
  assert.equal(timers.length,0);
  assert.ok(sounds.every(s=>s.calls.length===0));
  assert.ok(tweens.every(t=>t.targets.name==='life-spent'&&t.targets.x<=381&&t.targets.y>=19));
  assert.equal(tweens.length,2);
  assert.ok(tweens.some(t=>t.targets.key==='hat'&&t.y<t.targets.y&&t.duration<180));
  assert.ok(tweens.some(t=>t.scaleX>1));
  award.reset();
  assert.ok(tweens.every(t=>t.targets.destroyed));
});

test('reduced-motion spending maintains the particle position and scale',()=>{
  const {award,tweens}=create(true);
  award.spend(350,69);
  assert.ok(tweens.every(t=>!('y' in t)&&!('scaleX' in t)&&t.alpha===0));
});
