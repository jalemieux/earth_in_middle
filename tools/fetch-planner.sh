#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
mkdir -p .cache/models
file=.cache/models/Qwen3-1.7B-Q4_K_M.gguf
hash=b139949c5bd74937ad8ed8c8cf3d9ffb1e99c866c823204dc42c0d91fa181897
if [ ! -e "$file" ]; then
  curl -LfsS --retry 3 --max-time 900 -o "$file.part" 'https://huggingface.co/unsloth/Qwen3-1.7B-GGUF/resolve/d7f544eead698dbd1f15126ef60b45a1e1933222/Qwen3-1.7B-Q4_K_M.gguf'
  echo "$hash  $file.part" | shasum -a 256 --check
  mv "$file.part" "$file"
else
  echo "$hash  $file" | shasum -a 256 --check
fi
