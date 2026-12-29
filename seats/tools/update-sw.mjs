// 重新產生 sw.js 的檔案清單與版本：在 seats/ 資料夾執行 node tools/update-sw.mjs
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const skip = /^(sw\.js|tools\/|README\.md|NOTICE\.md)|(^|\/)\./;
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [relative(root, join(dir, e.name)).split(sep).join('/')]));
const files = walk(root).filter((f) => !skip.test(f)).sort();
const hash = createHash('sha256');
for (const f of files) hash.update(f).update(readFileSync(join(root, f)));
const version = hash.digest('hex').slice(0, 10);
const sw = readFileSync(join(root, 'sw.js'), 'utf8')
  .replace(/const VERSION = '[^']*';/, `const VERSION = '${version}';`)
  .replace(/const FILES = [^;]*;/, `const FILES = ${JSON.stringify(files, null, 2)};`);
writeFileSync(join(root, 'sw.js'), sw);
console.log(`版本 ${version}，${files.length} 個檔案`);
