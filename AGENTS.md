# Waddleby Web

- State the owner's outcome first and trace one real path from the click to the request and back. The server decides permissions, times, amounts and what an approval covers. The client shows those decisions and never fills in a missing one.
- An approval must show the exact account, destination and content. Closing a dialog decides nothing. An unknown card, question or connector version stays readable with its actions disabled.
- Keep drafts, selections and the command ID through a failed send, a reconnect and a refresh. A retry repeats the same command. Never resend something whose outcome is unknown without telling the owner.
- Write text with `textContent`. The server sends no HTML. The page runs under a policy that blocks inline scripts and other origins, see `headers.json`.
- Add anything unsent or without an answer to `unsent` in `workspace/store.ts`. An update of the app takes it along. What cannot be repeated has to stop the update in `update.ts`.
- Put shared state in `workspace/store.ts` or `settings/state.ts`. Import what you use. Views import each other, so use function declarations across modules and do no work on import beyond wiring existing elements.
- New files are strict TypeScript and take request and response types from `src/api/contract.ts`. Do not edit that file or widen a type to silence an error.
- The app is released without the server and runs with its last two releases. Check `capabilities.features` before using something new, and send a new field only then.
- Use fictional data. Keep real accounts, messages and tokens out of fixtures and traces.
- A test stays only if its failure means real harm that nothing else catches: sign-in, permissions, approvals, secrets, link safety and escaping; messages, drafts, uploads or reconnects that lose, repeat or misdirect something; the backend contract; or the one main path of chat, topics, calls and settings that change access.
- Do not test layout, pictures, wording, small rendering logic, unlikely edge cases, a second case of a covered risk, or a bug only because it once happened. No new test is the normal result. Never wait on real time.
