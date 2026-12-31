#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
npm ci --prefix scripts --ignore-scripts --no-audit --no-fund
k=scripts/node_modules/katex
mkdir -p docs/katex
cp "$k"/dist/katex.min.{css,js} "$k/LICENSE" docs/katex/
cp -r "$k/dist/fonts" docs/katex/
python3 scripts/guide.py
