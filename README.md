# Life Manager (Next.js)

A personal life manager: finance, health, work, relationships, todo, habits, calendar, schedule, journal, lists,
photos, documents, feedback, profile and settings. This is the Next.js (App Router + TypeScript) version of the
earlier single-page app.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
```

Production build / deploy:

```bash
npm run build
npm start
```

It also deploys as-is to Vercel (import the folder, no settings needed).

## Data

* Everything is stored **in the browser** (`localStorage` key `lifemgr`; photos in IndexedDB). The browser-only login is a convenience lock, not secure authentication: it does not protect data from someone who can access the browser or inspect the app.
* **Settings → Export data** downloads a JSON backup (photos included); **Import data** restores one.
  Backups exported from the earlier single-page version import here too.
* Passwords and ID numbers are stored as plain text in the browser and appear in backups. Keep backup files private.

## Project layout

```
app/                 layout, page, global CSS
lib/config.ts        every list/form definition (fields, icons, options), navigation tree, themes, festivals
lib/store.tsx        localStorage store + IndexedDB photo helpers
lib/util.ts          dates, money, helpers
components/Shell.tsx sidebar tree, theme/font, header, page routing
components/Crud.tsx  generic add-form + table used by most pages
components/ui.tsx    stat cards, bars, pie chart, the in-page "Analytics" tab
components/pages/    finance, health, work, lists, planner (todo/habits/calendar/schedule/journal),
                     people (contacts), photos, settings (feedback/profile/settings), home (overview + banner)
```

### Adding a new list

1. Add its fields to `C` in `lib/config.ts`.
2. Add a sub-page entry in `NAV` (same file).
3. Map the page in `PAGES` in `components/Shell.tsx` (use `docPage('key', 'empty text')` for a plain list).

## Notes

* Festival dates in `lib/config.ts` are 2026 dates; add the next year's dates to `MOVING_FESTIVALS` to keep the
  "Today is…" banner current. Fixed-date days (Republic Day, Christmas, …) repeat every year.
* Festival dates follow the lunar calendar and can differ by a day between regions.

## Android app

The Android app wraps the same app with [Capacitor](https://capacitorjs.com). Everything runs on the phone and data
stays on the device, just like in the browser.

**One-time setup:** install [Android Studio](https://developer.android.com/studio) (it brings Java and the Android SDK).

| Command | What it does |
|---|---|
| `npm run android:sync` | Builds a static copy of the app into `out/` and copies it into the `android/` project. Run it after every change. |
| `npm run android:open` | Opens the project in Android Studio — press ▶ Run to start it on a phone (USB debugging on) or an emulator. |
| `npm run android:apk` | Builds an installable debug APK at `android/app/build/outputs/apk/debug/app-debug.apk`. |

For the Play Store, use Android Studio's **Build › Generate Signed App Bundle / APK** with your own signing key.

**Install from the browser instead:** once the site is deployed (`npm run build && npm start`, or any static host
serving `out/`), open it in Chrome on Android and choose **Install app** / **Add to Home screen**. It opens full screen
and keeps working offline.
