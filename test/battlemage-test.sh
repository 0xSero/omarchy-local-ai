#!/bin/bash
# Every Battlemage card the backend lists by PCI id reaches its recipes: its product name normalizes to the card's
# match name and its memory to the card's vramGb (Lunar Lake's iGPU by host RAM), so a B580 finds a B580 recipe.
set -euo pipefail
ROOT=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
sed '/^paths "\$HOME"$/,$d' "${BACKEND:-$ROOT/bin/omarchy-local-ai}" >"$TMP/functions"
source "$TMP/functions"
export PANEL=$ROOT
RECIPES=$TMP/recipes.json
paths "$TMP/home"
jq -n '{hardware:{
  b580:{match:{backend:"intel-xpu",names:["arcb580"],vramGb:12},recipes:[]},
  b570:{match:{backend:"intel-xpu",names:["arcb570"],vramGb:10},recipes:[]},
  b60:{match:{backend:"intel-xpu",names:["arcprob60"],vramGb:24},recipes:[]},
  b50:{match:{backend:"intel-xpu",names:["arcprob50"],vramGb:16},recipes:[]},
  b70:{match:{backend:"intel-xpu",names:["arcprob70"],vramGb:32},recipes:[]},
  lnl:{match:{backend:"intel-xpu",names:["arc140v"],vramGb:32,unifiedMemory:true},recipes:[]}
}}' >"$RECIPES"
nvidia() { :; }
amd() { echo '[]'; }
cpu() { echo '[]'; }
docker_reachable() { return 1; }
failed=0
check() {
  local name=$1 rc; shift
  set +e
  (set -e; "$@") >"$TMP/out" 2>&1
  rc=$?
  set -e
  if ((rc == 0)); then echo "ok - $name"; else echo "not ok - $name"; cat "$TMP/out"; failed=$((failed + 1)); fi
}
# the product and memory intel() prints for a PCI device id, read from its case table
listed() {
  sed -n '/^intel() {/,/^}/p' "${BACKEND:-$ROOT/bin/omarchy-local-ai}" | sed -n "s/^ *$1) product=\"\([^\"]*\)\" mib=\([0-9]*\) ;;/\1\t\2/p"
}
matches() {
  local id=$1 want=$2 row
  row=$(listed "$id")
  [[ -n $row ]]
  intel() { printf 'null\t/dev/dri/renderD128\t0\t%s\n' "$row"; }
  [[ $(gpus none | jq -r '.[0].hw') == "$want" ]]
}
check 'a B580 (8086:e20b) is the B580 card' matches e20b b580
check 'a B570 (8086:e20c) is the B570 card' matches e20c b570
check 'a Pro B60 (8086:e211) is the Pro B60 card' matches e211 b60
check 'a Pro B50 (8086:e212) is the Pro B50 card' matches e212 b50
check 'a Pro B70 (8086:e223) is still the Pro B70 card' matches e223 b70
# a 32 GB Lunar Lake laptop (MemTotal ~30 GiB) is the 140V card; one with 16 GB is not
MEMINFO=$TMP/meminfo
echo 'MemTotal:       31457280 kB' >"$MEMINFO"
check 'a Lunar Lake iGPU (8086:64a0) with 32 GB is the Arc 140V card' matches 64a0 lnl
echo 'MemTotal:       15728640 kB' >"$MEMINFO"
check 'a Lunar Lake iGPU with 16 GB is not offered the 32 GB card' matches 64a0 ""
((failed == 0))
