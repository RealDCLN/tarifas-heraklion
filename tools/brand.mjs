// Draws the fork's public brand pictures from tracked files only: the app/PWA icons and favicon from tools/icon.svg, and the Athens share card over the tracked Athens screenshot. Heraklion's share.jpg (from data/raw/heraklion/make-images.cjs) and the docs picture stay as they are.
//   node tools/brand.mjs                 both
//   node tools/brand.mjs icons           app/icon.png, app/apple-icon.png, app/favicon.ico, public/icons/icon-192.png, icon-512.png
//   node tools/brand.mjs share-athens    public/icons/share-athens.jpg (1200x630)
// Athens text uses the site's own fonts (lib/fonts): Oi for the wordmark, Commissioner for the rest, so Greek renders the same on every machine.
import React from 'react';
import { ImageResponse } from 'next/og.js';
import sharp from 'sharp';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url)), at = (...parts) => path.join(ROOT, ...parts), h = React.createElement;

/** A classic .ico with PNG pictures inside, the way app/favicon.ico is packed. */
function ico(pictures) {
  const head = Buffer.alloc(6), entries = [];
  head.writeUInt16LE(1, 2), head.writeUInt16LE(pictures.length, 4);
  let offset = 6 + 16 * pictures.length;
  for (const { size, png } of pictures) {
    const e = Buffer.alloc(16);
    e[0] = e[1] = size >= 256 ? 0 : size, e.writeUInt16LE(1, 4), e.writeUInt16LE(32, 6), e.writeUInt32LE(png.length, 8), e.writeUInt32LE(offset, 12);
    entries.push(e), (offset += png.length);
  }
  return Buffer.concat([head, ...entries, ...pictures.map((p) => p.png)]);
}

async function icons() {
  const svg = readFileSync(at('tools/icon.svg'));
  const png = (size) => sharp(svg).resize(size, size, { fit: 'fill' }).ensureAlpha().png({ compressionLevel: 9 }).toBuffer();
  const [i512, i192, i180] = await Promise.all([png(512), png(192), png(180)]);
  writeFileSync(at('public/icons/icon-512.png'), i512);
  writeFileSync(at('public/icons/icon-192.png'), i192);
  writeFileSync(at('app/icon.png'), i192);
  writeFileSync(at('app/apple-icon.png'), i180);
  const fav = await Promise.all([16, 32, 48].map(async (size) => ({ size, png: await png(size) })));
  writeFileSync(at('app/favicon.ico'), ico(fav));
  console.log('icons: app/icon.png, app/apple-icon.png, app/favicon.ico, public/icons/icon-192.png, public/icons/icon-512.png');
}

async function shareAthens() {
  const font = (file) => readFileSync(at('lib/fonts', `${file}.ttf`));
  const fonts = [
    ...([600, 900].flatMap((weight) => ['Greek', 'Latin'].map((name) => ({ name, data: font(`commissioner-${name.toLowerCase()}-${weight}`), weight })))),
    { name: 'Oi', data: font('oi-greek'), weight: 900 },
  ];
  // the screenshot the Athens page itself shows when the city is loading (app/(game)/street-wide.avif), cropped to the share cards' 1200x630
  const shot = await sharp(at('app/(game)/street-wide.avif')).resize(1200, 630, { fit: 'cover', position: 'centre' }).jpeg({ quality: 78 }).toBuffer();
  const uri = `data:image/jpeg;base64,${shot.toString('base64')}`;
  const line = { fontSize: 34, lineHeight: 1.32, color: '#fff8ea' };
  const card = h('div', { style: { display: 'flex', position: 'relative', width: '100%', height: '100%', fontFamily: 'Greek, Latin', fontWeight: 600, background: '#06242c' } }, [
    h('img', { key: 'bg', src: uri, width: 1200, height: 630, style: { position: 'absolute', left: 0, top: 0, width: 1200, height: 630, objectFit: 'cover' } }),
    h('div', { key: 'shade', style: { position: 'absolute', left: 0, top: 0, width: 1200, height: 630, background: 'linear-gradient(90deg, rgba(6,36,44,.95) 0%, rgba(6,36,44,.86) 48%, rgba(6,36,44,.18) 78%, rgba(6,36,44,.06) 100%)' } }),
    h('div', { key: 'words', style: { position: 'absolute', left: 68, top: 96, display: 'flex', flexDirection: 'column', color: '#fff8ea' } }, [
      h('div', { key: 'word', style: { fontFamily: 'Oi', color: '#ff6b3d', fontSize: 118, lineHeight: 1 } }, 'ΤΑΡΙΦΑΣ'),
      h('div', { key: 'city', style: { marginTop: 10, fontWeight: 900, fontSize: 60, lineHeight: 1, letterSpacing: 9, color: '#fff8ea' } }, 'ΑΘΗΝΑ'),
      h('div', { key: 'dash', style: { marginTop: 24, width: 80, height: 8, borderRadius: 4, background: '#ffd24a' } }),
      h('div', { key: 'say1', style: { marginTop: 28, ...line } }, 'Ταξί στους δρόμους της Αθήνας,'),
      h('div', { key: 'say2', style: line }, 'χωρίς GPS. Παίξτε δωρεάν στον browser.'),
    ]),
    h('div', { key: 'foot', style: { position: 'absolute', left: 68, top: 548, fontSize: 23, color: '#ffd24a' } }, 'fork του christosporios/tarifas'),
  ]);
  const png = Buffer.from(await new ImageResponse(card, { width: 1200, height: 630, fonts }).arrayBuffer());
  await sharp(png).jpeg({ quality: 86 }).toFile(at('public/icons/share-athens.jpg'));
  console.log('share-athens: public/icons/share-athens.jpg (1200x630)');
}

const what = process.argv[2] || 'all';
if (!['all', 'icons', 'share-athens'].includes(what)) {
  console.error('usage: node tools/brand.mjs [icons|share-athens]');
  process.exit(2);
}
if (what === 'all' || what === 'icons') await icons();
if (what === 'all' || what === 'share-athens') await shareAthens();
