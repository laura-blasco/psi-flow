#!/usr/bin/env bash
# Roda migrações + testes pgTAP num Postgres comum (sem Docker/Supabase CLI).
# Uso: DATABASE_URL=postgres://... scripts/db/test-plain.sh
# O banco indicado é APAGADO e recriado. Use apenas um banco descartável.
set -euo pipefail
: "${DATABASE_URL:?defina DATABASE_URL apontando para um banco descartável}"
cd "$(dirname "$0")/../.."

db_name="${DATABASE_URL##*/}"
admin_url="${DATABASE_URL%/*}/postgres"
psql "$admin_url" -v ON_ERROR_STOP=1 -q -c "drop database if exists \"$db_name\";" -c "create database \"$db_name\";"

psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q -f scripts/db/supabase-shim.sql
for f in supabase/migrations/*.sql; do
  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q -f "$f"
done
pg_prove -d "$DATABASE_URL" supabase/tests/database/*.test.sql
