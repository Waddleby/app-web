#!/usr/bin/env bash
# The backend compiles in the committed dist/. Source changes leave it alone.
# Any commit that touches it must contain exactly what this source builds.
set -euo pipefail
version=$(node -p "require('./package.json').version")
if [[ ${1:-} != --release && ${BASE:-} =~ ^[0-9a-f]{40}$ ]]; then
    before=$({ git show "$BASE:package.json" 2>/dev/null || echo '{}'; } | node -p "JSON.parse(require('fs').readFileSync(0)).version")
    if git diff --quiet "$BASE" HEAD -- dist && [[ $before == "$version" ]]; then
        echo "The release bundle is unchanged"
        exit 0
    fi
fi
npm run build
if [[ -n $(git status --porcelain -- dist) ]]; then
    git status --short -- dist
    echo "::error::dist/ differs from a clean build. Run npm run build with the locked dependencies and commit the result."
    exit 1
fi
echo "dist/ matches a clean build of $version"
