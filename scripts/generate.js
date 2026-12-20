import { withHouse } from './browser.js';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
const out = resolve(process.argv[2] || 'stl');
const docs = resolve('review');
await mkdir(out, { recursive: true });
await mkdir(docs, { recursive: true });
await withHouse(async (page, download) => {
  for (const key of ['struct', 'full', 'floor2', 'roof']) {
    const file = await download('#export-stl-' + key);
    await file.saveAs(resolve(out, file.suggestedFilename()));
    console.log(file.suggestedFilename());
  }
  for (const type of ['Review CSV', 'Rooms CSV', 'Devices CSV', 'Quantities CSV']) {
    const file = await download('[data-file="' + type + '"]');
    await writeFile(
      resolve(docs, file.suggestedFilename()),
      (await readFile(await file.path(), 'utf8')).replaceAll('\r\n', '\n') + '\n',
    );
  }
  const data = JSON.parse(await readFile(await (await download('[data-file="Model JSON"]')).path()));
  console.log(data.components.length, 'components', data.issues.length, 'review items');
  for (const f of ['gf', '2f']) {
    await page.locator('#bp-floor-' + f).evaluate((el) => el.click());
    const svg = await page.locator('#blueprint-sheet').innerHTML();
    await writeFile(resolve(docs, 'house_engineering_drawing_' + f + '.svg'), svg);
  }
});
