# Waddleby Web

The browser client for [Waddleby](https://waddleby.app/), covering chat, approvals, setup and settings. The [backend](https://github.com/Waddleby/backend) compiles the built files into its server, so an installation has one address, one sign-in and nothing else to host.

## Develop

Use Node 26 and a running [Waddleby server](https://waddleby.app/docs/).

```sh
npm ci --ignore-scripts
WADDLEBY_SERVER=http://127.0.0.1:8080 npm run dev
```

Vite serves the client and forwards API calls and the chat socket to your server. Edits appear immediately. Passkeys and OAuth sign-in need the server's own address. For those, build the client into a local backend.

```sh
npm run build
cd ../backend
go work init . ../app-web   # go.work is ignored by Git
```

## Where things live

| Path | Contents |
| --- | --- |
| `src/api` | Requests, the chat socket, file transfer and types generated from the server contract |
| `src/ui` | Elements, dialogs, icons and chat layout shared by every view |
| `src/workspace` | Chat, For You, tasks, artifacts, activity and voice. `prompts.ts` holds everything that waits for the owner, `review.ts` opens an approval, `store.ts` holds the open workspace and `sync.ts` refreshes it |
| `src/settings` | Settings pages, connector forms and permissions |
| `src/setup` | First run and the hatching egg |
| `contract` | The API schemas from a pinned backend commit |
| `dist` | The released bundle. Only a release changes it |

New code is TypeScript. Older views are still JavaScript. Convert one when you make a substantial change to it. The linter covers both. The type checker covers `.ts` files.

## Check

```sh
npm run lint && npm run types
npm test               # components against the real page markup
npm run build
npm run e2e            # main paths in a browser
```

The browser tests build the page themselves and leave `dist` alone. They need Chrome once, from `npx playwright install chromium`. They answer every request from [fixtures](e2e/fixtures.ts) that are validated against the contract.

## Follow an API change

Merge the backend change first, then pin its commit. The type checker points at what the client has to handle.

```sh
npm run contract -- ../backend origin/main
```

## Release

1. Set the version with `npm version --no-git-tag-version 0.2.0`, run `npm run build`, and open a `chore(release): v0.2.0` pull request with the changed `dist`. CI rebuilds it and rejects any difference.
2. Sign the merged commit with `git tag -s v0.2.0 -m "Waddleby Web v0.2.0"` and push only that tag. The [release workflow](.github/workflows/release.yml) checks the signature, rebuilds the bundle again and publishes it with signed provenance.
3. Dependabot opens the backend update within a day. To do it now, run `go get github.com/Waddleby/app-web@v0.2.0` in the backend. The backend merge queue decides whether the pair works together, and reverting that commit rolls the client back.

Tags are permanent. Fix a bad release with a new version.

## License

The code is licensed under the [Apache License 2.0](LICENSE). See [NOTICE](NOTICE) for third-party materials.

The license does not cover our artwork: Pip, the app icons, the logo, and our own pictures and screenshots. Here that is Pip in `public` and `dist`, and the drawings of Pip and the egg in `src/ui/bird.ts` and `src/setup/hatch.js`. All rights to it are reserved. You may use it unchanged to build, run, contribute to and pass on Waddleby itself, including its container images. You may not use it for another product, or to make a changed version look like the official Waddleby. The marks of other services have [their own sources](ARTWORK.md).
