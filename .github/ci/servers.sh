#!/usr/bin/env bash
# Open this web app on the last two server releases, each with its own Compose
# files. Usage: servers.sh IMAGE
set -euo pipefail
image=$1 tested=0
root=$(cd "$(dirname "$0")/../.." && pwd)
# Every version so far is a prerelease, so they all count.
tags=$(gh api 'repos/Waddleby/backend/releases?per_page=10' --jq '[.[] | select(.draft == false)][:2][].tag_name')
[[ -n $tags ]]
for tag in $tags; do
  work=$(mktemp -d)
  gh release download "$tag" --repo Waddleby/backend --dir "$work" --pattern "waddleby-$tag.tar.gz"
  tar -xzf "$work/waddleby-$tag.tar.gz" -C "$work"
  # The files decide, and only these releases may still have the web app built in.
  if [[ ! -f $work/waddleby-$tag/deploy/routes.json ]]; then
    [[ $tag =~ ^v0\.1\.0-beta\.([0-9]|1[0-5])$ ]] || { echo "::error::$tag has no separate web app"; exit 1; }
    echo "SKIP $tag has the web app built in"
    continue
  fi
  export WADDLEBY_WEB_IMAGE=$image WADDLEBY_PORT=0 COMPOSE_PROJECT_NAME="wb${tag//[^0-9a-z]/}"
  # Commands in here must not read the rest of a list, so none gets an input.
  (cd "$work/waddleby-$tag" && python3 deploy/prepare.py && docker compose pull --quiet --ignore-pull-failures &&
    docker compose up -d --no-build --wait --wait-timeout 90 && bash "$root/.github/ci/open.sh") </dev/null
  (cd "$work/waddleby-$tag" && docker compose down -v --timeout 5) </dev/null
  tested=$((tested + 1))
done
echo "Tested $tested server releases"
