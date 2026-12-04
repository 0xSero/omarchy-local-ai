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

## What is the same, and what the app does differently

Version 7 needs Local AI 0.7.15 or newer for the first two rows. With an older app, AMD cards and machines with no
card are told they have nothing to run on, and Crush and Grok are not listed; the app's own update fixes that.

| 6.x | 7 with the app |
|---|---|
| NVIDIA, Intel Arc, AMD and CPU-only models | All four. An AMD card is found without `amd-smi`. The processor's models are offered on a machine with no card that has models of its own; 6.x also listed them beside a card's |
| pi, Claude Code, Codex, OpenCode, omp, Crush, Grok, Copilot, Hermes | All nine, and T3 Code and DeepSeek Harness. The app can also install and update them |
| A keyed gateway in front of every model, on a Docker network of its own | No gateway. Each engine answers on its own port on `127.0.0.1` without a key, so any program of any account on the machine can call it. The app's own key guards the app, not the engines. Claude Code and Codex are offered on an engine that speaks their API itself |
| Share one model on your tailnet with `tailscale serve`, over HTTPS, with the key | The app answers on your tailnet address, and your own machines that run it see each other's models in Machines. There is no HTTPS address and no key on an engine's port |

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
