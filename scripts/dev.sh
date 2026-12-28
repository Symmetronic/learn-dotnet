#!/bin/bash
set -uo pipefail
set -m

stop_all() {
  trap - EXIT INT TERM
  for process_group in $(jobs -p); do
    kill -- "-$process_group" 2>/dev/null
  done
  wait
}

prefix_lines_until_the_process_ends() {
  trap '' TERM
  exec sed --unbuffered "s/^/[$1] /"
}

start() {
  local name="$1"
  shift
  "$@" < /dev/null 2>&1 | prefix_lines_until_the_process_ends "$name" &
}

trap stop_all EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

start backend npm run dev:backend
start frontend npm run dev --workspace=frontend
wait -n
