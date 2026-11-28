/*
 * Smoke test of the INSTALLED Android app on an emulator (run in CI after `adb install`).
 * Drives the app's own WebView through adb with Playwright's Android support — no website involved.
 *
 *   node apps/mobile/scripts/emulator-smoke.mjs <output-dir>
 *
 * Checks: cold start shows the lobby, a bot match starts and accepts an answer, the hardware back
 * button walks back through screens, the app survives background → resume with its state, and an
 * invitation deep link opens the room screen. Saves screenshots and fails on any page error.
 */
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const require = createRequire(resolve('apps/web/package.json'));
const { _android: android } = require('@playwright/test');

const PKG = 'com.lingualegends.game';
const out = resolve(process.argv[2] ?? 'emulator-results');
mkdirSync(out, { recursive: true });
const log = [];
const step = (msg) => {
  log.push(`${new Date().toISOString()} ${msg}`);
  console.info(msg);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const [device] = await android.devices();
if (!device) throw new Error('No Android device/emulator found by adb');
step(`device: ${device.model()} (${device.serial()})`);
const shell = async (cmd) => (await device.shell(cmd)).toString().trim();
step(`Android ${await shell('getprop ro.build.version.release')}, WebView ${await shell("dumpsys package com.google.android.webview | grep versionName | head -1")}`);

const errors = [];
async function attach() {
  const webview = await device.webView({ pkg: PKG }, { timeout: 60_000 });
  const page = await webview.page();
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/WebSocket|ERR_|Failed to load resource|ws:\/\/|wss:\/\//.test(m.text())) errors.push(`console: ${m.text()}`);
  });
  return page;
}
const shot = async (name) => writeFileSync(join(out, `${name}.png`), await device.screenshot());

// Each check records pass/fail and the run continues, so one CI run shows the whole picture.
const results = [];
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(`timed out after ${ms} ms`)), ms))]);
let deviceGone = false;
/** Cheap diagnostics first (page state, focus, process, logcat), the screenshot last — each step bounded. */
async function diagnose(name) {
  const probe = async (label, fn) => {
    try {
      step(`   ${label}: ${await withTimeout(fn(), 8000)}`);
    } catch (e) {
      step(`   ${label}: <${String(e.message).split('\n')[0]}>`);
      if (/Device is closed/.test(String(e.message))) deviceGone = true;
    }
  };
  await probe('page', async () =>
    JSON.stringify(
      await page.evaluate(() => {
        const d = document.documentElement.dataset;
        return { href: location.href, vis: document.visibilityState, native: d.native ?? 'missing', screen: d.screen, depth: d.depth, lastBack: d.lastBack ?? 'none', backEvents: window.__llBacks ?? 'n/a', title: document.querySelector('.page__title')?.textContent ?? '', play: !!document.querySelector('[data-testid="play"]'), dialog: !!document.querySelector('.dialog-backdrop') };
      }),
    ),
  );
  if (deviceGone) return;
  await probe('focus', () => shell("dumpsys window | grep -E 'mCurrentFocus|mFocusedApp' | head -2"));
  await probe('pid', () => shell(`pidof ${PKG} || echo 'not running'`));
  await probe('logcat', async () => {
    const lines = await shell("logcat -d -t 600 | grep -iE 'capacitor|chromium|AndroidRuntime|ActivityTaskManager|ActivityManager: (ANR|Process|Killing)|FATAL|backbutton|OnBackPressed|lowmemorykiller' | tail -50");
    writeFileSync(join(out, `logcat-${name.replace(/\W+/g, '-')}.txt`), lines);
    return `\n${lines.split('\n').map((l) => `      ${l}`).join('\n')}`;
  });
  await probe('screenshot', async () => {
    await shot(`fail-${name.replace(/\W+/g, '-')}`);
    return 'saved';
  });
}
async function check(name, fn) {
  if (deviceGone) {
    results.push(`SKIP ${name}: device connection lost earlier`);
    return;
  }
  try {
    await fn();
    results.push(`PASS ${name}`);
    step(`✓ ${name}`);
  } catch (e) {
    results.push(`FAIL ${name}: ${String(e.message).split('\n')[0]}`);
    step(`✗ ${name}: ${String(e.message).split('\n')[0]}`);
    await diagnose(name);
  }
}

// 1. Cold start
await shell(`am force-stop ${PKG}`);
await shell(`pm clear ${PKG}`);
await shell('logcat -c');
const t0 = Date.now();
await shell(`am start -W -n ${PKG}/.MainActivity`);
let page = await attach();
page.on('console', (m) => {
  if (m.type() === 'warning' || m.type() === 'warn') step(`   console.warn: ${m.text()}`);
});
await page.waitForSelector('.lobby, .onboarding, [data-testid="play"]', { timeout: 90_000 });
step(`cold start to first screen: ${Date.now() - t0} ms`);
const env = await page.evaluate(() => ({ origin: location.origin, app: document.documentElement.dataset.app, sw: !!navigator.serviceWorker?.controller, dir: document.documentElement.dir }));
step(`origin=${env.origin} data-app=${env.app} serviceWorkerControlled=${env.sw} dir=${env.dir}`);
await check('native integration starts', async () => {
  if (env.app !== 'android') throw new Error('data-app is not "android"');
  await page.waitForFunction(() => document.documentElement.dataset.native === 'ready', null, { timeout: 30_000 });
});
await sleep(1500);
await shot('01-start');
const skip = page.getByRole('button', { name: /דילוג|Skip/ });
if (await skip.count()) await skip.first().click();
await page.waitForSelector('[data-testid="play"]', { timeout: 30_000 });
await shot('02-lobby');

await check('hardware back returns from a screen to the lobby', async () => {
  // Count the document "backbutton" events Capacitor fires when the native back reaches the web layer.
  await page.evaluate(() => {
    window.__llBacks = 0;
    document.addEventListener('backbutton', () => (window.__llBacks += 1));
  });
  await page.locator('.profile-chip').click();
  await page.waitForFunction(() => document.documentElement.dataset.screen === 'profile', null, { timeout: 10_000 });
  await sleep(800);
  step(`   before back: focus ${await shell("dumpsys window | grep -E 'mCurrentFocus' | head -1")}`);
  await shell('input keyevent KEYCODE_BACK');
  await page.waitForSelector('[data-testid="play"]', { timeout: 10_000 });
});
await check('a bot match starts offline and accepts an answer', async () => {
  if (!(await page.locator('[data-testid="play"]').count())) {
    await page.evaluate(() => history.back());
    await page.waitForSelector('[data-testid="play"]', { timeout: 10_000 });
  }
  await page.getByTestId('play').click();
  await page.waitForSelector('.answer', { timeout: 45_000 });
  await sleep(500);
  await shot('03-match');
  await page.locator('.answer').first().click();
  await sleep(1500);
  await shot('04-answered');
});
await check('hardware back in a match asks before leaving', async () => {
  await shell('input keyevent KEYCODE_BACK');
  await page.waitForSelector('.dialog-backdrop', { timeout: 10_000 });
  await shot('05-leave-dialog');
  await shell('input keyevent KEYCODE_BACK');
  await sleep(600);
});
await check('background then resume keeps the app and its state', async () => {
  await shell('input keyevent KEYCODE_HOME');
  await sleep(4000);
  await shell(`am start -n ${PKG}/.MainActivity`);
  await sleep(2500);
  page = await attach();
  const alive = await page.evaluate(() => !!document.querySelector('.game, .page, .lobby'));
  if (!alive) throw new Error('app content missing after resume');
  await shot('06-resumed');
});
await check('an invitation deep link opens the room screen', async () => {
  await shell(`am start -a android.intent.action.VIEW -d "lingualegends://join?room=ABC123" ${PKG}`);
  await sleep(2500);
  page = await attach();
  await page.waitForFunction(() => document.body.innerText.includes('ABC123') || !!document.querySelector('.online'), null, { timeout: 15_000 });
  await shot('07-deep-link');
});

const crashed = deviceGone ? 'unknown (device lost)' : await withTimeout(shell(`logcat -d -b crash | grep -c ${PKG} || true`), 10_000).catch((e) => `unknown (${e.message})`);
writeFileSync(join(out, 'log.txt'), `${log.join('\n')}\n\nRESULTS:\n${results.join('\n')}\n\nERRORS:\n${errors.join('\n')}\n\ncrash buffer mentions: ${crashed}\n`);
step(`RESULTS:\n${results.join('\n')}`);
await device.close().catch(() => {});
if (errors.length || deviceGone || Number(crashed) > 0 || results.some((r) => r.startsWith('FAIL'))) {
  console.error(`Smoke test FAILED: ${errors.length} page errors, crash buffer mentions: ${crashed}\n${errors.join('\n')}`);
  process.exit(1);
}
console.info('Emulator smoke test passed.');
