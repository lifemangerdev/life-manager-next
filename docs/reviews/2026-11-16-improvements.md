# App improvements — 16 November 2026

Implemented the requested improvements while preserving the current form layouts and Today experience. Existing uncommitted feature work remains in place. Changes are local; nothing was deployed and no live database migration was run.

## Reliability and recovery

- Async saves, reads, file uploads, replay, backup operations and share creation capture the initiating account and reject stale work after an account switch. File writes use an explicit owner ID. Authentication resets pending timers and state, while unsent data is retained under its original owner.
- Offline queues use account/store/file keys and revision-aware acknowledgements. Legacy queued files remain readable by their original account. Storage write failures reject instead of silently reporting success.
- Photo caches are partitioned by account, including delayed downloads. Thumbnail database connections close after use.
- Sync reconciles clean sections deleted remotely when the complete server listing is available; it preserves locally dirty sections.
- Ordinary records deleted through the store go to Deleted items. Undo and Restore are available from the recovery bar; permanent removal requires a second action. Generic CRUD, journal and note deletions retain their attachments.
- Generic deletion side effects are grouped into a recovery transaction. Restoring an expense reapplies its balance effect without replacing later payments; related field changes and reparented children are restored where they have not subsequently changed.
- Deleted protected values and related recovery rows use the vault's encryption in backups, offline snapshots and cloud saves.
- Backups have a version marker and validate known records/files before import. Older app exports remain supported. Restore first saves a full recovery backup, uploads replacement files before changing records, and attempts rollback on upload failure. Restores require a connection. Files absent from the imported backup are intentionally retained for recovery rather than bulk-deleted.

## Navigation, context and search

- The sidebar starts with five favorite pages. Pin or unpin the current page in its header, up to seven favorites. All other destinations remain available under All pages.
- Personal, Work or Personal + Work context remains visible alongside save status. Work-only tabs are filtered consistently in navigation.
- Search supports section filters, respects scope, avoids duplicate records, and opens matching generic records by ID. Notes and journal entries open their own detail views. Input updates are deferred from large data matching; empty-result keyboard navigation is guarded.
- Save status reports Saving, Saved, pending files, offline problems or device-storage failures, with Retry sync when needed. The last-save timestamp is available on hover.
- Ask AI and casting can be hidden independently in Settings → All → Optional tools. Existing preferences and integrations are retained by default.
- The dismissible lock overlay is labelled Privacy cover to clarify its behavior.

## Performance and accessibility

- Extracted navigation context and timer helpers from page modules. Feature pages load dynamically, and automatic bulk preloading was removed.
- Next's reported first-load JavaScript fell from about 510 kB to about 316 kB (about 38%). This is a bundle measurement, not a measured phone startup time. Background runtime and the selected page still load their own chunks.
- Long note lists render 60 at a time with Show more; generic CRUD already paginates long lists.
- Service-worker caching excludes APIs, RSC payload variants, downloads and query-bearing navigation. It has a 200-entry cap and still supplies offline navigation fallback.
- Added a skip-to-content link, modal focus trapping/return, and Alt+Up/Down reordering from card controls. Pointer sorting remains available.
- Android static builds run in an isolated temporary checkout, leaving app/api in place even when compilation fails. Environment values are loaded in memory. The staging directory is cleaned after the build.
- Fixed the malformed ignore comment, kept .env.example eligible for tracking, ignored local backup ZIPs, and set a canonical metadata base URL. Configure NEXT_PUBLIC_SITE_URL for another host.

## Test reconciliation

The earlier 12 failures reflected the existing configuration or navigation: role switches, organization/grooming labels, explicit meal joins, Team attendance nesting, expanded dish fields and general cool-down labels. Expectations now follow those choices. Team source-substring checks were replaced with rendered behavior checks, and the Todo navigation test locates its section by heading instead of its ordinal position. No forms were shortened and no Today UI was rebuilt.

New coverage exercises owner changes, same-ID photo caches and offline queues, queued revision acknowledgements, failed restore rollback, malformed backups, deletion accounting, child recovery, vault encryption of deleted records, favorites, and modal keyboard focus.

## Verification and limits

- The full-suite run before the last guard refinements passed all 756 tests.
- Recovery, encrypted deleted data, keyboard focus, offline replay, sync, and sharing received additional focused runs after changes.
- Web production build and the isolated Android static build passed. The Android build needed network access for the app's existing Google Fonts during its clean compilation; an initial restricted attempt failed at font downloads without moving app/api.
- Browser visual verification was unavailable because the browser access host could not be reached. No real Android device, signed APK, live account switch or production database was exercised.
- Deleted-item recovery covers store records and generic deletion transactions. Existing dedicated photo/file deletion and custom cascades should still be treated according to their own confirmations; this change does not promise recovery of every independent binary deletion.
- Recovery backup retention follows the existing backup retention policy; download a recovery copy if it must be kept longer. Rollback after a lost connection is best-effort, with the recovery backup retained.

Final verification results are appended after completion.

Final verification: `npm run check` passed **759 tests in 242 files**, with TypeScript passing. `npm run lint` and `git diff --check` passed. The shared Work view/lazy-loading, vault and restore follow-up passed 12 tests; the final storage/account guard follow-up passed 10 tests. The verified production web build reports about **316 kB** first-load JS for the main app and **317 kB** for Work access. Browser/device verification remains unavailable as described above.

The final isolated Android static build also completed successfully. `app/api` remains in the original checkout and `out/index.html` was generated. No signed APK was produced.
