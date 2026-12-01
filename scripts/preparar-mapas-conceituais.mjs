import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const project = path.resolve(import.meta.dirname, '..');
const source = path.resolve(project, '..', 'REFERENCIAS_BAIXADAS', 'MAPAS_CONCEITUAIS');
const target = path.join(project, 'dist', 'assets', 'mapas-conceituais');
const poppler = 'C:/Users/catarina.gomes/.cache/codex-runtimes/codex-primary-runtime/dependencies/native/poppler/Library/bin/pdftoppm.exe';
const index = JSON.parse(fs.readFileSync(path.join(source, 'INDICE_MAPAS_CONCEITUAIS.json'), 'utf8'));
const catalog = [];
const numbering = { estudos: 0, leis: 0 };

for (const item of index) {
  const group = item.pdf.includes(`${path.sep}01_ESTUDOS_CIENTIFICOS${path.sep}`) ? 'estudos' : 'leis';
  const pdfName = path.basename(item.pdf);
  const folder = path.join(target, group);
  fs.mkdirSync(folder, { recursive: true });
  fs.copyFileSync(item.pdf, path.join(folder, pdfName));
  const pages = [];
  for (let page = 1; page <= item.pages; page++) {
    const stem = `${path.parse(pdfName).name}-pagina-${page}`;
    const rendered = spawnSync(poppler, [
      '-f', String(page), '-l', String(page), '-scale-to', '1400',
      '-png', '-singlefile', item.pdf, path.join(folder, stem)
    ], { encoding: 'utf8' });
    if (rendered.status !== 0) throw new Error(`Falha ao renderizar ${pdfName}, página ${page}: ${rendered.stderr}`);
    pages.push(`assets/mapas-conceituais/${group}/${stem}.png`);
  }
  catalog.push({
    id: `${group}-${String(++numbering[group]).padStart(2, '0')}`,
    group, title: item.source, pdf: `assets/mapas-conceituais/${group}/${pdfName}`, pages
  });
}
fs.writeFileSync(path.join(target, 'catalogo.js'), `window.ATLAS_MAPAS_CONCEITUAIS=${JSON.stringify(catalog)};\n`, 'utf8');
console.log(`${catalog.length} PDFs e ${catalog.reduce((n, item) => n + item.pages.length, 0)} prévias preparados.`);
