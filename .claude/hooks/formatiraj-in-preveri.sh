#!/usr/bin/env bash
# Hook PostToolUse (Edit|Write): spremenjeno datoteko formatira in preveri z linterjem.
#   frontend/delavnica-web/src: Prettier, za .ts in .html še ESLint
#   backend/delavnica-api/src:  Checkstyle (Java nima formatterja, zamik in dolžino vrstic preveri Checkstyle)
# Napake izpiše na stderr in vrne kodo 2, da jih agent dobi nazaj in jih popravi.
set -uo pipefail

koren="${CLAUDE_PROJECT_DIR:-$(git rev-parse --show-toplevel)}"
frontend="$koren/frontend/delavnica-web"
backend="$koren/backend/delavnica-api"

datoteka=$(jq -r '.tool_input.file_path // .tool_response.filePath // empty')
[[ -n "$datoteka" && -f "$datoteka" ]] || exit 0

case "$datoteka" in
	"$frontend"/src/*.ts | "$frontend"/src/*.html | "$frontend"/src/*.scss | "$frontend"/src/*.css | "$frontend"/src/*.json)
		cd "$frontend" || exit 0
		if ! izpis=$(node_modules/.bin/prettier --write --log-level warn "$datoteka" 2>&1); then
			printf 'Prettier ne more formatirati %s (verjetno sintaksna napaka):\n%s\n' "$datoteka" "$izpis" >&2
			exit 2
		fi
		case "$datoteka" in
			*.ts | *.html)
				if ! izpis=$(node_modules/.bin/eslint --no-warn-ignored "$datoteka" 2>&1); then
					printf 'ESLint je našel napake. Popravi jih v kodi, ne v eslint.config.js:\n%s\n' "$izpis" >&2
					exit 2
				fi
				;;
		esac
		;;
	"$backend"/src/*.java)
		cd "$backend" || exit 0
		if ! izpis=$(./mvnw -B -q checkstyle:check 2>&1); then
			krsitve=$(grep -E '\.java:\[[0-9]+' <<<"$izpis" | head -40)
			printf 'Checkstyle je našel kršitve. Popravi jih v kodi, ne v checkstyle.xml:\n%s\n' "${krsitve:-$(tail -20 <<<"$izpis")}" >&2
			exit 2
		fi
		;;
esac
exit 0
