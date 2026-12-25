#!/bin/bash
# Builds docs/menu.wasm: Villain Wear's own menu (cac-menu/web) from the Wear source tree given, or the usual one.
set -euo pipefail
OUT=$(dirname "$(readlink -f "$0")")/../docs/menu.wasm; W=${1:-$HOME/vw-wt/fit-web}; cd "$W"
RUSTFLAGS="--remap-path-prefix=$HOME=/build" ~/.cargo/bin/cargo +1.100.1 build --offline --release -p cac-web --target wasm32-unknown-unknown --target-dir ~/vw-wt/target-wasm --config 'profile.release.strip=true' --config 'profile.release.debug=false' --config 'profile.release.lto=true' --config 'profile.release.panic="abort"'
cp ~/vw-wt/target-wasm/wasm32-unknown-unknown/release/cac_web.wasm "$OUT"
