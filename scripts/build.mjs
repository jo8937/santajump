import { build, context } from 'esbuild';
import { readFile } from 'node:fs/promises';

const serve = process.argv.includes('--serve');
const preview = process.argv.includes('--preview');
const vendor = await readFile(new URL('../node_modules/phaser/dist/phaser.min.js', import.meta.url), 'utf8');
const options = {
  entryPoints: ['src/santa/game.ts'],
  outfile: 'build/bundle.js',
  bundle: true,
  target: 'es2017',
  // The original game uses Phaser as a browser global; prepend the pinned UMD release.
  banner: { js: vendor.trimEnd() + '\n;' },
  minify: !serve,
  legalComments: 'inline',
};
if (serve || preview) {
  const ctx = await context(preview ? {} : options);
  if (serve) await ctx.watch();
  const server = await ctx.serve({ servedir: '.', host: '127.0.0.1', port: 3002 });
  console.log(`SantaJump: http://127.0.0.1:${server.port}`);
} else {
  await build(options);
}
