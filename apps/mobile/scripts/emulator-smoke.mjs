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

// 1. Cold start
await shell(`am force-stop ${PKG}`);
await shell(`pm clear ${PKG}`);
const t0 = Date.now();
await shell(`am start -W -n ${PKG}/.MainActivity`);
let page = await attach();
await page.waitForSelector('.lobby, .onboarding, [data-testid="play"]', { timeout: 60_000 });
step(`cold start to first screen: ${Date.now() - t0} ms`);
const env = await page.evaluate(() => ({ origin: location.origin, app: document.documentElement.dataset.app, sw: !!navigator.serviceWorker?.controller, dir: document.documentElement.dir }));
step(`origin=${env.origin} data-app=${env.app} serviceWorkerControlled=${env.sw} dir=${env.dir}`);
if (env.app !== 'android') throw new Error('native integration did not start (data-app is not "android")');
await sleep(1500);
await shot('01-start');
const skip = page.getByRole('button', { name: /דילוג|Skip/ });
if (await skip.count()) await skip.first().click();
await page.waitForSelector('[data-testid="play"]', { timeout: 30_000 });
await shot('02-lobby');

// 2. Hardware back from a sub-screen returns to the lobby
await page.locator('.profile-chip').click();
await page.waitForTimeout(800);
const before = await page.evaluate(() => document.querySelector('.page__title')?.textContent ?? '');
await shell('input keyevent KEYCODE_BACK');
await page.waitForSelector('[data-testid="play"]', { timeout: 10_000 });
step(`back button: "${before}" → lobby ✓`);

// 3. A bot match starts offline and accepts an answer
await page.getByTestId('play').click();
await page.waitForSelector('.answer', { timeout: 30_000 });
await page.waitForTimeout(500);
await shot('03-match');
await page.locator('.answer').first().click();
await page.waitForTimeout(1500);
await shot('04-answered');
step('bot match: question shown and answer accepted ✓');
// Back inside a match must ask before leaving, not exit.
await shell('input keyevent KEYCODE_BACK');
await page.waitForSelector('.dialog-backdrop', { timeout: 10_000 });
await shot('05-leave-dialog');
step('back in a match opens the leave confirmation ✓');
await shell('input keyevent KEYCODE_BACK');
await page.waitForTimeout(600);

// 4. Background → resume keeps the app and its state
await shell('input keyevent KEYCODE_HOME');
await sleep(4000);
await shell(`am start -n ${PKG}/.MainActivity`);
await sleep(2500);
page = await attach();
const alive = await page.evaluate(() => !!document.querySelector('.game, .page, .lobby'));
if (!alive) throw new Error('app content missing after resume');
await shot('06-resumed');
step('background → resume: content still there ✓');

// 5. Invitation deep link opens the room screen
await shell(`am start -a android.intent.action.VIEW -d "lingualegends://join?room=ABC123" ${PKG}`);
await sleep(2500);
page = await attach();
await page.waitForFunction(() => document.body.innerText.includes('ABC123') || !!document.querySelector('.online'), null, { timeout: 15_000 });
await shot('07-deep-link');
step('deep link lingualegends://join?room=ABC123 opens the room screen ✓');

const crashed = await shell(`logcat -d -b crash | grep -c ${PKG} || true`);
writeFileSync(join(out, 'log.txt'), `${log.join('\n')}\n\nERRORS:\n${errors.join('\n')}\n\ncrash buffer mentions: ${crashed}\n`);
await device.close();
if (errors.length || Number(crashed) > 0) {
  console.error(`Smoke test FAILED: ${errors.length} page errors, crash buffer mentions: ${crashed}\n${errors.join('\n')}`);
  process.exit(1);
}
console.info('Emulator smoke test passed.');
