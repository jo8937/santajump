import {createHash} from 'node:crypto';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

export const releaseAssetId = bytes => createHash('sha256').update(bytes).digest('hex').slice(0,12);

export function stampRelease(html,{bundle,styles}) {
  const assets = [['build/bundle.js',bundle],['static/styles.css',styles]];
  let output = html;
  for (const [path,bytes] of assets) {
    const ref = '"'+path+'"';
    if (!output.includes(ref)) throw new Error('Missing release asset: '+path);
    output = output.replace(ref, '"'+path+'?v='+releaseAssetId(bytes)+'"');
  }
  return output;
}

if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const args=process.argv.slice(2);
  const [base,target]=args.filter(arg=>arg!=='--private');
  const root=resolve(base??'.');
  const destination=resolve(target??'build/pages/index.html');
  const [html,bundle,styles]=await Promise.all([
    readFile(resolve(root,'index.html'),'utf8'),readFile(resolve(root,'build/bundle.js')),readFile(resolve(root,'static/styles.css'))
  ]);
  await mkdir(dirname(destination),{recursive:true});
  await writeFile(destination,stampRelease(html,{bundle,styles}),'utf8');
}
