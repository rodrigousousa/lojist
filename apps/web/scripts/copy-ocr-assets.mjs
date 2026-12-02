// Copia os arquivos do reconhecedor de texto (tesseract.js) para public/ocr,
// para que a leitura de placa funcione sem depender de CDNs externas.
import { cpSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const out = join(process.cwd(), 'public', 'ocr');
mkdirSync(join(out, 'core'), { recursive: true });
mkdirSync(join(out, 'lang'), { recursive: true });

const tesseractDir = dirname(require.resolve('tesseract.js/package.json'));
cpSync(join(tesseractDir, 'dist', 'worker.min.js'), join(out, 'worker.min.js'));

const coreDir = dirname(createRequire(join(tesseractDir, 'package.json')).resolve('tesseract.js-core/package.json'));
for (const f of readdirSync(coreDir).filter((f) => f.startsWith('tesseract-core') && f.endsWith('.js'))) {
  cpSync(join(coreDir, f), join(out, 'core', f));
}

const langDir = dirname(require.resolve('@tesseract.js-data/eng/package.json'));
const lang = join(langDir, '4.0.0_best_int', 'eng.traineddata.gz');
if (!existsSync(lang)) throw new Error('Dados de idioma do OCR não encontrados.');
cpSync(lang, join(out, 'lang', 'eng.traineddata.gz'));
console.log('OCR: arquivos copiados para public/ocr');
