#!/usr/bin/env bash
# Claim the fresh server in this directory, name the assistant and walk the main path.
set -euo pipefail
address=http://$(docker compose port caddy 8080)
password=$(openssl rand -hex 16)
code=$(docker compose logs --no-color chat | sed -n 's/.*one-time password .*: //p' | tail -1)
curl -fsS -o /dev/null -H 'Content-Type: application/json' -d "{\"bootstrap\":\"$code\",\"password\":\"$password\"}" "$address/v1/settings/login"
# A named assistant skips the setup, which needs a real ChatGPT plan.
key="identity/$(printf 'Name: Pip\nColor: #7A5CFF\n' | sha256sum | cut -d' ' -f1).md"
mkdir -p seed/identity && printf 'Name: Pip\nColor: #7A5CFF\n' > "seed/$key"
tar -C seed --owner=10001 --group=10001 -cf - . | docker compose run --rm -T --no-deps archive -xf -
docker compose exec -T postgres psql -qX -v ON_ERROR_STOP=1 -U postgres -d assistant \
  -c "UPDATE assistant.chat_automation SET identity_key='$key',identity_rev=1"
env -i PATH="$PATH" HOME="$HOME" CI="${CI:-}" WADDLEBY_TEST_PASSWORD="$password" node "$(dirname "$0")/../../e2e/server.mjs" "$address"
