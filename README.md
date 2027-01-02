# Waddleby Web

The browser client for [Waddleby](https://waddleby.app/), covering chat, approvals, setup and settings. It runs in its own small container next to the [backend](https://github.com/Waddleby/backend). A proxy joins both at one address with one sign-in.

## Develop

Use Node 26 and a running [Waddleby server](https://waddleby.app/docs/).

```sh
npm ci --ignore-scripts
WADDLEBY_SERVER=http://127.0.0.1:8080 npm run dev
```

Vite serves the client and forwards API calls and the chat socket to your server. Edits appear immediately. Passkeys and OAuth sign-in need the server's own address. For those, build the container and let a local installation use it.

```sh
docker build -t waddleby-web:local .
WADDLEBY_WEB_IMAGE=waddleby-web:local docker compose up -d web   # in the backend
```

## Where things live

| Path | Contents |
| --- | --- |
| `src/api` | Requests, the chat socket, file transfer and types generated from the server contract |
| `src/ui` | Elements, dialogs, icons and chat layout shared by every view |
| `src/workspace` | Chat, For You, tasks, artifacts, activity and voice. `prompts.ts` holds everything that waits for the owner, `review.ts` opens an approval, `store.ts` holds the open workspace and `sync.ts` refreshes it |
| `src/settings` | Settings pages, connector forms and permissions |
| `src/setup` | First run and the hatching egg |
| `contract` | The API schemas the types are generated from. `window.json` names the oldest server interface this app works with |
| `main.go` | Serves the built files with the policies in `headers.json`. It holds no secrets and calls nobody |

New code is TypeScript. Older views are still JavaScript. Convert one when you make a substantial change to it. The linter covers both. The type checker covers `.ts` files.

## Check

```sh
npm run lint && npm run types
npm test               # components against the real page markup
npm run build
npm run e2e            # main paths in a browser
```

The browser tests need Chrome once, from `npx playwright install chromium`. They answer every request from [fixtures](e2e/fixtures.ts) that are validated against the contract.

## Follow an API change

Take the schemas from any backend commit, also from an open pull request. The type checker points at what the client has to handle.

```sh
npm run contract -- ../backend my-branch
```

It does not matter which side merges or ships first. The app works with the last two server releases, so use something new only if the server offers it, for example through `capabilities.features`. CI opens the container on both releases. Raise `needs` in `contract/window.json` when older servers no longer matter. Outside the window the app says which side to update.

## Release

```sh
npm run release -- 0.20.0 notes.txt
```

This signs a tag on the current main and pushes it. There is no pull request, and the tag is the version. The [release workflow](.github/workflows/release.yml) checks the signature, builds the container twice, compares both, publishes `ghcr.io/waddleby/web` for AMD64 and ARM64 with signed provenance and prints its digest. Installations can switch to it at once. The next backend release picks it up by itself.

Every merge to main also publishes `ghcr.io/waddleby/web:main`, built once and signed. It is for trying changes before a release and can need a server that is not released yet.

Tags are permanent. Fix a bad release with a new version.

## License

The code is licensed under the [Apache License 2.0](LICENSE). See [NOTICE](NOTICE) for third-party materials.

The license does not cover our artwork: Pip, the app icons, the logo, and our own pictures and screenshots. Here that is Pip in `public`, and the drawings of Pip and the egg in `src/ui/bird.ts` and `src/setup/hatch.js`. All rights to it are reserved. You may use it unchanged to build, run, contribute to and pass on Waddleby itself, including its container images. You may not use it for another product, or to make a changed version look like the official Waddleby. See [ARTWORK.md](ARTWORK.md) for the marks of other services.
