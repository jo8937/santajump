import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Run,startingMotion} from '../src/santa/endless/ascent.ts';
import {isPracticeMode,practiceRunHref,practiceStage,saveScoredBest} from '../src/santa/endless/practiceMode.ts';
import {stampRelease} from '../scripts/stamp-release.mjs';

const fakeDocument=content=>({querySelector:()=>content?{getAttribute:()=>content}:null});
const opts={bundle:Buffer.from('js'),styles:Buffer.from('css')};

test('only the private release document marks and displays practice',()=>{
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
  const normal=stampRelease(html,opts), preview=stampRelease(html,{...opts,privatePreview:true});
  assert.doesNotMatch(normal,/santajump-private-preview|practice-option/);
  assert.match(preview,/santajump-private-preview/);
  assert.match(preview,/practice-option/);
  assert.equal(isPracticeMode(fakeDocument(null),{search:'?mode=endless&practice=1'}),false);
  assert.equal(isPracticeMode(fakeDocument('0'),{search:'?mode=endless&practice=1'}),false);
  assert.equal(isPracticeMode(fakeDocument('1'),{search:'?mode=classic&practice=1'}),false);
  assert.equal(isPracticeMode(fakeDocument('1'),{search:'?mode=endless'}),false);
  assert.equal(isPracticeMode(fakeDocument('1'),{search:'?mode=endless&practice=1'}),true);
  assert.equal(practiceRunHref(true,44),'?mode=endless&practice=1&seed=44');
  assert.equal(practiceRunHref(false,44),'?mode=endless&seed=44');
});

test('practice result never accesses the records store but ordinary scores still save',()=>{
  const existing={height:100,gifts:4},score={height:300,gifts:11};
  const source=()=>{throw Error('practice must not inspect store')};
  assert.deepEqual(saveScoredBest(true,source,score,existing),{best:existing,improved:false,persisted:false});
  let raw=JSON.stringify(existing);
  assert.deepEqual(saveScoredBest(false,()=>({getItem:()=>raw,setItem:(_,v)=>raw=v}),score,existing),
    {best:score,improved:true,persisted:true});
  assert.deepEqual(JSON.parse(raw),score);
});

test('repeat practice rescues consume exactly one of the 99 starting lives',()=>{
  const viewport=600,run=new Run(77,viewport,true);
  for(let i=0;i<5;i++){
    run.player={...startingMotion(),y:run.heightCamera-viewport,vy:-200,landed:false};
    run.tick(false);
    assert.ok(run.rescue);
    assert.equal(run.rescue.remainingLives,98-i);
    assert.equal(run.extraLives,98-i);
    assert.equal(run.over,false);
    for(let tick=0;run.rescueFlight&&tick<100;tick++)run.tick(false);
    assert.equal(run.player.landed,true);
  }
  assert.equal(new Run(77,viewport).extraLives,3);
});

test('challenge practice checkpoint links opt in only in owner preview',()=>{
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
  const normal=stampRelease(html,opts),preview=stampRelease(html,{...opts,privatePreview:true});
  assert.doesNotMatch(normal,/<optgroup label="Challenge sky">/);
  assert.match(preview,/<optgroup label="Challenge sky">/);
  for(const [id,at] of [['pulsar',7000],['magnetar',8000],['black-hole',8800],['white-hole',9800]]){
    const href=practiceRunHref(true,77,id);
    assert.equal(href,`?mode=endless&practice=1&stage=${id}&seed=77`);
    assert.equal(practiceStage(fakeDocument(null),{search:href}),undefined);
    assert.equal(practiceStage(fakeDocument('1'),{search:`?mode=endless&stage=${id}`}),undefined);
    const stage=practiceStage(fakeDocument('1'),{search:href});
    assert.deepEqual({id:stage.id,at:stage.at,challenge:stage.challenge},{id,at,challenge:true});
    assert.equal(practiceRunHref(false,77,id),'?mode=endless&seed=77');
    assert.match(preview,new RegExp(`value="${id}"[^<]+· ${at} m`));
  }
  assert.equal(practiceStage(fakeDocument('1'),{search:'?mode=endless&practice=1&stage=andromeda-core'}).challenge,undefined);
  assert.equal(practiceStage(fakeDocument('1'),{search:'?mode=endless&practice=1&stage=unknown'}),undefined);
});
