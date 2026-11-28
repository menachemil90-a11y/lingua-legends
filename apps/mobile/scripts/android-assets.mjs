/*
 * Generates the Android launcher icons (adaptive + legacy), the Android 12+ splash icon and the
 * pre-12 splash images from original SVG artwork, by rendering them in Chromium (Playwright).
 *
 *   pnpm --filter @lingua/mobile android:assets
 *
 * Output goes straight into android/app/src/main/res; the PNGs are committed so CI does not need it.
 */
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const here = dirname(fileURLToPath(import.meta.url));
const RES = resolve(here, '../android/app/src/main/res');
const root = resolve(here, '../../..');

function findCinzel() {
  const pnpm = join(root, 'node_modules/.pnpm');
  const dir = readdirSync(pnpm).find((d) => d.startsWith('@fontsource+cinzel@'));
  return join(pnpm, dir, 'node_modules/@fontsource/cinzel/files/cinzel-latin-900-normal.woff2');
}
const cinzel = readFileSync(findCinzel()).toString('base64');

const DEFS = `
  <linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe7a3"/><stop offset=".5" stop-color="#f5c451"/><stop offset="1" stop-color="#b5801f"/></linearGradient>
  <linearGradient id="gem" x1="0" y1="0" x2="0.35" y2="1"><stop offset="0" stop-color="#e9fdff"/><stop offset=".45" stop-color="#38e1ff"/><stop offset="1" stop-color="#5a2bd6"/></linearGradient>
  <radialGradient id="core" cx=".5" cy=".42" r=".6"><stop offset="0" stop-color="#3d2484"/><stop offset="1" stop-color="#120836"/></radialGradient>
  <radialGradient id="glow"><stop offset="0" stop-color="#7ff3ff" stop-opacity=".6"/><stop offset="1" stop-color="#7ff3ff" stop-opacity="0"/></radialGradient>
  <radialGradient id="sky" cx=".5" cy=".38" r=".75"><stop offset="0" stop-color="#1d3a8a"/><stop offset=".55" stop-color="#0b1a4a"/><stop offset="1" stop-color="#050b20"/></radialGradient>`;

/** Laurel branch on the left (a stem along the ring with paired leaves); mirrored for the right. */
const R = 28.5;
const pt = (deg, r = R) => [54 + Math.cos((deg * Math.PI) / 180) * r, 56 + Math.sin((deg * Math.PI) / 180) * r];
const [sx, sy] = pt(105);
const [ex, ey] = pt(222);
const stem = `<path d="M${sx.toFixed(1)} ${sy.toFixed(1)} A${R} ${R} 0 0 1 ${ex.toFixed(1)} ${ey.toFixed(1)}" stroke="url(#gold)" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
const leaves =
  stem +
  [112, 132, 152, 172, 192, 212]
    .flatMap((deg, i) =>
      [-1, 1].map((side) => {
        const [x, y] = pt(deg, R + side * 3.2);
        // Leaves point along the stem (towards the top), tilted outward/inward.
        const rot = deg + 90 + side * 28;
        const size = 1 - i * 0.06;
        return `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${(4.6 * size).toFixed(1)}" ry="${(1.9 * size).toFixed(1)}" transform="rotate(${rot} ${x.toFixed(1)} ${y.toFixed(1)})" fill="url(#gold)"/>`;
      }),
    )
    .join('');

/** Foreground emblem on a 108-unit adaptive-icon canvas; artwork stays inside the 66-unit safe circle. */
const FOREGROUND = `
  <g>${leaves}</g>
  <g transform="translate(108 0) scale(-1 1)">${leaves}</g>
  <circle cx="54" cy="54" r="21.5" fill="url(#core)" stroke="url(#gold)" stroke-width="3.4"/>
  <circle cx="54" cy="52" r="17" fill="url(#glow)"/>
  <path d="M54 36.5 L64.5 51 L54 71 L43.5 51 Z" fill="url(#gem)" stroke="#e9fdff" stroke-width="1.1" stroke-linejoin="round"/>
  <path d="M54 36.5 L49.5 51 H58.5 Z" fill="#ffffff" opacity=".55"/>
  <path d="M43.5 51 H64.5" stroke="#e9fdff" stroke-width=".8" opacity=".7"/>
  <path d="M72 38 l1.4 3.2 3.2 1.4 -3.2 1.4 -1.4 3.2 -1.4 -3.2 -3.2 -1.4 3.2 -1.4z" fill="#ffe7a3"/>
  <path d="M37 66 l1 2.2 2.2 1 -2.2 1 -1 2.2 -1 -2.2 -2.2 -1 2.2 -1z" fill="#7ff3ff"/>`;

/** Single-colour silhouette for Android 13+ themed icons. */
const monoLeaves = leaves.replace(/fill="url\(#gold\)"/g, 'fill="#fff"').replace(/stroke="url\(#gold\)"/g, 'stroke="#fff"');
const MONO = `
  <g>${monoLeaves}</g>
  <g transform="translate(108 0) scale(-1 1)">${monoLeaves}</g>
  <circle cx="54" cy="54" r="21.5" fill="none" stroke="#fff" stroke-width="3.4"/>
  <path d="M54 36.5 L64.5 51 L54 71 L43.5 51 Z" fill="#fff"/>`;

const STARS = Array.from({ length: 26 }, (_, i) => {
  const x = (i * 37.3) % 108;
  const y = (i * 23.9 + 7) % 108;
  const r = i % 3 === 0 ? 0.7 : 0.45;
  return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="#ffffff" opacity="${(0.35 + (i % 4) * 0.15).toFixed(2)}"/>`;
}).join('');
const BACKGROUND = `<rect width="108" height="108" fill="url(#sky)"/>${STARS}<circle cx="54" cy="50" r="34" fill="url(#glow)" opacity=".35"/>`;

const svg = (body, view = '0 0 108 108') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view}"><defs>${DEFS}</defs>${body}</svg>`;

const DENSITIES = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };

async function render(page, html, w, h, file) {
  await page.setViewportSize({ width: w, height: h });
  await page.setContent(`<!doctype html><html><head><style>
    @font-face { font-family: Cinzel; src: url(data:font/woff2;base64,${cinzel}) format('woff2'); font-weight: 900; }
    html, body { margin: 0; width: ${w}px; height: ${h}px; background: transparent; overflow: hidden; }
    svg { display: block; width: 100%; height: 100%; }
  </style></head><body>${html}</body></html>`);
  await page.evaluate(() => document.fonts.ready);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, await page.screenshot({ omitBackground: true, type: 'png' }));
}

const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });

for (const [d, k] of Object.entries(DENSITIES)) {
  const dir = join(RES, `mipmap-${d}`);
  const adaptive = Math.round(108 * k);
  const legacy = Math.round(48 * k);
  await render(page, svg(FOREGROUND), adaptive, adaptive, join(dir, 'ic_launcher_foreground.png'));
  await render(page, svg(BACKGROUND), adaptive, adaptive, join(dir, 'ic_launcher_background.png'));
  await render(page, svg(MONO), adaptive, adaptive, join(dir, 'ic_launcher_monochrome.png'));
  // Legacy icons (Android 7.x): the full composition clipped to a rounded square / a circle.
  const full = `${BACKGROUND}<g transform="translate(54 54) scale(1.32) translate(-54 -54)">${FOREGROUND}</g>`;
  await render(page, svg(`<clipPath id="sq"><rect x="4" y="4" width="100" height="100" rx="22"/></clipPath><g clip-path="url(#sq)">${full}</g>`), legacy, legacy, join(dir, 'ic_launcher.png'));
  await render(page, svg(`<clipPath id="ci"><circle cx="54" cy="54" r="50"/></clipPath><g clip-path="url(#ci)">${full}</g>`), legacy, legacy, join(dir, 'ic_launcher_round.png'));
  // Android 12+ splash icon: 288dp canvas, artwork inside the 192dp circle.
  const splashIcon = Math.round(288 * k);
  await render(page, svg(`<g transform="translate(54 54) scale(0.95) translate(-54 -54)">${FOREGROUND}</g>`), splashIcon, splashIcon, join(RES, `drawable-${d}`, 'ic_splash_icon.png'));
}

// Pre-Android-12 splash images: night sky, emblem and the wordmark, at the template's sizes.
const splashTargets = readdirSync(RES)
  .filter((d) => d.startsWith('drawable') && existsSync(join(RES, d, 'splash.png')))
  .map((d) => join(RES, d, 'splash.png'));
for (const file of splashTargets) {
  const { width: w, height: h } = await page.evaluate(
    (src) => new Promise((res) => { const i = new Image(); i.onload = () => res({ width: i.naturalWidth, height: i.naturalHeight }); i.src = src; }),
    `data:image/png;base64,${readFileSync(file).toString('base64')}`,
  );
  const s = Math.min(w, h);
  const art = `
    <div style="position:absolute;inset:0;background:radial-gradient(120% 80% at 50% 35%, #1d3a8a 0%, #0b1a4a 50%, #050b20 100%)"></div>
    <div style="position:absolute;left:50%;top:${h > w ? 40 : 38}%;width:${s * 0.42}px;height:${s * 0.42}px;transform:translate(-50%,-50%)">${svg(FOREGROUND)}</div>
    <div style="position:absolute;left:0;right:0;top:${h > w ? 62 : 70}%;text-align:center;font-family:Cinzel;font-weight:900;letter-spacing:.08em;line-height:1.05;
      font-size:${s * 0.085}px;background:linear-gradient(180deg,#ffe7a3,#f5c451 55%,#b5801f);-webkit-background-clip:text;background-clip:text;color:transparent">
      <span style="font-size:.55em;letter-spacing:.4em;color:#7ff3ff;-webkit-text-fill-color:#7ff3ff">LINGUA</span><br/>LEGENDS</div>`;
  await render(page, art, w, h, file);
}

await browser.close();

// Adaptive icon descriptors: picture background, emblem foreground, monochrome for themed icons.
const adaptiveXml = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@mipmap/ic_launcher_background"/>
    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>
    <monochrome android:drawable="@mipmap/ic_launcher_monochrome"/>
</adaptive-icon>
`;
writeFileSync(join(RES, 'mipmap-anydpi-v26/ic_launcher.xml'), adaptiveXml);
writeFileSync(join(RES, 'mipmap-anydpi-v26/ic_launcher_round.xml'), adaptiveXml);
console.info(`Android icons and ${splashTargets.length} splash images written to ${RES}`);
