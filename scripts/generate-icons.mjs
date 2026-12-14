import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const svgPath = path.join(__dirname, '../public/favicon.svg');
const outDir = path.join(__dirname, '../public/icons');
const svg = fs.readFileSync(svgPath);

fs.mkdirSync(outDir, { recursive: true });

for (const size of [192, 512]) {
  await sharp(svg).resize(size, size).png().toFile(path.join(outDir, `icon-${size}.png`));
}

console.log('Generated PWA icons in public/icons');