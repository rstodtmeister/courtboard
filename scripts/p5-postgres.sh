#!/usr/bin/env bash
# An ephemeral private cluster. Never use an existing server, profile or data directory.
set -euo pipefail
cd "$(dirname "$0")/.."
bin=${PG_BIN:-$(pg_config --bindir)}
"$bin/postgres" --version | grep -E 'PostgreSQL\) 17\.'
umask 077
work=$(mktemp -d /tmp/courtboard-p5.XXXXXXXX)
cleanup() {
  if [[ -e "$work/data/postmaster.pid" ]]; then
    "$bin/pg_ctl" -D "$work/data" -m fast -w stop || return 1
  fi
  rm -rf -- "$work"
}
trap cleanup EXIT
trap 'exit 1' HUP INT TERM
"$bin/initdb" -U postgres -D "$work/data" --no-locale -E UTF8 --auth-local=trust --auth-host=reject >/dev/null
"$bin/pg_ctl" -D "$work/data" -l "$work/server.log" -w start \
  -o "-c listen_addresses='' -k $work -c unix_socket_permissions=0700 -c plpgsql.check_asserts=on"
node scripts/p5-db/check.mjs "$work" "$@"
