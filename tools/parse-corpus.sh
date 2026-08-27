#!/bin/sh
# Parsea todos los .ray del repo raylang con la gramática y falla si alguno
# produce un árbol con ERROR. Es la guarda de dogfooding: la gramática debe
# aceptar el corpus real del lenguaje (examples/, selfhost/, packages/, …).
#
# Uso: sh tools/parse-corpus.sh [ruta-al-repo-raylang]
set -eu

corpus_dir="${1:-../raylang}"
if [ ! -d "$corpus_dir" ]; then
  echo "corpus not found: $corpus_dir (pass the raylang repo path)" >&2
  exit 2
fi

list=$(mktemp)
trap 'rm -f "$list"' EXIT
find "$corpus_dir" -name '*.ray' \
  -not -path '*/target/*' -not -path '*/node_modules/*' > "$list"

total=$(wc -l < "$list" | tr -d ' ')
echo "parsing $total .ray files from $corpus_dir"

failures=$(npx tree-sitter parse -q --paths "$list" 2>/dev/null | wc -l | tr -d ' ')
if [ "$failures" -ne 0 ]; then
  echo "FAIL: $failures file(s) with parse errors:" >&2
  npx tree-sitter parse -q --paths "$list" 2>/dev/null >&2
  exit 1
fi
echo "OK: $total/$total files parse clean"
