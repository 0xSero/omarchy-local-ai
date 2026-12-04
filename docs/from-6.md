# Coming from Local AI 6.x

Version 7 is a different program. 6.x was the whole thing: it picked the model, downloaded the weights and ran the
containers from a script inside the plugin. Version 7 is the panel of the [Local AI app](https://local.sybilsolutions.ai),
which does that work for Linux, macOS and Windows alike. The plugin now only asks the app what the machine is doing and
draws it.

## Before you update

1. **Stop your models** in the 6.x panel. After the update there is no 6.x left to stop them with.
2. Decide whether to keep what 6.x downloaded. To take it all out (containers, engine images, weights, settings),
   run 6.x's own remover while 6.x is still installed:

   ```bash
   ~/.config/omarchy/plugins/sero.local-ai/bin/omarchy-remove-ai-local
   ```

   Sudoless Docker, which 6.x's setup turned on, stays on; turn it off in Omarchy's Setup > Security if nothing
   else of yours needs it. The app needs Docker that your user can reach, so leave it on to run models with 7.

Then update (`omarchy plugin update sero.local-ai`, or **Update Local AI** in the 6.x panel), open the panel and press
**Get Local AI**.

## What the app does not do yet

| 6.x | 7 with the app |
|---|---|
| NVIDIA, Intel Arc, AMD (ROCm) and CPU-only models | NVIDIA and Intel Arc on Linux. No AMD cards and no CPU-only models yet |
| pi, Claude Code, Codex, OpenCode, omp, Crush, Grok, Copilot, Hermes | pi, Claude Code, Codex, OpenCode |
| A keyed gateway in front of every model | Each engine answers on its own port on `127.0.0.1`; the app's own key guards the app |
| Share a model on your tailnet with `tailscale serve` | Connect your other machines to each other in Machines; each runs the app |
| Models start through a password prompt where Docker refuses your user | Docker must let your user in |

Expect the app to download models again: it keeps them in its own folder and uses a copy found elsewhere only after
checking it.

## Staying on 6.x

If you need something in the left column, stay on the last 6.x release. It keeps working; it gets no new models
or fixes.

```bash
git -C ~/.config/omarchy/plugins/sero.local-ai checkout v6.24.0
```

`omarchy plugin update` moves a plugin to the newest version again, so skip it for this plugin while you stay. To
come back later: `git -C ~/.config/omarchy/plugins/sero.local-ai checkout main`, then update.

## What 6.x left on the machine

After the update these are no longer used by anything. 6.x's remover (above) deletes the first three; the last is
yours to delete.

| Where | What |
|---|---|
| Docker | Containers, networks and images named for each model and its gateway |
| `~/.local/state/omarchy/local-ai` | State: the install id, counts, logs |
| The models folder you chose in 6.x | Weights |
| `/etc/polkit-1` | Only if 6.0 to 6.4 was ever set up here: see [legacy-polkit.md](legacy-polkit.md). Version 7 does not look for these files |

The install counter 6.x could report to is not used by 7: the plugin sends nothing. The app has its own switch, off
by default (README, Privacy and usage reporting).
