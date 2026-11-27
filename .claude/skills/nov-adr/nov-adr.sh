#!/usr/bin/env bash
# Ustvari nov ADR iz predloge docs/adr/adr-template.md z naslednjo zaporedno številko.
# Uporaba: .claude/skills/nov-adr/nov-adr.sh "Naslov odločitve"
set -euo pipefail

naslov="${1:?Uporaba: nov-adr.sh \"Naslov odločitve\"}"
mapa="$(git rev-parse --show-toplevel)/docs/adr"

zadnja=$(find "$mapa" -maxdepth 1 -name '[0-9][0-9][0-9][0-9]-*.md' -printf '%f\n' | cut -c1-4 | sort -n | tail -1)
stevilka=$(printf '%04d' $((10#${zadnja:-0} + 1)))

# ime datoteke: brez šumnikov, male črke, besede ločene z vezajem
ime=$(printf '%s' "$naslov" \
  | sed 's/[čćČĆ]/c/g; s/[šŠ]/s/g; s/[žŽ]/z/g; s/[đĐ]/d/g' \
  | tr '[:upper:]' '[:lower:]' \
  | sed -E 's/[^a-z0-9]+/-/g; s/^-+//; s/-+$//')
datoteka="$mapa/$stevilka-$ime.md"

if [[ -e "$datoteka" ]]; then
  echo "Datoteka že obstaja: $datoteka" >&2
  exit 1
fi

# prva vrstica predloge je naslov, ostalo se prepiše
{ printf '# %s\n' "$naslov"; tail -n +2 "$mapa/adr-template.md"; } > "$datoteka"
echo "$datoteka"
