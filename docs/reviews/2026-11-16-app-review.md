# App review — 16 November 2026

## Scope and limits

Reviewed the local Next.js app structure, authentication and store, sync/offline paths, backup/restore, AI endpoints and redaction, sharing, search, service worker, database migrations, browser extension, build configuration and representative feature code/tests. This was a source and automated-check review, not a manual walkthrough of every screen. Live Supabase policies/settings, production infrastructure, paid API calls and Android device behavior were not exercised. Existing uncommitted feature work was preserved.

## Changes made

1. **Privacy: AI data redaction.** `lib/askdata.ts` previously included `prof.workShare.code` and the `alexa` linking settings. Excluded both so Ask and Alexa tools cannot pass these credentials to the model. This does not remove secrets embedded by users in free-text notes; a schema-based allowlist and explicit AI disclosure would improve that boundary.
2. **Request validation.** Added `lib/askrequest.ts` and used it in `/api/ask`. Null bodies, non-array messages, null message entries and invalid roles/content now get a 400 rather than throwing outside the API error handler. The date inserted in the prompt is restricted to a date-shaped string.
3. **Large AI settings.** Settings longer than 60,000 characters were truncated and then JSON-parsed, causing a syntax error. Oversized responses now return an actionable error; callers can select specific fields.
4. **Offline response correctness.** `public/sw.js` now falls back to the HTML app shell only for navigation. Failed image or other asset requests no longer receive HTML. API requests bypass the cache, cache writes are attached to the event lifetime, and cache write failure does not invalidate a successful network response. Bumped the cache version.
5. **Drag lifecycle.** `PointerSort` now removes the delayed click-suppression listener and clears its timeout on unmount and before replacing it. This addresses the unhandled timer exception observed during tests.
6. **Search correctness and small optimization.** Removed duplicate organization/vendor and quote sources. These collections are scanned once, results do not repeat, and matching rows reuse their searchable text for snippets.
7. **Password consistency.** Password changes now use `MIN_PASSWORD` (10) in submit validation, matching signup and the existing HTML input constraint; previously the handler accepted six characters.

Added regression coverage for chat validation, oversized settings, credential redaction, worker routing and duplicate search results.

## Remaining findings, in priority order

### High: isolate asynchronous work by account

`lib/store.tsx` uses module-level mutable `uid`, while saves, file uploads, offline replay and backups can await network/crypto work. Authentication changes clear refs but do not cancel or invalidate every operation already running. For example, replay selects pending files for one user and subsequently uploads through helpers that read the current global user ID. An account change during the await can target another account or apply stale results. Row-level security checks the active account, not the original intent of an operation.

Capture a user ID and session generation at operation start; add explicit owner filters and check the generation after awaits before writes or state changes. Cancel/drain old operations when signing out or switching accounts. Add delayed-response tests for switching accounts during saves, uploads, restore and backup. This needs a coordinated store refactor, not an isolated guard.

### High: namespace offline queues and photo caches by owner

`lib/offline.ts` outbox keys are `store:id`, although records contain a `uid`. Two accounts importing the same attachment IDs can overwrite each other's queued entries. `doneFile` deletes by key, so an older upload completing can also remove a newer queued edit under the same key.

`lib/photocache.ts` memory and IndexedDB caches likewise use attachment IDs without an account namespace. Account imports can reuse IDs, allowing an old account's cached image to be displayed for another account. IndexedDB connections are opened repeatedly and are not closed.

Use `(uid, store, id)` keys, version queue entries, acknowledge only the uploaded version, migrate existing queued files safely, and close/reuse database connections. Include account-switch and same-ID tests.

### High: make restore recoverable

`lib/backup.ts:applyBackup` accepts any non-array object, replaces section data, clears files and then uploads replacements sequentially. A valid JSON object that is not an app backup can therefore replace data. A failure after clearing attachments leaves a partial restore.

Add a versioned backup format and schema validation, create a recovery backup before replacement, stage/verify replacement files before deleting old ones, and track resumable restore progress. Do not simply change the order without accounting for reused IDs and references.

### High: put a real budget on the paid AI endpoint

`/api/ask` authenticates users and limits individual message count/length, but has no durable per-user rate limit or daily quota. It permits 60 messages of 20,000 characters, up to 12 model steps and 16,000 output tokens per step. Those are per-request bounds, not protection against repeated calls. The SDK timeout/retry policy is not aligned explicitly with the 120-second route duration.

Add a shared rate limiter, daily token/cost allowances, an aggregate request byte limit before JSON parsing, a total deadline with abort propagation and usage recording. Choose limits from actual usage. The new parser fixes malformed bodies, not cost control.

### Medium: handle remote section deletions during sync

`StoreProvider.pull` compares sections returned by the server against local timestamps but does not remove local sections missing from the server. A section removed on another device can remain visible until reload and may later be recreated by a local edit.

Reconcile missing keys only after a successful complete listing, preserve dirty/sending sections, and test deletion alongside simultaneous local edits. Check pagination before treating a missing row as a deletion.

### Medium: data model and initial download costs

The build reports **510 kB first-load JS** for the main app and **511 kB** for Work access (Next's reported figures, not a device performance measurement). `Shell.tsx` eagerly imports finance, health, planner and timer modules because these pages and background helpers depend on each other.

Extract pure helpers and background effects from page modules, then load feature pages independently. Measure mobile startup and interaction latency after each change. For very large word lists, a whole-section JSON row still means full serialization, merge and upload for a small edit. Move high-volume records to normalized tables with row IDs, indexes and pagination as scale warrants.

### Medium: broad service-worker caching

The worker still caches all successful same-origin GET responses outside `/api/`, including potentially large downloads and Next navigation payload variants. There is no size/age eviction policy. Restrict caching to deliberate resource classes, bound the cache, and test App Router RSC/navigation variants offline. Browser cache behavior should be verified on a real installed PWA.

### Medium: build and repository hygiene

- `build:mobile` temporarily moves `app/api` with a shell command and no signal-safe restoration. A cancellation can leave the source tree altered. Replace it with an isolated build directory or a script with reliable cleanup; do not allow concurrent web/mobile builds against the same tree.
- The root contains a backup ZIP; downloads include an APK of roughly 14 MB. Keep user backups outside the repository and publish binaries as explicit release artifacts. Check contents before removing anything. Nothing was deleted during this review.
- `.gitignore` has a malformed comment and ignores `.env*`, including the documented `.env.example`. Keep an explicit exception for the example file.
- The production build warns that the Next ESLint plugin is missing and that `metadataBase` defaults to localhost. Add the official lint integration and configure a canonical site URL for share metadata.

## Test failures to reconcile

Before these changes: **725 passed, 12 failed across 10 files** (737 total); the first run also reported an unhandled drag timeout exception. TypeScript and lint passed. A second baseline run reproduced all 12 failures. Do not treat this as a green release.

| Test file | Failure area | Review interpretation |
| --- | --- | --- |
| `attendance.test.ts` | Attendance absent from the tested Contacts tab | Attendance is present in the Team status tabs; confirm intended navigation and test that user flow. |
| `dishes.test.ts` | Renaming changes serialized meal-plan text | The current serializer adds explicit AND separators; determine whether preserving old representation is required. |
| `exp-sections.test.ts` | Expense form field grouping | Configuration and expected grouping differ. Verify desired form layout. |
| `exp-zero.test.ts` | Tags expected under More details | Current field configuration and expectation disagree; amount and bank-account validation tests pass. |
| `lists-overview.test.ts` | Missing Clothing summary | Check intended overview coverage and restore the entry or update the product requirement. |
| `render.test.ts` (two) | Dish fields and daily cool-down display | Expected schema/markup differs from current behavior; exercise the complete editor before updating expectations. |
| `scope-all-tab.test.ts` | Vision/Goals/Todo grouping | Current heading order differs; verify all expected records remain discoverable. |
| `team-tab.test.ts` (two) | Source-code substring assertions | Tests expect implementation strings; one expects `extraGroups` in Crud even though it moved to `components/crud/GroupedCards.tsx`. Replace these assertions with rendered behavior tests. |
| `today-diet.test.ts` | `PohaTea` versus `Poha and Tea` | The readable conjunction follows current plan formatting; likely a stale expectation. |
| `ven-sections.test.ts` | Vendor category grouping | Reconcile configuration with the newer organization/contact forms. |

Some failures are likely obsolete assertions, but they should not all be dismissed or mechanically updated. Set the intended user-visible behavior first. The review leaves these product decisions visible.

## What to improve or remove

- **Prioritize reliability before new modules:** account isolation, safe restore, offline replay and a green suite come first.
- **Simplify forms:** keep a small essential section, then optional details with clear labels; retain existing data when hiding rarely used fields.
- **Simplify navigation:** offer a small customizable set of primary destinations and put infrequent collections behind a library view. Keep Personal/Work context visible and consistent.
- **Add recovery:** undo or soft deletion for ordinary records; stronger confirmation and recovery backups for bulk/destructive actions.
- **Clarify the lock screen:** it dismisses on any tap/key and does not authenticate. Name it a privacy cover/screensaver so users do not confuse it with the encrypted vault or device lock.
- **Remove duplication:** duplicate source scans were fixed; next consolidate repeated form/table/group rendering and money/date/filter logic into typed feature modules. Continue the existing Crud extraction in small steps.
- **Remove brittle test patterns:** source substring checks and exact HTML layout assertions should become interaction tests with accessible labels. Keep narrow schema tests where ordering is itself a requirement.
- **Avoid speculative feature deletion:** no usage evidence supports removing Alexa, finance, health or other complete modules. Make optional integrations opt-in and use usage evidence to decide what to retire.
- **Improve accessibility:** audit keyboard reordering alternatives, modal focus/return, icon button names, validation focus and chart alternatives in a browser. These are follow-up checks, not verified failures from this source review.

## Validation

- Baseline typecheck and lint: passed.
- Production build: passed; 213 static pages generated. Warnings noted above.
- Focused drag/worker/chat lookup tests: 18 passed in the first targeted run.
- Updated privacy/chat/worker/search/security tests: 16 passed in the subsequent targeted run.
- Final full-check results are recorded below after completion.

Final `npm run check` completed: TypeScript passed; **732 tests passed and the same 12 pre-existing tests failed** (744 total). All seven added regression tests passed. The final run did not report the earlier unhandled drag timeout exception. Final `npm run lint` and `git diff --check` passed. No production deployment, database migration, data deletion or dependency upgrade was performed.
