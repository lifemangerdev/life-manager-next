import type { Metadata } from 'next';
import { DM_Sans, Fraunces } from 'next/font/google';
import { AreaIcon, FunnelArt, HeroArt, LanguageArt, PuzzleArt, ScatterArt, ShieldArt, SwitchArt } from './art';
import s from './landing.module.css';

const display = Fraunces({ subsets: ['latin'], axes: ['opsz', 'SOFT'], variable: '--lp-display' });
const body = DM_Sans({ subsets: ['latin'], variable: '--lp-body' });

export const metadata: Metadata = {
  title: 'Life Manager: run your whole day, life and work from one app',
  description: 'Today’s schedule, tasks, habits, meals, money, people, places and your business in one connected app. Plan your ideal day, adjust today, and see it all on one screen, in your language.',
  openGraph: {
    title: 'Life Manager: your whole life and work, in one connected app',
    description: 'Money, people, goals, tasks, habits, health, learning, documents and your business in one app, where everything links together.',
    images: ['/icon-512.png'],
  },
};

const LINKS: [string, string, string][] = [
  ['Budget', 'Phone recharge', '₹429 a month'],
  ['Vendor', 'Your mobile network', 'Logo, category, spend so far'],
  ['Login', 'Your account login', 'Saved with its app, encryption optional'],
  ['Business', 'Your business', 'Also shows in its tab'],
];

const AREAS: { t: string; b: string; items: string[] }[] = [
  { t: 'Money', b: 'See where it goes and what’s coming, not just what you spent.', items: ['Expenses and money in, by vendor and product', 'Budgets with price ranges, and variations by colour or material', 'Banks with net banking links, savings and investments', 'Debts, earning goals and statements'] },
  { t: 'People', b: 'Remember who everyone is, how you met and how they’re connected.', items: ['Your contacts, and figures you follow: authors, musicians, creators', 'A family tree drawn from your links', 'Social media buttons, birthdays and follow-ups', 'Import from Google Contacts'] },
  { t: 'Goals', b: 'Write down where you’re headed, then break it into goals and tasks.', items: ['Your vision and mission, personal and for each business', 'Goals by time horizon, area, status or priority', 'Drag cards from one column to another, on a phone too', 'Sub-tasks, and todos linked to their goal'] },
  { t: 'Time', b: 'Plan the day you want once, then bend it to the day you actually have.', items: ['An ideal schedule, plus Today’s and Tomorrow’s schedule you can shift, shorten or skip without touching it', 'Todo by time horizon, area, status or the Eisenhower matrix', 'Habits that know their days, with ✓ done and ✕ missed', 'A calendar where you choose what shows: events, festivals, goals, meals, habits'] },
  { t: 'Health', b: 'Keep what you eat and how you train next to everything else.', items: ['A food log that fills in calories, macros and photos from your dishes and groceries', 'Food analytics: calories a day, homemade vs outside, what you eat most', 'A meal planner with photos of each dish', 'Workout plans, yoga and water'] },
  { t: 'Learning', b: 'Everything you read, watch and learn, on one shelf.', items: ['Books, courses and podcasts', 'Movies, documentaries and favourite music', 'Videos and shorts', 'Words of the day and subjects'] },
  { t: 'Work', b: 'Run a job, freelance clients and businesses without mixing them up.', items: ['A tab per business', 'Its own expenses, team and vendors', 'Finance and work categories', 'Customers, leads and staff'] },
  { t: 'Places', b: 'Every place in your life, and how far it is from you right now.', items: ['Sectors and localities (with their borders), roads, office buildings, residentials', 'Hotels, co-living / PGs, schools and malls', 'Distance, drive time and direction from where you are, with Google Maps', 'City, state and PIN filled in from the address'] },
  { t: 'Records', b: 'Find the thing you need when someone asks for it.', items: ['Aadhaar, PAN, passport and licence', 'Notes with voice notes', 'A journal with photos, numbered days and @ links to anything', 'Software, logins, ideas, quotes and your own custom tags'] },
  { t: 'Reminders', b: 'Hear what’s next, even with the app closed.', items: ['Alarms for your schedule, habits and tasks', 'Read out loud on your phone', 'Start a timer straight from a reminder', 'A time’s-up alarm for the timer'] },
];

const BENEFITS: [string, string][] = [
  ['Enter it once', 'A contact, a vendor or a budget item is one record. Link it where it’s used instead of typing it again.'],
  ['Stop switching apps', 'Your spending, your people and your plans sit together, so you can see how they affect each other.'],
  ['Keep work separate', 'Business expenses and contacts stay out of your personal view, and the other way round.'],
  ['Know what’s next', 'Overview pulls today’s tasks, schedule and numbers together, for any period from today to ten years.'],
  ['Made for your phone too', 'Hold and drag cards, hear reminders read out, and get alarms like a clock app, in the Android app as well as the browser.'],
  ['Change many at once', 'Tick rows and set a field on all of them, and ↶ Undo any slip with one tap (or Ctrl Z).'],
  ['Take it with you', 'Print any page, or save it as Excel, CSV, PDF or a picture, with what you’ve filtered and ticked.'],
];

const NEW: [string, string, string][] = [
  ['📅', 'Today’s and Tomorrow’s schedule', 'Start from your ideal day, then move, shorten or skip an activity for just today. Reminders follow today’s times.'],
  ['🗂️', 'Your day on one screen', 'Overview shows today’s schedule, overdue and due tasks, goals, habits, meals, workout and what to buy, side by side.'],
  ['📍', 'Places, with distance and direction', 'How far each place is and which way, from where you are, with Google Maps. Sort nearest first.'],
  ['✅', 'Tick it from your journal', 'Tasks and goals due today sit in your journal with a tick: done, missed, or not yet.'],
  ['↶', 'Undo anything', 'Deleted or changed something by mistake? One tap puts it back.'],
  ['🪟', 'A look you like', 'Light, dark or Glass, your colour theme and font, and a note that stays on top of every screen.'],
  ['🍴', 'Food you can learn from', 'Analytics for what you eat, and photos picked up from your grocery list.'],
  ['✏️', 'Bulk changes', 'Tick many rows and set a field on all of them in one go.'],
];
const STEPS: [string, string][] = [
  ['Sign up with your phone number', 'No long forms. Open it in your browser or on Android.'],
  ['Add what’s on your mind today', 'A task, an expense, a habit or your ideal day. Everything else can wait.'],
  ['Let it link up', 'Contacts, vendors, places and budgets you enter once show up wherever they’re used.'],
];
const WHO: [string, string][] = [
  ['Professionals', 'Plan the ideal day, keep today on track, and never miss a follow-up.'],
  ['Freelancers and business owners', 'A tab per business with its own money, leads, customers and team, apart from your personal life.'],
  ['Students', 'Schedule, subjects, words, books and courses, with habits that stick.'],
  ['Families', 'Birthdays, a family tree, documents and household spending in one place.'],
];
const FAQ: [string, string][] = [
  ['Do I need a computer?', 'No. It works in any phone or computer browser, installs to your home screen, and there’s an Android app with alarms and spoken reminders.'],
  ['Does it work without the internet?', 'Yes. Your data stays on your device too, so the app opens and keeps working offline, and saves your changes when you’re back online.'],
  ['Is my data private?', 'Each account can only read its own data, enforced by the database. You can also encrypt passwords and ID numbers with a passphrase only you know.'],
  ['Can I keep work and personal apart?', 'Yes. One switch shows Personal, Work or both, on every page.'],
  ['Can I get my data out?', 'Any time: download everything, or export a page as Excel, CSV, PDF or a picture. A backup is also saved every day.'],
  ['Which languages?', 'English, Hindi, Gujarati, Marathi and Punjabi.'],
];

export default function Landing() {
  return (
    <div className={`${s.page} ${display.variable} ${body.variable}`}>
      <header className={s.bar}>
        <a href="/landing" className={s.brand}><img src="/icon-192.png" alt="" width={30} height={30} />Life Manager</a>
        <a href="/" className={s.barCta}>Open the app</a>
      </header>

      <section className={s.hero}>
        <div>
          <p className={s.kicker}>One app for life and work</p>
          <h1 className={s.h1}>Run your whole day from <em>one connected app.</em></h1>
          <p className={s.lead}>Your schedule, tasks, habits, meals, money, people, places and business, linked together. Plan the day you want, adjust today in a tap, and see everything that matters on one screen.</p>
          <div className={s.cta}>
            <a href="/" className={s.primary}>Start organising today</a>
            <a href="#new" className={s.ghost}>See what’s new</a>
            <a href="#pricing" className={s.ghost}>See pricing</a>
          </div>
          <ul className={s.assure}>
            <li>Sign up with your phone number</li>
            <li>Browser and Android</li>
            <li>Works offline</li>
            <li>Private to you</li>
          </ul>
        </div>
        <figure className={s.chain} aria-label="Example: one phone recharge linked to a budget, a vendor, a login and a business">
          <HeroArt className={s.heroArt} />
          <figcaption>One phone recharge, everywhere it matters</figcaption>
          <ol>
            {LINKS.map(([k, t, d]) => (
              <li key={k}><span className={s.chainKind}>{k}</span><b>{t}</b><small>{d}</small></li>
            ))}
          </ol>
        </figure>
      </section>

      <section className={s.problem}>
        <ScatterArt className={s.scatter} />
        <p>A spreadsheet for money. A notes app for ideas. A folder of ID photos. A habit tracker you stopped opening. <b>None of them know about each other, and you’re the one holding it all together.</b></p>
      </section>

      <section className={s.day}>
        <div>
          <h2 className={s.h2}>Your whole day, on one screen</h2>
          <p className={s.sub}>Open the app and see what matters now: today’s schedule, what’s overdue and due, your habits, meals and workout, side by side.</p>
          <a href="/" className={s.primary}>See your day in the app</a>
        </div>
        <div className={s.grid4} aria-hidden="true">
          <div><b>📅 Today’s schedule</b><ul><li><span>4:00</span>Wake up</li><li className={s.now}><span>9:00</span>Deep work · now</li><li><span>18:30</span>Gym</li></ul></div>
          <div><b>⚠️ Overdue · 📅 Today</b><ul><li>☐ Pay electricity bill</li><li>☐ Call the bank</li><li>✅ Finish the course module</li></ul></div>
          <div><b>🔁 Habits · 3 of 4 done</b><ul><li>✓ Meditate</li><li>✓ Read 20 pages</li><li>✕ No sugar</li></ul></div>
          <div><b>🍽️ Today’s meals · 🏋️ Workout</b><ul><li>Poha · Dal rice · Paneer</li><li>Chest + triceps, 45 min</li></ul></div>
        </div>
      </section>

      <section id="new" className={s.newf}>
        <p className={s.kicker}>New and improved</p>
        <h2 className={s.h2}>More done, with less typing</h2>
        <div className={s.newGrid}>
          {NEW.map(([ic, t, d]) => <article key={t}><span className={s.newIc} aria-hidden="true">{ic}</span><h3>{t}</h3><p>{d}</p></article>)}
        </div>
      </section>

      <section className={s.switch}>
        <div className={s.switchText}>
          <SwitchArt className={s.switchArt} />
          <h2 className={s.h2}>Personal and Work, one tap apart</h2>
          <p>A switch at the top of the app changes every page at once. See only your own life, only your work, or both. Items used on both sides can be marked Both, and a contact or vendor can belong to several businesses.</p>
        </div>
        <div className={s.modes} aria-hidden="true">
          <div className={s.seg}><span>All</span><span className={s.on}>Personal</span><span>Work</span></div>
          <ul>
            <li><b>Gym membership</b><small>Budget</small></li>
            <li><b>Mum’s birthday</b><small>Contact</small></li>
            <li><b>Morning meditation, 6:30 am</b><small>Ideal schedule</small></li>
          </ul>
        </div>
      </section>

      <section id="inside" className={s.inside}>
        <h2 className={s.h2}>What’s inside</h2>
        <div className={s.areas}>
          {AREAS.map((a) => (
            <article key={a.t} className={s.area}>
              <AreaIcon name={a.t} className={s.icon} />
              <h3>{a.t}</h3>
              <p>{a.b}</p>
              <ul>{a.items.map((i) => <li key={i}>{i}</li>)}</ul>
            </article>
          ))}
        </div>
      </section>

      <section className={s.steps}>
        <h2 className={s.h2}>Up and running in minutes</h2>
        <ol>{STEPS.map(([t, d], i) => <li key={t}><span>{i + 1}</span><h3>{t}</h3><p>{d}</p></li>)}</ol>
        <a href="/" className={s.primary}>Create your account</a>
      </section>

      <section className={s.who}>
        <h2 className={s.h2}>Made for the way you live</h2>
        <div className={s.whoGrid}>{WHO.map(([t, d]) => <div key={t}><h3>{t}</h3><p>{d}</p></div>)}</div>
      </section>

      <section className={s.benefits}>
        <div className={s.head}>
          <h2 className={s.h2}>What changes when it’s all in one place</h2>
          <FunnelArt className={s.funnel} />
        </div>
        <dl>
          {BENEFITS.map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}
        </dl>
      </section>

      <section className={s.india}>
        <div>
          <h2 className={s.h2}>Made for how life works in India</h2>
          <p>Aadhaar, PAN, Voter ID and driving licence have their own places. Prices are in rupees by default. Relations like Mama and Mami are built in, you can add your own, and the app speaks your language.</p>
        </div>
        <div>
          <LanguageArt className={s.langArt} />
          <p className={s.langs} lang="hi">English · हिन्दी · ગુજરાતી · मराठी · ਪੰਜਾਬੀ</p>
        </div>
      </section>

      <section className={s.trust}>
        <div className={s.head}>
          <h2 className={s.h2}>Your data stays yours</h2>
          <ShieldArt className={s.shield} />
        </div>
        <div className={s.trustGrid}>
          <div><h3>Private to your account</h3><p>Each account can only read its own data, enforced by the database itself.</p></div>
          <div><h3>Optional encryption</h3><p>Turn it on to encrypt passwords and ID numbers on your device with a passphrase only you know.</p></div>
          <div><h3>Daily backups</h3><p>A backup is saved every day and kept for 7 days. Restore one, or download your data whenever you like.</p></div>
          <div><h3>On your devices</h3><p>Use it in the browser, install it to your home screen, or get the Android app.</p></div>
        </div>
      </section>

      <section id="pricing" className={s.pricing} aria-labelledby="pricing-heading">
        <h2 id="pricing-heading" className={s.h2}>Pricing</h2>
        <p className={s.price}><strong>₹3,000</strong> per month</p>
        <p className={s.priceDaily}>Only ₹100 per day based on a 30-day month.</p>
      </section>

      <section className={s.faq}>
        <h2 className={s.h2}>Questions</h2>
        {FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
      </section>

      <section className={s.close}>
        <PuzzleArt className={s.puzzle} />
        <h2 className={s.h2}>Put it all in one place</h2>
        <p>Sign up with your phone number and start with whatever’s on your mind today. Add more as you go.</p>
        <a href="/" className={s.primary}>Start organising today</a>
      </section>

      <footer className={s.foot}>Life Manager</footer>
      {/* 📱 always one tap from signing up on a phone */}
      <div className={s.stickyCta}><a href="/" className={s.primary}>Start organising today</a></div>
    </div>
  );
}
