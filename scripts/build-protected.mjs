import { createReadStream, createWriteStream, readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join, relative, dirname, extname } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { createCipheriv, pbkdf2Sync, randomBytes } from 'node:crypto';
import { Transform } from 'node:stream';

const root = new URL('..', import.meta.url).pathname.replace(/^\/(?:([A-Za-z]):)/, '$1:');
const source = join(root, 'dist');
const target = join(root, 'build');
const input = await new Promise(resolve => {
  let value = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', chunk => value += chunk);
  process.stdin.on('end', () => resolve(value));
});
let credentials;
try { credentials = JSON.parse(input); } catch { throw new Error('Informe as credenciais como JSON via stdin.'); }
if (typeof credentials.username !== 'string' || typeof credentials.password !== 'string') throw new Error('Credenciais inválidas.');
const salt = randomBytes(24);
const iterations = 600000;
const key = pbkdf2Sync(`${credentials.username}\0${credentials.password}`, salt, iterations, 32, 'sha256');
rmSync(target, { recursive: true, force: true });
mkdirSync(target, { recursive: true });
const files = [];
function walk(folder) {
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) walk(path);
    else if (entry.isFile()) files.push(path);
  }
}
walk(source);
for (const file of files) {
  const name = relative(source, file).replace(/\\/g, '/');
  const outputName = (name === 'index.html' ? 'atlas.html' : name) + '.enc';
  const outputPath = join(target, outputName);
  mkdirSync(dirname(outputPath), { recursive: true });
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const chunks = [iv, cipher.update(readFileSync(file)), cipher.final(), cipher.getAuthTag()];
  writeFileSync(outputPath, Buffer.concat(chunks));
}
function encryptText(value, filename) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  writeFileSync(join(target, filename), Buffer.concat([iv, cipher.update(value, 'utf8'), cipher.final(), cipher.getAuthTag()]));
}
encryptText('ATLAS_ACCESS_OK_V1', 'checkpoint.enc');
writeFileSync(join(target, 'config.json'), JSON.stringify({salt: salt.toString('base64'), iterations}));
for (const filename of ['index.html', 'gate.js', 'sw.js']) writeFileSync(join(target, filename), readFileSync(join(root, 'gate', filename)));
console.log(`Pacote protegido criado: ${files.length} arquivos cifrados.`);
