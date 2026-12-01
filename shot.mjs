// Screenshot + smoke-test driver for NEON SWARM over Chrome DevTools Protocol.
// Usage:
//   node shot.mjs shots     — capture every shot in shots.json to screenshots/
//   node shot.mjs playtest  — load the game, press keys, report console errors
//                             and confirm the game loop runs
// Chrome must already run headless with --remote-debugging-port=9223, and
// `node serve.ts` must serve game/ on http://127.0.0.1:8080.
import { writeFileSync } from 'node:fs';
import { readFileSync } from 'node:fs';
import WebSocket from 'ws';

const DEBUG_PORT = 9223;
const BASE = 'http://127.0.0.1:8080';
const SHOTS = JSON.parse(readFileSync(new URL('./shots.json', import.meta.url), 'utf8'));

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** One shared browser-level connection; each page gets a flattened session. */
async function connectBrowser() {
  const version = await (await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/version`)).json();
  const ws = new WebSocket(version.webSocketDebuggerUrl, { perMessageDeflate: false });
  await new Promise((resolve, reject) => {
    ws.on('open', resolve);
    ws.on('error', reject);
  });
  let id = 0;
  const pending = new Map();
  ws.on('message', (data) => {
    const msg = JSON.parse(data.toString());
    if (msg.id !== undefined && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(JSON.stringify(msg.error)));
      else resolve(msg.result);
    }
  });
  const send = (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      const callId = ++id;
      pending.set(callId, { resolve, reject });
      ws.send(JSON.stringify({ id: callId, method, params, sessionId }));
    });
  return { ws, send };
}

async function openPage(browser, url) {
  const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true });
  const events = [];
  // The browser connection is shared, so this page's events are filtered by
  // sessionId on receipt — attach a listener that only keeps this session's.
  const listener = (data) => {
    const msg = JSON.parse(data.toString());
    if (msg.sessionId === sessionId && msg.method) events.push(msg);
  };
  browser.ws.on('message', listener);
  const send = (method, params = {}) => browser.send(method, params, sessionId);
  const evaluate = async (expression) => {
    const result = await send('Runtime.evaluate', { expression, returnByValue: true });
    if (result.exceptionDetails) throw new Error(`page exception: ${JSON.stringify(result.exceptionDetails).slice(0, 600)}`);
    return result.result.value;
  };
  await send('Page.enable');
  await send('Runtime.enable');
  // Screenshots must be 1280x720: force the viewport to exactly that.
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url });
  return {
    targetId,
    sessionId,
    events,
    send,
    evaluate,
    close: async () => {
      browser.ws.off('message', listener);
      await browser.send('Target.closeTarget', { targetId });
    },
  };
}

async function waitForShotReady(page, timeoutMs = 15000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      if (await page.evaluate('window.__shotReady === true')) return true;
    } catch {
      // The page is still loading; keep waiting.
    }
    await sleep(200);
  }
  return false;
}

function consoleErrors(events) {
  return events
    .filter(
      (e) =>
        (e.method === 'Runtime.exceptionThrown' && e.params?.exceptionDetails) ||
        (e.method === 'Runtime.consoleAPICalled' && e.params?.type === 'error'),
    )
    .map((e) => JSON.stringify(e.params).slice(0, 500));
}

async function captureShots() {
  const browser = await connectBrowser();
  try {
    for (const shot of SHOTS) {
      const page = await openPage(browser, `${BASE}/index.html${shot.query}`);
      const ready = await waitForShotReady(page);
      const errors = consoleErrors(page.events);
      if (!ready) {
        console.error(`${shot.name}: __shotReady never became true; errors: ${errors.join(' | ')}`);
        await page.close();
        process.exitCode = 1;
        continue;
      }
      const shotData = await page.send('Page.captureScreenshot', { format: 'jpeg', quality: 85 });
      const buffer = Buffer.from(shotData.data, 'base64');
      writeFileSync(new URL(`./screenshots/${shot.name}`, import.meta.url), buffer);
      console.log(`${shot.name}: ${buffer.length} bytes${errors.length ? `; console errors: ${errors.join(' | ')}` : ''}`);
      await page.close();
    }
  } finally {
    browser.ws.close();
  }
}

async function playtest() {
  const browser = await connectBrowser();
  try {
    const page = await openPage(browser, `${BASE}/index.html?seed=7&debug=1`);
    await sleep(1500);
    const key = async (type, code, keyName, vk = 32) => {
      await page.send('Input.dispatchKeyEvent', { type, code, key: keyName, windowsVirtualKeyCode: vk });
    };
    // Start the game with Space, then sweep the mouse across the screen so
    // the auto-fire covers the whole width and actually hits enemies.
    await key('keyDown', 'Space', ' ');
    await key('keyUp', 'Space', ' ');
    await sleep(500);
    await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 640, y: 600, button: 'left', clickCount: 1 });
    for (let i = 0; i < 14; i++) {
      const x = 150 + ((i * 173) % 980);
      await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y: 600 });
      await sleep(1000);
      if (i === 6) {
        const mid = await page.evaluate(`document.getElementById('status').textContent`);
        console.log(`playtest: status at 7s: ${mid}`);
      }
    }
    await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 640, y: 600, button: 'left', clickCount: 1 });
    const errors = consoleErrors(page.events);
    console.log(`playtest: console errors: ${errors.length ? errors.join(' | ') : 'none'}`);
    const rafRunning = await page.evaluate(
      `new Promise((resolve) => { let n = 0; const tick = () => { if (++n >= 3) resolve(true); else requestAnimationFrame(tick); }; requestAnimationFrame(tick); setTimeout(() => resolve(false), 2000); })`,
    );
    console.log(`playtest: rAF loop running: ${rafRunning}`);
    // The world is module-scoped, so check the visible state via the status
    // line the game itself maintains for screen readers.
    const status = await page.evaluate(`document.getElementById('status').textContent`);
    console.log(`playtest: status line: ${status}`);
    await page.close();
    if (errors.length || !rafRunning) process.exitCode = 1;
  } finally {
    browser.ws.close();
  }
}

const mode = process.argv[2] ?? 'shots';
if (mode === 'shots') await captureShots();
else if (mode === 'playtest') await playtest();
else {
  console.error('usage: node shot.mjs [shots|playtest]');
  process.exitCode = 2;
}
