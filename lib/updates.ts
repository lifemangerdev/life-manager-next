/*
 * 🆕 Settings › Updates: what's new in Life Manager, newest first. Add each release at the top: its date, a short
 * title, the areas it touches (for the filter) and one line per feature, each starting "@YYYY-MM-DD HH:MM " (when it went live).
 */
export type Update = { date: string; title: string; areas: string[]; items: string[] };

/** An item is "@YYYY-MM-DD HH:MM text": when it went live (from git), then what it does. */
export const updateItem = (x: string) => {
  // "--:--": the day is known, not the time
  const m = /^@(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}|--:--) ([\s\S]*)$/.exec(x);
  return m ? { at: m[2] === '--:--' ? m[1] : `${m[1]}T${m[2]}`, text: m[3] } : { at: '', text: x };
};

export const UPDATES: Update[] = [
  {
    date: '2026-11-16', title: 'Rooms, ratings and a calmer journal', areas: ['Journal', 'Places', 'Time', 'Settings', 'Notes', 'Goals'],
    items: [
      '@2026-11-17 16:52 🗑️ Deleted items: anything you delete can be restored (Undo, or Restore from the recovery bar); removing for good is a second step',
      '@2026-11-17 16:52 🛟 Safer backups: a restore first saves a recovery backup and checks the file is a real Life Manager backup',
      '@2026-11-17 16:52 ⭐ Favorite pages: pin up to seven pages at the top of the sidebar',
      '@2026-11-17 16:52 🔐 Offline changes and photo caches are kept per account; ✓ Saved / Saving… / Offline status at the top',
      '@2026-11-17 18:40 🕒 Settings › Updates: each update shows the date and time it went live',
      '@2026-11-17 18:40 🌊 Feelings & mood › Urges: log an urge (alcohol, TV, phone…) and whether you resisted, with analytics; no reminders',
      '@2026-11-16 09:00 🤝 Vision and Goals › Projects: work with other people (each with their own login) on shared projects only: a tasks board (To do · Doing · Done) with comments; you add people as editors or viewers and 🔗 share a link + secret code; projects in table, gallery or list view; a Linear / Todoist-style board you drag tasks around, with quick add',
      '@2026-11-16 06:31 🛏️ Each room opens as a page with its items / budget, expenses and activities; link anything to a room',
      '@2026-11-16 06:31 🗺️ Places › Overview: a card for each kind of place',
      '@2026-11-16 06:31 📍 Places has its own place in the sidebar under Archive; 🏢 Organization too, in Work mode',
      '@2026-11-16 06:31 ⭐ Rate each day 1 – 10 in the journal, with 📊 Journal analytics (by month, weekday, mood)',
      '@2026-11-16 06:31 📜 Vintage paper behind your journal (toggle)',
      '@2026-11-16 06:31 😊 How I felt today? and ⏳ How I spent my day? fill in from the mood logger and Time Tracker',
      '@2026-11-16 06:31 📓 Journal entries are made for you each day (no manual ＋ Add); hidden in Work mode',
      '@2026-11-16 06:31 ↔️ Align left / center / right and 🔠 text size in notes and the journal',
      '@2026-11-16 06:31 🧍 Stand-up reminder after an hour of work without a break (Settings: 30 min – 2 h)',
      '@2026-11-16 06:31 🔗 Long links show short (site + path), full address on hover',
      '@2026-11-16 06:31 🔎 Photos search bar; searchable 🏷️ Category in the Time Tracker',
      '@2026-11-16 06:41 ⚙️ Settings: fold each box by its title, ▾ Expand all / ▸ Collapse all; 🆕 this Updates timeline',
      '@2026-11-16 06:41 🔥 The journal’s Habit tracker status? shows that day’s habits',
      '@2026-11-16 09:28 👤 / 💼 Projects are personal or for a business / job, with All → Personal → each tabs and the switch',
      '@2026-11-16 15:24 📋 An organization’s page: its places in tables (co-working it runs, built, office in, malls with its shop, any other link): locality, city, status, contact, website',
      '@2026-11-16 15:20 🔎 Places › bulk edit: the value to set is picked from a searchable dropdown',
      '@2026-11-17 12:03 💧 Water reminders: a 250 ml glass at a time to your daily goal, between waking and sleep, none from 45 min before a meal to 1 hr after (Settings › Reminders)',
      '@2026-11-17 11:51 ⚡ Vision and Goals › All: Buy ASAP items stay out of the ✅ Todo section (they have their own)',
      '@2026-11-17 11:51 💼 Work mode hides Weaknesses and Bags (lists and their overview cards)',
      '@2026-11-17 16:08 ✍️ Ask (Gemini or Claude) can add and change entries: it proposes each one and you tap ✅ Apply to save it (nothing is deleted)',
      '@2026-11-17 16:01 🔑 Settings › 🔷 Gemini: use your own Gemini API key for Ask',
      '@2026-11-17 15:49 🖼️ A photo that doesn’t load shows a standard default picture everywhere (covers, contacts, cards, galleries)',
      '@2026-11-17 15:49 🔷 Ask with Gemini is ready (new key)',
      '@2026-11-17 15:42 🪧 Reminder pop-ups take turns: 😊 How are you feeling?, 💧 water and 🧍 stand up never show at the same time',
      '@2026-11-17 15:36 📱 Android app: the page sits below the phone’s status bar (no more overlapping top bars) and above the keyboard; the bars take the app’s colour, light or dark (new APK)',
      '@2026-11-17 15:30 🔷 Ask: pick ✨ Claude or 🔷 Gemini (Google) to answer from your data',
      '@2026-11-17 15:24 ◀ Android app: the Back button goes to the previous screen (and closes an opened page) instead of leaving the app (new APK)',
      '@2026-11-17 15:07 📱 On a phone and in the Android app, lists open in ▦ Gallery view first (a view you pick there is remembered separately from the computer)',
      '@2026-11-17 14:50 📍 Contacts: the location box is split into 🍼 Born in and 🏠 Living in (country, state and city, filled in from the address)',
      '@2026-11-17 14:30 🪪 Docs: one page divided into 🏛️ Government docs and 📁 Other docs; government docs are separate for 👤 Personal (Aadhaar, PAN, Voter ID, Passport, Driving Licence, Birth Certificate) and 💼 Work (GST, company PAN, licences…: a work document ticked 🏛️ Government), each document type a card (✅ saved · ＋ not added yet · ⌛ expiring) that opens as its page; buttons jump to each section',
      '@2026-11-17 12:11 🏭 Lists › Business natures (Work): the kinds of business, offered on organizations and your business profile; each opens as a page with its vendors, leads and customers',
      '@2026-11-17 11:51 ➕ A role’s page: pick an existing contact to give them that designation; 🗑️ deleted roles stay deleted',
      '@2026-11-17 11:36 🧑‍💼 Roles (designations): Personal / Work / Both like the budget; a cover photo; each role opens as a page with its people',
      '@2026-11-17 11:08 ✍️ Todos read as a sentence under their name: Do … on or before … in … by me / who it’s delegated to … to …',
      '@2026-11-17 10:52 🔖 Todo / goal forms: change each ↳ sub-task’s status (Not started · In progress · Completed) right in the list',
      '@2026-11-17 10:55 🎲 Password boxes: generate a strong password, previewed first (🎲 another, use it, or cancel), copied for you',
      '@2026-11-17 10:35 🔑 Software: see (tap the dots), copy and change each app’s login password, username or email, or add a login, right from its row',
      '@2026-11-17 10:20 ✅ ⇄ 🏔️ Make a todo a goal, or a goal a todo, from its edit form',
      '@2026-11-17 10:11 🗂️ “Which business / job” also offers All: the item then shows for every business and job',
      '@2026-11-17 10:04 📅 Calendar events: personal or for a business / job, each mode showing its own',
      '@2026-11-17 09:46 💸 Expenses table: Time is the last column; 👥 Relationships: no All Contacts tab',
      '@2026-11-17 09:25 ⏱️ Time Tracker: one page (📱 App usage is a tab in it); 📓 journal sections fill in even when your template writes them as bold lines',
      '@2026-11-17 09:20 📋 Banks: copy an account’s details (holder, bank, account number, IFSC, branch, type, UPI) in one tap',
      '@2026-11-17 09:16 ⇥ Journal and notes: Tab indents as you type (nests a list line), Shift+Tab un-indents; no spelling check in the journal',
      '@2026-11-16 23:17 👥 Relationships › 🎯 Leads and 🛒 Customers pages (Work mode): All, then each business / job',
      '@2026-11-16 23:14 🏢 Each business and job opens as a page: 🎯 leads (🔥 hot · 🌤️ warm · 🧊 cold), 🛒 customers, 🏪 vendors, 👥 team',
      '@2026-11-16 16:21 🎯 Organizations: Lead status (not a lead, not contacted, not reachable, interested: hot / warm / cold, customer, not interested) instead of the Lead? / Customer? ticks',
      '@2026-11-16 16:15 🏢 Lists › Organization shows organizations only (no Contacts section)',
      '@2026-11-16 16:37 💬 Contacts and organizations: a Comments section on each one’s page (dated, edit or delete); 💬 a Comments button on each organization',
      '@2026-11-16 15:43 🖼️ Photos look like Google / Apple Photos: by day, each photo whole in even rows; ⬇️ Download (one, or the ticked ones); uploads that can’t be read say why and don’t stop the rest',
      '@2026-11-16 15:28 🖼️ Photos: a tab for each business and job, new photos filed under it',
      '@2026-11-16 15:16 📝 Notes: a tab for each business and job (in 💼 Work mode), new notes filed under it',
      '@2026-11-16 11:22 👤 Places: a name beside a contact number, for reference (not added to Contacts)',
      '@2026-11-16 11:03 💻 Co-working spaces read “Name (locality, city)”, website before email',
      '@2026-11-16 10:56 🟢 Co-working spaces: operational status (Operational › Seats available / Center filled, Temporarily or Permanently closed)',
      '@2026-11-16 10:29 ⚖️ Budget: gross, tare and net weight (net = gross − tare, filled in), 💧 net volume and 🧴 capacity',
      '@2026-11-16 10:11 ☎️ Organization / vendors: a secondary contact number; 📞 call and 💬 WhatsApp buttons beside each number',
      '@2026-11-16 09:45 📄 Projects: a task opens as a page; ✏️ Edit (top right) to change it',
      '@2026-11-16 09:40 👁 Projects: who’s on a project stays private unless you let someone see the people (chosen when sharing)',
      '@2026-11-16 09:33 🖼️ Projects: a cover photo for each; 🔗 a shared link opens with just the email / phone and secret code: no account or login',
      '@2026-11-16 09:06 🚪 Settings: Log out, always at the top',
      '@2026-11-17 11:08 ✋ Vision and Goals › All: drag goals and tasks in 📅 Today and ⚠️ Overdue into your own order',
      '@2026-11-16 08:43 🏔️ Vision and Goals: 📅 Today first, then ⚠️ Overdue; scheduled Buy ASAP items read “Buy …”; ＋ Add (goal or todo)',
      '@2026-11-16 08:17 🫂 Journal: Whom I met today? lists the contacts you first met that day',
      '@2026-11-16 07:51 📒 Personal mode hides accounting: accounting heads, debt terms and Statements',
      '@2026-11-16 07:33 🏠 Expenses: Related to Household (home and family), with a Personal vs household chart',
      '@2026-11-16 07:24 👤 Paid to: a new name is added as a person (Contacts) or a shop / business (Organization), your pick',
      '@2026-11-16 07:24 🏢 No two organizations / vendors with the same name',
      '@2026-11-16 07:17 🔁 Expenses › Analytics: most frequent expenses (times, total, average, last paid)',
      '@2026-11-16 07:11 📍 One Place pick with your rooms in it (🛏️ Kitchen · Home), instead of a separate Room question',
      '@2026-11-16 06:31 👤 / 💼 Videos, movies, documentaries, podcasts and blogs follow the Personal / Work switch',
      '@2026-11-16 06:31 🧩 Set an activity’s life area once in the Activity list, synced everywhere',
      '@2026-11-16 06:31 💎 Values form in Main and Others sections',
    ],
  },
  {
    date: '2026-11-15', title: 'Feelings & mood', areas: ['Mood', 'Time', 'Lists', 'Study'],
    items: [
      '@2026-11-15 23:10 😊 Lists › Feelings & mood: one-tap logger with feelings, a note and mood analytics',
      '@2026-11-15 23:36 🔔 “How are you feeling?” check-in every few hours, 9 AM – 10 PM (Settings)',
      '@2026-11-15 23:36 🟩 Year in Pixels and a 📈 mood curve in the analytics',
      '@2026-11-15 23:41 ⏱️ Time Tracker › 📅 Today and ⏪ Yesterday: time spent, to the minute',
      '@2026-11-15 23:49 📋 Lists › Overview: cards with cover photos for Values, Activity list, Feelings & mood, Roles, Competitors',
      '@2026-11-15 22:59 🎓 Courses open as a page (modules, videos, notes); ▶ timer on videos',
      '@2026-11-15 22:50 📷 Words › Add many: read words from a photo',
      '@2026-11-15 23:23 📓 Today’s journal button, bottom right',
    ],
  },
  {
    date: '2026-11-14', title: 'Places, by direction', areas: ['Places', 'Account'],
    items: [
      '@2026-11-14 21:05 🧭 Places › By direction view with a compass, zoom and crowded-place bubbles',
      '@2026-11-14 21:16 🏘️ Each sector / locality opens as its own page',
      '@2026-11-14 21:13 📍 Find your location more reliably, or set a default in Settings',
      '@2026-11-14 20:54 🔐 Sign up and log in with email too, with password reset',
    ],
  },
  {
    date: '2026-11-13', title: 'Buildings, leads and customers', areas: ['Places', 'Contacts', 'Money', 'Goals'],
    items: [
      '@2026-11-13 12:21 🏢 Places › Sector / Locality and Buildings tabs; vendors ask their building',
      '@2026-11-13 12:20 🤝 Lead (company) and Customer (company) tabs in work contacts',
      '@2026-11-13 10:45 🏷️ By tag cards in Expenses and Budget analytics',
      '@2026-11-13 11:17 ⏰ Overdue section in Vision and Goals › All',
      '@2026-11-13 23:05 🎨 Glass style in Appearance',
    ],
  },
  {
    date: '2026-11-12', title: 'Contacts, tidied', areas: ['Contacts', 'Goals', 'Notes'],
    items: [
      '@2026-11-12 14:30 🧑‍💼 Several designations per contact',
      '@2026-11-12 14:09 📞 Primary and secondary phone filters, with partial-number search',
      '@2026-11-12 14:16 🔁 Find and open duplicate contacts, even archived or in the other mode',
      '@2026-11-12 14:51 📊 Bar graph view for the life countdown cards',
      '@2026-11-12 17:03 🔎 Notes search bar always shown',
    ],
  },
  {
    date: '2026-11-11', title: 'Money in, docs search', areas: ['Money', 'Docs', 'Goals'],
    items: [
      '@2026-11-11 15:24 💰 Money In bulk editing, with bank and debt updates',
      '@2026-11-11 15:10 🌐 Online and offline service breakdowns in budget and expenses',
      '@2026-11-11 15:31 🔄 Budget categories and life areas sync both ways',
      '@2026-11-11 15:15 🔎 Search across Docs and across Vision and Goals › All',
    ],
  },
  {
    date: '2026-11-10', title: 'Bags and stock', areas: ['Lists', 'Money', 'Health'],
    items: [
      '@2026-11-10 23:59 👜 Bags show what’s inside with stock status; budget items link to their bag',
      '@2026-11-10 --:-- ⌨️ Shortcut to switch 👤 Personal / 💼 Work',
      '@2026-11-10 22:37 💪 Workout type in the exercise plan; daily and muscle cooldowns apart',
      '@2026-11-10 22:31 🧴 Clothing is now Grooming',
    ],
  },
  {
    date: '2026-11-09', title: 'Habit stacking', areas: ['Habits', 'Schedule'],
    items: [
      '@2026-11-09 21:58 ⏮️ ⏭️ Habits: After and Before another habit or schedule activity',
      '@2026-11-09 21:22 📝 Each habit reads as a sentence: Do … after … at … for … in …',
      '@2026-11-09 22:00 🌅 Daily habits grouped by Morning, Afternoon, Evening, Night, Anytime',
      '@2026-11-09 22:11 ⭐ Pick your top habit with a search box',
    ],
  },
  {
    date: '2026-11-08', title: 'Group by, lock screen', areas: ['Lists', 'Time', 'Words'],
    items: [
      '@2026-11-08 15:50 🗂️ Group by on every list: a card per value',
      '@2026-11-08 16:07 🔒 Lock screen: press L for a full-screen photo of the day',
      '@2026-11-08 15:57 ⏱️ Time entry form in Main, Time and Other boxes',
      '@2026-11-08 15:47 ⭐ Preferred vendors and custom vendor tags',
    ],
  },
  {
    date: '2026-11-06', title: 'Repeats and workouts', areas: ['Schedule', 'Health', 'Money'],
    items: [
      '@2026-11-06 22:16 📅 Monthly on a weekday of the month (e.g. 4th Sunday, last Friday)',
      '@2026-11-06 22:44 🏋️ Workout › Today: gym or bodyweight version of the day',
      '@2026-11-06 --:-- 📓 Journal: contacts first met in person that day',
    ],
  },
  {
    date: '2026-11-03', title: 'Work team', areas: ['Contacts', 'Work'],
    items: [
      '@2026-11-03 13:30 👥 Relationships › Work Team, grouped by company and job, by role',
      '@2026-11-03 13:12 🧑‍💼 Designations tab; role covers and budget links',
      '@2026-11-03 --:-- 🔐 Work access: share chosen jobs and businesses by link and secret code, read-only',
    ],
  },
  {
    date: '2026-10-31', title: 'Words, deeper', areas: ['Words', 'Money'],
    items: [
      '@2026-10-31 23:43 📚 Words: subjects (suggested for you), priority, bulk edits, tags and templates',
      '@2026-10-31 --:-- 💻 Software that’s also a vendor, linked both ways',
      '@2026-10-31 --:-- ❔ Blank fields read Unassigned in tables, and can be filtered on',
    ],
  },
  {
    date: '2026-10-28', title: 'Life areas', areas: ['Lists', 'Goals', 'Account'],
    items: [
      '@2026-10-28 00:55 🧭 Life Areas: time invested and money spent on each, with analytics; drag to reorder',
      '@2026-10-28 --:-- 🏔️ Goals: horizon, vision, milestones and sub-goals',
      '@2026-10-28 --:-- 🔑 Settings › Account: change password',
    ],
  },
  {
    date: '2026-10-26', title: 'Budget, sharper', areas: ['Money'],
    items: [
      '@2026-10-26 23:56 🚩 Important / Urgent flags on budget items',
      '@2026-10-26 23:54 💲 Ideal and minimum price; totals above gallery and list views',
      '@2026-10-26 23:55 🖼️ Photos beside names in the budget table',
    ],
  },
];
