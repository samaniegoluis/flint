// Development only, loaded when the page has ?go=: walks the flow to a screen so the
// screenshots can show it (scripts/mobile/shots.sh). Steps, comma-separated:
//   open:<request id>  dur:<duration>  allow  hold  deny  later  next  back
// `hold` completes root's hold at once; the scripted run (flow.mjs) holds it for real.
// With ?freeze=faceid the walk's last step stops at its Face ID step.
// Pairing (with scenario=pair or paired): pair  link:<kind> (fake.js's fakeLink)
//   continue  confirm  reject  timeout  nomatch  colour:<c>  done  again  close
// A live grant (milestone 105): grant:<id> (home's machine)  stopask  stopkeep  stopyes
// The log (milestone 107): log  query  period:<p>  pick:<kind>=<value>  apply  event:<line id>
//   grantlog  clear  widen  state:<machine>=<state>  mute:<machine>  hold:<machine>  run:<grant>=<command>  end
//   wait:<ms>
// Settings (milestone 108): settings  machine:<id>  unpairask  unpairkeep  unpairyes
//   language  lang:<system|en|es>  sback

import { dev } from './faceid.js';
import { fakeLink } from './backend/fake.js';

// The fake computer's side, then the page asks at once instead of in a few seconds.
const desk = (what, actions) => async () => {
  globalThis.flintFakeDesk[what]();
  await actions.pairPollNow();
};

let ran = null;

export async function go(spec, actions) {
  const steps = spec.split(',').filter(Boolean);
  const freeze = new URLSearchParams(location.search).get('freeze') === 'faceid';
  for (const [i, step] of steps.entries()) {
    if (freeze && i === steps.length - 1) dev.freeze = true;
    const [name, arg] = step.split(':');
    const run = {
      open: () => actions.open(arg),
      dur: () => actions.choose(arg),
      allow: () => actions.allow(),
      hold: () => actions.held(),
      deny: () => actions.deny(),
      later: () => actions.later(),
      next: () => actions.next(),
      back: () => actions.back(),
      pair: () => actions.pairOpen(),
      link: () => actions.pairSetLink(fakeLink(arg), true),
      continue: () => actions.pairContinue(),
      confirm: desk('confirm', actions),
      reject: desk('reject', actions),
      timeout: desk('timeout', actions),
      nomatch: () => actions.pairNoMatch(),
      colour: () => actions.pairColour(arg),
      done: () => actions.pairDone(),
      again: () => actions.pairAgain(),
      close: () => actions.pairClose(),
      grant: () => actions.grantOpen(new URLSearchParams(location.search).get('machine'), arg),
      stopask: () => actions.grantStopAsk(),
      stopkeep: () => actions.grantStopKeep(),
      stopyes: () => actions.grantStopYes(),
      log: () => actions.tab({ tab: 'log' }),
      query: () => actions.logQueryOpen(),
      period: () => actions.logQueryPeriod({ value: arg }),
      pick: () => { const [kind, value] = arg.split('='); actions.logQueryToggle({ kind, value }); },
      apply: () => actions.logQueryApply(),
      event: () => actions.logEvent({ line: arg }),
      grantlog: () => actions.grantLog(),
      clear: () => actions.logClearGrant(),
      widen: () => actions.logWiden(),
      mute: () => globalThis.flintFakeDesk.mute(arg),
      state: () => { const [m, st] = arg.split('='); globalThis.flintFakeDesk.state(m, st); },
      hold: () => globalThis.flintFakeDesk.hold(arg),
      run: () => { const [g, cmd] = arg.split('='); ran = globalThis.flintFakeDesk.run(new URLSearchParams(location.search).get('machine'), g, cmd); },
      end: () => ran?.end(),
      wait: () => new Promise((r) => setTimeout(r, Number(arg))),
      settings: () => actions.tab({ tab: 'settings' }),
      machine: () => actions.machinePageOpen({ id: arg }),
      unpairask: () => actions.unpairAsk(),
      unpairkeep: () => actions.unpairKeep(),
      unpairyes: () => actions.unpairYes(),
      language: () => actions.languageOpen(),
      lang: () => actions.languagePick({ value: arg }),
      sback: () => actions.settingsBack(),
    }[name];
    if (!run) throw new Error(`go: unknown step ${step}`);
    // A frozen Face ID never resolves: do not wait for it.
    if (dev.freeze) run();
    else await run();
  }
}
