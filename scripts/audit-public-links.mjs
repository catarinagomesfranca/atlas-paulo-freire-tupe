import { readdir, readFile } from 'node:fs/promises';
import { resolve, relative } from 'node:path';
import { runInNewContext } from 'node:vm';

const root = resolve('dist');
const origin = 'https://atlas-paulo-freire-tupe.catarina-franc450086.chatgpt.site';

async function files(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  return (await Promise.all(entries.map(async entry => {
    const path = resolve(dir, entry.name);
    return entry.isDirectory() ? files(path) : [path];
  }))).flat();
}

const paths = await files(root);
const pdfScripts = paths.filter(path => path.replaceAll('\\', '/').includes('/downloads/') && path.endsWith('.js'));
const invalidPdfScripts = [];
for (const path of pdfScripts) {
  const context = { window: {} };
  runInNewContext(await readFile(path, 'utf8'), context);
  const encoded = Object.values(context.window.ATLAS_DOWNLOADS || {})[0];
  const bytes = Buffer.from(encoded || '', 'base64');
  if (bytes.subarray(0, 4).toString() !== '%PDF' || !bytes.toString('latin1').includes('%%EOF')) invalidPdfScripts.push(relative(root, path));
}
const urls = paths.map(path => ({
  kind: 'hosted',
  path: relative(root, path).replaceAll('\\', '/'),
  url: new URL(relative(root, path).replaceAll('\\', '/').split('/').map(encodeURIComponent).join('/'), origin + '/').href,
}));
const app = await readFile(resolve(root, 'app.js'), 'utf8');
const data = await readFile(resolve(root, 'assets/dados-locais.js'), 'utf8');
for (const url of new Set((app + data).match(/https?:\/\/[^'"`\s]+/g) || [])) {
  if (url.includes('${') || url.includes('ImageServer/exportImage')) continue;
  urls.push({ kind: 'external', path: '', url });
}

let cursor = 0;
const results = [];
async function worker() {
  while (cursor < urls.length) {
    const item = urls[cursor++];
    try {
      const response = await fetch(item.url, { method: 'HEAD', redirect: 'follow', signal: AbortSignal.timeout(16000) });
      results.push({ ...item, status: response.status, type: response.headers.get('content-type'), final: response.url });
    } catch (error) {
      results.push({ ...item, error: error.message });
    }
  }
}
await Promise.all(Array.from({ length: 8 }, worker));
const hosted = results.filter(x => x.kind === 'hosted');
const external = results.filter(x => x.kind === 'external');
const issues = results.filter(x => x.error || x.status >= 400 || (x.kind === 'hosted' && (x.status !== 200 || (x.path.endsWith('.pdf') && !x.type?.includes('pdf')) || (x.path.endsWith('.zip') && !x.type?.includes('zip')))));
console.log(JSON.stringify({ hostedCount: hosted.length, hostedOk: hosted.filter(x => x.status === 200).length, pdfScripts: pdfScripts.length, invalidPdfScripts, externalCount: external.length, externalOk: external.filter(x => x.status >= 200 && x.status < 400).length, issues }, null, 2));
