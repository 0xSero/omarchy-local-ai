// What the panel says and does, checked without the bar or the app: every screen is built from the made-up
// snapshots in fixtures.js, and every button is pressed against an app that only writes down what it was asked.
// Run: node test/model-test.js   (exit code 0 when everything is as written here)
const M = require('../Model.js');
const F = require('./fixtures.js');

let failed = 0;
const check = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `\n     got:  ${JSON.stringify(got)}\n     want: ${JSON.stringify(want)}`}`);
};
const view = (snap, ui) => M.build(snap, Object.assign(M.fresh(), ui), F.NOW);
const said = (snap, ui) => { const v = view(snap, ui); return [v.mark, v.id, v.word, v.line, M.buttons(v).map((b) => `${b.label}${b.action ? '' : ' (off)'}${b.kind ? ` [${b.kind}]` : ''}`).join(', ')].join(' | '); };
const scene = (name) => F.scenes.find((s) => s.name === name);
const saidOf = (name) => said(scene(name).snap, scene(name).ui);

// Use a fresh copy. The Home pick and the model page share this recipe.
const verified = F.withSweep(), chosen = verified.groups[0].tiers.balanced;
const detail = () => view(verified, { nav: 'model-page', modelOpen: chosen.id });
const facts = () => detail().items.find((x) => x.t === 'kv').rows;
check('existing files are checked before downloading', [view(verified, {}).line, view(verified, {}).foot[0].label, detail().foot[0].main.label],
  ['Check existing files before starting', 'Check and run', 'Check and run']);
check('expanded picks and model details show the same results', view(verified, { expanded: chosen.id }).items.find((x) => x.open).rows, facts());
check('the lab speed at each concurrency is separate from acceptance', facts().slice(1, 8),
  [['C1 speed', '231 tok/s'], ['Registry lab', '3 runs per level'], ['C2 total', '402 tok/s'], ['C4 total', '505 tok/s'],
    ['C8 total', '754 tok/s'], ['C1 first token', '67 ms'], ['C1 acceptance', '235 tok/s']]);
chosen.speed = { measured: true, exact: false, c1: 100, c2: 145, failedAt: 4, c8: null };
check('a partial local test has no invented rates', facts().slice(1, 6), [['C1 speed', '≈100 tok/s'], ['Local test', 'Estimated'],
  ['C2 total', '≈145 tok/s'], ['Test stopped', 'C4 failed'], ['Context', '256K']]);

// ---------------------------------------------------------------- what each state says

[
  ['the app has not answered yet', 'boot', ' | boot | Local AI | Looking for your GPU | '],
  ['the app does not answer, and is installed', 'not-running', ' | notrunning | Local AI is stopped | It starts when you log in. Log out and back in, then try again | Try again [go], Get Local AI'],
  ['the app does not answer, and is not installed', 'not-installed', ' | notrunning | Get the Local AI app | This panel is the app in your bar. Install the app once and your models are here | Get Local AI [go]'],
  ['the app refuses the key', 'no-key', 'failed | key | Not signed in | Open Local AI once, then come back | Open Local AI [go]'],
  ['nothing runs: the recommended pick, on disk', 'home-off', ' | off | Meridian 27B | Starts in about 2 min | Run [go]'],
  ['a model picked here that is not on disk says Download', 'home-download', ' | off | Atlas 70B | 46 GB to download | Download [go]'],
  ['the GPUs are taken: the button is off', 'home-no-room', ' | off | Meridian 27B | The GPUs are in use by another program | Run (off) [go]'],
  ['without the picks, the chosen model is named', 'home-no-picks', ' | off | Meridian 27B | Starts in about 2 min | Run [go]'],
  ['running', 'running', 'ready | awake | Meridian 27B | Running | Open Pi [go], Stop [neg]'],
  ['running, with the agent open on it', 'running-opened', 'ready | opened | Meridian 27B | Running · Pi is open | Open Pi [go], Stop [neg]'],
  ['a model started outside Local AI can be opened, not stopped', 'running-external', 'ready | awake | Meridian 27B | Running · started outside Local AI | Open Pi [go]'],
  ['a model that makes pictures opens its extension’s page, not an agent', 'running-image', 'ready | awake | Lumen XL | Running | Make images [go], Stop [neg]'],
  ['…and without the extension it is only named, and can be stopped', 'running-image-alone', 'ready | awake | Lumen XL | Running | Stop [neg]'],
  ['starting', 'starting', 'busy | waking | Meridian 27B | Starting · Loading weights | Cancel [neg]'],
  ['starting, long past the usual time', 'slow', 'busy | slow | Taking longer | Usually 2 min, now 6 | Cancel [neg]'],
  ['downloading', 'downloading', 'busy | dl | Downloading | 8.1 of 22 GB · 4 min left | Cancel [neg]'],
  ['stopping', 'stopping', 'busy | sleeping | Stopping | Freeing the GPU | '],
  ['failed for want of memory: the fast pick is offered', 'failed', 'failed | failed | Ran out of room | The model needs more memory than this GPU has free | Try Fast [go], Back'],
  ['failed on a locked model: the token is offered', 'failed-locked', 'failed | failed | Locked model | Accept its terms on Hugging Face, then add a token | Add token [go], Back'],
  ['stopped answering', 'no-reply', 'failed | noreply | No reply | It stopped answering 2 min ago | Restart [go], Stop [neg]'],
  ['Docker is missing', 'needs-docker', ' | needsdocker | Needs Docker | One free install | Install Docker [go]'],
  ['Docker is off', 'docker-off', ' | dockeroff | Docker is off | Turn it on to start models | Turn on [go]'],
  ['no GPU', 'no-gpu', ' | nogpu | No GPU here | This computer can’t run models | Add machine [go]'],
  ['a card with no tested model', 'nothing-fits', ' | nothing | Nothing fits | No tested models for NVIDIA GeForce RTX 4090 | Add machine [go]'],
  ['no model list', 'no-catalog', ' | nocatalog | No models yet | Can’t reach the model list | Try again [go]'],
  ['the app is updating itself', 'app-updating', ' | app-updating | Updating | Local AI 0.9.0 | '],
  ['another machine, shown here', 'remote-home', ' | off | Meridian 27B | Starts in about 2 min | Run [go]'],
  ['another machine that is offline', 'unreachable', ' | unreachable | Can’t reach it | attic · Offline | This computer [go]'],
  ['a screen whose model stopped closes', 'chooser', 'ready | chooser | Open with |  | '],
].forEach(([name, which, want]) => check(name, saidOf(which), want));
check('a screen about a running model closes when the model is gone', view(F.base(), { nav: 'chooser' }).id, 'off');
check('a screen this panel does not know closes', view(F.base(), { nav: 'no-such-screen' }).id, 'off');
check('the picks: each once, with the chosen one marked', view(F.base(), {}).items.filter((x) => x.t === 'pick').map((x) => `${x.name} ${x.tier}${x.on ? ' *' : ''}`), ['Swift 12B Fast', 'Meridian 27B Balanced *', 'Atlas 70B Smart']);
check('Home shows its blocks in your order', view(F.edit((s) => { s.home = { order: ['usage', 'hands', 'models', 'stats', 'gpus'], on: ['usage', 'hands'] }; }), {}).items.map((x) => x.t), ['usage', 'art', 'word', 'line']);
check('the GPUs are shown while they are why nothing can start', saidOf('home-no-room') && view(scene('home-no-room').snap, {}).items.some((x) => x.t === 'gpus'), true);
check('the top bar: the machine on Home, Close on a screen, bare with no app', [view(F.base(), {}).top.kind, view(F.base(), { nav: 'usage' }).top.kind, view(null, {}).top.kind], ['home', 'close', 'bare']);
check('an update of the app is said in the top bar', view(scene('home-update').snap, {}).top.pill, 'Update');
check('the picture: dark when off, lit when running, part way while starting', ['home-off', 'running', 'starting'].map((n) => view(scene(n).snap, scene(n).ui).art.lit), [0, 1, 0.55]);
check('the background: an older setting means the fresco in that tone', [M.bgOf({ background: 'gray' }), M.bgOf({ background: 'own' }), M.bgOf({ background: 'own', picture: 5 })].map((b) => `${b.choice} ${b.tone} ${b.own}`), ['fresco gray null', 'clouds color null', 'own color legacy']);
check('before the app answers, the picture is the one its settings file names', (() => {
  const saved = M.savedBg({ key: 'k', background: 'own', tone: 'gray', picture: { id: 'aaaaaaaaaaaa', at: 7, type: 'image/jpeg' } });
  const b = M.build(null, Object.assign(M.fresh(), { saved }), 0).bg, old = M.build(null, Object.assign(M.fresh(), { saved: M.savedBg({ background: 'own', picture: { at: 5, type: 'image/png' } }) }), 0).bg;
  return [`${b.choice} ${b.tone} ${b.own} ${b.at}`, `${old.choice} ${old.own} ${old.at}`, M.savedBg({ key: 'k' }), M.build(null, M.fresh(), 0).bg.choice];
})(), ['own gray aaaaaaaaaaaa 7', 'own legacy 5', null, 'clouds']);
check('a model that writes no text has no tokens a second, and no agent beside it', ['running', 'running-image'].map((n) => { const v = view(scene(n).snap, {}); return v.items.concat(v.foot).map((x) => x.t).filter((t) => t === 'stats' || t === 'two').join(' '); }), ['stats two', '']);
check('…nor a list of agents to open on it', [view(scene('running-image').snap, { nav: 'chooser' }).id, view(scene('running-image').snap, { opened: 18801 }).id], ['awake', 'awake']);
check('Enter presses what the running model is for', ['running', 'running-image', 'running-image-alone'].map((n) => view(scene(n).snap, {}).enter), ['open', 'app|images', '']);
const extRows = (snap) => view(snap, { nav: 'settings' }).items.filter((x) => x.t === 'row' && /^app\|/.test(x.action)).map((x) => `${x.name} | ${x.sub} | ${x.action}`);
check('an added extension is a row in Settings: what it made today, and its page in the app', [extRows(F.withImages()), extRows(F.withImages({ working: 2 }))], [['Images | 3 today | app|images'], ['Images | 3 today · Working… | app|images']]);
check('…and only one that is added and has a page for the panel', [extRows(F.withImages({ added: false })), extRows(F.withImages({ panel: null })), extRows(F.base())], [[], [], []]);
check('an app from before extensions is drawn as it was', [said(F.withRun(), {}), view(F.base(), { nav: 'settings' }).items.length], ['ready | awake | Meridian 27B | Running | Open Pi [go], Stop [neg]', 7]);
check('numbers are written short', [0, 999, 1000, 9950, 316000, 1200000, 12000000, 2.4e9].map(M.fmt).join(' '), '0 999 1.0K 9.9K 316K 1.2M 12M 2.4B');
check('versions compare by their numbers', [M.newer('1.10.0', '1.9.0'), M.newer('1.9.0', '1.10.0'), M.newer('2.0', '2.0')], [true, false, false]);

// ---------------------------------------------------------------- every screen can be drawn

const KNOWN = 'art word line head label note text bar pick quiet stats usage gpus row hrow kv caps box field select seg tabs copy hero umeta growth umodel cal legend src link cardsrc md bullets vfoot btn two pair sp'.split(' ');
const bad = [];
for (const s of F.scenes) {
  let v;
  try { v = view(s.snap, s.ui); } catch (e) { bad.push(`${s.name}: ${e.message}`); continue; }
  for (const it of v.items.concat(v.foot)) {
    if (!KNOWN.includes(it.t)) bad.push(`${s.name}: a row Body.qml does not draw, "${it.t}"`);
    if (typeof it.gap !== 'number') bad.push(`${s.name}: a row with no room above it set`);
  }
  if (/undefined|NaN|\[object/.test(JSON.stringify(v))) bad.push(`${s.name}: something unsaid in it`);
  if (!v.items.length) bad.push(`${s.name}: empty`);
}
check(`all ${F.scenes.length} screens are built from rows the panel draws`, bad, []);
check('every screen in the app’s Settings is here', ['settings', 'advanced', 'home-edit', 'background', 'agent', 'machines', 'addmachine', 'usage', 'usage-reporting', 'adv-models', 'model-page', 'approve', 'endpoints', 'logs', 'registry', 'hf-token', 'app-update', 'chooser', 'runthis']
  .filter((id) => !F.scenes.some((s) => s.ui.nav === id)), []);

// ---------------------------------------------------------------- what is never shown

const card = M.cardText(F.CARD.md);
check('a model’s card keeps its words and loses its markup, pictures, tables and links', card, '**Meridian 27B**\n\nA general model for **coding and long documents**, with vision.\n\n**Use**\n\n- 256K context\n- Tool calls and thinking\n\nSee the paper.');
check('a card can’t smuggle a picture in by reference', /!\[|<|>|https?:/.test(M.cardText('![a][b]\n\n[b]: https://example.com/x.png\n<script>x</script> <img src=x onerror=y>')), false);
const ends = JSON.stringify(view(scene('endpoints').snap, scene('endpoints').ui));
check('the key is not in what is drawn: only its last four letters', [ends.includes('••••••x7Qd'), /"action":"copykey"/.test(ends)], [true, true]);
check('usage reporting says what a report holds, and is off until switched on', (() => { const v = view(scene('usage-reporting').snap, scene('usage-reporting').ui); const sw = v.items.find((x) => x.t === 'hrow'); return [sw.on, sw.sub, v.items.some((x) => x.t === 'box' && /"schema": 1/.test(x.text))]; })(), [false, 'Off · nothing is sent', true]);
check('a copy of the app older than usage reporting is told so', saidOf('usage-reporting-old').split(' | ')[4], 'Look for an update');

// ---------------------------------------------------------------- what a button does

// An app that writes down what it is asked. `answers` maps "METHOD path" to an answer, an Error-like, or a function.
function world(snap, ui, answers = {}) {
  const w = { snap, ui: Object.assign(M.fresh(), ui), asked: [], ran: [], copied: [], closed: 0, refreshed: 0, slept: 0 };
  w.env = {
    snap: () => w.snap, ui: () => w.ui, set: (patch) => { w.ui = Object.assign({}, w.ui, patch); },
    send: (method, path, body) => {
      w.asked.push([method, path, body === undefined || body === null ? null : body]);
      let a = answers[`${method} ${path}`];
      if (typeof a === 'function') a = a(w, body);
      return a && a.status ? Promise.reject(a) : Promise.resolve(a || {});
    },
    sleep: () => { w.slept++; return Promise.resolve(); }, refresh: () => { w.refreshed++; if (answers.onRefresh) answers.onRefresh(w); return Promise.resolve(); },
    exec: (argv) => w.ran.push(argv), copy: (text) => w.copied.push(text), copyKey: () => w.copied.push('<the key>'), close: () => { w.closed++; }, port: () => 18700,
  };
  w.press = async (action) => { await M.perform(w.env, action); await new Promise((r) => setImmediate(r)); return w; };
  return w;
}

(async () => {
  let w = await world(F.base(), {}).press('start');
  check('Run starts the chosen model', w.asked, [['POST', 'runs', { recipe: F.BALANCED.id }]]);
  check('…and the panel is no longer busy, and has asked for the news', [w.ui.busy, w.refreshed > 0], [false, true]);

  w = await world(F.base(), {}).press(`start|${F.FAST.id}`);
  check('a script can start a model by name', [w.asked[0][2].recipe, w.ui.sel], [F.FAST.id, F.FAST.id]);

  let tries = 0;
  w = await world(F.base(), {}, { 'POST runs': () => (++tries < 3 ? { status: 409, message: 'No free GPU yet' } : {}) }).press('start');
  check('a GPU that is still being freed is waited for', [w.asked.length, w.slept, w.ui.note], [3, 2, '']);

  w = await world(F.base(), {}, { 'POST runs': { status: 500, message: 'Docker said no' } }).press('start');
  check('what the app refuses is said in the panel', [w.ui.note, w.ui.busy], ['Docker said no', false]);

  w = await world(F.base(), { nav: 'adv-models' }).press(`start|${F.HOSTED.id}`);
  check('a model that runs as a program is shown before it is started', [w.ui.nav, w.ui.asking, w.asked.map((a) => a.slice(0, 2).join(' '))], ['approve', F.HOSTED.id, [`GET recipe?id=${encodeURIComponent(F.HOSTED.id)}`]]);
  w = await world(F.base(), { nav: 'approve', asking: F.HOSTED.id, look: F.LOOK }).press('approve');
  check('…and allowed, it starts with the fingerprint of what was shown', [w.asked[0], w.ui.nav], [['POST', 'runs', { recipe: F.HOSTED.id, approve: 'a1b2c3d' }], null]);

  w = await world(F.withRun(), {}).press('stop');
  check('Stop stops the run', w.asked, [['DELETE', 'runs/18801', null]]);
  w = await world(F.withRun({ external: true }), {}).press('stop');
  check('a model started outside Local AI is left alone', w.asked, []);
  w = await world(F.withRun({ external: true, byStudio: true }), {}).press('stop');
  check('…unless Local Studio started it', w.asked, [['DELETE', 'runs/18801', null]]);
  w = await world(F.withRun({ phase: 'failed' }), {}).press('retry');
  check('Try again stops what failed and starts it again', w.asked.map((a) => a.slice(0, 2).join(' ')), ['DELETE runs/18801', 'POST runs']);
  w = await world(F.withRun({ phase: 'failed' }), {}).press('tryfast');
  check('Try Fast starts the fast pick instead', [w.asked[1][2].recipe, w.ui.sel], [F.FAST.id, F.FAST.id]);
  w = await world(F.withRun(), { nav: 'model-page', modelOpen: F.FAST.id }).press(`switch|${F.FAST.id}`);
  check('Switch stops the running model and starts the other', [w.asked.map((a) => a.slice(0, 2).join(' ')), w.ui.nav], [['DELETE runs/18801', 'POST runs'], null]);

  w = await world(F.withRun(), {}, { 'POST open': { opened: true } }).press('open');
  check('Open opens the default agent on the run, here, and closes the panel', [w.asked, w.ui.opened, w.closed], [[['POST', 'open', { agent: 'pi', device: 'self', port: 18801, folder: '/home/you/code' }]], 18801, 1]);
  w = await world(F.withRun(), {}, { 'POST open': { opened: true } }).press('open|18801');
  check('a script written for the last version still opens the agent', w.asked[0][2].agent, 'pi');
  w = await world(F.withRun(), { nav: 'chooser' }, { 'POST open': { opened: true } }).press('open|codex');
  check('choosing another agent makes it the default first', w.asked.map((a) => [a[1], a[2].agent]), [['settings', 'codex'], ['open', 'codex']]);
  w = await world(F.withRun(), {}, { 'POST open': { opened: false, command: 'pi --model x' } }).press('open');
  check('with no terminal to open, the command is shown instead', [w.ui.nav, w.ui.command, w.closed], ['runthis', 'pi --model x', 0]);
  w = await world(F.remote(), { dev: 0 }).press('start');
  check('on another machine, a request goes through this computer to it', w.asked[0].slice(0, 2), ['POST', 'devices/0/runs']);

  w = await world(F.base(), {}).press(`pick|${F.FAST.id}`);
  check('picking a model asks the app nothing', [w.ui.sel, w.asked, w.refreshed], [F.FAST.id, [], 0]);
  w = await world(F.base(), {}).press(`expand|${F.FAST.id}`);
  check('the plus opens a pick, and closes it again', [w.ui.expanded, (await w.press(`expand|${F.FAST.id}`)).ui.expanded], [F.FAST.id, null]);

  w = await world(F.base(), {}).press('go|settings');
  await w.press('go|machines'); await w.press('go|addmachine');
  check('screens open on top of each other', [w.ui.nav, w.ui.trail], ['addmachine', [null, 'settings', 'machines']]);
  await w.press('back');
  check('Close goes back one', [w.ui.nav, w.ui.trail], ['machines', [null, 'settings']]);
  await w.press('home');
  check('…and from Settings, all the way Home', [w.ui.nav, w.ui.trail], [null, []]);
  w = await world(F.base(), {}, { 'GET usage': F.USAGE }).press('go|usage');
  check('Usage asks for its numbers when it opens', [w.asked[0].slice(0, 2), !!w.ui.usage], [['GET', 'usage'], true]);
  w = await world(F.withRun(), {}, { 'GET endpoints': { runs: [], sources: [], key: 'secret-key-x7Qd' } }).press('go|endpoints');
  check('the key is kept out of what the panel remembers', [JSON.stringify(w.ui).includes('secret-key'), w.ui.ends.keyEnd], [false, 'x7Qd']);
  await w.press('copykey');
  check('…and copied only when asked', w.copied, ['<the key>']);

  w = await world(F.base(), { nav: 'home-edit' }).press('toggle|gpus');
  check('a block of Home is switched on', w.asked, [['POST', 'settings', { home: { order: ['hands', 'models', 'stats', 'usage', 'gpus'], on: ['hands', 'models', 'stats', 'usage', 'gpus'] } }]]);
  w = await world(F.base(), { nav: 'home-edit' }).press('move|usage|-1');
  check('…and moved up', w.asked[0][2].home.order, ['hands', 'models', 'usage', 'stats', 'gpus']);
  w = await world(F.base(), { nav: 'usage-reporting' }).press('usagereport');
  check('usage reporting is switched on from the panel', w.asked, [['POST', 'settings', { usageReporting: true }]]);
  w = await world(F.edit((s) => { s.reporting.configured = true; }), { nav: 'usage-reporting' }).press('usagereport');
  check('…and off again', w.asked[0][2], { usageReporting: false });
  w = await world(F.base(), { nav: 'background' }).press('bg|fresco');
  check('the picture is chosen', w.asked, [['POST', 'settings', { background: 'fresco' }]]);
  w = await world(F.base(), { nav: 'background' }).press('tone');
  check('…and its tone', w.asked[0][2], { tone: 'gray' });
  w = await world(F.base(), { nav: 'agent' }).press('default|codex');
  check('an agent is made the default', w.asked, [['POST', 'settings', { agent: 'codex' }]]);
  w = await world(F.base(), { nav: 'agent' }).press('updateall');
  check('Update all updates each agent that has a newer version', w.asked, [['POST', 'agents', { id: 'codex' }]]);
  w = await world(F.remote(), { nav: 'agent', runOn: 0 }).press('agent|opencode');
  check('an agent is installed on the machine agents run on', w.asked[0].slice(0, 2), ['POST', 'devices/0/agents']);
  w = await world(F.base(), { nav: 'agent' }).press('type|folder|/srv/code');
  await w.press('savefolder');
  check('the folder is saved as typed', [w.asked, w.ui.form.folder], [[['POST', 'settings', { folder: '/srv/code' }]], undefined]);
  w = await world(F.base(), { nav: 'hf-token', trail: ['advanced'] }).press('type|token|hf_abc|def');
  await w.press('savetoken');
  check('a token is saved, and forgotten by the panel', [w.asked, w.ui.form.token, w.ui.nav], [[['POST', 'settings', { hfToken: 'hf_abc|def' }]], undefined, 'advanced']);

  w = await world(F.base(), { nav: 'addmachine', form: { host: '100.64.0.22' } }, { onRefresh: (x) => { if (x.asked.length) x.snap = Object.assign({}, x.snap, { devices: [{ i: 0, name: 'rack-b', url: 'http://100.64.0.22:18700', online: true, state: F.base() }] }); } }).press('connect');
  check('a machine is added by its address', [w.asked, w.ui.nav, w.ui.link.url], [[['POST', 'devices', { url: 'http://100.64.0.22:18700', key: '' }]], 'm-linked', 'http://100.64.0.22:18700']);
  await w.press('uselinked');
  check('…and can be used at once', [w.ui.dev, w.ui.nav], [0, null]);
  w = await world(F.base(), { nav: 'addmachine', form: { host: 'rack-b' } }, { 'POST devices': { status: 502, message: 'It did not answer' } }).press('connect');
  check('a machine that can’t be reached says why', [w.ui.nav, w.ui.link.error], ['m-fail', 'It did not answer']);
  w = await world(F.base(), { nav: 'addmachine', form: { host: 'rack-b' } }, { 'POST devices': { status: 401, message: 'It needs its key' } }).press('connect');
  check('one that needs its key goes back to the form', [w.ui.nav, w.ui.note], ['addmachine', 'It needs its key']);
  w = await world(F.base(), { nav: 'addmachine' }).press('connect');
  check('an empty address is asked for', [w.asked, w.ui.note], [[], 'Type the machine’s address']);
  w = await world(F.base(), { nav: 'machines' }, { 'POST tailscale/install': { status: 500, message: 'SSH was refused' } }).press('peer|100.64.0.40|0|linux|mini');
  check('a machine without Local AI gets it installed, or the command to do it', [w.asked[0], w.ui.nav, w.ui.link.manual], [['POST', 'tailscale/install', { ip: '100.64.0.40' }], 'm-install', true]);

  w = await world(F.base(), {}).press('full');
  check('the app’s own window is one press away', [w.ran, w.closed], [[['omarchy-launch-or-focus', 'Local AI', "gtk-launch 'Local AI'"]], 1]);
  w = await world(F.withImages(), { nav: 'settings' }).press('app|images');
  check('…and on a page of it, named in its address, with no key in it', [w.ran, w.closed, w.asked], [[['omarchy-launch-or-focus', 'Local AI', '--', 'omarchy-launch-webapp', 'http://127.0.0.1:18700/#go=images']], 1, []]);
  w = await world(F.withImages(), {}).press('app|x&key=1 --flag');
  check('…a page that is not a page’s name opens the window as it is', w.ran, [['omarchy-launch-or-focus', 'Local AI', "gtk-launch 'Local AI'"]]);
  w = await world(F.imageRun(F.withImages()), {}, { 'POST open': { opened: true } }).press('open');
  check('no agent is opened on a model that writes no text', [w.asked, w.ran], [[], []]);
  w = await world(F.imageRun(F.withImages()), {}).press('stop');
  check('…and it is stopped like any other', w.asked, [['DELETE', 'runs/18801', null]]);
  w = await world(F.base(), {}).press('url|https://huggingface.co/settings/tokens');
  check('a link opens in the browser', w.ran, [['omarchy-launch-browser', 'https://huggingface.co/settings/tokens']]);
  w = await world(F.base(), {}).press('url|file:///etc/passwd');
  check('…only when it is a web address', w.ran, []);
  w = await world(null, { reach: 'down', service: true }).press('again');
  check('a stopped app is asked again, and nothing is run on this machine for it', [w.refreshed > 0, w.ran, w.asked], [true, [], []]);
  w = await world(null, { reach: 'down' }).press('start');
  check('nothing is asked of an app that is not there', w.asked, []);
  w = await world(F.base(), { busy: true }).press('start');
  check('a second press while the first is under way does nothing', w.asked, []);
  w = await world(F.base(), {}).press('copy|cd ~/code && pi --model "Swift 12B"');
  check('a command is copied whole', w.copied, ['cd ~/code && pi --model "Swift 12B"']);
  w = await world(F.base(), {}).press('no-such-button');
  check('a button this panel does not have does nothing', [w.asked, w.ran, w.ui.note], [[], [], '']);

  // What the plugin may reach on this machine, read from its own source: Omarchy's launchers and the clipboard,
  // one address (the app on this machine), and the download page. Nothing is installed, started or run as root.
  const fs = require('fs'), path = require('path'), src = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  const code = ['Model.js', 'Panel.qml', 'Body.qml'].map(src).join('\n');
  check('the only programs a button runs are Omarchy’s launchers', [...new Set([...src('Model.js').matchAll(/env\.exec\(\[([^\]]*)\]/g)].flatMap((m) => [...m[1].matchAll(/'(omarchy-[a-z-]+|gtk-launch)\b/g)].map((x) => x[1])))].sort(), ['omarchy-launch-browser', 'omarchy-launch-or-focus', 'omarchy-launch-webapp']);
  check('…and the only one the bar part runs is the clipboard', [...src('Panel.qml').matchAll(/command:\s*\[([^\]]*)\]/g)].map((m) => m[1]), ['"wl-copy"']);
  // Every address written in the plugin: the app on this machine is the only one it asks. The rest are pages a
  // press opens in your browser, and the example in the field where another machine's address is typed.
  check('the only address the plugin asks is the app on this machine', [...new Set([...code.matchAll(/https?:\/\/[^\s"'`)|]+/g)].map((m) => m[0]))].sort(),
    ['http://100.64.0.10:18700', 'http://127.0.0.1:', 'https://docs.docker.com/engine/install/', 'https://huggingface.co/', 'https://huggingface.co/settings/tokens', 'https://local.sybilsolutions.ai/download/', 'https://usage.sybilsolutions.ai/']);
  check('…and it is asked in one place', [...code.matchAll(/new XMLHttpRequest\(\)/g)].length, 1);
  check('nothing in the plugin installs, starts a service or asks for root', /\b(sudo|pkexec|systemctl|systemd-run|pacman|yay|curl|wget)\b/.exec(code + src('README.md') + src('manifest.json')), null);

  console.log(failed ? `\n${failed} failed` : '\nall passed');
  process.exit(failed ? 1 : 0);
})();
