# Local AI for Omarchy

The Omarchy panel of [Local AI](https://local.sybilsolutions.ai): nine dots in the bar, and under them the app itself at panel size, in its own design. Pick a model, start it, open your coding agent on it, and reach everything in its Settings without opening its window.

![Local AI in the Omarchy bar: the three picks, a running model, and usage](preview.png)

The panel is a window onto the Local AI app, which does the work. The app picks a model tested on your GPU from the [registry](https://github.com/sybil-solutions/local-ai-registry), downloads and checks its weights, starts it in Docker on `127.0.0.1`, and opens pi, Claude Code, Codex or OpenCode on it. The panel asks the app what the machine is doing and draws the answer; a button is a request to the app.

## Install

```bash
omarchy plugin add https://github.com/0xSero/omarchy-local-ai --enable
```

That is the whole install of the plugin: no build, no setup step, nothing run as root. The dots appear in the bar.

The first time you open it, the panel says **Get the Local AI app** and its button opens [local.sybilsolutions.ai/download](https://local.sybilsolutions.ai/download/), where the app is one line to install for your user. Once the app runs, the panel shows your GPU and its models by itself.

## Requirements

- Omarchy with the Quattro shell and its bar. The plugin calls three of Omarchy's own commands, `omarchy-launch-browser`, `omarchy-launch-or-focus` and `omarchy-launch-webapp`, and `wl-copy`.
- The [Local AI app](https://local.sybilsolutions.ai/download/), running for your user. It is a separate program with its own page, source ([sybil-solutions/local-ai-app](https://github.com/sybil-solutions/local-ai-app)) and removal steps.
- To start a model, the app needs Docker that your user can reach and an NVIDIA, Intel Arc or AMD card. A machine with none of them runs small models on its processor (x86-64 with AVX2). Where something is missing, the panel says what.

The plugin itself needs no network: it talks only to the app on `127.0.0.1`.

## Use

- **Bar**: the dots are faint when nothing runs, lit when a model is ready, rippling while one starts, red when one failed. Click for the panel.
- **Home**: the model and its state over your picture; the three picks (Fast, Balanced, Smart) when nothing runs, each opening to what it can do; speed and tokens while one runs; usage and GPU memory, as you have Home set up in the app. **Run** starts the chosen model. **Check and run** verifies existing files first. **Download** appears when files are missing. **Open** opens your agent on it, and the button beside it chooses another agent. A model that makes something other than text (an image model, from the app's **Images** extension) has no agent and no tokens a second: its one button, **Make images**, opens the app's window on that page.
- **Model details** show the source of the speed test. C1 is the rate for one request. C2, C4 and C8 show total tokens per second across concurrent requests. A registry sweep includes the number of runs per level and the separate C1 acceptance result. Local measurements take precedence.
- **The menu** (top right) is the app's Settings: the Home screen's blocks and their order, the background, agents (default, install, update, folder, terminal), your other machines (use one, connect one on your Tailscale, add one by address), usage (this run, today, month, all time, by model, and the calendar), and usage reporting. Under Advanced: every model with its page and card, API endpoints and where requests come from, the registry, your Hugging Face token. The version at the bottom opens the app's update.
- **Extensions** you added in the app (Settings › Extensions, in its window) each have a row at the end of the menu: what it made today, and **Working…** while it is making something. The row opens the app's window on the extension's page; the page itself is not drawn in the panel. A window that is already open is brought forward as it is.
- **The machine's name** (top left) opens Machines. It is blurred until you point at it.
- **The square beside the menu** opens the app's own window, for what needs its room: editing a recipe, and adding and cropping your own pictures.
- **Keys**: Enter presses the main button, Escape closes a screen and then the panel, Up and Down move through the picks.
- **From a script**: `omarchy-shell sero.local-ai.ui shown` prints what the panel shows, and `omarchy-shell sero.local-ai.ui act "go|usage"` presses a button: `start|<recipe>`, `stop`, `open`, `go|<screen>`, `home`, `full`, `app|<page>`.

## Settings

| Key | Default | |
|---|---|---|
| `port` | `18700` | The port the app answers on, if you set `LOCAL_AI_PORT` |
| `size` | `110` | How large the panel is drawn, in percent. 100 is the size of the app's own window |

```bash
omarchy bar set sero.local-ai port 18800 --json
```

## Privacy and usage reporting

**The plugin sends nothing, to anyone.** It has no counter, no install id and no address of its own to call. From version 7 it no longer pings the install counter that 6.x had.

**The app has one switch, and it is off.** Under **Settings › Usage reporting** (in the panel's menu, or the app's window) you can let the app send one small anonymous report about once a day. Until you turn it on nothing is sent, and nothing from before is counted afterwards. A report is exactly this:

```json
{"schema": 1, "report": "<fresh one-time id>", "version": "0.7.16", "os": "linux", "running": 1,
 "launched": true, "actions": {"started": 1, "failed": 0, "opened": 1, "downloaded": 0}}
```

- There is no installation id. `report` is new for every report and only stops a retry being counted twice, so one day's report cannot be tied to another day's, or to you.
- Never included: prompts, conversations, model or agent names, token counts, hardware, folders, machine or Tailscale details, credentials.
- The receiving service keeps those fields and the day, and no address or other header. Rows are deleted after 35 days.
- Turning the switch off stops a request under way and clears what was waiting. `DO_NOT_TRACK=1` in the app's environment forces it off.

The totals are public at [usage.sybilsolutions.ai](https://usage.sybilsolutions.ai/), in the section **Desktop app**; a version or system with fewer than five reports is shown as Other. The service's source, its tests and what it stores are in [`usage/`](usage).

## Security

What the plugin can reach, all of it:

| | |
|---|---|
| Network | One address, the app on `127.0.0.1` (the `port` setting). Nothing else is ever asked |
| Programs | `omarchy-launch-or-focus` (the app's window; on a page of it, through `omarchy-launch-webapp` with the app's address on `127.0.0.1`, without the key), `omarchy-launch-browser` (a link you press, `http` and `https` only), `wl-copy` (a Copy button) |
| Files read | `~/.local-ai/config.json` for the app's key, your own picture in `~/.local-ai`, and whether the app's files exist |
| Files written | None. What you set in the panel is saved by the app |

- **The app's key** is read from a file only you can read, sent only to `127.0.0.1` in a header, and never drawn: the API endpoints screen shows its last four letters, and Copy hands it to `wl-copy` on standard input, not on a command line.
- **Text from elsewhere is shown as text.** A model's Hugging Face card is stripped to plain text first: no markup, pictures or links from it are followed.
- **Nothing is installed, started as a service or run as root** by the plugin, when it is added, updated or used.

`node test/model-test.js` checks these from the plugin's own source: the programs it can run, the addresses written in it, and that no button acts when the app is not there. Report a problem privately through the repository's Security tab.

## How it works

| File | What |
|---|---|
| `Panel.qml` | The part that lives in the bar: the dots, the popup, and the few things a button may reach for. Reads the app's key and asks `GET /api/state` on `127.0.0.1` |
| `Model.js` | Plain functions, following the app's own page: the app's answer in, one screen out as a list of rows, and what each button asks of the app |
| `Body.qml` | Draws a screen in the app's design. It knows nothing of the bar or the app, so it can be drawn anywhere |
| `fonts/` | Hanken Grotesk, the app's typeface (SIL Open Font License) |
| `usage/` | The public counter at usage.sybilsolutions.ai (a Cloudflare Worker). Not part of the installed plugin's behaviour |

The plugin holds no model list, starts no containers and stores nothing.

## Coming from 6.x

Version 7 is a different program: 6.x ran models itself, 7 shows the app, which runs them. Before you update, stop your models in the 6.x panel. [docs/from-6.md](docs/from-6.md) says what the app does differently (no keyed gateway, no `tailscale serve` share), how to stay on 6.x, and how to remove what 6.x set up.

## Test

```bash
make check                     # everything below, and the manifest
node test/model-test.js        # what every screen says and what every button asks, against a made-up app
test/render.sh /tmp/screens    # every screen as a PNG, drawn by Qt with no desktop, bar or app
```

`test/fixtures.js` holds the made-up machines both use.

## Remove

```bash
omarchy plugin remove sero.local-ai
```

That removes the panel and everything it brought. The app, its models and its settings stay; [its own page](https://local.sybilsolutions.ai/download/) says how to remove them.

## Licence

MIT (see `LICENSE`). Hanken Grotesk is under the SIL Open Font License (`fonts/OFL.txt`). The Local AI app is a separate program with its own terms.
