# Runs inside the db-copy task (see tasks.tf), not on your machine.
set -euo pipefail

tables=$(psql "$DATABASE_URL" -XAtc "select count(*) from pg_tables where schemaname = 'public' and tablename <> 'spatial_ref_sys'")
if [ "$tables" != "0" ]; then
  echo "Target already has $tables tables; refusing to copy over them." >&2
  exit 1
fi

# neon_auth belongs to Neon. Comments are skipped because only an extension's
# owner may comment on it, and on RDS that is not us.
pg_dump "$SOURCE_DATABASE_URL" --no-owner --no-privileges --no-comments --exclude-schema=neon_auth --file=/tmp/dump.sql
psql "$DATABASE_URL" -X -q --set ON_ERROR_STOP=1 --single-transaction --file=/tmp/dump.sql >/dev/null
psql "$DATABASE_URL" -X -q -c "analyze"

count_rows="select table_name, (xpath('/row/c/text()', query_to_xml(format('select count(*) as c from public.%I', table_name), false, true, '')))[1]::text from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE' order by 1"
psql "$SOURCE_DATABASE_URL" -XAtc "$count_rows" >/tmp/source.txt
psql "$DATABASE_URL" -XAtc "$count_rows" >/tmp/target.txt
if ! diff /tmp/source.txt /tmp/target.txt; then
  echo "Row counts differ (source < > target). Was the source still being written to?" >&2
  exit 1
fi
echo "Copied $(wc -l </tmp/target.txt) tables; row counts match."
