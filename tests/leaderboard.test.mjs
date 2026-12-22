import test from 'node:test';
import assert from 'node:assert/strict';
import {setLanguage} from '../src/santa/endless/i18n.ts';
import {paintLeaderboard} from '../src/santa/endless/leaderboard.ts';

test('ranking renders unavailable, injected standings, and unranked safely',()=>{
  setLanguage('en');
  const fields={};
  const panel={querySelector:k=>fields[k]??={replaceChildren(...rows){this.rows=rows}},
    ownerDocument:{createElement:()=>({})},removeAttribute(){}};
  const stored=()=>({height:51000,gifts:19});
  paintLeaderboard(panel);
  assert.equal(fields['.rank-title'].textContent,'Solo ranking');
  assert.equal(fields['.rank-own'].textContent,'You: —');
  assert.equal(fields['.rank-leader'].textContent,'#1 —');
  assert.equal(fields.ol.hidden,true);
  paintLeaderboard(panel,'standard',undefined,stored);
  assert.equal(fields['.rank-leader'].textContent,'#1 You · 5,100 m');
  assert.equal(fields['.rank-own'].textContent,'You: #1');
  paintLeaderboard(panel,'practice',undefined,stored);
  assert.equal(fields['.rank-leader'].textContent,'#1 You · 5,100 m');
  assert.match(fields['.rank-status'].textContent,/Practice/);
  const top=['<img src=x>', 'B', 'C', 'D'].map(name=>({name,meters:9123}));
  paintLeaderboard(panel,'standard',()=>({top,ownRank:12}),stored);
  assert.equal(fields['.rank-title'].textContent,'World ranking');
  assert.equal(fields['.rank-leader'].textContent,'#1 <img src=x> · 9,123 m');
  assert.equal(fields['.rank-own'].textContent,'You: #12');
  assert.equal(fields.ol.rows.length,3);
  assert.equal(fields.ol.rows[0].textContent,'<img src=x> · 9,123 m');
  paintLeaderboard(panel,'checkpoint',()=>({top,ownRank:12}));
  assert.equal(fields['.rank-own'].textContent,'You: —');
  assert.match(fields['.rank-status'].textContent,/Unranked/);
  paintLeaderboard(panel,'standard',()=>{throw new Error('offline')});
  assert.match(fields['.rank-status'].textContent,/this device only/);
});
