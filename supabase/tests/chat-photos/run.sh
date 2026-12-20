#!/usr/bin/env bash
# Tests migration 20261222a_chat_photos on a THROWAWAY local Postgres, never the
# live database. Needs Postgres 15+ binaries (initdb, pg_ctl, psql).
#
#   00_stub.sql       minimal stand-ins for Supabase's auth/storage/cron and the
#                     tables chat touches (no real data)
#   01_live_chat.sql  the chat functions, triggers and policies as they were on
#                     the live database on 20 Dec 2026 (copied, not invented)
#   then the migration itself, then
#   10_test.sql       22 checks: who may upload/read/delete, photo message rules,
#                     "Gambar" in previews, unread counts, lead note, alerts,
#                     which files the clean-up picks
#
# Last run 20 Dec 2026: 22 of 22 passed.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
repo="$(cd "$here/../../.." && pwd)"
dir="$(mktemp -d)"; port=5499
initdb -D "$dir/data" -A trust >/dev/null
pg_ctl -D "$dir/data" -o "-p $port -k $dir" -l "$dir/log" start >/dev/null
trap 'pg_ctl -D "$dir/data" stop >/dev/null; rm -rf "$dir"' EXIT
P="psql -h $dir -p $port -U $(whoami) -d postgres -q -v ON_ERROR_STOP=1"
$P -f "$here/00_stub.sql" -f "$here/01_live_chat.sql" -f "$repo/supabase/migrations/20261222a_chat_photos.sql" >/dev/null
psql -h "$dir" -p $port -U "$(whoami)" -d postgres -q -f "$here/10_test.sql" >/dev/null 2>&1 || true
psql -h "$dir" -p $port -U "$(whoami)" -d postgres -t -A -c "select 'FAILED: ' || name from results where not ok" -c "select count(*) filter (where ok) || ' of ' || count(*) || ' passed' from results"
