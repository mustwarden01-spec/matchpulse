#!/usr/bin/env bash
set -euo pipefail
run() { psql -v ON_ERROR_STOP=1 -q "$@"; }
run -f tests/sql/shim.sql
for f in supabase/migrations/*.sql; do run -f "$f"; done
run -f tests/sql/api_guard.sql
# Eşzamanlılık: 10 paralel istekten yalnızca 1'i izin almalı
D=$(TZ=Europe/Istanbul date +%F)
for i in $(seq 10); do run -tAc "select api_claim('fixtures?date=$D&timezone=Europe/Istanbul','00000000-0000-0000-0000-000000000001',80)" > /tmp/claim$i & done
wait
[ "$(cat /tmp/claim* | grep -c '^t$')" = 1 ] || { echo "Eşzamanlılık testi başarısız"; exit 1; }
run -f tests/sql/rls.sql
echo "SQL testleri geçti"
