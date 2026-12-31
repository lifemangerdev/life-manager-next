# Life Manager (Next.js)

A personal life manager: finance, health, work, relationships, todo, habits, calendar, schedule, journal, lists,
photos, documents, feedback, profile and settings. This is the Next.js (App Router + TypeScript) version of the
earlier single-page app.

## Open source

Life Manager is open source under the [MIT License](LICENSE).

- **GitHub repository:** https://github.com/lifemangerdev/life-manager-next
- **Download source (.zip):** https://github.com/lifemangerdev/life-manager-next/archive/refs/heads/main.zip
- **Clone:**
  ```bash
  git clone https://github.com/lifemangerdev/life-manager-next.git
  ```

You can also download it inside the app from **Settings → 👤 Personal → 🌐 Open source code**.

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

* Everything is stored in **Supabase**: one `user_data` row per section of the app (todo, habits, finance, …) and a
  `user_files` row per photo or attachment. Row-level security means each account can only read and change its own rows.
* Sign-in is phone number + password through Supabase Auth. Supabase needs an email, so the phone becomes a hidden
  address (`91<phone>@phone.lifemanager.app`) that is never mailed. There is no "forgot password" by SMS or email; reset
  a password in Supabase › Authentication › Users.
* The first sign-in on a browser that has data from the older browser-only version copies it (photos included) into the
  account once. The browser copy is left as it was.
* Changes save about a second after you make them; if a save fails the app shows a warning and keeps retrying.
* **Settings → Export data** downloads a JSON backup (photos included); **Import data** restores one.
* Passwords and ID numbers you keep in the app are stored as plain text in your rows and appear in backups. Keep
  backup files private.

### Supabase setup

The project is linked with the Supabase CLI (`npx supabase`, project `ouxearoxkqoivwrbmhmv`).

* **Change the database:** add a file to `supabase/migrations/`, then `npx supabase db push --linked`.
* **Keys:** `.env.local` holds `NEXT_PUBLIC_SUPABASE_URL` and the publishable key (`npx supabase projects api-keys`);
  set the same two on your host (e.g. Vercel). See `.env.example`.
* "Confirm email" must stay **off** in Authentication (phone logins have no real inbox). `supabase/config.toml` is
  the CLI's local default config; don't `config push` it blindly, as it would also turn off MFA and change the site URL.

## Project layout

```
app/                 layout, page, global CSS
lib/config.ts        every list/form definition (fields, icons, options), navigation tree, themes, festivals
lib/store.tsx        Supabase-backed store, sign-in, photo/attachment helpers
lib/supabase.ts      Supabase client
supabase/migrations/ tables + row-level security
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

The Android app wraps the same app with [Capacitor](https://capacitorjs.com). Data is saved to the same Supabase
account as the website.

**One-time setup:** install [Android Studio](https://developer.android.com/studio) (it brings Java and the Android SDK).

| Command | What it does |
|---|---|
| `npm run android:sync` | Builds a static copy of the app into `out/` and copies it into the `android/` project. Run it after every change. |
| `npm run android:open` | Opens the project in Android Studio — press ▶ Run to start it on a phone (USB debugging on) or an emulator. |
| `npm run android:apk` | Builds an installable debug APK at `android/app/build/outputs/apk/debug/app-debug.apk`. |

For the Play Store, use Android Studio's **Build › Generate Signed App Bundle / APK** with your own signing key.

**Install from the browser instead:** once the site is deployed (`npm run build && npm start`, or any static host
serving `out/`), open it in Chrome on Android and choose **Install app** / **Add to Home screen**. It opens full screen
(it needs an internet connection to load and save your data).
