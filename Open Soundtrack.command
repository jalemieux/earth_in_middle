#!/bin/zsh
set -eu
cd "${0:A:h}"
exec "./Open Middle-earth.command" --music "$@"
