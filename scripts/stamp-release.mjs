import {createHash} from 'node:crypto';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {PRACTICE_START_LIVES} from '../src/santa/endless/practiceMode.ts';

export const releaseAssetId = bytes => createHash('sha256').update(bytes).digest('hex').slice(0,12);

const PRACTICE_SLOT = '<!-- PRIVATE_PRACTICE_CONTROL -->';

export function stampRelease(html,{bundle,styles,privatePreview=false}) {
  const assets = [['build/bundle.js',bundle],['static/styles.css',styles]];
  let output = html;
  for (const [path,bytes] of assets) {
    const ref = '"'+path+'"';
    if (!output.includes(ref)) throw new Error('Missing release asset: '+path);
    output = output.replace(ref, '"'+path+'?v='+releaseAssetId(bytes)+'"');
  }
  if(privatePreview){
    if(!output.includes(PRACTICE_SLOT)||!output.includes('</head>'))
      throw new Error('Missing private preview practice slots');
    output=output.replace('</head>','  <meta name="santajump-private-preview" content="1" />\n  </head>')
      .replace(PRACTICE_SLOT,`<a class="practice-option" href="?mode=endless&amp;practice=1" aria-label="Developer practice: ${PRACTICE_START_LIVES} lives">Developer practice · ${PRACTICE_START_LIVES}</a>`);
  }else output=output.replace(PRACTICE_SLOT,'');
  return output;
}

if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const args=process.argv.slice(2);
  const privatePreview=args.includes('--private');
  const [base,target]=args.filter(arg=>arg!=='--private');
  const root=resolve(base??'.');
  const destination=resolve(target??'build/pages/index.html');
  const [html,bundle,styles]=await Promise.all([
    readFile(resolve(root,'index.html'),'utf8'),readFile(resolve(root,'build/bundle.js')),readFile(resolve(root,'static/styles.css'))
  ]);
  await mkdir(dirname(destination),{recursive:true});
  await writeFile(destination,stampRelease(html,{bundle,styles,privatePreview}),'utf8');
}
