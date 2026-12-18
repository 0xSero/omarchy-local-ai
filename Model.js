// Local AI's Omarchy panel, as data. The app's snapshot (GET /api/state) and what the panel knows (ui) go in; one
// screen comes out, as a list of typed rows Body.qml draws. Plain functions with no side effects, so every screen
// can be drawn, and tested, without the app (node test/model-test.js).
//
// It follows the app's own page, file for file: web/state.js (which screen), web/screens.js and web/components/
// (what is on it) and web/actions.js (what a button does). The same model is shown, with the same words.
//
// build(snap, ui, now) returns
//   { mark, id, top, art, bg, items, foot, note, enter, word, line }
//   mark    what the bar's mark says: "" idle, "ready", "busy", "failed"
//   id      the screen
//   top     the bar across the top: { kind: "home", machine, remote, pill } | { kind: "close", to } | { kind: "bare" }
//   art     the picture behind the top, when the screen has one: { pose, p, lit }
//   bg      which picture: { choice, tone, own }
//   items   what scrolls: [{ t, gap, ... }]; `t` names the row, `gap` is the room above it
//   foot    what stays at the bottom: the buttons
//   enter   the action Enter runs
// perform(env, action) runs a button: it changes ui and asks the app, through the few things `env` can do.
// An action is a word and its arguments joined by "|".

var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
var MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
var WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
var DAY = 864e5;

// ---------------------------------------------------------------- how numbers, sizes and times are written

function fmt(n) {
  n = n || 0;
  return n >= 1e9 ? (n / 1e9).toFixed(1) + 'B' : n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + 'M' : n >= 1e4 ? Math.round(n / 1e3) + 'K' : n >= 1000 ? (n / 1e3).toFixed(1) + 'K' : String(Math.round(n));
}
function count(n) { return String(Math.round(n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
function ctxOf(n) { return n >= 1048576 ? Math.round(n / 1048576) + 'M' : n ? Math.round(n / 1024) + 'K' : '—'; }
function gb(mib) { return Math.round(mib / 1024); }
function mins(seconds) { return Math.max(1, Math.round(seconds / 60)); }
function ago(when, now) {
  var m = Math.round((now - new Date(when).getTime()) / 60000);
  return !(m >= 1) ? 'Now' : m < 60 ? m + ' min ago' : m < 2880 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' days ago';
}
function dayOf(iso) { return new Date(iso + 'T00:00:00Z'); }
function isoDay(t) { return new Date(t).toISOString().slice(0, 10); }
function shortDay(d) { return MONTHS[d.getUTCMonth()] + ' ' + d.getUTCDate(); }
function monthOf(iso) { var d = dayOf(iso); return MONTHS[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); }
function parse(text) { try { return JSON.parse(text); } catch (e) { return null; } }
// Whether version a is newer than b: numbers in them compare as numbers ("1.10" is newer than "1.9").
function newer(a, b) {
  var x = String(a).split(/(\d+)/), y = String(b).split(/(\d+)/);
  for (var i = 0; i < Math.max(x.length, y.length); i++) {
    var p = x[i] || '', q = y[i] || '';
    if (p === q) continue;
    if (/^\d+$/.test(p) && /^\d+$/.test(q)) return +p > +q;
    return p > q;
  }
  return false;
}
function hostOf(url) { return String(url || '').replace(/^https?:\/\//, '').replace(/[:/].*$/, ''); }

// ---------------------------------------------------------------- what the panel remembers

function fresh() {
  return {
    dev: -1,            // which machine is shown: -1 is this one, else an index into snap.devices
    runOn: -1,          // which machine agents open on
    nav: null,          // the screen opened on top of Home, or null
    trail: [],          // where Close goes back to
    sel: null,          // the recipe picked on Home
    expanded: null, modelOpen: null, opened: 0, runOnName: null,
    reach: '',          // why the app can't be asked: "" (it can), "key", "down"
    service: false,     // whether the app is installed here as a user service that can be started
    note: '', busy: false, command: '', logText: '',
    period: 'days', span: 'all', usage: null, ends: null, peers: null, install: null, link: null,
    asking: null, look: null, form: {}, cards: {}, moves: 0,
    saved: null,        // the picture the app's settings file names, for before the app has answered
  };
}
function withDefaults(ui) { return Object.assign(fresh(), ui || {}); }

// ---------------------------------------------------------------- questions every screen asks of the snapshot

function has(list, v) { return (list || []).indexOf(v) >= 0; }
function find(list, test) { var hit = (list || []).filter(test); return hit.length ? hit[0] : null; }
function flat(lists) { return [].concat.apply([], lists); }

function D(s, ui) { return ui.dev === -1 ? s : (s.devices && s.devices[ui.dev] ? s.devices[ui.dev].state : null); }
function here(s, ui) { return ui.dev === -1 || !s.devices[ui.dev] ? s.name : s.devices[ui.dev].name; }
function newestFirst(a, b) { return (b.released || '') < (a.released || '') ? -1 : (b.released || '') > (a.released || '') ? 1 : 0; }
function all(d) { return flat((d.groups || []).map(function(g) { return g.recipes || []; })).sort(newestFirst); }
// What the registry holds for this machine's cards that the app will not start. Each says why (`why`).
function others(d) { return flat((d.groups || []).map(function(g) { return g.blocked || []; })).sort(newestFirst); }
// The registry's recipes for the machine, by setup, largest first: what it can start, then what it can't.
function sections(d) {
  var out = [];
  (d.groups || []).forEach(function(g) {
    var rows = function(pick) { return (g.recipes || []).filter(pick).sort(newestFirst).concat((g.blocked || []).filter(pick).sort(newestFirst)); };
    if (!g.setups) { out.push({ label: g.name, rows: rows(function() { return true; }) }); return; }
    g.setups.forEach(function(su) { out.push({ label: su.label, rows: rows(function(r) { return r.cards === su.cards && (r.machines || 1) === su.machines; }) }); });
  });
  return out.filter(function(x) { return x.rows.length; });
}
function model(d, id) { return find(all(d), function(r) { return r.id === id; }) || find(others(d), function(r) { return r.id === id; }); }
function group(d) { return (d.groups || []).slice().sort(function(a, b) { return b.recipes.length - a.recipes.length; })[0] || null; }
var TIERS = [['fastest', 'Fast'], ['balanced', 'Balanced'], ['smartest', 'Smart']];
function picks(d) {
  var g = group(d), seen = {}, out = [];
  if (!g || !g.tiers) return out;
  TIERS.forEach(function(t) {
    var r = g.tiers[t[0]];
    if (r && !seen[r.id]) { seen[r.id] = true; out.push(Object.assign({}, r, { tier: t[1] })); }
  });
  return out;
}
// The one model Home is about: one you started, else one found running on the machine, else one that failed.
function run(d) {
  var runs = d.runs || [];
  return find(runs, function(r) { return !r.external && r.phase !== 'failed'; }) || find(runs, function(r) { return r.external; }) || runs[0] || null;
}
// Whether a run's model writes text. One that makes something else (an image model) belongs to an extension. A copy
// of the app from before extensions names no kind: every model it runs writes text.
function isText(r) { return ((r && r.kind) || 'text') === 'text'; }
// What the app does beyond text models, as far as this machine has added it. An older app has none.
function added(d) { return ((d && d.extensions) || []).filter(function(x) { return x && x.added; }); }
function extFor(d, kind) { return find(added(d), function(x) { return has(x.kinds, kind); }); }
// What is running, else what you picked, else the last-started or recommended pick if it is one of the three, else Balanced.
function chosen(d, ui) {
  var list = all(d), three = picks(d), r = run(d), g = group(d), id = r && r.recipe ? r.recipe : null;
  var listed = function(x) { return list.some(function(y) { return y.id === x; }); };
  var tiered = function(x) { return three.some(function(y) { return y.id === x; }); };
  if (!id && ui.sel && listed(ui.sel)) id = ui.sel;
  if (!id) id = [d.last, g && g.recommended].filter(tiered)[0];
  if (!id) id = (find(three, function(x) { return x.tier === 'Balanced'; }) || three[0] || list[0] || {}).id;
  return find(list, function(x) { return x.id === id; });
}
// Whether the machine has the free GPUs the chosen model needs.
function hasRoom(d, c) {
  var g = c && find(d.groups, function(x) { return x.recipes.some(function(r) { return r.id === c.id; }); });
  return !!g && g.gpus.filter(function(i) { return has(d.free, i); }).length >= (c.cards || 1);
}
function homeCfg(s) { return s.home || { order: ['hands', 'models', 'stats', 'usage', 'gpus'], on: ['hands', 'models', 'stats'] }; }
// The blocks Home shows, in order. The GPUs join them while they are the reason nothing can start.
function homeBlocks(s, d, ui) {
  var cfg = homeCfg(s), list = cfg.order.filter(function(k) { return has(cfg.on, k); }), c = chosen(d, ui);
  return !has(list, 'gpus') && !run(d) && c && !hasRoom(d, c) ? list.concat(['gpus']) : list;
}
// Where an agent runs: this computer by default, or any connected machine that is online.
function runHosts(s) {
  return [{ i: -1, name: s.name, local: true, state: s }].concat((s.devices || []).filter(function(d) { return d.online && d.state; }).map(function(d) { return { i: d.i, name: d.name, local: false, state: d.state }; }));
}
function runHost(s, ui) {
  var d = ui.runOn !== -1 && s.devices && s.devices[ui.runOn];
  return d && d.online && d.state ? { i: d.i, name: d.name, local: false, state: d.state } : { i: -1, name: s.name || '', local: true, state: s };
}
function agentName(s, ui) { var h = runHost(s, ui).state, a = find(h.agents, function(x) { return x.id === h.agent && x.installed; }); return a ? a.name : ''; }
function outdated(host) { return (host.agents || []).filter(function(a) { return a.installed && a.version && a.latest && newer(a.latest, a.version) && !(a.job && a.job.phase === 'running'); }); }
function scoped(ui, path) { return ui.dev === -1 ? path : 'devices/' + ui.dev + '/' + path; }
function agentScoped(s, ui, path) { var h = runHost(s, ui); return h.local ? path : 'devices/' + h.i + '/' + path; }
function cardKey(ui, id) { return ui.dev + ' ' + id; }
// The picture and its tone are two settings; older versions saved one value meaning the fresco in that tone.
function bgOf(s) {
  var saved = (s && s.background) || 'clouds', legacy = { gray: ['fresco', 'gray'], color: ['fresco', 'color'] }[saved];
  var choice = legacy ? legacy[0] : saved, tone = legacy ? legacy[1] : choice === 'fresco' ? 'gray' : 'color';
  var own = s ? s.pictureId || (s.picture ? 'legacy' : null) : null;
  if (choice === 'own' && !own) choice = 'clouds';
  return { choice: choice, tone: (s && s.tone) || tone, own: choice === 'own' ? own : null, at: s ? s.picture || 0 : 0 };
}
// The same choice as the app's settings file (~/.local-ai/config.json) holds it, shaped as a snapshot holds it. The
// panel has it before the app answers and while the app is stopped, so it never draws the sky first and your picture after.
function savedBg(c) {
  if (!c || typeof c.background !== 'string') return null;
  var p = c.picture && typeof c.picture === 'object' ? c.picture : null;
  return { background: c.background, tone: typeof c.tone === 'string' ? c.tone : '', pictureId: p ? String(p.id || 'legacy') : null, picture: p ? Number(p.at) || 1 : null };
}

// Which screen the snapshot calls for. The first rule that matches wins.
function resolve(s, ui, now) {
  if (ui.reach === 'key') return 'key';
  if (!s || !s.runs) return ui.reach === 'down' ? 'notrunning' : 'boot';
  if (ui.dev !== -1 && (!s.devices[ui.dev] || !s.devices[ui.dev].online || !D(s, ui))) return 'unreachable';
  if (s.app && s.app.phase === 'installing') return 'app-updating';
  var d = D(s, ui), r = run(d);
  if (r) {
    var late = r.phase === 'starting' && r.expected && (now - r.since) / 1000 > r.expected * 1.5;
    return { weights: 'dl', ready: ui.opened === r.id && isText(r) ? 'opened' : 'awake', unresponsive: 'noreply', stopping: 'sleeping', failed: 'failed' }[r.phase] || (late ? 'slow' : 'waking');
  }
  var docker = d.docker || { ok: true };
  if (!docker.ok && (d.gpus || []).length && d.needsDocker !== false) return /not installed/.test(docker.error || '') ? 'needsdocker' : /permission denied/.test(docker.error || '') ? 'dockerdenied' : 'dockeroff';
  if (!(d.gpus || []).length) return 'nogpu';
  if (!chosen(d, ui)) return (d.catalog || {}).count ? 'nothing' : 'nocatalog';
  return 'off';
}

// ---------------------------------------------------------------- rows

function btn(label, action, kind, more) { return Object.assign({ t: 'btn', label: label, action: action || '', kind: kind || '' }, more || {}); }
function word(text) { return { t: 'word', text: text }; }
function line(text) { return { t: 'line', text: text }; }
function note(text) { return { t: 'note', text: text }; }
function head(text) { return { t: 'head', text: text }; }
function label(text, grouped) { return { t: 'label', text: text, group: !!grouped }; }
function box(text, more) { return Object.assign({ t: 'box', text: text }, more || {}); }
function kv(rows, small) { return { t: 'kv', rows: rows, small: !!small }; }
function link(text, action) { return { t: 'link', label: text, action: action }; }
function navRow(name, to) { return { t: 'row', name: name, plain: true, chevron: true, action: 'go|' + to }; }
function row(more) { return Object.assign({ t: 'row' }, more); }
function field(name, text, ui, more) { return Object.assign({ t: 'field', name: name, label: text, value: ui.form[name] || '' }, more || {}); }
function seg(kind, choices, on, action) { return { t: 'seg', kind: kind, choices: choices, on: on, action: action }; }
var SP = { t: 'sp' };

// The line under the chosen model when nothing runs: why it can't start, what starting it costs, or that it is ready.
function offLine(d, c) {
  var g = group(d);
  return !hasRoom(d, c) ? 'The GPUs are in use by another program' : !c.ready && c.check ? 'Check existing files before starting'
    : !c.ready ? (c.sizeGb ? Math.round(c.sizeGb) + ' GB' : 'Model') + ' to download'
    : g && g.untested ? 'Made for ' + g.untested + ' · untested here' : c.loadS ? 'Starts in about ' + mins(c.loadS) + ' min' : 'Ready to start';
}
function runLine(c, r, isOpen) {
  var h = runHost(c.s, c.ui);
  return isOpen ? (agentName(c.s, c.ui) || 'Agent') + ' is open' + (h.local ? '' : ' on ' + h.name) : r.byStudio ? 'Running · started by Local Studio' : r.external ? 'Running · started outside Local AI' : 'Running';
}
// "Sep 2026 · vLLM · 256K"
function meta(r) { return [r.released && monthOf(r.released), r.engine, ctxOf(r.ctx)].filter(Boolean).join(' · '); }
// What a model can do: [icon, name, the value or true].
function capsOf(r) {
  return [['vision', 'Vision', r.vision], ['think', 'Thinking', r.think], ['tools', 'Tool calls', r.tools], ['kv', 'KV cache', r.kv], ['gpu', 'GPUs', r.cards > 1 && r.cards]]
    .filter(function(x) { return x[2]; }).map(function(x) { return { icon: x[0], name: x[0] === 'gpu' ? x[2] + ' GPUs' : x[2] === true ? x[1] : x[1] + ' ' + x[2], n: x[0] === 'gpu' ? String(x[2]) : '' }; });
}
function facts(r) {
  var sp = r.speed || {};
  var rate = function(n) { return (sp.exact === false ? '≈' : '') + Math.round(n) + ' tok/s'; };
  var rows = [['Intelligence', r.smart == null ? '—' : String(Math.round(r.smart))],
    ['C1 speed', sp.c1 ? rate(sp.c1) + (sp.legacy ? ', from an older test' : '') : '—']];
  if (sp.labWaves) rows.push(['Registry lab', sp.labWaves + ' runs per level']);
  else if (sp.measured) rows.push(['Local test', sp.exact === false ? 'Estimated' : 'Engine counts']);
  [2, 4, 8].forEach(function(n) {
    if (sp['c' + n] != null) rows.push(['C' + n + ' total', rate(sp['c' + n])]);
  });
  if (sp.ttft != null) rows.push(['C1 first token', Math.round(sp.ttft * 1000) + ' ms']);
  if (sp.labWaves && r.tps != null) rows.push(['C1 acceptance', Math.round(r.tps) + ' tok/s']);
  if (sp.failedAt) rows.push(['Test stopped', 'C' + sp.failedAt + ' failed']);
  return rows.concat([['Context', ctxOf(r.ctx)], ['Engine', r.engine || '—'],
    ['KV cache', r.kv || '—'], ['Model size', r.sizeGb ? Math.round(r.sizeGb) + ' GB' : '—']]);
}
// Usage is very uneven, so shades are quantiles of the active periods rather than a straight scale.
function levels(values) {
  var on = values.filter(Boolean).sort(function(x, y) { return x - y; });
  var cuts = [0.25, 0.5, 0.75, 0.9].map(function(q) { return on[Math.floor(q * on.length)]; });
  return function(v) { return v ? 1 + cuts.filter(function(x) { return v >= x; }).length : 0; };
}
function tokensOf(x) { return Object.keys(x.models || {}).reduce(function(n, k) { return n + x.models[k]; }, 0); }

function stats(c, r) {
  var st = r.stats || {};
  return { t: 'stats', cells: [{ label: 'Decode tok/s', value: fmt(st.tps), live: true }, { label: st.ppsEst ? 'Prefill tok/s (est.)' : 'Prefill tok/s', value: fmt(st.pps) },
    { label: 'Session tokens', value: fmt(st.used) }, { label: 'Lifetime tokens', value: fmt((c.d.usage || {}).all), action: 'go|usage' }] };
}
// The Home widget: the last twelve weeks. Pressing it opens Usage.
function miniUsage(c) {
  var u = c.d.usage || { all: 0, days: [] }, known = {}, vals = [];
  (u.days || []).forEach(function(x) { known[x.d] = x.v; vals.push(x.v); });
  var level = levels(vals), cells = [];
  for (var i = 0; i < 84; i++) cells.push(level(known[isoDay(c.now - (83 - i) * DAY)] || 0));
  return { t: 'usage', total: fmt(u.all) + ' served', cells: cells, action: 'go|usage' };
}
// Memory in use on each GPU. A GPU that reports no memory of its own shows a dash.
function gpuBars(c) {
  return { t: 'gpus', rows: (c.d.gpus || []).map(function(g) {
    return { label: 'GPU ' + g.index, frac: g.total ? Math.min(1, (g.busy && g.used == null ? g.total : g.used || 0) / g.total) : 0,
      value: !g.total ? '—' : g.used == null ? gb(g.total) + ' GB' + (g.busy ? ', in use' : '') : gb(g.used) + ' of ' + gb(g.total) + ' GB' };
  }) };
}
function pickRow(c, r) {
  var open = c.ui.expanded === r.id;
  return { t: 'pick', id: r.id, name: r.name, tier: r.tier || '', on: r.id === c.chosen.id, open: open, caps: open ? capsOf(r) : [], rows: open ? facts(r) : [], edit: open && !r.host };
}
function startLabel(r) { return r.ready ? 'Run' : r.check ? 'Check and run' : 'Download'; }
function startButton(c) { return btn(startLabel(c.chosen), 'start', 'go', { disabled: !hasRoom(c.d, c.chosen) }); }
function openButtons(c) {
  var name = agentName(c.s, c.ui);
  return { t: 'two', label: name ? 'Open ' + name : 'Choose an agent', action: name ? 'open' : 'go|chooser', side: 'go|chooser', sideLabel: 'Choose an agent' };
}
// What a running model is for. A text model opens an agent. A model of another kind is never offered to one: it
// opens its extension's page, in the app's own window. Without the extension there is nothing to open it with.
function useButtons(c, r) {
  if (isText(r)) return [openButtons(c)];
  var x = extFor(c.d, r.kind);
  return x && x.home && x.home.button ? [btn(x.home.button, 'app|' + (x.home.opens || ''), 'go')] : [];
}
// A model Local Studio started is stopped by asking Local Studio; any other that Local AI did not start is left alone.
function stopButton(r) { return !r.external || r.byStudio ? [btn('Stop', 'stop', 'neg')] : []; }

// Home's blocks. The model's name and state are always there, at the Picture block's place in your order; the
// picture itself only when that block is on. Without the picks, the name of the chosen model stands in for them.
function home(c, phase) {
  var cfg = homeCfg(c.s), on = homeBlocks(c.s, c.d, c.ui), shown = picks(c.d), r = run(c.d), picture = has(cfg.on, 'hands'), out = [];
  cfg.order.forEach(function(k) {
    if (k === 'hands') {
      if (picture) out.push({ t: 'art', pose: phase === 'off' ? 'apart' : 'work', p: phase === 'off' ? 0 : 1 });
      if (phase === 'off') {
        if (!has(on, 'models') || !shown.some(function(x) { return x.id === c.chosen.id; })) out.push(word(c.chosen.name));
        out.push(line(offLine(c.d, c.chosen)));
      } else { out.push(word(r.name)); out.push(line(phase === 'opened' ? 'Running · ' + runLine(c, r, true) : runLine(c, r))); }
      return;
    }
    if (!has(on, k)) return;
    if (k === 'models' && phase === 'off') { shown.forEach(function(x) { out.push(pickRow(c, x)); }); out.push({ t: 'quiet', label: 'More models', action: 'go|adv-models' }); }
    if (k === 'stats' && phase !== 'off' && isText(r)) out.push(stats(c, r)); // tokens a second are a text model's numbers
    if (k === 'usage') out.push(miniUsage(c));
    if (k === 'gpus') out.push(gpuBars(c));
  });
  return out;
}

// Another machine that can run models, offered when this one can't.
function elsewhere(c) {
  var canRun = function(st) { return !!st && (st.groups || []).some(function(g) { return (g.recipes || []).length; }); };
  var other = c.ui.dev !== -1 && canRun(c.s) ? { i: -1, name: c.s.name } : find(c.s.devices, function(x) { return x.i !== c.ui.dev && x.online && canRun(x.state); });
  return other ? [btn('Use ' + other.name, 'use|' + other.i, 'go'), btn('Add machine', 'go|addmachine')] : [btn('Add machine', 'go|addmachine', 'go')];
}

// Screens that are one picture, one word, one line and a few buttons: { pose, p, bar, word, line, extra, btns }.
var STATE = {
  boot: function() { return { pose: 'apart', word: 'Local AI', line: 'Looking for your GPU' }; },
  // The app does not answer. Where its files are here it is stopped (it starts by itself when you log in); where
  // they are not, it was never installed, and the panel says where to get it.
  notrunning: function(c) {
    if (c.ui.service) return { pose: 'apart', plain: true, word: 'Local AI is stopped', line: 'It starts when you log in. Log out and back in, then try again', btns: [btn('Try again', 'again', 'go'), btn('Get Local AI', 'get')] };
    return { pose: 'apart', plain: true, word: 'Get the Local AI app', line: 'This panel is the app in your bar. Install the app once and your models are here', btns: [btn('Get Local AI', 'get', 'go')] };
  },
  key: function() { return { pose: 'broken', plain: true, word: 'Not signed in', line: 'Open Local AI once, then come back', btns: [btn('Open Local AI', 'full', 'go')] }; },
  unreachable: function(c) { var dev = c.s.devices[c.ui.dev] || {}; return { pose: 'broken', word: 'Can’t reach it', line: here(c.s, c.ui) + ' · ' + (dev.error || 'Offline'), btns: [btn('This computer', 'use|-1', 'go')] }; },
  'app-updating': function(c) { var v = c.s.app; return { pose: 'reach', p: 0.5, bar: true, word: 'Updating', line: 'Local AI ' + (/^\d/.test(v.latest || '') ? v.latest : ''), extra: [line('Models keep running')] }; },
  waking: function(c) { var r = run(c.d), v = r.view || {}; return { pose: 'reach', p: v.p || 0, bar: true, word: r.name, line: 'Starting · ' + (v.line || ''), btns: [btn('Cancel', 'stop', 'neg')] }; },
  slow: function(c) { var r = run(c.d), v = r.view || {}; return { pose: 'reach', p: v.p || 0, bar: true, word: 'Taking longer', line: 'Usually ' + mins(r.expected) + ' min, now ' + mins((c.now - r.since) / 1000), btns: [btn('Cancel', 'stop', 'neg')] }; },
  dl: function(c) { var r = run(c.d); return { pose: 'reach', p: r.progress || 0, bar: true, word: 'Downloading', line: r.detail || 'Getting the model', btns: [btn('Cancel', 'stop', 'neg')] }; },
  sleeping: function() { return { pose: 'reach', p: 0.2, word: 'Stopping', line: 'Freeing the GPU' }; },
  failed: function(c) {
    var r = run(c.d), f = r.view || {}, fast = picks(c.d)[0];
    var first = f.word === 'Ran out of room' && fast && fast.id !== r.recipe ? btn('Try Fast', 'tryfast', 'go') : f.word === 'Locked model' ? btn('Add token', 'go|hf-token', 'go') : btn('Try again', 'retry', 'go');
    return { pose: 'broken', word: f.word || 'Did not start', line: f.line || r.error || '', extra: [link('Engine output', 'go|logs')], btns: [first, btn('Back', 'stop')] };
  },
  // A model started outside Local AI can't be restarted from here.
  noreply: function(c) { var r = run(c.d); return { pose: 'broken', word: 'No reply', line: (r.view || {}).line || '', btns: r.external ? stopButton(r) : [btn('Restart', 'retry', 'go'), btn('Stop', 'stop', 'neg')] }; },
  needsdocker: function() { return { pose: 'apart', word: 'Needs Docker', line: 'One free install', btns: [btn('Install Docker', 'url|https://docs.docker.com/engine/install/', 'go')] }; },
  dockerdenied: function() { return { pose: 'apart', word: 'No access to Docker', line: 'Docker does not let your user in yet. The app’s window has the one command that fixes it', btns: [btn('Open Local AI', 'full', 'go')] }; },
  dockeroff: function() { return { pose: 'apart', word: 'Docker is off', line: 'Turn it on to start models', btns: [btn('Turn on', 'docker', 'go')] }; },
  nogpu: function(c) { return { pose: 'apart', word: 'No GPU here', line: 'This computer can’t run models', btns: elsewhere(c) }; },
  nothing: function(c) { return { pose: 'apart', word: 'Nothing fits', line: 'No tested models for ' + ((c.d.groups[0] || {}).name || 'this GPU'), btns: elsewhere(c) }; },
  nocatalog: function(c) { return { pose: 'apart', word: 'No models yet', line: (c.d.catalog || {}).error ? 'Can’t reach the model list' : 'Getting the model list', btns: [btn('Try again', 'refresh', 'go')] }; },
  'm-connect': function(c) { return { pose: 'reach', p: 0.5, word: 'Connecting', line: c.ui.link.name, btns: [btn('Cancel', 'go|machines', 'neg')] }; },
  'm-linked': function(c) { return { pose: 'touch', p: 1, word: 'Connected', line: c.ui.link.name, btns: [btn('Use this machine', 'uselinked', 'go'), btn('Back', 'go|machines')] }; },
  'm-fail': function(c) { return { pose: 'broken', word: 'Can’t reach it', line: c.ui.link.error || '', btns: [btn('Try again', 'go|addmachine', 'go'), btn('Back', 'go|machines')] }; },
  'm-setup': function(c) { return { pose: 'reach', p: 0.5, word: 'Setting up', line: 'Installing Local AI on ' + c.ui.link.name, extra: [line('This can take a minute')], btns: [btn('Back', 'go|machines')] }; },
  // Reached only when this computer could not install it there itself: why, and the command that does it by hand.
  'm-install': function(c) {
    var L = c.ui.link, byHand = L.manual !== false;
    return { pose: 'apart', word: 'Not set up', line: L.error || 'Run this on ' + L.name + ', then come back', extra: byHand ? [box(c.ui.install || 'Install Local AI there first', { mono: true })] : [],
      btns: (byHand && c.ui.install ? [btn('Copy', 'copy|' + c.ui.install, 'go')] : []).concat([btn('Back', 'go|machines')]) };
  },
};
var NEEDS_LINK = { 'm-connect': 1, 'm-linked': 1, 'm-fail': 1, 'm-setup': 1, 'm-install': 1 };
// How lit the picture is: fully while a model works, part way while one starts, dark otherwise.
function lit(pose, p) { return pose === 'work' || pose === 'touch' ? 1 : pose === 'reach' ? +p || 0 : 0; }

var BACKGROUNDS = [['clouds', 'Clouds', 'Sky'], ['fresco', 'The Creation of Adam', 'Michelangelo'], ['none', 'None', 'Plain dark']];
var BLOCK_NAMES = { hands: ['Picture', 'Behind the model’s name, lit while it runs'], models: ['Model picks', 'Fast, balanced and smart'], stats: ['Live stats', 'Speed and tokens, live'], usage: ['Usage', 'Tokens served, by day'], gpus: ['GPUs', 'Memory on each GPU'] };
function settingsTabs(on) { return { t: 'tabs', tabs: [['settings', 'General'], ['advanced', 'Advanced']], on: on }; }
function versionFoot(c) {
  var v = c.s.app || {};
  return { t: 'vfoot', name: 'Local AI ' + (v.version || ''), right: v.latest ? updateWord(c.s, false) : v.can ? 'Up to date' : '', accent: !!v.latest, action: 'go|app-update' };
}
// Where an update of the app has got to, in a few words: '' when there is none to show. `short` for the top bar.
function updateWord(s, short) {
  var v = s && s.app;
  if (!v || !v.latest) return '';
  if (v.phase === 'downloading') return (short ? '' : 'Downloading ') + Math.round((v.progress || 0) * 100) + '%';
  if (v.phase === 'ready') return short ? 'Restart' : 'Restart to update';
  if (v.phase === 'installing') return 'Updating…';
  if (v.phase === 'failed') return short ? 'Update' : 'Update failed';
  return short || !/^\d/.test(v.latest) ? 'Update' : 'Update to ' + v.latest;
}

// Coding agents. mode 'open': a press opens it on the running model. mode 'agent': a press makes it the default,
// and it can be installed or updated.
function agentRows(c, mode) {
  var host = runHost(c.s, c.ui).state, r = run(c.d);
  return (host.agents || []).map(function(h) {
    var job = h.job || {}, failed = job.phase === 'failed', change = 'agent|' + h.id;
    if (job.phase === 'running') return row({ name: h.name, sub: job.kind === 'update' ? 'Updating…' : 'Installing…', busy: true });
    // One that cannot be installed from here is downloaded from its own page.
    if (!h.installed && !h.canInstall) return row({ name: h.name, sub: 'Not installed', act2: h.site ? 'url|' + h.site : '', right: h.site ? 'Download' : '', accent: true });
    if (!h.installed) return row({ name: h.name, sub: failed ? 'Couldn’t install' : 'Not installed' + (h.latest ? ' · ' + h.latest : ''), right: failed ? 'Try again' : 'Install', accent: true, action: change });
    // One whose command no longer starts is installed again over itself.
    if (h.broken) return row({ name: h.name, sub: failed ? 'Couldn’t reinstall' : 'Doesn’t start', right: h.canInstall ? (failed ? 'Try again' : 'Reinstall') : h.site ? 'Download' : '', accent: true, act2: h.canInstall ? change : h.site ? 'url|' + h.site : '' });
    var isDefault = h.id === host.agent;
    if (mode === 'open') {
      var wrong = !!(r && r.apis && !has(r.apis, h.needs));
      return row({ name: h.name, plain: true, right: wrong ? 'Not for this model' : [h.version, isDefault && 'Default'].filter(Boolean).join(' · '), action: 'open|' + h.id, disabled: wrong });
    }
    var act = !h.canUpdate ? '' : failed ? 'Try again' : h.version && h.latest && newer(h.latest, h.version) ? 'Update to ' + h.latest : h.latest ? '' : 'Update';
    // "Up to date" is only said when both its version and the newest one are known.
    return row({ name: h.name, sub: (h.version || 'Installed') + (isDefault ? ' · Default' : '') + (failed ? ' · Couldn’t update' : ''), action: 'default|' + h.id,
      right: act || (!h.canUpdate ? 'Updates itself' : h.version && h.latest ? 'Up to date' : ''), accent: !!act, act2: act ? change : '' });
  });
}
// The pages extensions added. They are drawn by the app, not here: a row says what was made today, and opens the
// app's own window on that page.
function extRows(c) {
  return added(c.s).filter(function(x) { return x.panel && x.panel.opens; }).map(function(x) {
    return row({ name: x.name, plain: true, sub: count((x.made || {}).today) + ' today' + (x.working > 0 ? ' · Working…' : ''), chevron: true, action: 'app|' + x.panel.opens });
  });
}
function runOnSelect(c) {
  var hosts = runHosts(c.s), cur = runHost(c.s, c.ui);
  if (hosts.length < 2) return [];
  return [{ t: 'select', label: 'Run on', value: String(cur.i), action: 'runon', options: hosts.map(function(h) { return { id: String(h.i), name: h.local ? 'This computer (' + h.name + ')' : h.name }; }) }];
}

// The model's Hugging Face card, as Markdown with only what a narrow panel can show: headings become bold lines, and
// front matter, markup, pictures, tables and the addresses behind links are left out. What a card says must never
// become markup, a picture to fetch or a link to follow here.
function cardText(md) {
  var text = String(md || '').replace(/^---\n[\s\S]*?\n---\n/, '').replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]*>/g, '').replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/!\[/g, '[')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/^\[[^\]]*\]:.*$/gm, '').replace(/\[!\w+\]\s*/g, '').replace(/^\s*\|.*\|\s*$/gm, '').replace(/^#{1,6}[ \t]*(.+?)[ \t]*#*$/gm, '**$1**').replace(/[<>]/g, '');
  // Outside a fenced block, a line left indented by the markup that was around it is not code.
  text = text.split('```').map(function(part, i) { return i % 2 ? part : part.replace(/^[ \t]{4,}/gm, ''); }).join('```');
  return text.replace(/\n{3,}/g, '\n\n').trim().slice(0, 6000);
}
function needsOf(n) { return [n && n.ram && Math.ceil(n.ram) + ' GB of memory', n && n.disk && Math.ceil(n.disk) + ' GB of disk' + (n.nvme ? ' on an NVMe drive' : '')].filter(Boolean).join(' and '); }
function modelCard(c, r) {
  var k = c.ui.cards[cardKey(c.ui, r.id)];
  if (!k || k.error) return [label('Model card', true), note(k ? k.error : 'Loading')];
  var needs = needsOf(k.needs), out = [];
  if (needs || k.notes) { out.push(label('From the recipe', true)); if (needs) out.push(note('Needs ' + needs + ' beside the GPUs')); if (k.notes) out.push({ t: 'text', text: k.notes }); }
  if (!k.repo) return out;
  out.push(label('Model card', true));
  out.push({ t: 'cardsrc', repo: k.repo, rest: (k.license ? ' · ' + k.license : '') + (k.downloads != null ? ' · ' + fmt(k.downloads) + ' downloads' : ''), action: 'url|https://huggingface.co/' + k.repo });
  out.push({ t: 'md', text: cardText(k.md) });
  return out;
}
// The main button on a model's page: start it, pick it for Home, or swap it for the one running.
function useButton(c, r) {
  if (r.why) return btn('Can’t be started here', '', '', { disabled: true });
  var live = run(c.d);
  if (live) return live.recipe !== r.id ? btn(live.external ? 'Run' : 'Switch to this model', 'switch|' + r.id, 'go') : btn('Running', '', '', { disabled: true });
  return c.chosen && r.id === c.chosen.id ? btn(startLabel(r), 'start', 'go') : btn('Use', 'use-model|' + r.id, 'go');
}

// Usage: the chosen period as { tokens, wrote, requests, sub, points: [[label, v]], by: [[model, tokens]] }.
function usagePeriod(c) {
  var u = c.ui.usage, now = new Date(c.now), by = {}, add = function(name, v) { by[name] = (by[name] || 0) + v; }, span = c.ui.span;
  var done = function(o) { o.by = Object.keys(by).map(function(k) { return [k, by[k]]; }).sort(function(x, y) { return y[1] - x[1]; }); return o; };
  if (span === 'run') {
    var r = (u.runs || [])[0];
    if (!r) return done({ tokens: 0, wrote: 0, requests: 0, sub: 'No model is running', points: [] });
    var since = r.since || ((r.series || [])[0] || [])[0] || c.now;
    add(r.name, r.tokens);
    return done({ tokens: r.tokens, wrote: r.out, requests: r.req, sub: r.name + ' · running for ' + mins((c.now - since) / 1000) + ' min', points: (r.series || []).map(function(p) { return [Math.max(0, Math.round((p[0] - since) / 60000)) + ' min', p[1]]; }) });
  }
  if (span === 'today') {
    var tokens = 0, wrote = 0, requests = 0, points = [], hours = u.hours || {};
    for (var t = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime(); t <= c.now; t += 3600e3) {
      var hour = hours[new Date(t).toISOString().slice(0, 13)] || {};
      Object.keys(hour).forEach(function(name) { var x = hour[name]; tokens += x.in + x.out; wrote += x.out; requests += x.req; add(name, x.in + x.out); });
      var at = new Date(t);
      points.push([(at.getHours() < 10 ? '0' : '') + at.getHours() + ':00', tokens]);
    }
    return done({ tokens: tokens, wrote: wrote, requests: requests, sub: WEEKDAYS[now.getDay()] + ', ' + MONTHS[now.getMonth()] + ' ' + now.getDate(), points: points });
  }
  var list = span === 'month' ? (u.days || []).filter(function(x) { return x.d.indexOf(now.toISOString().slice(0, 7)) === 0; }) : u.days || [], sum = 0;
  var pts = list.map(function(x) { Object.keys(x.models || {}).forEach(function(k) { add(k, x.models[k]); }); sum += tokensOf(x); return [shortDay(dayOf(x.d)), sum]; });
  return done({ tokens: sum, wrote: list.reduce(function(n, x) { return n + (x.out || 0); }, 0), requests: list.reduce(function(n, x) { return n + (x.req || 0); }, 0), points: pts,
    sub: span === 'month' ? MONTHS_LONG[now.getMonth()] + ' ' + now.getFullYear() : list.length ? 'Since ' + shortDay(dayOf(list[0].d)) : 'Nothing served yet' });
}
// Days, weeks or months as a list of { label, tokens, requests, day }. A missing day is a real zero, not a gap.
function usagePeriods(c) {
  var days = c.ui.usage.days || [], known = {}, mode = c.ui.period;
  days.forEach(function(x) { known[x.d] = { tokens: tokensOf(x), requests: x.req || 0 }; });
  var last = dayOf(isoDay(c.now)).getTime(), oldest = days[0] ? dayOf(days[0].d).getTime() : last, list = [];
  for (var t = Math.min(oldest, last - 83 * DAY); t <= last; t += DAY) { var hit = known[isoDay(t)] || { tokens: 0, requests: 0 }; list.push({ d: new Date(t), tokens: hit.tokens, requests: hit.requests }); }
  if (mode === 'days') return list.map(function(x) { return { d: x.d, tokens: x.tokens, requests: x.requests, label: shortDay(x.d) }; });
  var groups = {}, order = [];
  list.forEach(function(x) {
    var k = mode === 'weeks' ? x.d.getTime() - ((x.d.getUTCDay() + 6) % 7) * DAY : Date.UTC(x.d.getUTCFullYear(), x.d.getUTCMonth(), 1);
    if (!groups[k]) { groups[k] = { d: new Date(k), tokens: 0, requests: 0 }; order.push(k); }
    groups[k].tokens += x.tokens; groups[k].requests += x.requests;
  });
  return order.map(function(k) { var g = groups[k]; g.label = mode === 'weeks' ? 'Week of ' + shortDay(g.d) : MONTHS_LONG[g.d.getUTCMonth()]; return g; });
}
function usageBody(c) {
  if (!c.ui.usage) return [note('Loading')];
  var u = usagePeriod(c), total = u.by.reduce(function(n, x) { return n + x[1]; }, 0) || 1, out = [];
  var share = function(name, v, sum, known) { return { t: 'umodel', name: name, value: known === false ? '—' : fmt(v), pct: known === false ? '' : Math.round((v / sum) * 100) + '%', frac: v / sum }; };
  out.push(seg('useg', [['run', 'This run'], ['today', 'Today'], ['month', 'Month'], ['all', 'All time']], c.ui.span, 'span'));
  out.push({ t: 'hero', value: fmt(u.tokens), sub: 'tokens served by ' + here(c.s, c.ui) + ' · ' + u.sub });
  out.push({ t: 'umeta', parts: [[fmt(u.wrote), ' generated'], [count(u.requests), ' requests']] });
  out.push(label('Growth'));
  out.push(u.points.length < 2 ? note('Not enough yet to draw') : { t: 'growth', points: u.points });
  out.push(label('By model'));
  if (u.by.length) u.by.forEach(function(x) { out.push(share(x[0], x[1], total)); }); else out.push(note('Nothing yet'));
  // Tokens ever served, machine by machine, and added up: the one place numbers from several machines are shown together.
  if ((c.s.devices || []).length) {
    var known = function(v) { return typeof v === 'number' && isFinite(v) && v >= 0 ? v : null; };
    var rows = [{ name: c.s.name + ' (this computer)', v: known((c.s.usage || {}).all) }].concat(c.s.devices.map(function(d) { return { name: d.name, v: known(d.state && d.state.usage ? d.state.usage.all : null) }; }));
    var sum = rows.reduce(function(n, x) { return n + (x.v || 0); }, 0);
    out.push(label('All machines'));
    out.push({ t: 'umeta', parts: [[fmt(sum), ' tokens, all time, added up across this computer and ' + (rows.length - 1) + ' connected machine' + (rows.length > 2 ? 's' : '')]] });
    rows.forEach(function(x) { out.push(share(x.name, x.v || 0, sum || 1, x.v !== null)); });
  }
  var list = usagePeriods(c), level = levels(list.map(function(x) { return x.tokens; })), mode = c.ui.period, seen = {}, months = [];
  if (mode === 'days') { list.forEach(function(x) { var m = x.d.getUTCMonth(); if (!seen[m]) { seen[m] = true; months.push(MONTHS[m]); } }); if (months.length >= 5) months = months.filter(function(_, i) { return i % 2 === 0; }); }
  out.push(label('Activity'));
  out.push(seg('tabs', [['days', 'Days'], ['weeks', 'Weeks'], ['months', 'Months']], mode, 'period'));
  out.push({ t: 'cal', mode: mode, lead: mode === 'days' ? (list[0].d.getUTCDay() + 6) % 7 : 0, months: months,
    cells: list.map(function(x) { return { level: level(x.tokens), label: x.label, sub: fmt(x.tokens) + ' tokens · ' + count(x.requests) + ' requests', short: MONTHS[x.d.getUTCMonth()], value: fmt(x.tokens) }; }) });
  out.push({ t: 'legend' });
  return out;
}

// ---------------------------------------------------------------- screens opened on top of Home

var CLOSE = { kind: 'close', to: 'back' }, CLOSE_HOME = { kind: 'close', to: 'home' };
var SCREENS = {
  chooser: function(c) { return { top: CLOSE, items: [head('Open with')].concat(runOnSelect(c), agentRows(c, 'open')) }; },
  runthis: function(c) { return { top: CLOSE, items: [head(c.ui.runOnName ? 'Run this on ' + c.ui.runOnName : 'Run this'), box(c.ui.command, { mono: true })], foot: [btn('Copy', 'copy|' + c.ui.command, 'go')] }; },
  settings: function(c) {
    return { top: CLOSE_HOME, items: [settingsTabs('settings'), navRow('Home screen', 'home-edit'), navRow('Background', 'background'), navRow('Agents and folder', 'agent'), navRow('Machines', 'machines'), navRow('Usage', 'usage'), navRow('Usage reporting', 'usage-reporting')].concat(extRows(c)), foot: [versionFoot(c)] };
  },
  advanced: function(c) {
    return { top: CLOSE_HOME, items: [settingsTabs('advanced'), navRow('Models', 'adv-models'), navRow('API endpoints', 'endpoints'), navRow('Registry', 'registry'), navRow('Hugging Face token', 'hf-token')], foot: [versionFoot(c)] };
  },
  'home-edit': function(c) {
    var cfg = homeCfg(c.s);
    return { top: CLOSE, items: [head('Home screen'), note('Switch on what Home shows. Use the arrows to change the order.')].concat(cfg.order.map(function(k, i) {
      return { t: 'hrow', key: k, name: BLOCK_NAMES[k][0], sub: BLOCK_NAMES[k][1], on: has(cfg.on, k), action: 'toggle|' + k, up: i > 0 ? 'move|' + k + '|-1' : '', down: i < cfg.order.length - 1 ? 'move|' + k + '|1' : '' };
    })) };
  },
  background: function(c) {
    var bg = bgOf(c.s), pics = c.s.pictures || [], active = c.s.pictureId || (c.s.picture ? 'legacy' : null), items = [head('Background')];
    BACKGROUNDS.forEach(function(b) { items.push(row({ name: b[1], sub: b[2], thumb: b[0], right: b[0] === bg.choice ? 'In use' : '', action: 'bg|' + b[0] })); });
    items.push(label('Your pictures', true));
    pics.forEach(function(p) { var on = bg.choice === 'own' && active === p.id; items.push(row({ name: p.name || 'Picture', sub: on ? 'In use' : 'Use as background', thumb: 'own', pic: p.id, at: p.at, action: 'usepic|' + p.id, right: 'Remove', act2: 'delpic|' + p.id })); });
    // A copy of the app from before it kept several pictures has the one, and does not list it.
    if (!pics.length && bg.choice === 'own' && active) items.push(row({ name: 'Your picture', sub: 'In use', thumb: 'own', pic: active }));
    items.push(row({ name: 'Add pictures', sub: 'Choose and crop them in the Local AI window', thumb: 'add', action: 'full' }));
    if (bg.choice !== 'none') items.push({ t: 'hrow', plain: true, name: 'Black and white', sub: bg.tone === 'gray' ? 'Shown in black and white' : 'Shown in colour', on: bg.tone === 'gray', action: 'tone' });
    return { top: CLOSE, items: items };
  },
  agent: function(c) {
    var host = runHost(c.s, c.ui).state, old = outdated(host), items = [head('Agents'), note('Open uses the default. Press one to make it the default.')].concat(agentRows(c, 'agent'));
    if (old.length) items.push(btn('Update all (' + old.length + ')', 'updateall'));
    items = items.concat(runOnSelect(c));
    items.push({ t: 'field', name: 'folder', label: 'Folder', value: c.ui.form.folder != null ? c.ui.form.folder : host.folder || '', save: 'savefolder' });
    if ((host.terminals || []).length > 1) items.push({ t: 'select', label: 'Terminal', value: host.terminal, action: 'terminal', options: host.terminals });
    return { top: CLOSE, items: items };
  },
  machines: function(c) {
    var gpus = function(d) { return d && (d.gpus || []).length ? d.gpus.length + '× ' + (((d.groups || [])[0] || {}).name || 'GPU').replace(/^(NVIDIA|GeForce) /, '') : 'No GPU'; };
    var items = [head('Machines'), label('Connected', true), row({ name: c.s.name, sub: gpus(c.s), right: c.ui.dev === -1 ? 'In use' : '', action: 'use|-1' })];
    (c.s.devices || []).forEach(function(d) {
      // One that can't update itself (it was installed from here) gets its update from here.
      var stale = !!(d.online && d.state && d.state.app && !d.state.app.can && c.s.app && newer(c.s.app.version, d.state.app.version));
      items.push(row({ name: d.name, sub: d.online ? gpus(d.state) : d.error || 'Offline', action: 'use|' + d.i, right: stale ? 'Update' : d.i === c.ui.dev ? 'In use' : '', accent: stale, act2: stale ? 'peerupdate|' + hostOf(d.url) + '|' + d.name : '' }));
    });
    items.push(label('On your Tailscale', true));
    var os = function(p) { return String(p.os || '').replace(/^[a-z]/, function(x) { return x.toUpperCase(); }); };
    var peers = (c.ui.peers || []).filter(function(p) { return !p.linked; });
    if (c.ui.peers === null) items.push(note('Looking')); else if (!peers.length) items.push(note('No other machines'));
    else peers.forEach(function(p) {
      items.push(p.online ? row({ name: p.name, sub: os(p), right: p.app ? 'Connect' : 'Set up', action: 'peer|' + p.ip + '|' + (p.app ? 1 : 0) + '|' + p.os + '|' + p.name })
        : row({ name: p.name, sub: os(p), right: p.seen && new Date(p.seen).getTime() > 0 ? 'Seen ' + ago(p.seen, c.now).toLowerCase() : 'Offline', quiet: true }));
    });
    return { top: CLOSE, items: items, foot: [btn('Add machine', 'go|addmachine')] };
  },
  addmachine: function(c) {
    return { top: CLOSE, items: [head('Add machine'), field('host', 'Address', c.ui, { placeholder: 'http://100.64.0.10:18700' }), field('mkey', 'Key', c.ui, { placeholder: 'Not needed on your Tailscale' })], foot: [btn('Add machine', 'connect', 'go')] };
  },
  usage: function(c) { return { top: CLOSE, items: [head('Usage')].concat(usageBody(c)) }; },
  'usage-reporting': function(c) {
    var r = c.s.reporting, items = [head('Usage reporting')];
    if (!r) return { top: CLOSE, items: items.concat([note('This copy of Local AI is older than usage reporting. Nothing is sent. Update Local AI to choose.')]), foot: [btn('Look for an update', 'go|app-update')] };
    var example = JSON.stringify({ schema: 1, report: 'fresh one-time random id', version: c.s.app.version, os: c.s.os || 'linux', running: 0, launched: false, actions: { started: 0, failed: 0, opened: 0, downloaded: 0 } }, null, 2);
    items.push(note('Off by default. When you turn it on, Local AI sends a small anonymous report to usage.sybilsolutions.ai about once a day. Nothing is sent while it is off, and activity from before you turn it on is not backfilled.'));
    items.push({ t: 'hrow', plain: true, name: 'Share usage statistics', sub: r.blocked ? 'Forced off by DO_NOT_TRACK=1' : r.enabled ? 'On · one anonymous report about once a day' : 'Off · nothing is sent', on: !!r.configured, action: 'usagereport' });
    if (r.lastAccepted) items.push(note('Last accepted ' + ago(r.lastAccepted, c.now).toLowerCase() + '.'));
    if (r.lastError) items.push(note(r.lastError));
    items.push(label('Exactly what a report contains', true));
    items.push(box(example, { mono: true }));
    items.push(note('Each report has a new, one-time random id used only to stop a network retry being counted twice. There is no installation id, so reports cannot be chained into a history for you or this machine.'));
    items.push(note('No prompts, conversations, model or agent names, token counts, hardware details, file paths, projects, machine names, Tailscale details or credentials are included. Cloudflare processes the network address to deliver a report and enforce a short-lived rate limit; the usage service stores no address or user agent. Individual report records are deleted after 35 days. Only aggregate totals are public, and version or operating-system groups with fewer than five reports are folded into Other.'));
    items.push(link('Public aggregate dashboard', 'url|https://usage.sybilsolutions.ai/'));
    return { top: CLOSE, items: items };
  },
  'adv-models': function(c) {
    var items = [head('Models'), label(all(c.d).length + ' this machine can start, largest setup first')];
    sections(c.d).forEach(function(sec) {
      items.push(label(sec.label, true));
      sec.rows.forEach(function(r) { items.push(row({ name: r.name, sub: r.why || meta(r), caps: capsOf(r), chevron: true, tall: true, action: 'model|' + r.id })); });
    });
    return { top: CLOSE, items: items };
  },
  'model-page': function(c) {
    var r = model(c.d, c.ui.modelOpen);
    if (!r) return { top: CLOSE, items: [note('This model is no longer in the list')] };
    var items = [head(r.name), note(meta(r))];
    if (r.why) items.push(note(r.why));
    items.push({ t: 'caps', list: capsOf(r) });
    items.push(kv(facts(r), true));
    // Editing a recipe is done in the app's own window, which has the room for it.
    return { top: CLOSE, items: items.concat(modelCard(c, r)), foot: [r.host ? useButton(c, r) : { t: 'pair', main: useButton(c, r), side: btn('Edit', 'full') }] };
  },
  // Before a model that runs as a program on the machine is started for the first time, or after it changed.
  approve: function(c) {
    var r = find(all(c.d), function(x) { return x.id === c.ui.asking; }), L = c.ui.look && c.ui.look.id === c.ui.asking && c.ui.look.launch, list = function(v) { return [].concat(v || []); };
    if (!r) return { top: CLOSE, items: [note('This model is no longer in the list')] };
    var items = [head('Run ' + r.name + '?'), note('It runs as a program on ' + here(c.s, c.ui) + ', not in a container, so it can do what you can. Here is what it runs. You are asked again only if this changes.')];
    if (!L) items.push(note('Loading'));
    else {
      items.push(label('Command')); items.push(box(list(L.command).join(' '), { mono: true }));
      if (list(L.pip).length) { items.push(label('Installs from PyPI')); items.push(box(list(L.pip).join('\n'), { mono: true })); }
      if (list(L.weights).length) { items.push(label('Downloads from Hugging Face')); items.push(box(list(L.weights).map(function(w) { return w.repo + ' @ ' + String(w.revision).slice(0, 7); }).join('\n'), { mono: true })); }
      if (L.config) { items.push(label('Its script, ' + L.config.at)); items.push(box(String(L.config.text).slice(0, 4000), { mono: true, clip: true })); }
    }
    return { top: CLOSE, items: items, foot: [btn('Allow and run', 'approve', 'go', { disabled: !L }), btn('Cancel', 'back')] };
  },
  endpoints: function(c) {
    var e = c.ui.ends, items = [head('API endpoints')], yes = function(apis, k) { return apis ? (has(apis, k) ? 'Yes' : 'No') : '—'; };
    if (!e) return { top: CLOSE, items: items.concat([note('Loading')]) };
    (e.runs || []).forEach(function(r) {
      items.push(label(r.name + ', on this computer')); items.push({ t: 'copy', text: r.local });
      if (r.tailnet) { items.push(label('On your Tailscale')); items.push({ t: 'copy', text: r.tailnet }); }
      items.push(kv([['OpenAI chat', yes(r.apis, 'chat')], ['OpenAI Responses', yes(r.apis, 'responses')], ['Anthropic messages', yes(r.apis, 'messages')]]));
    });
    if (!(e.runs || []).length) items.push(note('Start a model to get its address. Any API key works.'));
    // The key itself never reaches a row: the panel holds it already and copies it when asked.
    items.push(label('Key, to add this machine from another')); items.push({ t: 'copy', text: '', show: '••••••' + (e.keyEnd || ''), action: 'copykey' });
    items.push(label('Where requests come from today', true));
    if ((e.sources || []).length) e.sources.forEach(function(x) { items.push({ t: 'src', name: x.device, sub: x.known ? x.ip : 'Not on your Tailscale', value: count(x.requests), sub2: ago(x.last, c.now) }); }); else items.push(note('None seen yet'));
    return { top: CLOSE, items: items };
  },
  logs: function(c) { return { top: CLOSE, items: [head('Engine output'), note('The last lines before it stopped'), box(c.ui.logText, { mono: true, pre: true })], foot: [btn('Copy', 'copy|' + c.ui.logText, 'go')] }; },
  registry: function(c) {
    var k = c.d.catalog || {}, items = [head('Registry'), kv([['Source', 'local-ai-registry'], ['Version', k.id || '—'], ['Recipes', String(k.count || 0)], ['Checked', k.at ? ago(k.at, c.now) : '—']])];
    if (k.error) items.push(note('Couldn’t reach it. Using the saved list.'));
    return { top: CLOSE, items: items, foot: [btn('Check for updates', 'refresh', 'go')] };
  },
  'hf-token': function(c) {
    var saved = c.d.hfToken;
    return { top: CLOSE, items: [head('Hugging Face token'), note('Some models are locked until you accept their terms on Hugging Face. A read token lets Local AI download them.'),
      field('token', 'Token', c.ui, { placeholder: saved ? 'Saved, ends in ' + saved : 'hf_…', password: true }), link('Make a token on Hugging Face', 'url|https://huggingface.co/settings/tokens')],
      foot: [btn('Save', 'savetoken', 'go')].concat(saved ? [btn('Remove token', 'removetoken', 'neg')] : []) };
  },
  // A newer version: Download, then Restart to update. A copy cloned from its repo pulls and restarts in one.
  'app-update': function(c) {
    var v = c.s.app, named = /^\d/.test(v.latest || ''), app = v.kind === 'app', items = [head('Local AI ' + (named ? v.latest : v.version))], foot = [];
    items.push(note(v.latest ? (named ? 'Local AI ' + v.latest + ' is out. ' : 'A newer build is out. ') + 'You have ' + v.version : v.can ? 'You have the newest version' + (v.checked ? ' · checked ' + ago(v.checked, c.now).toLowerCase() : '') : 'This copy can’t update itself. Download the newest version'));
    if ((v.notes || []).length) { items.push(label('What’s new', true)); items.push({ t: 'bullets', list: v.notes }); }
    if (v.error) items.push(note(v.phase === 'failed' ? 'The update didn’t work: ' + v.error : v.error));
    // A copy that cannot check for itself, and a check that fails, both still have a way forward.
    var page = v.url || (!v.can || v.error ? 'https://local.sybilsolutions.ai/download/' : null);
    if (page) items.push(link(v.url ? 'Release page' : 'Download Local AI', 'url|' + page));
    if (v.can) {
      foot.push({ t: 'hrow', plain: true, name: 'Update automatically', sub: app ? 'Downloads by itself. You restart when it suits you' : 'Models keep running while it restarts', on: !!v.auto, action: 'appauto' });
      if (!v.latest) foot.push(btn('Check for updates', 'appcheck'));
      else if (v.kind === 'git') foot.push(btn('Update and restart', 'appupdate', 'go'));
      else if (v.phase === 'downloading') { foot.push({ t: 'bar', p: v.progress || 0 }); foot.push(line('Downloading · ' + Math.round((v.progress || 0) * 100) + '%')); }
      else if (v.phase === 'ready') foot.push(btn('Restart to update', 'appupdate', 'go'));
      else foot.push(btn(v.phase === 'failed' ? 'Try again' : 'Download' + (named ? ' ' + v.latest : ''), 'appdownload', 'go'));
    }
    return { top: CLOSE, items: items, foot: foot };
  },
};
var NEEDS_RUN = { chooser: 1, runthis: 1, logs: 1 };

// The room above each row: rows of a list sit against each other, a label hugs what it names, the rest breathe.
var LISTED = { row: 1, hrow: 1, src: 1, pick: 1 };
function spaced(items) {
  var prev = null;
  return items.filter(Boolean).map(function(it) {
    var gap = !prev ? 0 : it.t === 'label' ? (it.group ? 16 : 12) : prev.t === 'label' ? (LISTED[it.t] ? 0 : 6) : LISTED[it.t] && LISTED[prev.t] ? 0
      : it.t === 'word' && prev.t === 'art' ? 10 : it.t === 'line' && prev.t === 'word' ? 6 : it.t === 'note' && prev.t === 'head' ? 4 : it.t === 'umodel' && prev.t === 'umodel' ? 10 : it.t === 'legend' ? 8 : 10;
    prev = it;
    return Object.assign({ gap: gap }, it);
  });
}

function build(snap, uiIn, nowIn) {
  var ui = withDefaults(uiIn), now = nowIn || Date.now(), s = snap && snap.runs ? snap : null;
  var state = resolve(s, ui, now), d = s ? D(s, ui) : null, nav = ui.nav;
  // A screen whose data vanished (the model it was about stopped, say) closes instead of being drawn blank. So does
  // the list of agents over a model that is not for them.
  if (nav && (!s || !d || state === 'key' || state === 'unreachable' || (NEEDS_RUN[nav] && !run(d)) || (nav === 'chooser' && !isText(run(d))) || (NEEDS_LINK[nav] && !ui.link) || !(SCREENS[nav] || STATE[nav]))) nav = null;
  var c = { s: s, ui: ui, d: d, now: now, chosen: d ? chosen(d, ui) : null }, id = nav || state;
  var r = d ? run(d) : null, view;
  if (id === 'off' || id === 'awake' || id === 'opened') {
    view = { top: null, items: home(c, id === 'off' ? 'off' : id === 'opened' ? 'opened' : 'run'), foot: id === 'off' ? [startButton(c)] : useButtons(c, r).concat(stopButton(r)) };
  } else if (STATE[id]) {
    var st = STATE[id](c);
    view = { top: null, items: (st.plain ? [] : [{ t: 'art', pose: st.pose, p: st.p || 0 }]).concat([word(st.word), line(st.line || '')], st.bar ? [{ t: 'bar', p: st.p || 0 }] : [], st.extra || []), foot: st.btns || [] };
  } else {
    try { view = SCREENS[id](c); } catch (e) { view = { top: CLOSE, items: [note('Local AI sent something this panel can’t show')] }; }
  }
  var pill = s ? updateWord(s, true) : '';
  view.top = view.top || (s ? { kind: 'home', machine: here(s, ui), remote: ui.dev !== -1, pill: pill, pillBad: !!(s.app && s.app.phase === 'failed') } : { kind: 'bare' });
  view.items = spaced(view.items || []);
  view.foot = spaced(view.foot || []);
  var art = find(view.items, function(x) { return x.t === 'art'; });
  view.art = art ? { pose: art.pose, p: art.p, lit: lit(art.pose, art.p) } : null;
  view.bg = bgOf(s || ui.saved);
  view.id = id;
  view.note = ui.note || '';
  // What the bar's mark says is always about the machine being shown, whatever screen is open.
  view.mark = !s ? (ui.reach === 'key' ? 'failed' : '') : !r ? '' : r.phase === 'ready' ? 'ready' : r.phase === 'failed' || r.phase === 'unresponsive' ? 'failed' : 'busy';
  var first = function(t) { var hit = find(view.items, function(x) { return x.t === t; }); return hit ? hit.text : ''; };
  view.word = first('word') || first('head') || (c.chosen ? c.chosen.name : '');
  view.line = first('line') || first('note');
  var go = find(view.foot.map(function(x) { return x.t === 'pair' ? x.main : x; }), function(x) { return (x.t === 'btn' && x.kind === 'go' && !x.disabled) || x.t === 'two'; });
  view.enter = go ? go.action : '';
  return view;
}
// What the buttons at the foot say, for `shown` and for tests.
function buttons(view) {
  return flat((view.foot || []).map(function(x) { return x.t === 'pair' ? [x.main, x.side] : [x]; })).filter(function(x) { return x.t === 'btn' || x.t === 'two'; })
    .map(function(x) { return { label: x.label, action: x.disabled ? '' : x.action, kind: x.t === 'two' ? 'go' : x.kind }; });
}

// ---------------------------------------------------------------- what a button does

// `env` is the few things an action may do:
//   snap() ui()            what is known now
//   set(patch)             change what the panel remembers
//   send(method, path, body) ask the app; a promise of its answer, rejected with { status, message }
//   sleep(ms)  refresh()   wait; ask the app for its snapshot again
//   exec(argv)  copy(text)  copyKey()  close()

// What a screen fetches when it opens. An answer is used only if you haven't moved since it was asked for.
function load(env, id) {
  var ui = env.ui(), s = env.snap(), asked = ui.moves, d = s && D(s, ui);
  var get = function(path, use) { return env.send('GET', scoped(ui, path)).then(function(answer) { if (env.ui().moves === asked) env.set(use(answer)); }); };
  var card = function(rid) {
    var k = cardKey(ui, rid);
    if (!rid || ui.cards[k]) return null;
    var put = function(v) { var cards = Object.assign({}, env.ui().cards); cards[k] = v; env.set({ cards: cards }); };
    return env.send('GET', scoped(ui, 'card?id=' + encodeURIComponent(rid))).then(put, function(e) { put({ error: e.message }); });
  };
  switch (id) {
  case 'usage': return get('usage', function(u) { return { usage: u }; });
  case 'endpoints': env.set({ ends: null }); return get('endpoints', function(e) { return { ends: { runs: e.runs, sources: e.sources, keyEnd: String(e.key || '').slice(-4) } }; });
  case 'machines': return env.send('GET', 'tailscale').then(function(t) { env.set({ peers: t.peers || [], install: t.install || null }); return t; }, function() { env.set({ peers: [], install: null }); return {}; })
    .then(function(t) { if (t.stale) return env.sleep(1700).then(function() { if (env.ui().nav === 'machines') return load(env, 'machines'); }); });
  case 'logs': env.set({ logText: 'Loading' }); return d && run(d) ? get('runs/' + run(d).id + '/logs?tail=60', function(out) { return { logText: String(out.text || '').trim() || 'Nothing was printed' }; }) : null;
  case 'model-page': return card(ui.modelOpen);
  case 'app-update': return env.send('POST', 'app/check').then(null, function() {});
  case 'approve': return get('recipe?id=' + encodeURIComponent(ui.asking), function(recipe) { return { look: recipe }; });
  }
  return null;
}
// go('home') closes everything, go('back') closes one screen, anything else opens that screen.
function go(env, id) {
  var ui = env.ui(), trail = ui.trail.slice(), nav = ui.nav;
  if (id === 'home') { nav = null; trail = []; }
  else if (id === 'back') nav = trail.length ? trail.pop() : null;
  else { if (nav !== id && !STATE[nav]) trail.push(nav); nav = id; }
  env.set({ nav: nav, trail: trail, moves: ui.moves + 1 });
  var loading = nav && load(env, nav); // a screen you return to loads again
  if (loading) loading.then(null, function(e) { env.set({ note: e.message }); });
}

// Actions that only change what the panel shows, or save a switch. They never wait for one another.
var LIGHT = { go: 1, back: 1, home: 1, pick: 1, expand: 1, model: 1, toggle: 1, move: 1, tone: 1, span: 1, period: 1, dismiss: 1, appauto: 1, usagereport: 1, copy: 1, copykey: 1, runon: 1, type: 1, full: 1, app: 1, get: 1, url: 1, 'use-model': 1 };

function perform(env, action) {
  var a = String(action || '').split('|'), verb = a[0], rest = a.slice(1).join('|'), ui = env.ui(), s = env.snap();
  if (!verb || (ui.busy && !LIGHT[verb])) return null;
  var d = s && s.runs ? D(s, ui) : null, r = d ? run(d) : null, c = d ? chosen(d, ui) : null;
  var send = function(method, path, body) { return env.send(method, path, body); };
  // A model someone else started is stopped only when Local Studio started it (the app asks Local Studio).
  var stopRun = function() { env.set({ opened: 0 }); return r && (!r.external || r.byStudio) ? send('DELETE', scoped(ui, 'runs/' + r.id)) : Promise.resolve(null); };
  // A GPU can take a few seconds to show as free after a stop.
  var startRun = function(recipe, approve, tries) {
    return send('POST', scoped(ui, 'runs'), approve ? { recipe: recipe, approve: approve } : { recipe: recipe }).then(null, function(e) {
      if (e.status !== 409 || !/free GPU/.test(e.message) || (tries || 0) >= 6) throw e;
      return env.sleep(1500).then(function() { return startRun(recipe, approve, (tries || 0) + 1); });
    });
  };
  // A model that runs as a program on the machine, not in a container, is shown first: what it runs, and a button to allow it.
  var mustLook = function(id) { var m = find(all(d), function(x) { return x.id === id; }); if (!m || !m.approve) return false; env.set({ asking: id, look: null }); go(env, 'approve'); return true; };
  var settings = function(body, where) { return send('POST', where || 'settings', body); };
  var saveHome = function(homeCfgNext) { return settings({ home: homeCfgNext }); };
  var host = s && s.runs ? runHost(s, ui) : null;
  var ACTS = {
    go: function() { go(env, rest); },
    back: function() { go(env, 'back'); },
    home: function() { go(env, 'home'); },
    pick: function() { env.set({ sel: rest }); },
    expand: function() { env.set({ expanded: ui.expanded === rest ? null : rest }); },
    model: function() { env.set({ modelOpen: rest }); go(env, 'model-page'); },
    'use-model': function() { env.set({ sel: rest }); go(env, 'home'); },
    span: function() { env.set({ span: rest }); },
    period: function() { env.set({ period: rest }); },
    dismiss: function() { env.set({ note: '' }); },
    type: function() { var form = Object.assign({}, ui.form); form[a[1]] = a.slice(2).join('|'); env.set({ form: form }); },
    runon: function() { var form = Object.assign({}, ui.form); delete form.folder; env.set({ runOn: +rest, opened: 0, form: form }); },
    use: function() { env.set({ dev: +rest, sel: null, opened: 0, usage: null, ends: null }); go(env, 'home'); },
    uselinked: function() { var i = -1; (s.devices || []).forEach(function(x) { if (x.url === ui.link.url) i = x.i; }); env.set({ dev: i, sel: null, opened: 0, usage: null, ends: null }); go(env, 'home'); },
    start: function() { var id = rest || (c && c.id); if (!id) return null; if (rest) env.set({ sel: rest }); if (mustLook(id)) return null; go(env, 'home'); return startRun(id); },
    // Allowed: whatever is running makes way, and the model starts with the fingerprint of what was shown.
    approve: function() {
      var m = find(all(d), function(x) { return x.id === ui.asking; });
      if (!m) throw new Error('This model is no longer in the list');
      return stopRun().then(function() { env.set({ sel: m.id }); return startRun(m.id, m.approve); }).then(function() { go(env, 'home'); });
    },
    stop: function() { return stopRun(); },
    retry: function() { if (!r) return null; if (mustLook(r.recipe)) return null; return stopRun().then(function() { return startRun(r.recipe); }); },
    tryfast: function() { var fast = picks(d)[0]; if (!fast || mustLook(fast.id)) return null; return stopRun().then(function() { env.set({ sel: fast.id }); return startRun(fast.id); }); },
    switch: function() { if (mustLook(rest)) return null; return stopRun().then(function() { env.set({ sel: rest }); return startRun(rest); }).then(function() { go(env, 'home'); }); },
    open: function() {
      if (!r || !isText(r)) return null;
      // `open|<run>` is what a script written for the last version says: a number is a run, not an agent.
      var agent = rest && !/^\d+$/.test(rest) ? rest : host.state.agent, first = agent && agent !== host.state.agent ? settings({ agent: agent }, agentScoped(s, ui, 'settings')) : Promise.resolve();
      return first.then(function() { return send('POST', 'open', Object.assign({ agent: agent, device: ui.dev === -1 ? 'self' : ui.dev, port: r.id }, host.local ? { folder: s.folder } : { on: host.i })); }).then(function(out) {
        env.set({ opened: r.id, runOnName: host.local ? null : host.name });
        go(env, 'home');
        if (!out.opened) { env.set({ command: out.command || '' }); go(env, 'runthis'); } else { if (out.note) env.set({ note: out.note }); else env.close(); }
      });
    },
    default: function() { return settings({ agent: rest }, agentScoped(s, ui, 'settings')); },
    agent: function() { return send('POST', agentScoped(s, ui, 'agents'), { id: rest }); },
    updateall: function() { return Promise.all(outdated(host.state).map(function(h) { return send('POST', agentScoped(s, ui, 'agents'), { id: h.id }); })); },
    savefolder: function() { if (ui.form.folder == null) return null; return settings({ folder: String(ui.form.folder).trim() }, agentScoped(s, ui, 'settings')).then(function() { var form = Object.assign({}, env.ui().form); delete form.folder; env.set({ form: form }); }); },
    terminal: function() { return settings({ terminal: rest }, agentScoped(s, ui, 'settings')); },
    copy: function() { env.copy(rest); },
    copykey: function() { env.copyKey(); },
    // A machine of yours with Local AI is connected; one without gets it installed first, by this computer, over SSH.
    peer: function() {
      var ip = a[1], hasApp = a[2] === '1', os = a[3], name = a.slice(4).join('|'), url = 'http://' + ip + ':' + env.port(), L = { name: name, url: url };
      env.set({ link: L });
      if (hasApp) return connect(url, '', name);
      env.set({ nav: 'm-setup' });
      return send('POST', 'tailscale/install', { ip: ip }).then(function() { return connect(url, '', name); }, function(e) {
        env.set({ link: Object.assign({}, L, { error: e.message, manual: e.status !== 409 && !/mac/i.test(os) }) });
        if (env.ui().nav === 'm-setup') env.set({ nav: 'm-install' }); else env.set({ note: e.message });
      });
    },
    // A connected machine that was installed from here is updated the same way: this computer sends it the new files.
    peerupdate: function() {
      var name = a.slice(2).join('|');
      env.set({ note: 'Updating ' + name });
      return send('POST', 'tailscale/install', { ip: a[1], update: true }).then(function() { env.set({ note: name + ' is up to date' }); });
    },
    connect: function() {
      var typed = String(ui.form.host || '').trim().replace(/\/$/, '');
      if (!typed) throw new Error('Type the machine’s address');
      return connect(/^https?:\/\//.test(typed) ? typed : 'http://' + typed + (/:\d+$/.test(typed) ? '' : ':18700'), String(ui.form.mkey || '').trim(), '');
    },
    docker: function() { return send('POST', scoped(ui, 'docker/start'), {}); },
    refresh: function() { return send('POST', scoped(ui, 'refresh'), {}); },
    bg: function() { return settings({ background: rest }); },
    usepic: function() { return settings({ pictureId: rest }); },
    delpic: function() { return settings({ removePicture: rest }); },
    tone: function() { return settings({ tone: bgOf(s).tone === 'gray' ? 'color' : 'gray' }); },
    toggle: function() { var h = homeCfg(s); return saveHome({ order: h.order, on: has(h.on, rest) ? h.on.filter(function(k) { return k !== rest; }) : h.on.concat([rest]) }); },
    move: function() {
      var h = homeCfg(s), order = h.order.slice(), i = order.indexOf(a[1]), j = i + (+a[2]);
      if (i < 0 || j < 0 || j >= order.length) return null;
      order.splice(j, 0, order.splice(i, 1)[0]);
      return saveHome({ order: order, on: h.on });
    },
    appauto: function() { return settings({ autoUpdate: !s.app.auto }); },
    usagereport: function() { return settings({ usageReporting: !(s.reporting && s.reporting.configured) }); },
    appdownload: function() { return send('POST', 'app/download', {}); },
    appupdate: function() { return send('POST', 'app/update', {}); },
    appcheck: function() { return send('POST', 'app/check', {}); },
    savetoken: function() { return settings({ hfToken: ui.form.token || '' }, scoped(ui, 'settings')).then(function() { var form = Object.assign({}, env.ui().form); delete form.token; env.set({ form: form }); go(env, 'back'); }); },
    removetoken: function() { return settings({ hfToken: '' }, scoped(ui, 'settings')).then(function() { go(env, 'back'); }); },
    // The app's own window: the one already open, else the app-menu entry its installer made.
    full: function() { env.exec(['omarchy-launch-or-focus', 'Local AI', "gtk-launch 'Local AI'"]); env.close(); },
    // The app's window on one of its pages, named in the address as the app's page reads it (#go=images). The page
    // has the key already, from the first time the window was opened here, so no key is put in the address. A window
    // that is already open is brought forward as it is: where it is can't be changed from here.
    app: function() {
      if (!/^[a-z][a-z0-9-]{1,30}$/.test(rest)) return ACTS.full();
      env.exec(['omarchy-launch-or-focus', 'Local AI', '--', 'omarchy-launch-webapp', 'http://127.0.0.1:' + env.port() + '/#go=' + rest]); env.close();
    },
    get: function() { env.exec(['omarchy-launch-browser', 'https://local.sybilsolutions.ai/download/']); env.close(); },
    // A link leaves the panel for the browser, and only to a web address.
    url: function() { if (/^https?:\/\//.test(rest)) { env.exec(['omarchy-launch-browser', rest]); env.close(); } },
    again: function() { return env.refresh(); },
  };
  function connect(url, key, peer) {
    var L = { name: peer || url.replace(/^https?:\/\//, ''), url: url }, wait = function(tries) {
      if ((env.snap().devices || []).some(function(x) { return x.url === url; })) return null;
      if (tries > 40) throw new Error('It connected, but the panel hasn’t heard back. Close it and open it again');
      return env.refresh().then(function() { return env.sleep(250); }).then(function() { return wait(tries + 1); });
    };
    env.set({ link: L, nav: 'm-connect' });
    return send('POST', 'devices', { url: url, key: key }).then(function() { return wait(0); }).then(function() {
      var form = Object.assign({}, env.ui().form); delete form.host; delete form.mkey;
      env.set({ form: form });
      if (env.ui().nav === 'm-connect') env.set({ nav: 'm-linked' });
    }, function(e) {
      env.set({ link: Object.assign({}, L, { error: e.message }) });
      if (env.ui().nav === 'm-connect') env.set({ nav: e.status === 401 ? 'addmachine' : 'm-fail' });
      if (e.status === 401) throw e; // it needs its key typed: show the form, with why
    });
  }
  if (!ACTS[verb]) return null;
  if (!s && !{ full: 1, get: 1, url: 1, again: 1, dismiss: 1, copy: 1 }[verb]) return null;
  var light = !!LIGHT[verb], out;
  if (!light) env.set({ busy: true, note: '' }); else if (verb !== 'dismiss' && ui.note) env.set({ note: '' });
  var end = function() { if (!light) env.set({ busy: false }); env.refresh(); };
  try { out = ACTS[verb](); } catch (e) { end(); env.set({ note: e.message }); return null; }
  if (!out || !out.then) { if (!light) end(); return null; } // a press that only changed what is shown asks the app nothing
  return out.then(end, function(e) { end(); env.set({ note: e && e.message ? e.message : 'Local AI did not answer' }); });
}

if (typeof module !== 'undefined') module.exports = { build: build, buttons: buttons, perform: perform, load: load, parse: parse, fmt: fmt, count: count, ago: ago, newer: newer, fresh: fresh, cardText: cardText, resolve: resolve, bgOf: bgOf, savedBg: savedBg, lit: lit };
