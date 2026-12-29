#!/bin/zsh
set -eu
exec "${0:A:h}/Share Character Guide.command" --stop "$@"
