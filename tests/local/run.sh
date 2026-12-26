#!/bin/bash
# Local API on :54321 and the built Worker on :8787.
cd "$(dirname "$0")/../.."
tests/local/start.sh || exit 1
node tests/local/server.mjs > /tmp/newspro-api.log 2>&1 &
npx wrangler dev --config dist/server/wrangler.json --port 8787 --var SUPABASE_URL:http://127.0.0.1:54321 --var SUPABASE_PUBLISHABLE_KEY:local > /tmp/newspro-web.log 2>&1 &
for i in $(seq 40); do curl -s -o /dev/null http://localhost:8787/robots.txt && break; sleep 1; done
