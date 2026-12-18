// Made-up machines and what Local AI would say about them: one snapshot, and every screen the panel can show of it.
// Used by test/model-test.js (what each screen says) and test/render.sh (what each screen looks like).
// Nothing here comes from a real machine.
const NOW = Date.UTC(2026, 11, 4, 15, 30);
const DAY = 864e5;
const day = (back) => new Date(NOW - back * DAY).toISOString().slice(0, 10);

const recipe = (id, name, more = {}) => ({
  id, local: false, host: false, approve: null, name, card: 'nvidia-rtx-4090', cards: 1, machines: 1, engine: 'vLLM', ctx: 262144, vision: false, think: true, tools: true, kv: 'FP8',
  tps: 96, smart: 61, seqs: 1, speed: { c1: 96, legacy: false }, released: '2026-09-18', loadS: 95, sizeGb: 22, ready: true, ...more,
});
const FAST = recipe('nvidia/rtx-4090/swift-12b.vllm.128k', 'Swift 12B', { ctx: 131072, tps: 188, smart: 44, speed: { c1: 188 }, released: '2026-10-02', loadS: 40, sizeGb: 9 });
const BALANCED = recipe('nvidia/rtx-4090/meridian-27b.vllm.256k', 'Meridian 27B', { vision: true });
const SMART = recipe('nvidia/rtx-4090x2/atlas-70b.vllm.256k', 'Atlas 70B', { cards: 2, tps: 41, smart: 78, speed: { c1: 41 }, released: '2026-11-11', loadS: 210, sizeGb: 46, ready: false });
const EXTRA = recipe('nvidia/rtx-4090/quill-9b.llama.cpp.64k', 'Quill 9B', { engine: 'llama.cpp', ctx: 65536, think: false, kv: null, tps: 210, smart: 38, speed: { c1: 210, legacy: true }, released: '2026-06-30', sizeGb: 6 });
const HOSTED = recipe('nvidia/rtx-4090/forge-33b.host.128k', 'Forge 33B', { host: true, approve: 'a1b2c3d', engine: 'SGLang', ctx: 131072, released: '2026-08-07' });
const BLOCKED = recipe('nvidia/rtx-4090x4/titan-120b.vllm.256k', 'Titan 120B', { cards: 4, ready: false, why: 'Needs 4 GPUs, this machine has 2', released: '2026-11-20' });
// A model that makes pictures, and the extension it belongs to as the app describes it once added.
const IMAGE = recipe('nvidia/rtx-4090/lumen-xl.diffusers', 'Lumen XL', { kind: 'image', engine: 'Diffusers', ctx: 0, think: false, tools: false, kv: null, tps: 0, smart: null, speed: {}, released: '2026-10-20', loadS: 50, sizeGb: 13 });
const IMAGES = { id: 'images', name: 'Images', line: 'Make and edit pictures on your own GPU', version: '1.0.0', added: true, adding: false, kinds: ['image'], pages: [{ id: 'images', label: 'Images', nav: true }],
  usage: { unit: 'image', label: 'Images' }, home: { button: 'Make images', opens: 'images' }, panel: { button: 'Open Images', opens: 'images' }, made: { today: 3, total: 1284 }, working: 0 };
const withImages = (more = {}, s = base()) => { s.extensions = [{ ...IMAGES, ...more }]; s.groups[0].more = [IMAGE]; return s; };
const imageRun = (s = base()) => { s.runs = [running(IMAGE, { kind: 'image', stats: null, apis: [], ctx: null })]; s.free = [1]; s.gpus[0].used = 15300; return s; };

const agents = () => [
  { id: 'pi', name: 'Pi', needs: 'chat', installed: true, version: '1.8.0', latest: '1.8.0', canInstall: true, canUpdate: true, broken: false, site: null, job: null },
  { id: 'codex', name: 'Codex', needs: 'responses', installed: true, version: '0.61.0', latest: '0.63.2', canInstall: true, canUpdate: true, broken: false, site: null, job: null },
  { id: 'claude', name: 'Claude Code', needs: 'messages', installed: true, version: '2.4.1', latest: null, canInstall: false, canUpdate: false, broken: false, site: null, job: null },
  { id: 'opencode', name: 'OpenCode', needs: 'chat', installed: false, version: null, latest: '1.2.0', canInstall: true, canUpdate: true, broken: false, site: null, job: null },
  { id: 'studio', name: 'Local Studio', needs: 'chat', installed: false, version: null, latest: null, canInstall: false, canUpdate: false, broken: false, site: 'https://example.com/studio', job: null },
];
const usageDays = () => [[70, 0.4e6], [41, 1.1e6], [33, 0.2e6], [20, 2.6e6], [19, 0.9e6], [12, 3.4e6], [6, 0.7e6], [5, 1.9e6], [2, 4.2e6], [1, 0.3e6], [0, 1.6e6]].map(([back, v]) => ({ d: day(back), v }));

function base() {
  return {
    v: 7, name: 'workstation', os: 'linux', docker: { ok: true, error: null }, needsDocker: true,
    gpus: [{ index: 0, name: 'NVIDIA GeForce RTX 4090', total: 24564, used: 1420, busy: false }, { index: 1, name: 'NVIDIA GeForce RTX 4090', total: 24564, used: 612, busy: false }],
    free: [0, 1],
    groups: [{
      card: 'nvidia-rtx-4090', name: 'NVIDIA GeForce RTX 4090', gpus: [0, 1], untested: null, recommended: BALANCED.id,
      setups: [{ cards: 2, machines: 1, label: '2× RTX 4090' }, { cards: 1, machines: 1, label: 'RTX 4090' }],
      tiers: { fastest: FAST, balanced: BALANCED, smartest: SMART }, recipes: [FAST, BALANCED, SMART, EXTRA, HOSTED], blocked: [BLOCKED],
    }],
    runs: [], usage: { all: 17.3e6, days: usageDays() }, catalog: { at: new Date(NOW - 42 * 60000).toISOString(), error: null, count: 452, id: '3b24894' }, last: null,
    devices: [], agents: agents(), agent: 'pi', folder: '/home/you/code', terminal: 'ghostty', terminals: [{ id: 'env', name: 'xdg-terminal-exec' }, { id: 'ghostty', name: 'ghostty' }, { id: 'foot', name: 'foot' }],
    home: { order: ['hands', 'models', 'stats', 'usage', 'gpus'], on: ['hands', 'models', 'stats', 'usage'] }, background: 'clouds', tone: 'color', picture: 0, pictureId: null, pictures: [],
    app: { version: '0.8.0', kind: 'linux', can: true, started: NOW - 3 * 3600e3, checked: NOW - 20 * 60000, latest: null, notes: [], url: null, phase: 'idle', progress: null, error: null, auto: true },
    hfToken: null, reporting: { configured: false, enabled: false, blocked: false, lastAccepted: null, lastError: null },
  };
}
const running = (r, more = {}) => ({ id: 18801, name: r.name, recipe: r.id, phase: 'ready', external: false, byStudio: false, reachable: true, stats: { tps: 94.6, pps: 2140, ppsEst: false, used: 184320 }, apis: ['chat', 'responses'], ctx: r.ctx, since: NOW - 26 * 60000, expected: r.loadS, progress: null, detail: null, view: null, error: null, ...more });
const withRun = (more) => { const s = base(); s.runs = [running(BALANCED, more)]; s.free = [1]; s.gpus[0].used = 21980; s.last = BALANCED.id; return s; };
const remote = () => {
  const s = base(), other = base();
  other.name = 'rack-a'; other.devices = []; other.usage = { all: 41.8e6, days: usageDays() };
  s.devices = [{ i: 0, name: 'rack-a', url: 'http://100.64.0.21:18700', online: true, error: null, state: other }, { i: 1, name: 'attic', url: 'http://100.64.0.34:18700', online: false, error: 'Offline', state: null }];
  return s;
};
const edit = (fn) => { const s = base(); fn(s); return s; };

const USAGE = {
  days: usageDays().map(({ d, v }, i) => ({ d, out: Math.round(v * 0.18), req: 40 + i * 23, models: i % 3 ? { 'Meridian 27B': Math.round(v * 0.7), 'Swift 12B': Math.round(v * 0.3) } : { 'Meridian 27B': v } })),
  hours: Object.fromEntries([9, 10, 11, 13, 14].map((h, i) => [new Date(Date.UTC(2026, 11, 4, h)).toISOString().slice(0, 13), { 'Meridian 27B': { in: 180000 + i * 40000, out: 42000 + i * 9000, req: 31 + i * 4 } }])),
  runs: [{ name: 'Meridian 27B', tokens: 184320, out: 39800, req: 57, since: NOW - 26 * 60000, series: [0, 4, 9, 13, 18, 22, 26].map((m, i) => [NOW - (26 - m) * 60000, [0, 21000, 48000, 90000, 121000, 160000, 184320][i]]) }],
};
const ENDS = {
  runs: [{ id: 18801, name: 'Meridian 27B', local: 'http://127.0.0.1:18801/v1', tailnet: 'http://100.64.0.10:18801/v1', apis: ['chat', 'responses'] }], keyEnd: 'x7Qd',
  sources: [{ device: 'workstation', known: true, ip: '100.64.0.10', requests: 1284, last: NOW - 2 * 60000 }, { device: 'laptop', known: true, ip: '100.64.0.12', requests: 211, last: NOW - 95 * 60000 }, { device: '203.0.113.9', known: false, ip: '203.0.113.9', requests: 3, last: NOW - 26 * 3600e3 }],
};
const PEERS = [
  { name: 'rack-b', ip: '100.64.0.22', os: 'linux', online: true, app: true, linked: false, seen: null },
  { name: 'mini', ip: '100.64.0.40', os: 'macOS', online: true, app: false, linked: false, seen: null },
  { name: 'old-tower', ip: '100.64.0.51', os: 'windows', online: false, app: false, linked: false, seen: new Date(NOW - 9 * DAY).toISOString() },
];
const CARD = {
  repo: 'example-lab/meridian-27b', license: 'apache-2.0', downloads: 184200, notes: 'Runs with FP8 KV cache so the full context fits on one card.', needs: { ram: 24, disk: 30, nvme: true },
  md: '---\nlicense: apache-2.0\n---\n# Meridian 27B\n\n<img src="https://example.com/track.png">\n\nA general model for **coding and long documents**, with vision.\n\n## Use\n\n- 256K context\n- Tool calls and thinking\n\n![chart](https://example.com/chart.png)\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\nSee [the paper](https://example.com/paper).',
};
const LOOK = { id: HOSTED.id, launch: { command: ['python', '-m', 'sglang.launch_server', '--model-path', 'example-lab/forge-33b', '--port', '18801'], pip: ['sglang==0.5.4', 'torch==2.8.0'], weights: [{ repo: 'example-lab/forge-33b', revision: '9f31c0d7a2e4' }], config: { at: 'serve.py', text: 'import sglang\n\nsglang.serve(model="example-lab/forge-33b", port=18801)\n' } } };

const withSweep = () => {
  const s = base(), g = s.groups[0];
  const r = { ...BALANCED, ready: false, check: true, tps: 235.2, seqs: 8,
    speed: { labWaves: 3, c1: 231.35, c2: 402.19, c4: 505.35, c8: 753.74, ttft: 0.067 } };
  g.tiers.balanced = r;
  g.recipes = g.recipes.map((m) => m.id === r.id ? r : m);
  return s;
};

// Every screen: [name, snapshot, what the panel remembers].
const scenes = [
  ['home-off', base(), {}],
  ['home-off-expanded', base(), { expanded: BALANCED.id }],
  ['home-existing', withSweep(), { expanded: BALANCED.id }],
  ['model-sweep', withSweep(), { nav: 'model-page', modelOpen: BALANCED.id, cards: { ['-1 ' + BALANCED.id]: CARD } }],
  ['home-download', base(), { sel: SMART.id }],
  ['home-no-room', edit((s) => { s.free = []; s.gpus.forEach((g) => { g.used = 23900; }); }), {}],
  ['home-no-picks', edit((s) => { s.home.on = ['hands', 'usage', 'gpus']; }), {}],
  ['home-picture-low', edit((s) => { s.home = { order: ['usage', 'hands', 'models', 'stats', 'gpus'], on: ['usage', 'hands', 'models'] }; }), {}],
  ['home-fresco', edit((s) => { s.background = 'fresco'; s.tone = 'gray'; }), {}],
  ['home-hands', edit((s) => { s.background = 'none'; }), {}],
  ['home-update', edit((s) => { s.app.latest = '0.9.0'; s.app.phase = 'available'; }), {}],
  ['running', withRun(), {}],
  ['running-hands', (() => { const s = withRun(); s.background = 'none'; return s; })(), {}],
  ['running-opened', withRun(), { opened: 18801 }],
  ['running-external', withRun({ external: true }), {}],
  ['running-image', imageRun(withImages()), {}],
  ['running-image-alone', imageRun(), {}],
  ['starting', withRun({ phase: 'starting', since: NOW - 40000, view: { word: 'Starting', line: 'Loading weights', p: 0.55 } }), {}],
  ['slow', withRun({ phase: 'starting', since: NOW - 6 * 60000, view: { p: 0.9 } }), {}],
  ['downloading', withRun({ phase: 'weights', progress: 0.37, detail: '8.1 of 22 GB · 4 min left' }), {}],
  ['stopping', withRun({ phase: 'stopping' }), {}],
  ['failed', withRun({ phase: 'failed', view: { word: 'Ran out of room', line: 'The model needs more memory than this GPU has free' }, error: 'CUDA out of memory' }), {}],
  ['failed-locked', withRun({ phase: 'failed', view: { word: 'Locked model', line: 'Accept its terms on Hugging Face, then add a token' } }), {}],
  ['no-reply', withRun({ phase: 'unresponsive', view: { line: 'It stopped answering 2 min ago' } }), {}],
  ['boot', null, {}],
  ['not-running', null, { reach: 'down', service: true }],
  ['not-installed', null, { reach: 'down' }],
  ['no-key', null, { reach: 'key' }],
  ['needs-docker', edit((s) => { s.docker = { ok: false, error: 'Docker is not installed' }; }), {}],
  ['docker-denied', edit((s) => { s.docker = { ok: false, error: 'permission denied while trying to connect' }; }), {}],
  ['docker-off', edit((s) => { s.docker = { ok: false, error: 'Cannot connect to the Docker daemon' }; }), {}],
  ['no-gpu', edit((s) => { s.gpus = []; s.groups = []; s.free = []; }), {}],
  ['nothing-fits', edit((s) => { s.groups[0].recipes = []; s.groups[0].tiers = {}; }), {}],
  ['no-catalog', edit((s) => { s.groups = []; s.catalog = { at: null, error: 'offline', count: 0, id: null }; }), {}],
  ['app-updating', edit((s) => { s.app.latest = '0.9.0'; s.app.phase = 'installing'; }), {}],
  ['remote-home', remote(), { dev: 0 }],
  ['unreachable', remote(), { dev: 1 }],
  ['chooser', withRun(), { nav: 'chooser' }],
  ['run-this', withRun(), { nav: 'runthis', command: 'OPENAI_BASE_URL=http://100.64.0.10:18801/v1 OPENAI_API_KEY=local pi --model meridian-27b', runOnName: 'rack-a' }],
  ['settings', base(), { nav: 'settings' }],
  ['settings-update', edit((s) => { s.app.latest = '0.9.0'; s.app.phase = 'available'; }), { nav: 'settings' }],
  ['settings-extensions', withImages({ working: 1 }), { nav: 'settings' }],
  ['advanced', base(), { nav: 'advanced', trail: ['settings'] }],
  ['home-edit', base(), { nav: 'home-edit', trail: ['settings'] }],
  ['background', edit((s) => { s.pictures = [{ id: 'aaaaaaaaaaaa', at: 1, name: 'harbour.jpg' }]; }), { nav: 'background', trail: ['settings'] }],
  ['background-old-app', edit((s) => { s.background = 'own'; s.picture = 5; s.pictures = null; }), { nav: 'background', trail: ['settings'] }],
  ['agents', remote(), { nav: 'agent', trail: ['settings'] }],
  ['agents-busy', edit((s) => { s.agents[1].job = { phase: 'running', kind: 'update' }; s.agents[3].job = { phase: 'failed', kind: 'install' }; s.agents[0].broken = true; }), { nav: 'agent', trail: ['settings'] }],
  ['machines', remote(), { nav: 'machines', trail: ['settings'], peers: PEERS }],
  ['machines-looking', base(), { nav: 'machines', trail: ['settings'] }],
  ['add-machine', base(), { nav: 'addmachine', trail: ['settings', 'machines'], form: { host: '100.64.0.22' } }],
  ['m-connect', base(), { nav: 'm-connect', link: { name: 'rack-b', url: 'http://100.64.0.22:18700' } }],
  ['m-linked', base(), { nav: 'm-linked', link: { name: 'rack-b', url: 'http://100.64.0.22:18700' } }],
  ['m-fail', base(), { nav: 'm-fail', link: { name: 'rack-b', url: 'http://100.64.0.22:18700', error: 'It did not answer on port 18700' } }],
  ['m-setup', base(), { nav: 'm-setup', link: { name: 'mini', url: 'http://100.64.0.40:18700' } }],
  ['m-install', base(), { nav: 'm-install', link: { name: 'mini', url: 'http://100.64.0.40:18700', error: 'SSH to mini was refused', manual: true }, install: 'curl -fsSL https://local.sybilsolutions.ai/install.sh | sh' }],
  ['usage', remote(), { nav: 'usage', trail: ['settings'], usage: USAGE }],
  ['usage-today', withRun(), { nav: 'usage', usage: USAGE, span: 'today', period: 'weeks' }],
  ['usage-run', withRun(), { nav: 'usage', usage: USAGE, span: 'run', period: 'months' }],
  ['usage-loading', base(), { nav: 'usage' }],
  ['usage-reporting', base(), { nav: 'usage-reporting', trail: ['settings'] }],
  ['usage-reporting-on', edit((s) => { s.reporting = { configured: true, enabled: true, blocked: false, lastAccepted: new Date(NOW - 5 * 3600e3).toISOString(), lastError: null }; }), { nav: 'usage-reporting', trail: ['settings'] }],
  ['usage-reporting-old', edit((s) => { delete s.reporting; }), { nav: 'usage-reporting', trail: ['settings'] }],
  ['models', base(), { nav: 'adv-models', trail: ['advanced'] }],
  ['model-page', base(), { nav: 'model-page', modelOpen: BALANCED.id, trail: ['adv-models'], cards: { ['-1 ' + BALANCED.id]: CARD } }],
  ['model-page-card', base(), { nav: 'model-page', modelOpen: BALANCED.id, trail: ['adv-models'], cards: { ['-1 ' + BALANCED.id]: CARD } }, 1],
  ['usage-activity', remote(), { nav: 'usage', trail: ['settings'], usage: USAGE }, 1],
  ['usage-weeks', withRun(), { nav: 'usage', usage: USAGE, span: 'today', period: 'weeks' }, 1],
  ['usage-months', withRun(), { nav: 'usage', usage: USAGE, span: 'month', period: 'months' }, 1],
  ['agents-end', remote(), { nav: 'agent', trail: ['settings'] }, 1],
  ['approve-end', base(), { nav: 'approve', asking: HOSTED.id, look: LOOK }, 1],
  ['model-page-loading', withRun(), { nav: 'model-page', modelOpen: FAST.id, trail: ['adv-models'] }],
  ['model-page-blocked', base(), { nav: 'model-page', modelOpen: BLOCKED.id, trail: ['adv-models'], cards: { ['-1 ' + BLOCKED.id]: { error: 'No card for this model' } } }],
  ['approve', base(), { nav: 'approve', asking: HOSTED.id, look: LOOK }],
  ['endpoints', withRun(), { nav: 'endpoints', trail: ['advanced'], ends: ENDS }],
  ['endpoints-idle', base(), { nav: 'endpoints', trail: ['advanced'], ends: { runs: [], sources: [], keyEnd: 'x7Qd' } }],
  ['logs', withRun({ phase: 'failed', view: { word: 'Did not start', line: 'The engine stopped' } }), { nav: 'logs', logText: 'INFO  loading weights\nINFO  allocating KV cache (FP8)\nERROR torch.OutOfMemoryError: CUDA out of memory. Tried to allocate 2.00 GiB\nINFO  engine exited with code 1' }],
  ['registry', base(), { nav: 'registry', trail: ['advanced'] }],
  ['hf-token', edit((s) => { s.hfToken = 'Zk3p'; }), { nav: 'hf-token', trail: ['advanced'] }],
  ['app-update', edit((s) => { s.app.latest = '0.9.0'; s.app.phase = 'available'; s.app.notes = ['The panel in the bar now shows every screen of the app', 'Usage reporting is a switch in Settings, off by default']; s.app.url = 'https://example.com/release'; }), { nav: 'app-update', trail: ['settings'] }],
  ['app-update-downloading', edit((s) => { s.app.latest = '0.9.0'; s.app.phase = 'downloading'; s.app.progress = 0.62; }), { nav: 'app-update', trail: ['settings'] }],
  ['app-update-none', base(), { nav: 'app-update', trail: ['settings'] }],
  ['notice', base(), { note: 'Local AI did not answer' }],
].map(([name, snap, ui, scroll]) => ({ name, snap, ui, scroll: scroll || 0 }));

module.exports = { NOW, base, withSweep, withRun, withImages, imageRun, remote, edit, scenes, IMAGE, IMAGES, FAST, BALANCED, SMART, EXTRA, HOSTED, BLOCKED, USAGE, ENDS, PEERS, CARD, LOOK };
if (require.main === module) require('fs').writeFileSync(process.argv[2], JSON.stringify({ now: NOW, scenes }));
