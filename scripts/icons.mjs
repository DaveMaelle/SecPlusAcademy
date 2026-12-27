// Draws the app icons: node scripts/icons.mjs .
import sharp from 'sharp'; import { writeFileSync } from 'node:fs'
// An RJ45 port: the app shows progress as a patch panel.
const svg = (pad, r) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="${r}" fill="#1a5798"/><g transform="translate(256 256) scale(${pad}) translate(-256 -256)"><path d="M88 104h336v232h-60v44h-56v44H204v-44h-56v-44H88z" fill="#fff"/><path d="M151 104v96M221 104v96M291 104v96M361 104v96" stroke="#1a5798" stroke-width="30"/></g></svg>`
const png = (s, size) => sharp(Buffer.from(s), { density: 300 }).resize(size, size).png().toBuffer()
const R = process.argv[2]
await Promise.all([[192, 'public/icons/192.png'], [512, 'public/icons/512.png']].map(async ([n, f]) => writeFileSync(`${R}/${f}`, await png(svg(1, 84), n))))
writeFileSync(`${R}/public/icons/maskable.png`, await png(svg(0.72, 0), 512)); writeFileSync(`${R}/src/app/apple-icon.png`, await png(svg(0.84, 0), 180))
const sizes = [16, 32, 48]; const imgs = await Promise.all(sizes.map((n) => png(svg(1.08, 70), n))); const head = Buffer.alloc(6 + 16 * 3); head.writeUInt16LE(1, 2); head.writeUInt16LE(3, 4); let off = head.length
imgs.forEach((b, i) => { const o = 6 + 16 * i; head[o] = head[o + 1] = sizes[i]; head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6); head.writeUInt32LE(b.length, o + 8); head.writeUInt32LE(off, o + 12); off += b.length })
writeFileSync(`${R}/src/app/favicon.ico`, Buffer.concat([head, ...imgs]))
