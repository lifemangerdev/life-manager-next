import type { Metadata } from 'next';
import { DM_Sans, Fraunces } from 'next/font/google';
import { AreaIcon, FunnelArt, HeroArt, LanguageArt, PuzzleArt, ScatterArt, ShieldArt, SwitchArt } from './art';
import s from './landing.module.css';

const display = Fraunces({ subsets: ['latin'], axes: ['opsz', 'SOFT'], variable: '--lp-display' });
const body = DM_Sans({ subsets: ['latin'], variable: '--lp-body' });

export const metadata: Metadata = {
  title: 'Life Manager: your whole life and work, in one connected app',
  description: 'Money, people, goals, tasks, habits, health, learning, documents and your business in one app, where everything links together. Switch between Personal and Work in one tap.',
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
  { t: 'Time', b: 'Plan the week you want, then compare it with the one you lived.', items: ['Todo by time horizon, area, status or the Eisenhower matrix', 'Habits that know their days, with sub-habits', 'Current and ideal schedules, with sunrise and sunset', 'A calendar where you choose what shows: events, festivals, goals, meals, habits'] },
  { t: 'Health', b: 'Keep what you eat and how you train next to everything else.', items: ['A food log that fills in calories and macros from your dishes', 'A meal planner with photos of each dish', 'Workout plans, yoga and water', 'Physical logger'] },
  { t: 'Learning', b: 'Everything you read, watch and learn, on one shelf.', items: ['Books, courses and podcasts', 'Movies, documentaries and favourite music', 'Videos and shorts', 'Words of the day and subjects'] },
  { t: 'Work', b: 'Run a job, freelance clients and businesses without mixing them up.', items: ['A tab per business', 'Its own expenses, team and vendors', 'Finance and work categories', 'Customers, leads and staff'] },
  { t: 'Records', b: 'Find the thing you need when someone asks for it.', items: ['Aadhaar, PAN, passport and licence', 'Notes with voice notes', 'A journal with photos, numbered days and @ links to anything', 'Software, logins, ideas, places and quotes'] },
  { t: 'Reminders', b: 'Hear what’s next, even with the app closed.', items: ['Alarms for your schedule, habits and tasks', 'Read out loud on your phone', 'Start a timer straight from a reminder', 'A time’s-up alarm for the timer'] },
];

const BENEFITS: [string, string][] = [
  ['Enter it once', 'A contact, a vendor or a budget item is one record. Link it where it’s used instead of typing it again.'],
  ['Stop switching apps', 'Your spending, your people and your plans sit together, so you can see how they affect each other.'],
  ['Keep work separate', 'Business expenses and contacts stay out of your personal view, and the other way round.'],
  ['Know what’s next', 'Overview pulls today’s tasks, schedule and numbers together, for any period from today to ten years.'],
  ['Made for your phone too', 'Hold and drag cards, hear reminders read out, and get alarms like a clock app, in the Android app as well as the browser.'],
  ['Take it with you', 'Print any page, or save it as Excel, CSV, PDF or a picture, with what you’ve filtered and ticked.'],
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
          <h1 className={s.h1}>Everything you keep track of, <em>finally connected.</em></h1>
          <p className={s.lead}>Money, people, goals, tasks, habits, health, learning, documents and your business. Life Manager keeps them in one place and links them together, so nothing lives in ten different apps.</p>
          <div className={s.cta}>
            <a href="/" className={s.primary}>Create your account</a>
            <a href="#inside" className={s.ghost}>See what’s inside</a>
          </div>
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

      <section className={s.close}>
        <PuzzleArt className={s.puzzle} />
        <h2 className={s.h2}>Put it all in one place</h2>
        <p>Sign up with your phone number and start with whatever’s on your mind today.</p>
        <a href="/" className={s.primary}>Create your account</a>
      </section>

      <footer className={s.foot}>Life Manager</footer>
    </div>
  );
}
