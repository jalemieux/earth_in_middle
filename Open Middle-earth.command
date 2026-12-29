#!/bin/zsh
# Finder and interactive shells need not share the same PATH.
set -eu
cd "${0:A:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:$HOME/.local/bin:$PATH"
if ! command -v node >/dev/null; then
  printf 'The atlas needs Node.js 22.13 or newer. See README.md for setup.\n' >&2
  exit 1
fi
exec node tools/open.mjs "$@"
