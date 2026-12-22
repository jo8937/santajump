import test from 'node:test';
import assert from 'node:assert/strict';
import {releaseAssetId,stampRelease} from '../scripts/stamp-release.mjs';

test('the release HTML uses independent cache keys for JS and CSS',()=>{
  const index='<script src="build/bundle.js"></script><link href="static/styles.css">';
  const bundle=Buffer.from('one script'),changed=Buffer.from('another script'),styles=Buffer.from('same css');
  const a=stampRelease(index,{bundle,styles});
  const b=stampRelease(index,{bundle:changed,styles});
  assert.ok(a.includes('build/bundle.js?v='+releaseAssetId(bundle)));
  assert.ok(b.includes('build/bundle.js?v='+releaseAssetId(changed)));
  assert.ok(a.includes('static/styles.css?v='+releaseAssetId(styles)));
  assert.ok(b.includes('static/styles.css?v='+releaseAssetId(styles)));
  assert.notEqual(a,b);
});

test('stage chooser is private and exposes every nondefault zone',()=>{
  const template='<head></head><script src="build/bundle.js"></script><link href="static/styles.css"><!-- PRIVATE_PRACTICE_CONTROL -->';
  const assets={bundle:Buffer.from('js'),styles:Buffer.from('css')};
  const publicHtml=stampRelease(template,assets);
  const privateHtml=stampRelease(template,{...assets,privatePreview:true});
  assert.doesNotMatch(publicHtml,/practice-stage-form|Developer practice|santajump-private-preview/);
  assert.match(privateHtml,/<option value="andromeda-core">Andromeda Core · 5600 m<\/option>/);
  assert.match(privateHtml, /<option value="white-hole">White Hole · 9800 m<\/option>/);
  assert.equal((privateHtml.match(/<option value="[^"]+">/g)??[]).length,20);
});
