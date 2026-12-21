import test from 'node:test';
import assert from 'node:assert/strict';
import {nextAudioMode,readAudioMode,saveAudioMode,VOLUME} from '../src/santa/endless/audio.ts';

test('audio cycles normal → quiet → muted and remembers the preference', () => {
  let value;
  const store = () => ({getItem: () => value, setItem: (_, mode) => {value = mode;}});
  assert.equal(readAudioMode(store), 'on');
  const quiet = nextAudioMode('on');
  const mute = nextAudioMode(quiet);
  saveAudioMode(store, quiet);
  assert.equal(readAudioMode(store), 'quiet');
  assert.equal(mute, 'muted');
  assert.equal(nextAudioMode(mute), 'on');
  assert.deepEqual(VOLUME.muted, {bgm:0,jump:0,gift:0,rescue:0,unlock:0});
  assert.equal(VOLUME.quiet.bgm, 0);
  assert.ok(VOLUME.quiet.jump > 0 && VOLUME.quiet.jump < VOLUME.on.jump / 8);
  assert.ok(VOLUME.quiet.gift > 0 && VOLUME.quiet.gift < VOLUME.on.gift / 8);
  assert.ok(VOLUME.quiet.rescue > 0 && VOLUME.quiet.rescue < VOLUME.on.rescue / 8);
  assert.equal(readAudioMode(() => {throw Error('blocked');}), 'on');
});
