#!/usr/bin/env bash
# Hook PreToolUse (Bash): zavrne nevarne ukaze in branje skrivnosti prek lupine.
# Dopolnjuje pravila "deny" v settings.json, ki primerjajo samo začetek ukaza in ne veljajo za
# datoteke, ki jih ukaz bere (npr. "cat .env", "rm -r -f", "git push origin main --force").
# Koda 2 ukaz prekine, sporočilo na stderr dobi agent.
set -uo pipefail

ukaz=$(jq -r '.tool_input.command // empty')
[[ -n "$ukaz" ]] || exit 0

zavrni() {
	printf 'Ukaz je blokiran: %s. Če je res potreben, ga mora pognati uporabnik sam.\n' "$1" >&2
	exit 2
}

# rm z -r in -f v katerikoli obliki (-rf, -fr, -r -f, --recursive --force)
while IFS= read -r del; do
	if grep -qE -- '-[a-zA-Z]*[rR]|--recursive' <<<"$del" && grep -qE -- '-[a-zA-Z]*f|--force' <<<"$del"; then
		zavrni "rm -rf"
	fi
done < <(grep -oE '(^|[;&|(`[:space:]])rm([[:space:]]+-[^[:space:];&|]+)+' <<<"$ukaz")

# git push s prepisom zgodovine: --force, -f, --force-with-lease ali +veja
grep -qE 'git[^;&|]*[[:space:]]push[^;&|]*[[:space:]](--force|-f([[:space:]]|$)|\+[^[:space:]])' <<<"$ukaz" &&
	zavrni "git push --force"

grep -qE 'git[[:space:]]+reset[^;&|]*--hard' <<<"$ukaz" && zavrni "git reset --hard"

# datoteke .env (ne pa npr. process.env ali env.js)
grep -qE '(^|[[:space:]/="'"'"'<])\.env(\.[^[:space:]/]+)?([[:space:]"'"'"';&|)]|$)' <<<"$ukaz" &&
	zavrni "dostop do datoteke .env"

# zasebni ključi in certifikati
grep -qE '(\.ssh/|id_(rsa|dsa|ecdsa|ed25519)|[[:alnum:]_-]\.(pem|key|p12|pfx|jks)([[:space:]"'"'"';&|)]|$))' <<<"$ukaz" &&
	zavrni "dostop do zasebnega ključa"

# izpis okoljskih spremenljivk, kjer so žetoni (npr. za MCP) in gesla
grep -qE '(^|[;&|[:space:]])(printenv([[:space:]]|$)|env[[:space:]]*($|[;&|]))' <<<"$ukaz" && zavrni "izpis okoljskih spremenljivk"
grep -qE '\$\{?[A-Za-z_]*(TOKEN|SECRET|PASSWORD|GESLO|API_KEY)' <<<"$ukaz" && zavrni "izpis skrivnosti iz okolja"

exit 0
