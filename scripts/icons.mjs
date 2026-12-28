// Draws the app icons: node scripts/icons.mjs .
import sharp from 'sharp'; import { writeFileSync } from 'node:fs'
// Six ports, one lit: the sign of the app (the same shapes as Sign in src/components/nav.tsx), because progress is shown as a patch panel.
const port = (x, y, i, j) => `<rect x="${x}" y="${y}" width="5" height="5.5" rx="1.4" fill="${i === 2 && !j ? '#ff9436' : '#b9b1f5'}" opacity="${i === 2 && !j ? 1 : 0.85 - i * 0.12 - j * 0.14}"/>`
const svg = (pad, r) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 30"><rect width="30" height="30" rx="${r}" fill="#372f85"/><g transform="translate(15 15) scale(${pad}) translate(-15 -15)">${[6, 12.5, 19].map((x, i) => [8.5, 16].map((y, j) => port(x, y, i, j)).join('')).join('')}</g></svg>`
const png = (s, size) => sharp(Buffer.from(s), { density: 1200 }).resize(size, size).png().toBuffer()
const R = process.argv[2]
await Promise.all([[192, 'public/icons/192.png'], [512, 'public/icons/512.png']].map(async ([n, f]) => writeFileSync(`${R}/${f}`, await png(svg(1, 8), n))))
writeFileSync(`${R}/public/icons/maskable.png`, await png(svg(0.8, 0), 512)); writeFileSync(`${R}/src/app/apple-icon.png`, await png(svg(1, 0), 180))
const sizes = [16, 32, 48]; const imgs = await Promise.all(sizes.map((n) => png(svg(1.16, 7), n))); const head = Buffer.alloc(6 + 16 * 3); head.writeUInt16LE(1, 2); head.writeUInt16LE(3, 4); let off = head.length
imgs.forEach((b, i) => { const o = 6 + 16 * i; head[o] = head[o + 1] = sizes[i]; head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6); head.writeUInt32LE(b.length, o + 8); head.writeUInt32LE(off, o + 12); off += b.length })
writeFileSync(`${R}/src/app/favicon.ico`, Buffer.concat([head, ...imgs]))
