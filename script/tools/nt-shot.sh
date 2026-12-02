#!/bin/zsh
# desktop-shell acceptance: one frame from the Electron shell (NT_SHOT self-check, desktop/main.mjs).
# Usage: script/tools/nt-shot.sh <out.jpg> [query] [userData dir] [eval js]
#   query     e.g. "day=12&view=door" (passed as NT_QUERY)
#   userData  a fixed folder (NT_USERDATA) for the save-survives-restart check; empty = throwaway
#   eval      JavaScript awaited in the page before the frame (NT_EVAL)
# Needs dist/ built (npm run build). The shell prints "[nt] shot <file> (<ready|timeout>, <bytes>, q<n>)".
set -u
out="$1"; query="${2:-}"; userdata="${3:-}"; js="${4:-}"
cd "$(dirname "$0")/../.."
env NT_SHOT="$out" ${query:+NT_QUERY="$query"} ${userdata:+NT_USERDATA="$userdata"} ${js:+NT_EVAL="$js"} npx electron . 2>&1 | grep -E "^\[nt|rror" | head -20
