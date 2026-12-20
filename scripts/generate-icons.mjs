/**
 * Gera os ícones PNG do PWA a partir de public/favicon.svg.
 * Uso: npm run icons
 */
import { readFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const svg = await readFile(resolve(root, 'public/favicon.svg'));
await mkdir(resolve(root, 'public/icons'), { recursive: true });

async function plain(size, out) {
  await sharp(svg, { density: 384 }).resize(size, size).png().toFile(resolve(root, out));
}

/** Só o desenho (sem o quadrado arredondado), para ícones de fundo cheio. */
const glyph = Buffer.from(
  svg
    .toString()
    .replace(/<rect width="512"[^>]*\/>/, ''),
);

/** Ícone "maskable": desenho dentro da zona segura (80%) sobre fundo cheio. */
async function maskable(size, out) {
  const inner = Math.round(size * 0.8);
  const art = await sharp(glyph, { density: 384 }).resize(inner, inner).png().toBuffer();
  const bg = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7c3aed"/><stop offset="1" stop-color="#db2777"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>`,
  );
  await sharp(bg)
    .composite([{ input: art, gravity: 'center' }])
    .png()
    .toFile(resolve(root, out));
}

/** Ícone da tela inicial do iPhone: fundo cheio (o iOS arredonda sozinho). */
async function apple(size, out) {
  await maskable(size, out);
}

await plain(192, 'public/icons/icon-192.png');
await plain(512, 'public/icons/icon-512.png');
await maskable(512, 'public/icons/maskable-512.png');
await apple(180, 'public/apple-touch-icon.png');
console.log('Ícones gerados em public/icons e public/apple-touch-icon.png');
