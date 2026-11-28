/*
 * Smoke test of the INSTALLED Android app on an emulator (run in CI after `adb install`).
 * Drives the app's own WebView through adb with Playwright's Android support — no website involved.
 *
 *   node apps/mobile/scripts/emulator-smoke.mjs <output-dir>
 *
 * Checks: cold start and native integration, in-app navigation, the hardware back button (screens,
 * matches), an offline bot match, background → resume, and an invitation deep link. Fails on any
 * page error or app crash.
 *
 * Diagnostics are collected from OUTSIDE the device as well (a streamed logcat and a memory/load
 * sampler written to files on the CI machine), so they survive even if the emulator stops answering.
 */
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { createWriteStream, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const require = createRequire(resolve('apps/web/package.json'));
const { _android: android } = require('@playwright/test');

const PKG = 'com.lingualegends.game';
const out = resolve(process.argv[2] ?? 'emulator-results');
mkdirSync(out, { recursive: true });
const log = [];
const t0 = Date.now();
const step = (msg) => {
  const line = `[${((Date.now() - t0) / 1000).toFixed(1).padStart(6)}s] ${msg}`;
  log.push(line);
  console.info(line);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const withTimeout = (p, ms, what = 'operation') => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(`${what} timed out after ${ms} ms`)), ms))]);

// ---- Off-device recorders (plain adb, independent of Playwright) ----
const children = [];
function record(file, args) {
  const child = spawn('adb', args, { stdio: ['ignore', 'pipe', 'pipe'] });
  const sink = createWriteStream(join(out, file));
  child.stdout.pipe(sink);
  child.stderr.pipe(sink);
  children.push(child);
}
const tail = (file, pattern, n) => {
  try {
    const lines = readFileSync(join(out, file), 'utf8').split('\n');
    return (pattern ? lines.filter((l) => pattern.test(l)) : lines).slice(-n);
  } catch {
    return [];
  }
};

const [device] = await android.devices();
if (!device) throw new Error('No Android device/emulator found by adb');
const shell = async (cmd, ms = 15_000) => (await withTimeout(device.shell(cmd), ms, `adb shell "${cmd.slice(0, 40)}"`)).toString().trim();
step(`device: ${device.model()} (${device.serial()})`);
step(`Android ${await shell('getprop ro.build.version.release')}, ${await shell("dumpsys package com.google.android.webview | grep versionName | head -1")}`);
step(`memory: ${(await shell("grep -E 'MemTotal|MemAvailable' /proc/meminfo")).replace(/\s+/g, ' ')}, cpus: ${await shell('nproc')}`);

// Wait for post-boot background work to calm down (bounded), so the test measures the app, not dexopt.
{
  const cores = Number(await shell('nproc')) || 2;
  const settleStart = Date.now();
  let load = Infinity;
  while (Date.now() - settleStart < 240_000) {
    load = Number((await shell('cat /proc/loadavg')).split(' ')[0]);
    if (load < cores * 1.5) break;
    await sleep(5000);
  }
  step(`system settled: load ${load} on ${cores} cores after ${Math.round((Date.now() - settleStart) / 1000)} s`);
}

await shell(`am force-stop ${PKG}`);
await shell(`pm clear ${PKG}`);
await shell('logcat -c');
record('logcat-stream.txt', ['logcat', '-v', 'time']);
record('vitals.txt', ['shell', `while true; do echo "$(date +%T) load=$(cut -d' ' -f1-3 /proc/loadavg) $(grep -E 'MemAvailable' /proc/meminfo | tr -s ' ') app=$(pidof ${PKG} || echo -)"; sleep 2; done`]);

const errors = [];
let page;
async function attach() {
  const webview = await device.webView({ pkg: PKG }, { timeout: 60_000 });
  page = await webview.page();
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/WebSocket|ERR_|Failed to load resource|ws:\/\/|wss:\/\//.test(m.text())) errors.push(`console: ${m.text()}`);
    if (m.type() === 'warning') step(`   console.warn: ${m.text()}`);
  });
  return page;
}
const shot = async (name) => writeFileSync(join(out, `${name}.png`), await withTimeout(device.screenshot(), 15_000, 'screenshot'));

/** Is the device (adb) and the page (renderer) still answering, and how fast? */
async function heartbeat(label) {
  const a = Date.now();
  const dev = await shell('cat /proc/loadavg', 8000).then(
    (v) => `adb ${Date.now() - a}ms load=${v.split(' ').slice(0, 3).join(' ')}`,
    (e) => `adb FAILED (${e.message})`,
  );
  const b = Date.now();
  const pg = await withTimeout(page.evaluate(() => document.documentElement.dataset.screen ?? '?'), 8000, 'page.evaluate').then(
    (v) => `page ${Date.now() - b}ms screen=${v}`,
    (e) => `page FAILED (${String(e.message).split('\n')[0]})`,
  );
  step(`   ♥ ${label}: ${dev}; ${pg}`);
  return !dev.includes('FAILED') && !pg.includes('FAILED');
}

const results = [];
let deviceGone = false;
async function diagnose(name) {
  const probe = async (label, fn) => {
    try {
      step(`   ${label}: ${await withTimeout(fn(), 8000, label)}`);
    } catch (e) {
      step(`   ${label}: <${String(e.message).split('\n')[0]}>`);
      if (/Device is closed|Device closed/.test(String(e.message))) deviceGone = true;
    }
  };
  await probe('page', async () =>
    JSON.stringify(
      await page.evaluate(() => {
        const d = document.documentElement.dataset;
        return { href: location.href, vis: document.visibilityState, native: d.native ?? 'missing', screen: d.screen, depth: d.depth, lastBack: d.lastBack ?? 'none', backEvents: window.__llBacks ?? 'n/a', play: !!document.querySelector('[data-testid="play"]'), dialog: !!document.querySelector('.dialog-backdrop') };
      }),
    ),
  );
  if (!deviceGone) await probe('focus', () => shell("dumpsys window | grep -E 'mCurrentFocus|mFocusedApp' | head -2", 8000));
  if (!deviceGone) await probe('screenshot', async () => (await shot(`fail-${name.replace(/\W+/g, '-')}`), 'saved'));
}
async function check(name, fn) {
  if (deviceGone) {
    results.push(`SKIP ${name}: device connection lost earlier`);
    return false;
  }
  try {
    await fn();
    results.push(`PASS ${name}`);
    step(`✓ ${name}`);
    return true;
  } catch (e) {
    results.push(`FAIL ${name}: ${String(e.message).split('\n')[0]}`);
    step(`✗ ${name}: ${String(e.message).split('\n')[0]}`);
    await diagnose(name);
    return false;
  }
}

// 1. Cold start
const tStart = Date.now();
await shell(`am start -W -n ${PKG}/.MainActivity`, 60_000);
await attach();
await page.waitForSelector('.lobby, .onboarding, [data-testid="play"]', { timeout: 90_000 });
step(`cold start to first screen: ${Date.now() - tStart} ms`);
const env = await page.evaluate(() => ({ origin: location.origin, app: document.documentElement.dataset.app, sw: !!navigator.serviceWorker?.controller, dir: document.documentElement.dir, memory: navigator.deviceMemory ?? '?', cores: navigator.hardwareConcurrency ?? '?', perf: document.documentElement.dataset.perf ?? 'full' }));
step(`origin=${env.origin} data-app=${env.app} serviceWorkerControlled=${env.sw} dir=${env.dir} deviceMemory=${env.memory} cores=${env.cores} perf=${env.perf}`);
await check('native integration starts', async () => {
  if (env.app !== 'android') throw new Error('data-app is not "android"');
  await page.waitForFunction(() => document.documentElement.dataset.native === 'ready', null, { timeout: 30_000 });
});
const skip = page.getByRole('button', { name: /דילוג|Skip/ });
if (await skip.count()) await skip.first().click();
await page.waitForSelector('[data-testid="play"]', { timeout: 30_000 });
await shot('01-lobby');

// 2. Let the app settle (idle work after start) while watching that device and page stay responsive.
for (let i = 0; i < 6; i++) {
  await sleep(2500);
  if (!(await heartbeat(`settle ${i + 1}/6`))) break;
}

await check('in-app navigation: profile and back with the on-screen button', async () => {
  await page.locator('.profile-chip').click();
  await page.waitForFunction(() => document.documentElement.dataset.screen === 'profile', null, { timeout: 10_000 });
  await page.locator('.page__head button').first().click();
  await page.waitForSelector('[data-testid="play"]', { timeout: 10_000 });
});
await heartbeat('after in-app navigation');

await check('hardware back returns from a screen to the lobby', async () => {
  // Count the document "backbutton" events Capacitor fires when the native back reaches the web layer.
  await page.evaluate(() => {
    window.__llBacks = 0;
    document.addEventListener('backbutton', () => (window.__llBacks += 1));
  });
  await page.locator('.profile-chip').click();
  await page.waitForFunction(() => document.documentElement.dataset.screen === 'profile', null, { timeout: 10_000 });
  await sleep(800);
  step(`   before back: ${await shell("dumpsys window | grep -E 'mCurrentFocus' | head -1")}`);
  await shell('input keyevent KEYCODE_BACK');
  for (let i = 0; i < 3; i++) {
    await sleep(1000);
    if (!(await heartbeat(`after back +${i + 1}s`))) break;
  }
  await page.waitForSelector('[data-testid="play"]', { timeout: 10_000 });
  const backs = await page.evaluate(() => [window.__llBacks, document.documentElement.dataset.lastBack]);
  step(`   native back events seen by the page: ${backs[0]}, action: ${backs[1]}`);
});

await check('a bot match starts offline and accepts an answer', async () => {
  if (!(await page.locator('[data-testid="play"]').count())) {
    await page.evaluate(() => history.back());
    await page.waitForSelector('[data-testid="play"]', { timeout: 10_000 });
  }
  await page.getByTestId('play').click();
  await page.waitForSelector('.answer', { timeout: 45_000 });
  await heartbeat('match started');
  await shot('02-match');
  await page.locator('.answer').first().click();
  await sleep(1500);
  await shot('03-answered');
});

await check('hardware back in a match asks before leaving', async () => {
  await shell('input keyevent KEYCODE_BACK');
  await page.waitForSelector('.dialog-backdrop', { timeout: 10_000 });
  await shot('04-leave-dialog');
  await shell('input keyevent KEYCODE_BACK');
  await sleep(800);
  if (await page.locator('.dialog-backdrop').count()) throw new Error('back did not close the dialog');
});

await check('background then resume keeps the app and its state', async () => {
  const before = await page.evaluate(() => document.documentElement.dataset.screen);
  await shell('input keyevent KEYCODE_HOME');
  await sleep(4000);
  await shell(`am start -n ${PKG}/.MainActivity`);
  await sleep(2500);
  await attach();
  const after = await page.evaluate(() => document.documentElement.dataset.screen);
  step(`   screen before=${before} after=${after}`);
  if (after !== before) throw new Error(`state lost: ${before} → ${after}`);
  await shot('05-resumed');
});

await check('an invitation deep link opens the room screen', async () => {
  await shell(`am start -a android.intent.action.VIEW -d "lingualegends://join?room=ABC123" ${PKG}`);
  await sleep(2500);
  await attach();
  await page.waitForFunction(() => document.documentElement.dataset.screen === 'online' || document.body.innerText.includes('ABC123'), null, { timeout: 15_000 });
  await shot('06-deep-link');
});

// ---- Wrap up ----
for (const c of children) c.kill();
await sleep(300);
const crashed = deviceGone ? 'unknown (device lost)' : await shell(`logcat -d -b crash | grep -c ${PKG} || true`, 10_000).catch((e) => `unknown (${e.message})`);
const vitals = tail('vitals.txt', null, 12);
const logcat = tail('logcat-stream.txt', /lingualegends|chromium|Capacitor|AndroidRuntime|FATAL|ANR|lowmemorykiller|lmkd|am_kill|Watchdog|backbutton|OnBack|InputDispatcher/i, 60);
step(`vitals (last samples):\n${vitals.map((l) => `      ${l}`).join('\n')}`);
step(`logcat (relevant, last lines):\n${logcat.map((l) => `      ${l}`).join('\n')}`);
writeFileSync(join(out, 'log.txt'), `${log.join('\n')}\n\nRESULTS:\n${results.join('\n')}\n\nERRORS:\n${errors.join('\n')}\n\ncrash buffer mentions: ${crashed}\n`);
step(`RESULTS:\n${results.join('\n')}`);
await withTimeout(device.close(), 5000).catch(() => {});
if (errors.length || deviceGone || Number(crashed) > 0 || results.some((r) => r.startsWith('FAIL'))) {
  console.error(`Smoke test FAILED: ${errors.length} page errors, crash buffer mentions: ${crashed}\n${errors.join('\n')}`);
  process.exit(1);
}
console.info('Emulator smoke test passed.');
process.exit(0);
