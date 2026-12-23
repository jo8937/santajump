import test from 'node:test';
import assert from 'node:assert/strict';
import {LANGUAGE_KEY,detectLanguage,readLanguage,setLanguage,currentLanguage,tr,translations} from '../src/santa/endless/i18n.ts';
import {readFileSync} from 'node:fs';
import {SKY_BANDS} from '../src/santa/endless/skyBands.ts';
import {CHALLENGE_PRACTICE_STAGES} from '../src/santa/endless/practiceMode.ts';

test('saved preference overrides browser languages; three languages persist and interpolate',()=>{
  let saved=null;
  const store=()=>({getItem:key=>key===LANGUAGE_KEY?saved:null,setItem:(key,value)=>{assert.equal(key,LANGUAGE_KEY);saved=value;}});
  const browser={languages:['ko-KR','en-US'],language:'ko-KR'};
  assert.equal(readLanguage(store,browser),'ko');
  assert.equal(saved,null,'auto-detection never writes the preference');
  saved='fr';assert.equal(readLanguage(store,browser),'ko');
  for(const [lang,name,score] of [['ko','벽 점프','선물 3 · 최고 420 m'],['en','Wall Jump','Gifts 3  ·  Best 420 m'],['ja','壁ジャンプ','ギフト 3 · 最高 420 m']]){
    setLanguage(lang,store);assert.equal(currentLanguage(),lang);assert.equal(readLanguage(store,browser),lang);
    assert.equal(tr('Wall Jump'),name);
    assert.equal(tr('Gifts {gifts}  ·  Best {best} m',{gifts:3,best:420}),score);
  }
  assert.equal(readLanguage(()=>{throw Error('blocked storage')},browser),'ko');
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


test('detect the first supported browser language, normalize region, fall back to English',()=>{
  const cases=[
    [['ko-KR'],'ko-KR','ko'],[['ja-JP'],'ja-JP','ja'],[['en-GB'],'en-GB','en'],
    [['fr-FR','JA-jp','en'],'fr-FR','ja'],[['en-US','ko'],'en-US','en'],
    [[], 'ko-KR','ko'],[['zh-CN','de-DE'],'zh-CN','en'],[[],'','en']
  ];
  for(const [languages,language,expected] of cases){
    const browser={languages,language};
    assert.equal(detectLanguage(browser),expected);
    assert.equal(readLanguage(()=>({getItem:()=>null,setItem(){throw Error('do not auto-save')}}),browser),expected);
  }
});
