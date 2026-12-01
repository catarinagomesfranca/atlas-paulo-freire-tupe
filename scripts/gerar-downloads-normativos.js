const fs = require('node:fs');
const path = require('node:path');

const source = path.resolve(__dirname, '..', 'dist', 'assets', 'leis-e-fontes');
const files = fs.readdirSync(source).filter(name => /^\d{2}_.+\.pdf$/.test(name)).sort();
if (files.length !== 8) throw new Error(`Esperados 8 PDFs normativos; encontrados ${files.length}`);
const output = path.join(source, 'downloads');
fs.mkdirSync(output, { recursive: true });

files.forEach((name, index) => {
  const key = `lei-${String(index + 1).padStart(2, '0')}`;
  const encoded = fs.readFileSync(path.join(source, name)).toString('base64');
  const content = `window.ATLAS_DOWNLOADS=window.ATLAS_DOWNLOADS||{};window.ATLAS_DOWNLOADS[${JSON.stringify(key)}]=${JSON.stringify(encoded)};\n`;
  fs.writeFileSync(path.join(output, `${key}.js`), content);
});
console.log(`${files.length} PDFs normativos preparados para download.`);
