import WebSocket from 'ws';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const version = await (await fetch('http://127.0.0.1:9223/json/version')).json();
const ws = new WebSocket(version.webSocketDebuggerUrl, { perMessageDeflate: false });
await new Promise((r, j) => { ws.on('open', r); ws.on('error', j); });
let id = 0; const pending = new Map();
ws.on('message', (d) => { const m = JSON.parse(d.toString()); if (m.id !== undefined && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.reject(new Error(JSON.stringify(m.error))) : p.resolve(m.result); } });
const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => { const i = ++id; pending.set(i, { resolve, reject }); ws.send(JSON.stringify({ id: i, method, params, sessionId })); });
const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
await send('Page.enable', {}, sessionId);
await send('Runtime.enable', {}, sessionId);
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false }, sessionId);
await send('Page.navigate', { url: 'http://127.0.0.1:8080/index.html?seed=7&debug=1' }, sessionId);
await sleep(1500);
const ev = async (e) => { const r = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }, sessionId); if (r.exceptionDetails) return 'EXC: ' + JSON.stringify(r.exceptionDetails).slice(0, 500); return r.result.value; };
const snap = async (label) => console.log(label, JSON.stringify(await ev(`(() => { const w = window.__world; return { screen: w.screen, score: w.score, wave: w.wave, enemies: w.enemies.length, kills: w.kills, lives: w.ship.lives, combo: w.combo, shipX: Math.round(w.ship.x) }; })()`)));
await send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'Space', key: ' ', windowsVirtualKeyCode: 32 }, sessionId);
await send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'Space', key: ' ', windowsVirtualKeyCode: 32 }, sessionId);
await sleep(500);
// Sweep: keep moving the mouse so the ship tracks across the width.
for (let i = 0; i < 40; i++) {
  const x = 140 + ((i * 97) % 1000);
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y: 600 }, sessionId);
  await sleep(500);
  if (i % 10 === 9) await snap(`sweep ${i + 1}`);
}
// Pause check: press P, confirm frozen, press P again.
await send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyP', key: 'p', windowsVirtualKeyCode: 80 }, sessionId);
await send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyP', key: 'p', windowsVirtualKeyCode: 80 }, sessionId);
await sleep(300);
console.log('after P:', JSON.stringify(await ev(`window.__world.screen`)));
await send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyP', key: 'p', windowsVirtualKeyCode: 80 }, sessionId);
await send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyP', key: 'p', windowsVirtualKeyCode: 80 }, sessionId);
await sleep(300);
console.log('after P again:', JSON.stringify(await ev(`window.__world.screen`)));
process.exit(0);
