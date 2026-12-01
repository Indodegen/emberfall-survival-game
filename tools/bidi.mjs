// Shared WebDriver BiDi driver for headless Firefox (no dependencies).
// Used by tools/capture.mjs and tools/playtest.mjs. Firefox is driven over
// its BiDi WebSocket (ws://127.0.0.1:<port>/session): navigate, evaluate JS,
// real keyboard/mouse input, JPEG screenshots, console + network events.

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync, mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const TOOLS_DIR = dirname(fileURLToPath(import.meta.url));
const LOCAL_FIREFOX = join(TOOLS_DIR, '..', '..', '..', '.local', 'firefox', 'firefox');

export function firefoxBin() {
  if (process.env.FIREFOX_BIN) return process.env.FIREFOX_BIN;
  if (existsSync(LOCAL_FIREFOX)) return LOCAL_FIREFOX;
  return 'firefox';
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// BiDi key actions only accept a single code point as `value`: named keys
// go through their WebDriver PUA code points (Enter = U+E007, ...).
export const KEYMAP = {
  Enter: '\uE007', Escape: '\uE00C', Tab: '\uE004', Backspace: '\uE003',
  ArrowUp: '\uE013', ArrowDown: '\uE014', ArrowLeft: '\uE015', ArrowRight: '\uE016',
  Home: '\uE011', End: '\uE010', PageUp: '\uE00E', PageDown: '\uE00F',
  Delete: '\uE017', F1: '\uE031', F5: '\uE035',
};
export function keyValue(key) {
  return KEYMAP[key] || key;
}

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };

// Static file server for game/ on 127.0.0.1. Returns { server, port, url }.
export function serveGame(gameDir, port) {
  return new Promise((resolve) => {
    const server = createServer(async (req, res) => {
      const url = decodeURIComponent(req.url.split('?')[0]);
      const path = join(gameDir, url === '/' ? 'index.html' : url);
      if (!path.startsWith(gameDir) || !existsSync(path)) { res.writeHead(404); res.end('not found'); return; }
      try {
        res.writeHead(200, { 'Content-Type': MIME[extname(path)] || 'application/octet-stream' });
        res.end(await readFile(path));
      } catch {
        res.writeHead(500); res.end('read error');
      }
    });
    server.listen(port, '127.0.0.1', () => resolve({ server, port, url: `http://127.0.0.1:${port}` }));
  });
}

export class Bidi {
  constructor(port, profileDir) {
    this.port = port;
    this.profileDir = profileDir;
    this.id = 0;
    this.pending = new Map();
    this.events = [];
    this.sessionId = null;
    this.context = null;
  }

  async launch() {
    mkdirSync(this.profileDir, { recursive: true });
    this.proc = spawn(firefoxBin(), [
      '--headless', `--remote-debugging-port=${this.port}`,
      '--profile', this.profileDir, '--no-remote', 'about:blank',
    ], { stdio: 'ignore' });
    // Wait for the BiDi HTTP server to answer.
    for (let i = 0; i < 60; i += 1) {
      try {
        const r = await fetch(`http://127.0.0.1:${this.port}/`, { signal: AbortSignal.timeout(1000) });
        if (r.ok) break;
      } catch { /* not up yet */ }
      await sleep(250);
      if (i === 59) throw new Error('firefox BiDi server never came up');
    }
    this.ws = new WebSocket(`ws://127.0.0.1:${this.port}/session`);
    this.ws.onmessage = (msg) => {
      const data = JSON.parse(msg.data);
      if (data.id !== undefined && this.pending.has(data.id)) {
        const { resolve, reject } = this.pending.get(data.id);
        this.pending.delete(data.id);
        if (data.type === 'error') reject(new Error(`${data.error}: ${data.message}`));
        else resolve(data.result);
      } else if (data.type === 'event') {
        this.events.push(data);
      }
    };
    await new Promise((resolve, reject) => {
      this.ws.onopen = resolve;
      this.ws.onerror = () => reject(new Error('BiDi websocket failed'));
    });
    const session = await this.send('session.new', { capabilities: {} });
    this.sessionId = session.sessionId;
    const ctx = await this.send('browsingContext.create', { type: 'tab' });
    this.context = ctx.context;
    await this.send('browsingContext.setViewport', {
      context: this.context, viewport: { width: 1280, height: 720 }, devicePixelRatio: 1,
    });
    await this.send('session.subscribe', { events: ['log.entryAdded', 'network.beforeRequestSent'] });
  }

  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params, sessionId: this.sessionId }));
    });
  }

  async navigate(url) {
    return this.send('browsingContext.navigate', { context: this.context, url, wait: 'complete' });
  }

  async eval(expression) {
    const r = await this.send('script.evaluate', {
      expression, target: { context: this.context }, awaitPromise: true, returnByValue: true,
    });
    if (r.type === 'exception') throw new Error(`evaluate threw: ${JSON.stringify(r.exceptionDetails).slice(0, 400)}`);
    return r.result?.value;
  }

  async tapKey(value) {
    const v = keyValue(value);
    await this.send('input.performActions', {
      context: this.context,
      actions: [{ type: 'key', id: 'kbd', actions: [{ type: 'keyDown', value: v }, { type: 'keyUp', value: v }] }],
    });
  }

  async holdKey(value, ms) {
    const v = keyValue(value);
    await this.send('input.performActions', {
      context: this.context,
      actions: [{ type: 'key', id: 'kbd', actions: [{ type: 'keyDown', value: v }] }],
    });
    await sleep(ms);
    await this.send('input.performActions', {
      context: this.context,
      actions: [{ type: 'key', id: 'kbd', actions: [{ type: 'keyUp', value: v }] }],
    });
  }

  async click(x, y) {
    await this.send('input.performActions', {
      context: this.context,
      actions: [{
        type: 'pointer', id: 'mouse', parameters: { pointerType: 'mouse' },
        actions: [
          { type: 'pointerMove', x, y, origin: 'viewport' },
          { type: 'pointerDown', button: 0 },
          { type: 'pointerUp', button: 0 },
        ],
      }],
    });
  }

  async screenshotJpeg(quality = 0.82) {
    const r = await this.send('browsingContext.captureScreenshot', {
      context: this.context, format: { type: 'image/jpeg', quality },
    });
    return Buffer.from(r.data, 'base64');
  }

  consoleErrors() {
    return this.events.filter((e) => e.method === 'log.entryAdded'
      && (e.params.level === 'error' || e.params.type === 'javascript'));
  }

  externalRequests(allowedOrigin) {
    return this.events.filter((e) => e.method === 'network.beforeRequestSent'
      && e.params.request?.url
      && !e.params.request.url.startsWith(allowedOrigin)
      && !e.params.request.url.startsWith('data:'));
  }

  async close() {
    try { if (this.context) await this.send('browsingContext.close', { context: this.context }); } catch { /* already gone */ }
    try { if (this.sessionId) await this.send('session.end', {}); } catch { /* already gone */ }
    try { this.ws.close(); } catch { /* already gone */ }
    try { this.proc.kill(); } catch { /* already gone */ }
  }
}
