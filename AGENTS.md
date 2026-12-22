# Waddleby Web

- State the owner's outcome first and trace one real path from the click to the request and back. The server decides permissions, times, amounts and what an approval covers. The client shows those decisions and never fills in a missing one.
- An approval must show the exact account, destination and content. Closing a dialog decides nothing. An unknown card, question or connector version stays readable with its actions disabled.
- Keep drafts, selections and the command ID through a failed send, a reconnect and a refresh. A retry repeats the same command. Never resend something whose outcome is unknown without telling the owner.
- Write text with `textContent`. The only HTML from the server goes into the sandboxed `/artifact.html` frame, which cannot run scripts. The page runs under a policy that blocks inline scripts and other origins.
- Put shared state in `workspace/store.ts` or `settings/state.ts`. Import what you use. Views import each other, so use function declarations across modules and do no work on import beyond wiring existing elements.
- New files are strict TypeScript and take request and response types from `src/api/contract.ts`. Do not edit that file or widen a type to silence an error.
- Leave `dist` alone outside a release. Look at every changed screenshot before accepting it.
- Use fictional data. Keep real accounts, messages and tokens out of fixtures, traces and screenshots.
