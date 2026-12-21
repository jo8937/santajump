import test from 'node:test';
import assert from 'node:assert/strict';
import {readBest, saveBest, RECORD_KEY} from '../src/santa/endless/records.ts';
import {Run} from '../src/santa/endless/ascent.ts';

test('higher ascent wins, with gifts as a tie break', () => {
  const map = new Map();
  const store = () => ({getItem: k => map.get(k), setItem: (k, v) => map.set(k, v)});
  assert.equal(saveBest(store, {height: 20, gifts: 5}).persisted, true);
  assert.equal(saveBest(store, {height: 10, gifts: 99}).improved, false);
  assert.equal(saveBest(store, {height: 20, gifts: 6}).persisted, true);
  assert.deepEqual(readBest(store), {height: 20, gifts: 6});
  assert.ok(map.has(RECORD_KEY));
});

test('invalid values and blocked storage cannot interrupt play', () => {
  assert.deepEqual(readBest(() => ({getItem: () => '{"height":-5,"gifts":1}'})), {height: 0, gifts: 0});
  assert.deepEqual(readBest(() => ({getItem: () => '{'})), {height: 0, gifts: 0});
  const result = saveBest(() => {throw Error('private storage is blocked');}, {height: 15, gifts: 0});
  assert.deepEqual(result, {best: {height: 15, gifts: 0}, improved:true, persisted:false});
});

test('the same seed places the same gifts and collection is counted once', () => {
  assert.deepEqual(new Run(555).giftItems, new Run(555).giftItems);
  const run = new Run(555);
  run.giftItems = [{id:999, x:202, y:34}];
  for (let i=0; i<3; i++) run.tick(false);
  assert.equal(run.gifts, 1);
  assert.equal(run.giftItems.length, 0);
});
