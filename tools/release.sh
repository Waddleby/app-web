#!/usr/bin/env bash
# Release the web app from main. No pull request: the signed tag is the version.
# npm run release -- 0.20.0 notes.txt
set -euo pipefail
version=v${1:?version, such as 0.20.0} notes=${2:?file with the notes}
[[ $version =~ ^v[0-9]+\.[0-9]+\.[0-9]+(-(alpha|beta|rc)\.[0-9]+)?$ && -s $notes ]] || { echo "Give a version and a file with notes." >&2; exit 1; }
# Older versions had no container, and the server does not look for one.
[[ ! $version =~ ^v0\.1?[0-9]\. ]] || { echo "The first version with a container is 0.20.0." >&2; exit 1; }
repo=Waddleby/app-web
git fetch --quiet origin main
commit=$(git rev-parse origin/main)
if git ls-remote --exit-code --tags origin "refs/tags/$version" >/dev/null; then echo "$version exists. Tags are permanent." >&2; exit 1; fi
last=$(gh release view --repo "$repo" --json tagName --jq .tagName)
echo "$repo $version from ${commit:0:7}, after $last:"
git log --oneline "$last..$commit" 2>/dev/null || true
if [[ ${YES:-} != 1 ]]; then read -rp "Sign and publish? [y/N] " answer; [[ $answer == y ]] || exit 1; fi
{ echo "Waddleby Web $version"; echo; cat "$notes"; } | git tag --sign "$version" "$commit" --cleanup=verbatim --file=-
git push origin "refs/tags/$version"
for _ in {1..30}; do
  run=$(gh run list --repo "$repo" --workflow release.yml --branch "$version" --limit 1 --json databaseId --jq '.[0].databaseId // empty')
  if [[ -n $run ]]; then break; fi
  sleep 2
done
gh run watch "${run:?The release did not start}" --repo "$repo" --exit-status --interval 5 >/dev/null
gh release view "$version" --repo "$repo" --json url --jq .url
