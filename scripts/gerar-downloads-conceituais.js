const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..', 'dist');
const catalogPath = path.join(root, 'assets', 'mapas-conceituais', 'catalogo.js');
const context = { window: {} };
vm.runInNewContext(fs.readFileSync(catalogPath, 'utf8'), context);
const output = path.join(root, 'assets', 'mapas-conceituais', 'downloads');
fs.mkdirSync(output, { recursive: true });

for (const item of context.window.ATLAS_MAPAS_CONCEITUAIS) {
  if (!/^(estudos|leis)-\d{2}$/.test(item.id)) throw new Error(`ID inesperado: ${item.id}`);
  const pdf = fs.readFileSync(path.join(root, item.pdf));
  const content = `window.ATLAS_DOWNLOADS=window.ATLAS_DOWNLOADS||{};window.ATLAS_DOWNLOADS[${JSON.stringify(item.id)}]=${JSON.stringify(pdf.toString('base64'))};\n`;
  fs.writeFileSync(path.join(output, `${item.id}.js`), content);
}
console.log(`${context.window.ATLAS_MAPAS_CONCEITUAIS.length} PDFs preparados para download local.`);
