// Bundle the small illustrations and drawing modules into the first HTML response.
import { cp, readFile, writeFile } from 'node:fs/promises';

const read = name => readFile('public/' + name, 'utf8');
const moduleUrl = source => 'data:text/javascript;base64,' + Buffer.from(source).toString('base64');

const flower = moduleUrl(await read('flower.mjs'));
const book = moduleUrl(await read('book.mjs'));
const drawing = moduleUrl((await read('drawing.mjs')).replace("'./flower.mjs'", JSON.stringify(flower)));
let html = (await read('index.html')).replace('"./drawing.mjs"', JSON.stringify(drawing))
  .replace('"./book.mjs"', JSON.stringify(book))
  .replace('"./voice.mjs"', JSON.stringify(moduleUrl(await read('voice.mjs'))));
for (const path of new Set(html.match(/\/art\/[\w-]+\.webp/g))) {
  const bytes = await readFile('public' + path);
  html = html.replaceAll(path, 'data:image/webp;base64,' + bytes.toString('base64'));
}
await cp('public', 'dist', { recursive: true });
await writeFile('dist/index.html', html);
