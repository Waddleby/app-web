#!/usr/bin/env bash
# Runs the browser tests in the same Linux image as CI, so screenshots match.
# Add --update-snapshots=changed to accept a reviewed visual change.
set -euo pipefail
cd "$(dirname "$0")/.."
image=$(sed -n 's/^ *image: \(mcr.microsoft.com\/playwright.*\)$/\1/p' .github/workflows/test.yml)
mkdir -p e2e/screens playwright-report
docker run --rm --platform linux/amd64 --ipc=host -e CI=1 \
    -v "$PWD:/source:ro" -v "$PWD/e2e/screens:/screens" -v "$PWD/playwright-report:/results" \
    -v waddleby-app-web-npm:/root/.npm "${image:?}" bash -euc '
        mkdir /work && cd /source && tar --exclude=./node_modules --exclude=./test-results --exclude=./dist -cf - . | tar -xf - -C /work
        cd /work && npm ci --ignore-scripts --no-audit --no-fund --engine-strict=false >/dev/null && npm run build >/dev/null
        rm -rf e2e/screens && ln -s /screens e2e/screens
        status=0; npx playwright test --reporter=line --output=/results "$@" || status=$?
        (cd dist && find . -type f | LC_ALL=C sort | xargs sha256sum) > /results/bundle.sha256
        exit $status
    ' -- "$@"
