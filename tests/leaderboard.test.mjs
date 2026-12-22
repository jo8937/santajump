import test from 'node:test';
import assert from 'node:assert/strict';
import {paintLeaderboard} from '../src/santa/endless/leaderboard.ts';

test('ranking renders unavailable, injected standings, and unranked safely',()=>{
  const fields={};
  const panel={querySelector:k=>fields[k]??={replaceChildren(...rows){this.rows=rows}},
    ownerDocument:{createElement:()=>({})},removeAttribute(){}};
  paintLeaderboard(panel);
  assert.equal(fields['.rank-leader'].textContent,'#1 —');
  assert.equal(fields.ol.hidden,true);
  const top=['<img src=x>', 'B', 'C', 'D'].map(name=>({name,meters:9123}));
  paintLeaderboard(panel,true,()=>({top,ownRank:12}));
  assert.equal(fields['.rank-own'].textContent,'You: #12');
  assert.equal(fields.ol.rows.length,3);
  assert.equal(fields.ol.rows[0].textContent,'<img src=x> · 9,123 m');
  paintLeaderboard(panel,false,()=>({top,ownRank:12}));
  assert.equal(fields['.rank-own'].textContent,'You: —');
  assert.match(fields['.rank-status'].textContent,/Unranked/);
  paintLeaderboard(panel,true,()=>{throw new Error('offline')});
  assert.match(fields['.rank-status'].textContent,/not connected/);
});
