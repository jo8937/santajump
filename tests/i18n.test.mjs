import test from 'node:test';
import assert from 'node:assert/strict';
import {LANGUAGE_KEY,readLanguage,setLanguage,currentLanguage,tr,translations} from '../src/santa/endless/i18n.ts';
import {readFileSync} from 'node:fs';
import {SKY_BANDS} from '../src/santa/endless/skyBands.ts';
import {CHALLENGE_PRACTICE_STAGES} from '../src/santa/endless/practiceMode.ts';

test('fresh or invalid settings are Korean, three languages persist and interpolate',()=>{
  let saved=null;
  const store=()=>({getItem:key=>key===LANGUAGE_KEY?saved:null,setItem:(key,value)=>{assert.equal(key,LANGUAGE_KEY);saved=value;}});
  assert.equal(readLanguage(store),'ko');
  saved='fr';assert.equal(readLanguage(store),'ko');
  for(const [lang,name,score] of [['ko','벽 점프','선물 3 · 최고 420 m'],['en','Wall Jump','Gifts 3  ·  Best 420 m'],['ja','壁ジャンプ','ギフト 3 · 最高 420 m']]){
    setLanguage(lang,store);assert.equal(currentLanguage(),lang);assert.equal(readLanguage(store),lang);
    assert.equal(tr('Wall Jump'),name);
    assert.equal(tr('Gifts {gifts}  ·  Best {best} m',{gifts:3,best:420}),score);
  }
  assert.equal(readLanguage(()=>{throw Error('blocked storage')}),'ko');
  setLanguage('ko',()=>{throw Error('blocked storage')});
  assert.equal(tr('Sky Step'),'로켓 점프');
});

test('all static UI and stage labels have complete Korean and Japanese translations',()=>{
  const source=readFileSync(new URL('../index.html',import.meta.url),'utf8');
  const keys=[...source.matchAll(/data-i18n(?:-aria|-alt)?="([^"]+)"/g)].map(m=>m[1]);
  for(const key of [...keys,...SKY_BANDS.map(x=>x.title),...CHALLENGE_PRACTICE_STAGES.map(x=>x.title)]){
    assert.ok(translations[key]?.every(Boolean),key);
  }
  assert.ok(Object.keys(translations).length>=80);
});
