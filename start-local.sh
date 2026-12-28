#!/usr/bin/env bash
# start-local.sh: run the game on your own PC for free (Git Bash on Windows, macOS or Linux).
#
#   bash start-local.sh              the game at http://localhost:3000, using a marketplace on this PC
#   bash start-local.sh --live-shop  use the live marketplace instead (wallet sign-in only works on the live site)
#
# For the marketplace on this PC, run Tanazolab's calgary-gta/start-local.sh in a second window
# (add --testnet there for wallet sign-in). The game plays without it; only marketplace items need it.
# Phones on the same Wi-Fi can play at http://<this PC's address>:3000.
set -euo pipefail
cd "$(dirname "$0")"

node -e 'const [a,b]=process.versions.node.split(".").map(Number); process.exit(a>22||(a===22&&b>=12)||(a===20&&b>=19)?0:1)' 2>/dev/null || {
  echo "The game needs Node.js 20.19+ or 22.12+ (found: $(node -v 2>/dev/null || echo none)). Get it from nodejs.org." >&2
  exit 1
}

market="${VITE_MARKET_URL:-http://localhost:4030}"
for arg in "$@"; do
  case "$arg" in
    --live-shop) market=https://calgary-gta-marketplace.onrender.com ;;
    -h|--help) sed -n '2,9p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "Unknown option: $arg (try --help)" >&2; exit 1 ;;
  esac
done

if [ ! -d node_modules ]; then
  echo "Installing the game's packages (first run only, a minute or two)..."
  npm install --no-audit --no-fund --loglevel=error
fi

echo "Game: http://localhost:3000    Marketplace: $market"
VITE_MARKET_URL="$market" exec npm run dev
