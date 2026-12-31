#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
ulimit -s 65536
shiki fmt --check
shiki fmt --check examples
shiki fmt --check validation
shiki test
shiki prove src/coefficient_laws.shiki
shiki prove src/bounds.shiki
shiki prove src/linear_bounds.shiki --proof-terms --trust checked
(cd validation/property && shiki lock && shiki test --frontend stage0)
shiki run examples/guide --frontend stage0
mkdir -p docs
shiki build examples/playground --target js --frontend stage0 -o docs/engine.mjs
python3 scripts/compare.py
node scripts/bench.mjs
