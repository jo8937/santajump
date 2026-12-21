import { cp } from 'node:fs/promises';

for (const path of ['build', 'assets', 'static']) {
  await cp(path, 'buildapp/www/' + path, { recursive: true });
}
