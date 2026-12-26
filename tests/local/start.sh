#!/bin/bash
# Starts a throwaway Postgres with the real migrations, then the local API.
set -e
cd "$(dirname "$0")/../.."
BIN=$(ls -d /usr/lib/postgresql/*/bin | tail -1); D=${PGDIR:-/tmp/newspro-pg}
run() { if [ "$(id -u)" = 0 ]; then su postgres -c "$*"; else bash -c "$*"; fi; }
if [ ! -d "$D" ]; then mkdir -p "$D"; [ "$(id -u)" = 0 ] && chown postgres "$D"; run "$BIN/initdb -D $D -U postgres --auth=trust -E UTF8 --locale=C.UTF-8 >/dev/null"; fi
run "$BIN/pg_ctl -D $D status >/dev/null || $BIN/pg_ctl -D $D -o '-p 54329 -k /tmp' -l /tmp/newspro-pg.log -w start >/dev/null"
P="psql -h 127.0.0.1 -p 54329 -U postgres -v ON_ERROR_STOP=1 -q"
$P -c "drop database if exists newspro with (force)" -c "create database newspro"
$P -d newspro -f tests/local/platform.sql
for f in supabase/migrations/*.sql; do case $f in *schedules*) ;; *) $P -d newspro -f "$f";; esac; done
echo "database ready"
