// The approval flow, clicked through in a headless Chromium over the DevTools protocol
// (Node's own WebSocket and fetch, no npm). Run by scripts/mobile/flow.sh.
//
//   node scripts/mobile/flow.mjs <chromium> <base url of src/drivers/mobile/ui> [en|es]
//
// In a language (milestone 10, `?lang=`), every text it expects comes from that
// catalog (src/drivers/mobile/ui/i18n/), and in Spanish each step also checks that no
// English sentence of the catalog was left on screen.
//
// Real mouse events (Input.dispatchMouseEvent), so the page's pointer handlers run as
// they would under a finger. Each step prints a `diag:` line with its time, so a
// failure says where it stopped.

import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [chromePath, base, lang = 'en'] = process.argv.slice(2);
if (!chromePath || !base || !['en', 'es'].includes(lang)) {
  console.error('usage: flow.mjs <chromium> <base url> [en|es]');
  process.exit(2);
}

// The catalog's words, as the page's t() gives them (`count` picks a plural form).
const catalogDir = new URL('../../src/drivers/mobile/ui/i18n/', import.meta.url);
const catalog = (l) => JSON.parse(readFileSync(new URL(`${l}.json`, catalogDir), 'utf8'));
const EN = catalog('en');
const CAT = catalog(lang);
function tx(key, params = {}) {
  const form = typeof params.count === 'number' ? `${key}.${new Intl.PluralRules(lang).select(params.count)}` : null;
  const text = (form && (CAT[form] ?? CAT[`${key}.other`])) ?? CAT[key];
  if (text === undefined) throw new Error(`flow: no ${key} in ${lang}.json`);
  return text.replace(/\{(\w+)\}/g, (w, n) => (n in params ? String(params[n]) : w));
}
const q = `lang=${lang}`;

const t0 = Date.now();
const diag = (msg) => console.log(`diag: ${String(Date.now() - t0).padStart(5)} ms  ${msg}`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- Chromium and the protocol ----------

const profile = mkdtempSync(join(tmpdir(), 'flint-flow-'));
const chrome = spawn(chromePath, [
  '--headless', '--disable-gpu', '--hide-scrollbars', '--no-first-run',
  '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank',
], { stdio: 'ignore' });
const exited = new Promise((r) => chrome.once('exit', r));
async function cleanup() {
  chrome.kill();
  await exited;
  rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}

async function devtoolsPort() {
  const file = join(profile, 'DevToolsActivePort');
  for (let i = 0; i < 100; i++) {
    if (existsSync(file)) {
      const port = readFileSync(file, 'utf8').split('\n')[0];
      if (port) return port;
    }
    await sleep(50);
  }
  throw new Error('Chromium did not open its DevTools port');
}

class Page {
  static async open(port) {
    const res = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' });
    const { webSocketDebuggerUrl } = await res.json();
    const ws = new WebSocket(webSocketDebuggerUrl);
    await new Promise((ok, fail) => { ws.onopen = ok; ws.onerror = fail; });
    return new Page(ws);
  }

  constructor(ws) {
    this.ws = ws;
    this.seq = 0;
    this.waiting = new Map();
    this.errors = [];
    ws.onmessage = (m) => {
      const msg = JSON.parse(m.data);
      if (msg.id && this.waiting.has(msg.id)) {
        const { ok, fail } = this.waiting.get(msg.id);
        this.waiting.delete(msg.id);
        if (msg.error) fail(new Error(`${msg.error.message}`));
        else ok(msg.result);
      } else if (msg.method === 'Runtime.exceptionThrown') {
        this.errors.push(msg.params.exceptionDetails.exception?.description ?? msg.params.exceptionDetails.text);
      } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
        this.errors.push(msg.params.args.map((a) => a.value ?? a.description).join(' '));
      }
    };
  }

  send(method, params = {}) {
    const id = ++this.seq;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((ok, fail) => this.waiting.set(id, { ok, fail }));
  }

  async eval(expr) {
    const r = await this.send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(`eval: ${r.exceptionDetails.exception?.description ?? expr}`);
    return r.result.value;
  }

  async load(url) {
    const started = Date.now();
    // The run's first start may meet a cold Chromium (seen twice after the Mac sat idle
    // or busy, ROADMAP §11): it waits up to 15 s and says when it took over 5 s; every
    // later start keeps the 5 s wait.
    const first = !this.started;
    this.started = true;
    await this.send('Page.navigate', { url });
    try {
      await this.waitFor('document.body?.dataset.ready === "1"', 'the page to start', first ? 15000 : 5000);
      const took = Date.now() - started;
      if (first && took > 5000) console.log(`diag: the first start took ${took} ms`);
    } catch (e) {
      // Rule 9: a start that times out says where the page was (milestone 14's run).
      const where = await this.eval('JSON.stringify({ state: document.readyState, url: location.href, body: !!document.body, ready: document.body?.dataset.ready ?? null, scripts: document.scripts.length })').catch((x) => `eval failed: ${x.message}`);
      console.log(`diag: the page did not start in ${Date.now() - started} ms: ${where}${this.errors.length ? `; errors: ${this.errors.join(' | ')}` : ''}`);
      throw e;
    }
  }

  /** Waits until a page expression is truthy; returns its value. */
  async waitFor(expr, what, timeout = 5000) {
    const end = Date.now() + timeout;
    for (;;) {
      const v = await this.eval(`(() => { try { return ${expr}; } catch { return false; } })()`);
      if (v) return v;
      if (Date.now() > end) throw new Error(`timed out waiting for ${what}`);
      await sleep(50);
    }
  }

  async center(selector) {
    const c = await this.eval(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    })()`);
    if (!c) throw new Error(`no element ${selector}`);
    return c;
  }

  async mouse(type, { x, y }) {
    await this.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
  }

  async click(selector) {
    const at = await this.center(selector);
    await this.mouse('mousePressed', at);
    await this.mouse('mouseReleased', at);
  }

  /** Presses on an element, keeps pressing for ms, lets go. */
  async press(selector, ms) {
    const at = await this.center(selector);
    await this.mouse('mousePressed', at);
    await sleep(ms);
    await this.mouse('mouseReleased', at);
  }

  /** Drags from an element straight down by dy pixels. */
  async dragDown(selector, dy) {
    const at = await this.center(selector);
    await this.mouse('mousePressed', at);
    for (let i = 1; i <= 10; i++) {
      await this.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: at.x, y: at.y + (dy * i) / 10, button: 'left', buttons: 1 });
      await sleep(16);
    }
    await this.mouse('mouseReleased', { x: at.x, y: at.y + dy });
  }

  text(selector) {
    return this.eval(`document.querySelector(${JSON.stringify(selector)})?.innerText ?? ''`);
  }
}

// ---------- Checks ----------

let failures = 0;
function check(ok, what, detail = '') {
  if (ok) diag(`ok   ${what}`);
  else {
    failures++;
    diag(`FAIL ${what}${detail ? `  [${detail}]` : ''}`);
  }
}

const hhmmIn = (ms) => `(() => { const d = new Date(Date.now() + ${ms}); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); })()`;

async function allowOneHour(page) {
  diag('run: Allow (1 hour) on the Mac');
  await page.load(`${base}/index.html?theme=dark&frame&${q}`);
  check((await page.text('.bigst')).replace(/\s+/g, ' ') === tx('home.hero.wait').replace(/\n/g, ' '), 'home starts on the Mac, waiting');
  check(await page.eval('document.documentElement.lang') === lang, `the page says lang=${lang}`);
  await noEnglish(page, 'home');

  await page.click('[data-key="pane-req-1"]');
  await page.waitFor('!document.getElementById("layer").hidden', 'the ticket');
  const band = await page.text('#layer .mband');
  check(band.includes('MacBook Pro') && band.includes(tx('ticket.position', { index: 1, total: 2 })), 'the ticket: machine band, request 1 of 2', band);
  await noEnglish(page, 'the ticket');
  check((await page.text('#layer .term .cmd')).trim() === '$ git pull --ff-only', 'the ticket: the exact command');
  check((await page.text('#layer .tiles')).includes('prod-api-01'), 'the ticket: the host');
  check((await page.text('[data-action="allow"]')).trim() === tx('ticket.allow.once'), 'Once is the default');

  await page.click('[data-duration="1h"]');
  const end = await page.eval(hhmmIn(3600_000));
  await page.waitFor(`document.querySelector("[data-action=allow]")?.innerText.trim() === ${JSON.stringify(tx('ticket.allow.1h'))}`, 'the 1 h label');
  check((await page.text('[data-duration="1h"] span')) === tx('ticket.sub.until', { time: end }), '1 h: "until <end>" under it', await page.text('[data-duration="1h"] span'));

  await page.click('[data-action="allow"]');
  await page.waitFor('document.querySelector("#layer .faceid")', 'the Face ID step');
  check(true, 'Allow → Face ID (B3.3)');
  await page.waitFor(`document.querySelector("#layer .bigst")?.innerText === ${JSON.stringify(tx('result.allowed.1h'))}`, 'allowed for 1 hour');
  const lede = await page.text('#layer .lede');
  check(lede === tx('result.lede.grant', { caller: 'Claude Code', host: 'prod-api-01', until: end }), `allowed: until ${end}`, lede);
  await noEnglish(page, 'allowed');
  // Milestone 107: the result's live view: the command running, then its end in its place,
  // over the separator (B3.4: "Nothing earlier · new since you opened").
  await page.waitFor('document.querySelector("#layer .tl.fresh")', 'the first live line');
  await page.waitFor(`[...document.querySelectorAll("#layer .tl.fresh")].some((e) => e.innerText.includes(${JSON.stringify(tx('tail.exit', { code: 0 }))}))`, 'the live line ends');
  const live = await page.text('#layer .tl.fresh');
  check(live.includes('git pull --ff-only') && live.includes(tx('tail.exit', { code: 0 })), 'the first live line arrives after the result', live);
  check((await page.eval('document.querySelectorAll("#layer .tl.fresh").length')) === 1, 'its end replaces its start: one line');
  check((await page.text('#layer .livesep')).trim() === tx('live.sep.none'), 'the separator: nothing earlier');
  check((await page.text('[data-action="next"]')).trim() === tx('result.next', { count: 1 }), 'Next request · 1 waiting');

  await page.click('[data-action="back"]');
  await page.waitFor('document.getElementById("layer").hidden', 'home');
  // innerText follows the CSS, and section titles are upper case.
  const home = await page.text('.app');
  check(home.toLowerCase().includes(tx('home.grants', { count: 2 }).toLowerCase()) && home.includes('prod-api-01'), 'home: the new grant is listed');
  check(!home.includes(tx('home.asks', { caller: 'Claude Code' })), 'home: nothing waits on the Mac any more');
  await noEnglish(page, 'home with grants');
}

async function rootLaterAndDeny(page) {
  diag('run: forge root, an early release, Later by swipe, then Deny');
  await page.click('[data-machine="forge"]');
  await page.waitFor('document.querySelector("[data-key=pane-req-2]")', 'forge\'s pending root request');
  await page.click('[data-key="pane-req-2"]');
  await page.waitFor('document.querySelector("#layer .hold")', 'the root ticket');
  check((await page.text('#layer')).includes(tx('root.band', { what: tx('root.band.sudo') })), 'root ticket: the hazard band');
  check((await page.text('#layer .mband')).includes(tx('ticket.position', { index: 1, total: 1 })), 'root ticket: request 1 of 1');
  await noEnglish(page, 'the root ticket');
  const opts = await page.eval('[...document.querySelectorAll("#layer [data-duration]")].map((b) => b.dataset.duration).join(" ")');
  check(opts === 'once 2m 5m 15m', 'root: minutes only, never until locked', opts);
  check(await page.eval('!!document.querySelector(".app-hatch")'), 'root: the hatch over the status bar');

  await page.press('[data-action="hold"]', 1000);
  await sleep(100);
  const after = await page.eval('({ faceid: !!document.querySelector("#layer .faceid"), fill: document.querySelector("#layer .hold .fill").style.width })');
  check(!after.faceid && parseFloat(after.fill) === 0, 'hold let go at 1 s: nothing happens, the fill empties', JSON.stringify(after));

  await page.dragDown('#layer .term', 220);
  await page.waitFor('document.getElementById("layer").hidden', 'home after the swipe');
  const toast = await page.text('.app-toast');
  check(toast.startsWith(tx('home.toast', { machine: 'forge', clock: '' }).split(' · ')[0]), 'swipe down = Later: the toast (B3.6)', toast);
  check((await page.text('.app')).includes(tx('home.later_note', { machine: 'forge' })), 'Later: the note under the pane');
  await noEnglish(page, 'after Later');

  await page.click('.app-toast [data-request]');
  await page.waitFor('document.querySelector("#layer .hold")', 'the root ticket again');
  check(true, 'Answer on the toast reopens the ticket');

  await page.click('[data-action="deny"]');
  await page.waitFor(`document.querySelector("#layer .bigst")?.innerText === ${JSON.stringify(tx('result.denied'))}`, 'denied');
  check(!(await page.eval('!!document.querySelector("#layer .faceid")')), 'Deny needs no Face ID');
  const line = await page.text('#layer .tl');
  check(line.includes('sudo -- systemctl restart nginx') && line.includes(tx('tail.denied')), 'denied: the struck line', line);
  check((await page.text('#layer [data-action="back"]')).trim() === tx('result.back', { machine: 'forge' }), 'denied: Back to forge, nothing waiting');
  await noEnglish(page, 'denied');
  await page.click('[data-action="back"]');
  await page.waitFor('document.getElementById("layer").hidden', 'home');
  check((await page.text('.app .tail .tl')).includes(tx('tail.denied')), 'forge\'s home: the denied line on top');
}

async function rootHold(page) {
  diag('run: the root hold (2 s) for 2 minutes');
  await page.load(`${base}/index.html?theme=light&frame&machine=forge&${q}`);
  await page.click('[data-key="pane-req-2"]');
  await page.waitFor('document.querySelector("#layer .hold")', 'the root ticket');
  await page.click('[data-duration="2m"]');
  await page.waitFor('document.querySelector("[data-duration=\'2m\']")?.getAttribute("aria-pressed") === "true"', '2 m chosen');

  const at = await page.center('[data-action="hold"]');
  await page.mouse('mousePressed', at);
  await sleep(1000);
  const half = await page.eval('parseFloat(document.querySelector("#layer .hold .fill").style.width)');
  check(half > 35 && half < 65, 'the fill follows the hold (about half at 1 s)', `${half}%`);
  await page.waitFor('document.querySelector("#layer .faceid")', 'Face ID after the hold', 2000);
  check(true, 'held 2 s → Face ID (B4.1b)');
  await page.mouse('mouseReleased', at);
  await page.waitFor(`document.querySelector("#layer .bigst")?.innerText === ${JSON.stringify(tx('result.root.2m'))}`, 'root for 2 minutes');
  const body = await page.text('#layer');
  check(body.includes(tx('root.band', { what: tx('root.band.minutes', { n: 2 }) })), 'root result: the band stays (B4.1c)');
  const leftRx = new RegExp(`root · ${tx('grant.left', { clock: 'CLOCK' }).replace('CLOCK', '\\d:\\d\\d')}`);
  check(leftRx.test(body), 'root grant counts down in m:ss', body.match(/root · [^\n]*/)?.[0]);
  await noEnglish(page, 'root for 2 minutes');
  await page.waitFor('document.querySelector("#layer .tl.fresh")', 'the first live line');
  check((await page.text('#layer .tl.fresh')).includes('sudo -- systemctl restart nginx'), 'the live line shows Flint\'s sudo --');
}

// Pairing (B1.0–B1.3b, mobile milestone 16) against the fake: the first run, a wrong
// link refused, a link pasted from the clipboard, the code, the colour, the computer's
// confirm, Done, then a second computer from the rail's "+": an expired link, and the
// codes said not to match on the phone.
const one = (s) => s.replace(/\s+/g, ' ').trim();
// B6.1–B6.3 (milestone 105): forge's grant until locked, opened from home, Stop asked
// and kept, then stopped.
async function stopFromHome(page) {
  diag('run: a grant opened from home and stopped');
  await page.load(`${base}/index.html?theme=dark&frame&machine=forge&${q}`);
  await page.click('[data-action="grantOpen"][data-grant="g-2"]');
  await page.waitFor('document.querySelector("#layer [data-key=grantStopAsk]")', 'the grant (B6.1)');
  const view = one(await page.text('#layer'));
  check(view.includes(one(tx('grantv.lede.lock', { machine: 'forge' }))), 'until locked: no clock, ends with the lock', view);
  check(view.includes(tx('grantv.approved.this_phone')), 'approved on this iPhone');
  check(view.toLowerCase().includes(tx('grantv.ran_under', { count: 14 }).toLowerCase()), 'ran under it · 14');
  await noEnglish(page, 'the grant');
  await page.click('[data-key="grantStopAsk"]');
  await page.waitFor('document.querySelector("#layer [data-key=grantStopYes]")', 'Stop it now? (B6.2)');
  await noEnglish(page, 'stop it now');
  await page.click('[data-key="grantStopKeep"]');
  await page.waitFor('document.querySelector("#layer [data-key=grantStopAsk]")', 'kept: the grant again');
  await page.click('[data-key="grantStopAsk"]');
  await page.waitFor('document.querySelector("#layer [data-key=grantStopYes]")', 'Stop it now? again');
  await page.click('[data-key="grantStopYes"]');
  await page.waitFor(`document.querySelector("#layer")?.innerText.includes(${JSON.stringify(tx('grantv.stopped.title'))})`, 'Stopped (B6.3)');
  check((await page.text('#layer')).includes(tx('grantv.stopped.line')), 'the stop\'s line shows');
  await noEnglish(page, 'stopped');
  await page.click('[data-key="grantBack"]');
  await page.waitFor('document.getElementById("layer").hidden', 'home after the stop');
  await page.waitFor('!document.querySelector("#app [data-grant=g-2]")', 'home without the stopped grant');
  const left = await page.eval('[...new Set([...document.querySelectorAll("#app [data-grant]")].map((e) => e.dataset.grant))].join(",")');
  // The flow scenario's forge has only this grant (its root one would cover req-2).
  check(left === '', 'home no longer lists the grant stopped', left);
}

// The Stop beside a result's grant (B4.1c) goes to B6.2 at once, and a machine that
// cannot be reached leaves the grant on, with a word why.
async function stopFromResult(page) {
  diag('run: Stop from a result screen');
  await page.load(`${base}/index.html?theme=light&frame&machine=forge&${q}`);
  await page.click('[data-key="pane-req-2"]');
  await page.waitFor('document.querySelector("#layer .hold")', 'the root ticket');
  await page.click('[data-duration="5m"]');
  const at = await page.eval('(() => { const r = document.querySelector("[data-action=hold]").getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()');
  await page.mouse('mousePressed', at);
  await sleep(2300);
  await page.mouse('mouseReleased', at);
  await page.waitFor(`document.querySelector("#layer .bigst")?.innerText === ${JSON.stringify(tx('result.root.5m'))}`, 'root for 5 minutes', 8000);
  await page.click('#layer [data-action="grantStop"]');
  await page.waitFor('document.querySelector("#layer [data-key=grantStopYes]")', 'Stop it now? from the result');
  await page.click('[data-key="grantStopYes"]');
  await page.waitFor(`document.querySelector("#layer")?.innerText.includes(${JSON.stringify(tx('grantv.stopped.title'))})`, 'Stopped from the result');
  check(true, 'a result\'s Stop asks, then stops');
  await page.click('[data-key="grantBack"]');
  await page.waitFor('document.getElementById("layer").hidden', 'home after the result\'s stop');
}

// Home's states (milestone 106): a locked machine with an agent waiting (B4.4), one not
// running, every Flint closed (B8.1), a ticket that runs out while open (B4.3), and a
// grant with no host that says what it covers ("any command on ," before).
async function homeStates(page) {
  diag('run: home in each state, and a ticket that runs out');
  const big = async () => one(await page.text('#app .bigst'));
  await page.load(`${base}/index.html?theme=dark&frame&scenario=home&machine=win&${q}`);
  check(await big() === one(tx('home.hero.lock')), 'a locked machine reads Vault locked', await big());
  const lockText = one(await page.text('#app'));
  check(lockText.includes(one(tx('home.hero.lock_wait_lede'))), 'with an agent waiting, it says so');
  check(lockText.includes(tx('home.agent_waits').toUpperCase()) || lockText.includes(tx('home.agent_waits')), 'the agent waits pane', lockText);
  check(/\b8:4\d\b/.test(lockText), 'the wait counts up from 8:40', lockText);
  await noEnglish(page, 'vault locked');
  await page.load(`${base}/index.html?theme=dark&frame&scenario=home&machine=tp&${q}`);
  check(await big() === one(tx('home.hero.off')), 'a machine not running reads so', await big());
  await page.load(`${base}/index.html?theme=light&frame&scenario=quiet&${q}`);
  check(await big() === one(tx('home.quiet')), 'every Flint closed: all quiet (B8.1)', await big());
  check(await page.eval('document.querySelectorAll("#app .rowb").length') === 4, 'each machine with when it was last seen');
  await noEnglish(page, 'all quiet');
  await page.load(`${base}/index.html?theme=dark&frame&scenario=scopes&machine=mac&${q}`);
  const scopes = one(await page.text('#app'));
  check(scopes.includes(tx('grant.where.vault')), 'a grant with no host covers the whole vault', scopes);
  check(!/ (on|en) ,/.test(scopes), 'no "any command on ," left', scopes);
  const split = one(tx('grant.scope_split', { acts: tx('grant.act.exec'), where: 'zorinos' }));
  check(scopes.includes(split), 'reads beside one host\'s commands reach the whole vault', scopes);
  const stopLine = await page.eval('[...document.querySelectorAll("#app .tail .tl")].map((e) => e.innerText).join("\\n")');
  check(stopLine.includes(tx('tail.stopped')) && !stopLine.includes(tx('tail.denied')), 'a stopped grant\'s line reads so in home\'s tail, not denied', stopLine);
  check(stopLine.includes(tx('tail.running')) && !/exit 0/.test(stopLine), 'a command still running reads so, not as failed', stopLine);
  await noEnglish(page, 'grant scopes');
  await page.load(`${base}/index.html?theme=dark&frame&scenario=expiring&${q}`);
  await page.click('[data-key="pane-req-1"]');
  await page.waitFor('document.querySelector("#layer [data-duration]")', 'the ticket about to run out');
  await page.waitFor('document.querySelector("#layer [data-key=expiredOk]")', 'Expired (B4.3)', 6000);
  const expired = one(await page.text('#layer'));
  check(expired.includes(tx('expired.title')) && expired.includes('approval_timeout'), 'it says the request ran out and what the agent got', expired);
  await noEnglish(page, 'expired');
  await page.click('[data-key="expiredOk"]');
  await page.waitFor('document.getElementById("layer").hidden', 'home after OK');
}

// The log, read from the machine when asked (milestone 107): B5.1 with who approved and
// who stopped, B5.2's filter and its count, B5.3/B5.3b/B5.3s, a machine locked, off,
// silent (B5.6b) and empty (B5.5), and a grant's live view (B6.1) into its log (B5.1g).
async function theLog(page) {
  diag('run: the log');
  const lines = () => page.eval('[...document.querySelectorAll("#app [data-line]")].map((e) => e.innerText.replace(/\\s+/g, " ")).join("\\n")');
  await page.load(`${base}/index.html?theme=dark&frame&scenario=home&machine=mac&${q}`);
  await page.click('[data-key="dock-log"]');
  await page.waitFor('document.querySelector("#app [data-line]")', 'the log (B5.1)');
  const rule = one(await page.text('#app .dayrule'));
  // Today's count depends on the hour (the fixture reaches back 67 minutes): the rule's
  // number is what the page must show.
  const today = Number((/· (\d+)/.exec(rule) ?? [])[1]);
  check(rule.toLowerCase().includes(tx('log.live').toLowerCase()) && today === await page.eval('document.querySelectorAll("#app [data-line]").length'), 'live, today · N, every line shown', rule);
  const all = await lines();
  check(all.includes(`■ ${tx('tail.stopped')}`) && all.includes(tx('log.who.this_phone')), 'a stopped grant\'s line says who stopped it', all);
  check(await page.eval('document.querySelectorAll("#app [data-line] svg[role=img]").length') === 2, 'the phone glyph on the two lines this iPhone approved');
  check(all.includes(tx('log.meta.waited', { clock: '5:00' })) && all.includes(tx('log.badge.expired')), 'an expired line with its wait', all);
  await noEnglish(page, 'the log');
  // B5.2: failed only, counted before it is applied.
  await page.click('[data-key="logQueryOpen"]');
  await page.waitFor('document.querySelector("#layer [data-key=logQueryApply]")', 'the query (B5.2)');
  await page.click('[data-key="q-outcomes-failed"]');
  await page.waitFor(`document.querySelector("#layer [data-key=logQueryApply]")?.innerText.trim() === ${JSON.stringify(tx('log.q.show', { count: 1 }))}`, 'the narrowed count');
  check(true, 'B5.2 counts what the filter keeps: Show 1 event');
  await noEnglish(page, 'the query');
  await page.click('[data-key="logQueryApply"]');
  await page.waitFor('document.getElementById("layer").hidden && document.querySelectorAll("#app [data-line]").length === 1', 'the failed line alone');
  check((await lines()).includes('systemctl restart nginx'), 'failed: the root command that exited 1');
  // B5.3: one event, its grant row as the design says it.
  await page.click('[data-key="logLine-897"]');
  await page.waitFor('document.querySelector("#layer [data-key=logEventBack]")', 'the event (B5.3)');
  const ev = one(await page.text('#layer'));
  check(ev.includes(tx('log.event.failed', { code: 1 })) && ev.includes(`${tx('log.event.root_word')} · ${tx('log.dur.once')} · ${tx('log.grantby.this_phone')}`), 'B5.3: failed, root once from this iPhone', ev);
  check(!ev.includes('db1.lan') && ev.includes(tx('log.event.note', { machine: 'MacBook Pro' })), 'no address, metadata only', ev);
  await noEnglish(page, 'the event');
  await page.click('[data-key="logEventBack"]');
  await page.click('[data-key="logQueryOpen"]');
  await page.waitFor('document.querySelector("#layer [data-key=logQueryClear]")', 'the query again');
  await page.click('[data-key="logQueryClear"]');
  await page.click('[data-key="logQueryApply"]');
  await page.waitFor(`document.querySelectorAll("#app [data-line]").length === ${today}`, 'today, unfiltered');
  // B5.3s and B5.3b.
  await page.click('[data-key="logLine-895"]');
  await page.waitFor('document.querySelector("#layer [data-key=logEventBack]")', 'a stopped grant (B5.3s)');
  const st = one(await page.text('#layer'));
  check(st.includes(tx('log.stopped.title')) && st.includes(one(tx('grantv.ran.hours', { h: 1, m: 25 }))) && st.includes(tx('log.stopped.this_phone')), 'B5.3s: how long it ran, stopped from this iPhone', st);
  await page.click('[data-key="logEventBack"]');
  await page.click('[data-key="logLine-894"]');
  await page.waitFor('document.querySelector("#layer [data-key=logEventBack]")', 'an ended grant\'s event (B5.3b)');
  const ended = one(await page.text('#layer'));
  check(ended.includes(tx('log.dur.4h')) && !ended.includes(tx('log.grantby.this_phone')) && !(await page.eval('!!document.querySelector("#layer [data-action=logGrantOpen]")')), 'B5.3b: an ended grant shows its duration alone', ended);
  await page.click('[data-key="logEventBack"]');
  // Locked, off, silent, empty.
  await page.click('[data-machine="win"]');
  await page.waitFor(`document.querySelector("#app")?.innerText.includes(${JSON.stringify(tx('log.locked.title', { machine: 'win11-vm' }))})`, 'a locked machine\'s log');
  check(true, 'a locked vault reads nothing');
  await page.click('[data-machine="tp"]');
  await page.waitFor(`document.querySelector("#app")?.innerText.includes(${JSON.stringify(tx('log.off.title', { machine: 'thinkpad' }))})`, 'the log of a machine that is off (B5.6)');
  check(true, 'off: the log lives there');
  await noEnglish(page, 'machine off');
  await page.eval('flintFakeDesk.mute("mac")');
  await page.click('[data-machine="mac"]');
  await page.waitFor('document.querySelector("#app [data-key=logRetry]")', 'no answer (B5.6b)');
  await noEnglish(page, 'no answer');
  await page.eval('flintFakeDesk.answer("mac")');
  await page.click('[data-key="logRetry"]');
  await page.waitFor(`document.querySelectorAll("#app [data-line]").length === ${today}`, 'Try again reads it');
  check(true, 'B5.6b: Try again reads the log');
  await page.eval('flintFakeDesk.state("win", "idle")');
  await page.click('[data-machine="win"]');
  await page.waitFor('document.querySelector("#app [data-key=logWiden]")', 'empty today (B5.5)');
  await noEnglish(page, 'empty');
  await page.click('[data-key="logWiden"]');
  await page.waitFor('document.querySelectorAll("#app [data-line]").length === 1', 'widened to 7 days');
  check((await lines()).includes('Get-Service sshd'), 'Widen to 7 days finds yesterday\'s line');
  // B6.1's live view, then its log (B5.1g).
  await page.click('[data-key="dock-home"]');
  await page.waitFor('!document.querySelector("#app .qbar")', 'home again');
  await page.click('[data-machine="forge"]');
  await page.waitFor('document.querySelector(\'#app [data-action="grantOpen"][data-grant="g-2"]\')', 'forge\'s home with its grant');
  await page.click('[data-action="grantOpen"][data-grant="g-2"]');
  await page.waitFor('document.querySelector("#layer .livesep")', 'the grant\'s live view');
  check(one(await page.text('#layer .livesep')) === one(tx('live.sep.earlier', { count: 8 })), '8 earlier · new since you opened');
  await page.eval('globalThis.__run = flintFakeDesk.run("forge", "g-2", "pg_dump -Fc app")');
  await page.waitFor('document.querySelector("#layer .tl.fresh")?.innerText.includes("pg_dump")', 'a new line, running');
  check(one(await page.text('#layer .tl.fresh')).includes(tx('tail.running')), 'it arrives running, above the separator');
  await page.eval('globalThis.__run.end(0)');
  await page.waitFor(`document.querySelectorAll("#layer .tl.fresh").length === 1 && !document.querySelector("#layer .tl.fresh").innerText.includes(${JSON.stringify(tx('tail.running'))})`, 'its end in its place');
  check(true, 'a command\'s end replaces its start');
  await noEnglish(page, 'the live grant');
  await page.click('[data-key="grantLog"]');
  await page.waitFor('document.querySelector("#app [data-key=logClearGrant]")', 'the grant\'s log (B5.1g)');
  await page.waitFor('document.querySelector("#app [data-line]")', 'the grant\'s lines');
  const g = one(await page.text('#app .dayrule'));
  check(g.toLowerCase().includes(one(tx('log.this_grant', { count: 9 })).toLowerCase()), 'this grant · 9', g);
  await noEnglish(page, 'the grant\'s log');
  await page.click('[data-key="logClearGrant"]');
  await page.waitFor('!document.querySelector("#app [data-key=logClearGrant]") && document.querySelector("#app [data-line]")', 'the chip cleared: today\'s log');
  check(true, 'the grant chip\'s × goes back to the log');
  // Home's tail says who stopped a grant (ROADMAP §11).
  await page.load(`${base}/index.html?theme=dark&frame&scenario=scopes&machine=mac&${q}`);
  const tail = one(await page.text('#app .tail'));
  check(tail.includes(tx('log.who.desk', { machine: 'MacBook Pro' })), 'home\'s tail: the grant was stopped at the computer', tail);
}

// The phone's own settings (milestone 108): B8.2's machines, states and alerts read-only,
// B8.4 (a machine, its unpair asked, kept, then done), B8.5 (the language, the page
// following it at once), and the last machine unpaired back to the first run (B1.0).
async function settings(page) {
  diag('run: settings');
  await page.load(`${base}/index.html?theme=dark&frame&scenario=settings&${q}`);
  await page.click('[data-key="dock-settings"]');
  await page.waitFor('document.querySelector("#app [data-key=set-lang] .faint")?.textContent', 'Settings (B8.2) with its language');
  const s = one(await page.text('#app'));
  check(await page.eval('document.querySelectorAll("#app [data-action=machinePageOpen]").length') === 4, 'every machine is listed');
  check(s.includes(tx('settings.state.idle')) && s.includes(tx('settings.state.work')) && s.includes(tx('settings.state.lock')) && s.includes(tx('ago.hours', { n: 2 })),
    'each with its state, a closed one with when it was last seen', s);
  check(s.includes(tx('settings.alerts.ntfy')) && s.includes(tx('settings.alerts.off')), "each machine's alerts, read-only", s);
  check(!(await page.eval('!!document.querySelector("#app [data-section=alerts] button, #app input")')), 'nothing to change about alerts here');
  const system = lang === 'es' ? 'Español' : 'English';
  check(s.includes(`${tx('settings.lang.system')} (${system})`), 'the language row reads System and what it stands for', s);
  await noEnglish(page, 'settings');

  await page.click('[data-key="set-m-forge"]');
  await page.waitFor('document.querySelector("#layer [data-key=unpairAsk]")', 'forge (B8.4)');
  const mp = one(await page.text('#layer'));
  check(mp.toLowerCase().includes('fedora 41 · flint 1.4.0') && mp.includes('9F3A 51C0 77E2') && mp.includes(tx('settings.alerts_where', { machine: 'forge' })), "the machine's OS, Flint, key and where its alerts are set", mp);
  await noEnglish(page, 'machine page');
  await page.click('[data-key="unpairAsk"]');
  await page.waitFor('document.querySelector("#layer [data-key=unpairYes]")', 'Unpair forge? (B8.4)');
  check(one(await page.text('#layer')).includes(one(tx('settings.unpair_body', { machine: 'forge' }))), 'it says what unpairing does');
  await noEnglish(page, 'unpair');
  await page.click('[data-key="unpairKeep"]');
  await page.waitFor('document.querySelector("#layer [data-key=unpairAsk]")', 'Cancel keeps it');
  await page.click('[data-key="unpairAsk"]');
  await page.waitFor('document.querySelector("#layer [data-key=unpairYes]")', 'asked again');
  await page.click('[data-key="unpairYes"]');
  await page.waitFor('document.getElementById("layer").hidden && document.querySelectorAll("#app [data-action=machinePageOpen]").length === 3', 'forge gone from Settings');
  check(!(await page.eval('!!document.querySelector(".mrail [data-machine=forge]")')), 'and from the rail');

  await page.click('[data-key="set-lang"]');
  await page.waitFor('document.querySelector("#layer [data-key=lang-system]")', 'Language (B8.5)');
  check(await page.eval('document.querySelector("#layer [data-key=lang-system]").getAttribute("aria-checked")') === 'true', 'System is chosen at first');
  await noEnglish(page, 'language');
  const other = lang === 'es' ? 'en' : 'es';
  await page.click(`[data-key="lang-${other}"]`);
  await page.waitFor(`document.documentElement.lang === "${other}"`, 'the page in the language chosen');
  check(await page.eval(`document.querySelector("#layer [data-key=lang-${other}]").getAttribute("aria-checked")`) === 'true', 'the choice is checked');
  await page.click('[data-key="lang-system"]');
  await page.waitFor(`document.documentElement.lang === "${lang}"`, "System: the device's language again");
  await page.click('[data-key="settingsBack"]');
  await page.waitFor('document.getElementById("layer").hidden', 'back to Settings');

  for (const id of ['mac', 'win', 'tp']) {
    await page.click(`[data-key="set-m-${id}"]`);
    await page.waitFor('document.querySelector("#layer [data-key=unpairAsk]")', `${id}'s page`);
    await page.click('[data-key="unpairAsk"]');
    await page.waitFor('document.querySelector("#layer [data-key=unpairYes]")', `unpair ${id}?`);
    await page.click('[data-key="unpairYes"]');
    await page.waitFor(`document.getElementById("layer").hidden && !document.querySelector("[data-key=set-m-${id}]")`, `${id} gone`);
  }
  await page.waitFor('document.querySelector("[data-key=pairOpen]")', 'the last one unpaired: the first run (B1.0)');
  check(one(await page.text('.bigst')) === one(tx('pair.first.title')), 'nothing paired: the first run (B1.0)');
}

async function typeInto(page, selector, text) {
  await page.eval(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); el.focus(); el.select(); })()`);
  await page.send('Input.insertText', { text });
}
const disabled = (page, key) => page.eval(`document.querySelector('[data-key="${key}"]')?.getAttribute('aria-disabled') === 'true'`);
const fakeLink = (page, kind) => page.eval(`import('./js/backend/fake.js').then((m) => m.fakeLink(${JSON.stringify(kind)}))`);

async function pairing(page) {
  diag('run: pairing, first and second computer');
  await page.send('Browser.grantPermissions', { origin: new URL(base).origin, permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'] });
  await page.load(`${base}/index.html?theme=dark&frame&scenario=pair&${q}`);
  check(one(await page.text('.bigst')) === one(tx('pair.first.title')), 'nothing paired: the first run (B1.0)');
  await noEnglish(page, 'first run');

  await page.click('[data-key="pairOpen"]');
  await page.waitFor('document.querySelector("[data-key=pairLink]")', 'the paste screen');
  check(one(await page.text('#layer .mlabel')) === one(tx('pair.paste.step1')).toUpperCase() || one(await page.text('#layer .mlabel')) === one(tx('pair.paste.step1')), 'the paste screen says 1 of 2');
  check(await disabled(page, 'pairContinue'), 'Continue is disabled while the field is empty');
  await noEnglish(page, 'paste');

  await typeInto(page, '[data-key="pairLink"]', 'https://sync.example.com/pair?code=4821');
  check(!(await disabled(page, 'pairContinue')), 'Continue is enabled once something is in the field');
  await page.click('[data-key="pairContinue"]');
  await page.waitFor('document.querySelector("#layer [role=alert]")', 'the error line');
  check(one(await page.text('#layer [role=alert]')) === one(tx('pair.err.not_a_link')), 'a text that is not a link is refused (B1.1e)');
  check(await disabled(page, 'pairContinue'), 'Continue is disabled after that error');

  // The link from the clipboard, as the desktop's Copy leaves it.
  const link = await fakeLink(page, 'ok');
  await page.eval(`navigator.clipboard.writeText(${JSON.stringify(link)})`);
  await page.click('[data-key="pairPaste"]');
  await page.waitFor(`document.querySelector('[data-key=pairLink]').value === ${JSON.stringify(link)}`, 'the pasted link in the field');
  check(!(await page.eval('!!document.querySelector("#layer [role=alert]")')), 'pasting clears the error');
  await page.click('[data-key="pairContinue"]');
  await page.waitFor('document.querySelector("#layer [data-key=pairNoMatch]")', 'the code (B1.2a)');
  const code = one(await page.eval('[...document.querySelectorAll("#layer [role=img] .mono")].map((e) => e.textContent).join(" ")'));
  check(code === '4821 7730 9152', 'the code shows in three groups of four', code);
  check(one(await page.text('#layer .mlabel')).toLowerCase() === one(tx('pair.code.via', { host: 'sync.example.com' })).toLowerCase(), 'via the link\'s server');
  check(!(await page.eval('document.body.innerHTML.includes("c2VjcmV0")')), 'the link and its secret are gone from the page');
  await noEnglish(page, 'code');

  await page.click('[data-colour="forge"]');
  await page.waitFor('document.querySelector("[data-colour=forge]").getAttribute("aria-checked") === "true"', 'forge\'s colour chosen');
  check(true, 'a colour is chosen on the code screen');

  await page.eval('globalThis.flintFakeDesk.confirm()');
  await page.waitFor('document.querySelector("#layer [data-key=pairDone]")', 'Paired (B1.2)', 6000);
  check(one(await page.text('#layer .bigst')) === one(tx('pair.paired.title')), 'the computer confirmed: Paired');
  check(one(await page.text('#layer .mlabel')).toLowerCase() === 'macbook pro · macos 15', 'the computer\'s name once confirmed');
  await noEnglish(page, 'paired');
  await page.click('[data-key="pairDone"]');
  await page.waitFor('document.getElementById("layer").hidden && document.querySelector(".mrail [data-machine=mac]")', 'home with the Mac');
  check(await page.eval('document.querySelector(".mrail [data-machine=mac]").classList.contains("forge")'), 'home shows the Mac in the colour chosen');

  // The Mac again (B1.1r, B1.2r, milestone 105): not an error, and it replaces the old pairing.
  await page.click('[data-key="rail-add"]');
  await page.waitFor('document.querySelector("[data-key=pairLink]")', 'the paste screen for the Mac again');
  await typeInto(page, '[data-key="pairLink"]', await fakeLink(page, 'ok'));
  await page.waitFor('document.querySelector("#layer [data-key=pairReplaces]")', 'the already-paired line (B1.1r)');
  check(one(await page.text('#layer [data-key=pairReplaces]')) === one(tx('pair.paste.replaces', { name: 'MacBook Pro' })), 'a link for the Mac again says pairing again replaces it');
  check(!(await page.eval('!!document.querySelector("#layer [role=alert]")')) && !(await disabled(page, 'pairContinue')), 'not an error: Continue stays on');
  await noEnglish(page, 'already paired');
  await page.click('[data-key="pairContinue"]');
  await page.waitFor('document.querySelector("#layer [data-key=pairNoMatch]")', 'the Mac\'s new code');
  check(await page.eval('document.querySelector("[data-colour=forge]").getAttribute("aria-checked") === "true"'), 'pairing again keeps the colour the Mac had');
  await page.eval('globalThis.flintFakeDesk.confirm()');
  await page.waitFor('document.querySelector("#layer [data-key=pairDone]")', 'Paired again (B1.2r)', 6000);
  check(one(await page.text('#layer .bigst')) === one(tx('pair.again.title')), 'the computer confirmed: Paired again');
  await noEnglish(page, 'paired again');
  await page.click('[data-key="pairDone"]');
  await page.waitFor('document.getElementById("layer").hidden', 'home after pairing again');
  check(await page.eval('document.querySelectorAll(".mrail [data-machine]").length') === 1, 'still one computer in the rail');
  check((await page.eval('import("./js/backend/index.js").then((m) => m.backend.pairings())')).length === 1, 'the older pairing is gone');

  // A second computer, from the rail's "+" (B1.3).
  await page.click('[data-key="rail-add"]');
  await page.waitFor('document.querySelector("[data-key=pairLink]")', 'the paste screen again');
  check(one(await page.text('#layer .mlabel')).toLowerCase() === one(tx('pair.paste.step2')).toLowerCase(), 'the second pairing says 2 of 2 (B1.3b)');
  await typeInto(page, '[data-key="pairLink"]', await fakeLink(page, 'expired'));
  await page.click('[data-key="pairContinue"]');
  await page.waitFor('document.querySelector("#layer [role=alert]")', 'the expired error');
  check(one(await page.text('#layer [role=alert]')) === one(tx('pair.err.expired')), 'an expired link is refused');
  await typeInto(page, '[data-key="pairLink"]', await fakeLink(page, 'forge'));
  await page.click('[data-key="pairContinue"]');
  await page.waitFor('document.querySelector("#layer [data-key=pairNoMatch]")', 'forge\'s code');
  check(await page.eval('document.querySelector("[data-colour=mac]").getAttribute("aria-checked") === "true"'), 'the second computer gets the first colour no machine has (mac: the Mac took forge)');
  await page.click('[data-key="pairNoMatch"]');
  await page.waitFor('document.querySelector("#layer [data-key=pairAgain]")', 'Nothing was paired (B1.2x)');
  check(one(await page.text('#layer .lede')) === one(tx('pair.ended.phone')), 'They don\'t match on the phone: nothing was paired');
  await noEnglish(page, 'ended');
  check((await page.eval('import("./js/backend/index.js").then((m) => m.backend.pairings())')).length === 1, 'only the Mac\'s pairing is kept');
  await page.click('[data-key="pairCloseEnded"]');
  await page.waitFor('document.getElementById("layer").hidden', 'home again');
  check(await page.eval('document.querySelectorAll(".mrail [data-machine]").length') === 1, 'home still has one computer');

  // The computer unpairs this phone while home shows its machine (§2.3): home moves to
  // the first run, not a screen left on a machine that is gone.
  await page.eval('globalThis.flintFakeDesk.unpair("mac")');
  await page.waitFor('document.querySelector("[data-key=pairOpen]")', 'the first run after the unpair');
  check(one(await page.text('.bigst')) === one(tx('pair.first.title')), 'unpaired on the computer: home is the first run again');
}

// In Spanish: no English sentence of the catalog left on screen (a word or two may be
// the same in both, so only longer texts that differ, without parameters).
const ENGLISH = Object.entries(EN)
  .filter(([k, v]) => v.length >= 12 && !v.includes('{') && CAT[k] !== v)
  .map(([, v]) => v.replace(/\n/g, ' '));
async function noEnglish(page, where) {
  if (lang === 'en') return;
  const text = (await page.eval('document.body.innerText')).replace(/\s+/g, ' ');
  const left = ENGLISH.filter((v) => text.includes(v));
  check(!left.length, `${where}: no English left`, left.join(' | '));
}

// ---------- Run ----------

try {
  const port = await devtoolsPort();
  const page = await Page.open(port);
  await page.send('Runtime.enable');
  await page.send('Page.enable');
  await page.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });

  await allowOneHour(page);
  await rootLaterAndDeny(page);
  await rootHold(page);
  await stopFromHome(page);
  await stopFromResult(page);
  await homeStates(page);
  await theLog(page);
  await settings(page);
  await pairing(page);

  for (const e of page.errors) check(false, 'no errors in the page', e);
  console.log(failures ? `flow (${lang}): ${failures} check(s) failed` : `flow (${lang}): all checks passed`);
  await cleanup();
  process.exit(failures ? 1 : 0);
} catch (err) {
  diag(`FAIL ${err.message}`);
  await cleanup().catch(() => {});
  process.exit(1);
}
