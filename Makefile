# test:   what every screen says and what every button asks, against a made-up app; and the usage counter's protocol
# check:  test, plus the manifest (Omarchy's own validator where it is installed)
# render: every screen as a PNG, drawn by Qt with no desktop (needs qml6; OUT=<dir>)
# bundle: the release archive: what an install uses, nothing else
SHELL := /bin/bash
OUT ?= /tmp/local-ai-screens

.PHONY: test check render bundle

BUNDLE = dist/omarchy-local-ai-$(shell jq -r .version manifest.json).tar.gz
RUNTIME = manifest.json LICENSE README.md Panel.qml Body.qml Model.js fonts

test:
	node test/model-test.js
	bash test/usage-anonymous-app-test.sh

check: test
	@jq -e '.id=="sero.local-ai" and (.version|test("^[0-9]+\\.[0-9]+\\.[0-9]+$$")) and .entryPoints.barWidget=="Panel.qml" and (.kinds==["bar-widget"])' manifest.json >/dev/null \
	  && echo "manifest.json: ok" || { echo "manifest.json: not the Local AI bar widget" >&2; exit 1; }
	@for f in $(RUNTIME); do test -e "$$f" || { echo "missing $$f" >&2; exit 1; }; done; echo "runtime files: ok"
	@if command -v omarchy-plugin-validate >/dev/null; then omarchy-plugin-validate . ; else echo "omarchy-plugin-validate: not on this machine, skipped"; fi

render:
	test/render.sh "$(OUT)"

bundle:
	mkdir -p dist
	COPYFILE_DISABLE=1 tar -czf $(BUNDLE) $(RUNTIME)
