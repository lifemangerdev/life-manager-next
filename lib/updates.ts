/*
 * 🆕 Settings › Updates: what's new in Life Manager, newest first. Add each release at the top: its date, a short
 * title, the areas it touches (for the filter) and one line per feature.
 */
export type Update = { date: string; title: string; areas: string[]; items: string[] };

export const UPDATES: Update[] = [
  {
    date: '2026-11-16', title: 'Rooms, ratings and a calmer journal', areas: ['Journal', 'Places', 'Time', 'Settings', 'Notes', 'Goals'],
    items: [
      '🤝 Vision and Goals › Projects: work with other people (each with their own login) on shared projects only: a tasks board (To do · Doing · Done) with comments; you add people as editors or viewers and 🔗 share a link + secret code; projects in table, gallery or list view; a Linear / Todoist-style board you drag tasks around, with quick add',
      '🛏️ Each room opens as a page with its items / budget, expenses and activities; link anything to a room',
      '🗺️ Places › Overview: a card for each kind of place',
      '📍 Places has its own place in the sidebar under Archive; 🏢 Organization too, in Work mode',
      '⭐ Rate each day 1 – 10 in the journal, with 📊 Journal analytics (by month, weekday, mood)',
      '📜 Vintage paper behind your journal (toggle)',
      '😊 How I felt today? and ⏳ How I spent my day? fill in from the mood logger and Time Tracker',
      '📓 Journal entries are made for you each day (no manual ＋ Add); hidden in Work mode',
      '↔️ Align left / center / right and 🔠 text size in notes and the journal',
      '🧍 Stand-up reminder after an hour of work without a break (Settings: 30 min – 2 h)',
      '🔗 Long links show short (site + path), full address on hover',
      '🔎 Photos search bar; searchable 🏷️ Category in the Time Tracker',
      '⚙️ Settings: fold each box by its title, ▾ Expand all / ▸ Collapse all; 🆕 this Updates timeline',
      '🔥 The journal’s Habit tracker status? shows that day’s habits',
      '👤 / 💼 Projects are personal or for a business / job, with All → Personal → each tabs and the switch',
      '📋 An organization’s page: its places in tables (co-working it runs, built, office in, malls with its shop, any other link): locality, city, status, contact, website',
      '🔎 Places › bulk edit: the value to set is picked from a searchable dropdown',
      '✅ ⇄ 🏔️ Make a todo a goal, or a goal a todo, from its edit form',
      '🗂️ “Which business / job” also offers All: the item then shows for every business and job',
      '📅 Calendar events: personal or for a business / job, each mode showing its own',
      '💸 Expenses table: Time is the last column; 👥 Relationships: no All Contacts tab',
      '⏱️ Time Tracker: one page (📱 App usage is a tab in it); 📓 journal sections fill in even when your template writes them as bold lines',
      '📋 Banks: copy an account’s details (holder, bank, account number, IFSC, branch, type, UPI) in one tap',
      '⇥ Journal and notes: Tab indents as you type (nests a list line), Shift+Tab un-indents; no spelling check in the journal',
      '👥 Relationships › 🎯 Leads and 🛒 Customers pages (Work mode): All, then each business / job',
      '🏢 Each business and job opens as a page: 🎯 leads (🔥 hot · 🌤️ warm · 🧊 cold), 🛒 customers, 🏪 vendors, 👥 team',
      '🎯 Organizations: Lead status (not a lead, not contacted, not reachable, interested: hot / warm / cold, customer, not interested) instead of the Lead? / Customer? ticks',
      '🏢 Lists › Organization shows organizations only (no Contacts section)',
      '💬 Contacts and organizations: a Comments section on each one’s page (dated, edit or delete); 💬 a Comments button on each organization',
      '🖼️ Photos look like Google / Apple Photos: by day, each photo whole in even rows; ⬇️ Download (one, or the ticked ones); uploads that can’t be read say why and don’t stop the rest',
      '🖼️ Photos: a tab for each business and job, new photos filed under it',
      '📝 Notes: a tab for each business and job (in 💼 Work mode), new notes filed under it',
      '👤 Places: a name beside a contact number, for reference (not added to Contacts)',
      '💻 Co-working spaces read “Name (locality, city)”, website before email',
      '🟢 Co-working spaces: operational status (Operational › Seats available / Center filled, Temporarily or Permanently closed)',
      '⚖️ Budget: gross, tare and net weight (net = gross − tare, filled in), 💧 net volume and 🧴 capacity',
      '☎️ Organization / vendors: a secondary contact number; 📞 call and 💬 WhatsApp buttons beside each number',
      '📄 Projects: a task opens as a page; ✏️ Edit (top right) to change it',
      '👁 Projects: who’s on a project stays private unless you let someone see the people (chosen when sharing)',
      '🖼️ Projects: a cover photo for each; 🔗 a shared link opens with just the email / phone and secret code: no account or login',
      '🚪 Settings: Log out, always at the top',
      '✋ Vision and Goals › All: drag goals and tasks in 📅 Today into your own order',
      '🏔️ Vision and Goals: 📅 Today first, then ⚠️ Overdue; scheduled Buy ASAP items read “Buy …”; ＋ Add (goal or todo)',
      '🫂 Journal: Whom I met today? lists the contacts you first met that day',
      '📒 Personal mode hides accounting: accounting heads, debt terms and Statements',
      '🏠 Expenses: Related to Household (home and family), with a Personal vs household chart',
      '👤 Paid to: a new name is added as a person (Contacts) or a shop / business (Organization), your pick',
      '🏢 No two organizations / vendors with the same name',
      '🔁 Expenses › Analytics: most frequent expenses (times, total, average, last paid)',
      '📍 One Place pick with your rooms in it (🛏️ Kitchen · Home), instead of a separate Room question',
      '👤 / 💼 Videos, movies, documentaries, podcasts and blogs follow the Personal / Work switch',
      '🧩 Set an activity’s life area once in the Activity list, synced everywhere',
      '💎 Values form in Main and Others sections',
    ],
  },
  {
    date: '2026-11-15', title: 'Feelings & mood', areas: ['Mood', 'Time', 'Lists', 'Study'],
    items: [
      '😊 Lists › Feelings & mood: one-tap logger with feelings, a note and mood analytics',
      '🔔 “How are you feeling?” check-in every few hours, 9 AM – 10 PM (Settings)',
      '🟩 Year in Pixels and a 📈 mood curve in the analytics',
      '⏱️ Time Tracker › 📅 Today and ⏪ Yesterday: time spent, to the minute',
      '📋 Lists › Overview: cards with cover photos for Values, Activity list, Feelings & mood, Roles, Competitors',
      '🎓 Courses open as a page (modules, videos, notes); ▶ timer on videos',
      '📷 Words › Add many: read words from a photo',
      '📓 Today’s journal button, bottom right',
    ],
  },
  {
    date: '2026-11-14', title: 'Places, by direction', areas: ['Places', 'Account'],
    items: [
      '🧭 Places › By direction view with a compass, zoom and crowded-place bubbles',
      '🏘️ Each sector / locality opens as its own page',
      '📍 Find your location more reliably, or set a default in Settings',
      '🔐 Sign up and log in with email too, with password reset',
    ],
  },
  {
    date: '2026-11-13', title: 'Buildings, leads and customers', areas: ['Places', 'Contacts', 'Money', 'Goals'],
    items: [
      '🏢 Places › Sector / Locality and Buildings tabs; vendors ask their building',
      '🤝 Lead (company) and Customer (company) tabs in work contacts',
      '🏷️ By tag cards in Expenses and Budget analytics',
      '⏰ Overdue section in Vision and Goals › All',
      '🎨 Glass style in Appearance',
    ],
  },
  {
    date: '2026-11-12', title: 'Contacts, tidied', areas: ['Contacts', 'Goals', 'Notes'],
    items: [
      '🧑‍💼 Several designations per contact',
      '📞 Primary and secondary phone filters, with partial-number search',
      '🔁 Find and open duplicate contacts, even archived or in the other mode',
      '📊 Bar graph view for the life countdown cards',
      '🔎 Notes search bar always shown',
    ],
  },
  {
    date: '2026-11-11', title: 'Money in, docs search', areas: ['Money', 'Docs', 'Goals'],
    items: [
      '💰 Money In bulk editing, with bank and debt updates',
      '🌐 Online and offline service breakdowns in budget and expenses',
      '🔄 Budget categories and life areas sync both ways',
      '🔎 Search across Docs and across Vision and Goals › All',
    ],
  },
  {
    date: '2026-11-10', title: 'Bags and stock', areas: ['Lists', 'Money', 'Health'],
    items: [
      '👜 Bags show what’s inside with stock status; budget items link to their bag',
      '⌨️ Shortcut to switch 👤 Personal / 💼 Work',
      '💪 Workout type in the exercise plan; daily and muscle cooldowns apart',
      '🧴 Clothing is now Grooming',
    ],
  },
  {
    date: '2026-11-09', title: 'Habit stacking', areas: ['Habits', 'Schedule'],
    items: [
      '⏮️ ⏭️ Habits: After and Before another habit or schedule activity',
      '📝 Each habit reads as a sentence: Do … after … at … for … in …',
      '🌅 Daily habits grouped by Morning, Afternoon, Evening, Night, Anytime',
      '⭐ Pick your top habit with a search box',
    ],
  },
  {
    date: '2026-11-08', title: 'Group by, lock screen', areas: ['Lists', 'Time', 'Words'],
    items: [
      '🗂️ Group by on every list: a card per value',
      '🔒 Lock screen: press L for a full-screen photo of the day',
      '⏱️ Time entry form in Main, Time and Other boxes',
      '⭐ Preferred vendors and custom vendor tags',
    ],
  },
  {
    date: '2026-11-06', title: 'Repeats and workouts', areas: ['Schedule', 'Health', 'Money'],
    items: [
      '📅 Monthly on a weekday of the month (e.g. 4th Sunday, last Friday)',
      '🏋️ Workout › Today: gym or bodyweight version of the day',
      '📓 Journal: contacts first met in person that day',
    ],
  },
  {
    date: '2026-11-03', title: 'Work team', areas: ['Contacts', 'Work'],
    items: [
      '👥 Relationships › Work Team, grouped by company and job, by role',
      '🧑‍💼 Designations tab; role covers and budget links',
      '🔐 Work access: share chosen jobs and businesses by link and secret code, read-only',
    ],
  },
  {
    date: '2026-10-31', title: 'Words, deeper', areas: ['Words', 'Money'],
    items: [
      '📚 Words: subjects (suggested for you), priority, bulk edits, tags and templates',
      '💻 Software that’s also a vendor, linked both ways',
      '❔ Blank fields read Unassigned in tables, and can be filtered on',
    ],
  },
  {
    date: '2026-10-28', title: 'Life areas', areas: ['Lists', 'Goals', 'Account'],
    items: [
      '🧭 Life Areas: time invested and money spent on each, with analytics; drag to reorder',
      '🏔️ Goals: horizon, vision, milestones and sub-goals',
      '🔑 Settings › Account: change password',
    ],
  },
  {
    date: '2026-10-26', title: 'Budget, sharper', areas: ['Money'],
    items: [
      '🚩 Important / Urgent flags on budget items',
      '💲 Ideal and minimum price; totals above gallery and list views',
      '🖼️ Photos beside names in the budget table',
    ],
  },
];
