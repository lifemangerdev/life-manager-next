'use client';
import { ComponentType, FormEvent, useDeferredValue, lazy, Suspense, useEffect, useRef, useState } from 'react';
import { DOC_LINKS, FONTS, NAV, onSide, Scope, THEMES } from '@/lib/config';
import { INNER_TABS } from '@/lib/innerTabs';
import { openingRoute, parseRoute, parseRouteScope, routePath } from '@/lib/slug';
const TAB_LINKS: Record<string, string> = { 'health:log': 'physical-logger' };
import { setScope, useScope } from '@/lib/scope';
import { StoreCtx, useStore } from '@/lib/store';
import { useEditLock } from '@/lib/editLock';
import { EditLock } from './EditLock';
import { ModalFocus } from './ModalFocus';
import { searchData } from '@/lib/search';
import { is12h } from '@/lib/util';
import { t } from '@/lib/i18n';
import { Preloader } from './Preloader';
import { findInList, PasswordInput } from './Crud';
import { usePastePhotos } from './ui';

import { WORK_HIDDEN_TABS } from '@/lib/workshare';
import { flippedTheme, themeNow } from '@/lib/dnd';
import { PageCover } from './PageCover';
import { Logo } from './Logo';
import { InstallButton } from './InstallApp';
import { printView } from '@/lib/print';
import { setMapsKey } from '@/lib/geo';
import { watchBrokenPhotos } from '@/lib/photoFallback';
import { VaultGate } from './Vault';
import TableResize from './TableResize';

// Non-critical UI: load on demand so the first page paints sooner.
const PhotoZoom = lazy(() => import('./PhotoZoom').then((m) => ({ default: m.PhotoZoom })));
const CastButton = lazy(() => import('./CastButton').then((m) => ({ default: m.CastButton })));
const MuscleWords = lazy(() => import('./MuscleWords').then((m) => ({ default: m.MuscleWords })));
const WorkShareSync = lazy(() => import('./WorkShare').then((m) => ({ default: m.WorkShareSync })));
const NoteShareSync = lazy(() => import('./NoteShare').then((m) => ({ default: m.NoteShareSync })));
const VendorSidesSync = lazy(() => import('./VendorSidesSync').then((m) => ({ default: m.VendorSidesSync })));
const TidyData = lazy(() => import('./TidyData').then((m) => ({ default: m.TidyData })));
const LockScreen = lazy(() => import('./LockScreen').then((m) => ({ default: m.LockScreen })));
const MeContactSync = lazy(() => import('./MeContactSync').then((m) => ({ default: m.MeContactSync })));
const AskClaude = lazy(() => import('./AskClaude').then((m) => ({ default: m.AskClaude })));
const JournalFab = lazy(() => import('./JournalFab').then((m) => ({ default: m.JournalFab })));
const MoodCheckIn = lazy(() => import('./MoodCheckIn').then((m) => ({ default: m.MoodCheckIn })));
const Countdown = lazy(() => import('./Countdown').then((m) => ({ default: m.Countdown })));
const TimerNudge = lazy(() => import('./TimerNudge').then((m) => ({ default: m.TimerNudge })));
const SitReminder = lazy(() => import('./SitReminder').then((m) => ({ default: m.SitReminder })));
const WaterReminder = lazy(() => import('./WaterReminder').then((m) => ({ default: m.WaterReminder })));
const AutoBackup = lazy(() => import('./AutoBackup').then((m) => ({ default: m.AutoBackup })));
const ExportMenu = lazy(() => import('./ExportMenu').then((m) => ({ default: m.ExportMenu })));
const ShareView = lazy(() => import('./ShareView').then((m) => ({ default: m.ShareView })));
const ShellRuntime = lazy(() => import('./ShellRuntime').then((m) => ({ default: m.ShellRuntime })));
const ScheduleStrip = lazy(() => import('./ShellRuntime').then((m) => ({ default: m.ScheduleStrip })));
// Pages that can be heavy or are opened later: load on demand.
const LOADERS: Record<string, () => Promise<any>> = {
  home: () => import('./pages/home'), finance: () => import('./pages/finance'), health: () => import('./pages/health'), planner: () => import('./pages/planner'), timer: () => import('./pages/timer'), statements: () => import('./pages/statements'),
  today: () => import('./pages/today'), salesForecast: () => import('./ProductSalesForecast'),
  work: () => import('./pages/work'), lists: () => import('./pages/lists'), placeLogger: () => import('./pages/placeLogger'), goals: () => import('./pages/goals'), people: () => import('./pages/people'),
  photos: () => import('./pages/photos'), marketing: () => import('./pages/marketing'), notes: () => import('./pages/notes'), docs: () => import('./pages/docs'), settings: () => import('./pages/settings'),
};
// a page from before a new version went live may ask for files that no longer exist: reload once to get the new ones
const RELOADED = 'lifemgr-chunk-reload';
const onDemand = (mod: string, name: string) => lazy(() => LOADERS[mod]().then((m) => { try { sessionStorage.removeItem(RELOADED); } catch {} return { default: m[name] as ComponentType }; }).catch((err) => {
  let again = false;
  try { again = !sessionStorage.getItem(RELOADED); if (again) sessionStorage.setItem(RELOADED, '1'); } catch {}
  if (again) { location.reload(); return new Promise<never>(() => {}); }
  throw err;
}));
const many = (mod: string, names: string[]) => Object.fromEntries(names.map((n) => [n, onDemand(mod, n)]));
const { Home, Banner, LifeLeftComing } = many('home', ['Home', 'Banner', 'LifeLeftComing']);
const { RenewalAlert } = many('today', ['RenewalAlert']);
const { Banks, Budget, CashPage, Savings, Categories, Debt, EarningGoal, Expenses, FinOverview, Income, Invest, MoneyOut } = many('finance', ['Banks', 'Budget', 'CashPage', 'Savings', 'Categories', 'Debt', 'EarningGoal', 'Expenses', 'FinOverview', 'Income', 'Invest', 'MoneyOut']);
const { ProductSalesForecast } = many('salesForecast', ['ProductSalesForecast']);
const { Statements } = many('statements', ['Statements']);
const { Diet, Physical } = many('health', ['Diet', 'Physical']);
const { Calendar, Habits, Journal, ScheduleIdeal, ScheduleWeek } = many('planner', ['Calendar', 'Habits', 'Journal', 'ScheduleIdeal', 'ScheduleWeek']);
const { AppUsage, TimeTracker } = many('timer', ['AppUsage', 'TimeTracker']);
import { RUN_KEY, stopTimer } from '@/lib/timerCore';
import { useUsageTracker } from '@/lib/usage';

import { NavCtx } from '@/lib/navigation';
const { Business, Freelance, Jobs, RelLeads, RelCustomers } = many('work', ['Business', 'Freelance', 'Jobs', 'RelLeads', 'RelCustomers']);
const { Education, Bags, Dreams, Problems, Features, Books, LifeAreas, Quotes, Clothing, SkinCare, Courses, Videos, Documentaries, Podcasts, Blogs, WebSeries, Ideas, Decisions, ListsOverview, StudyOverview, Movies, Music, Words, Subjects, Passwords, Places, Skills, Software, Organization, Weaknesses, ActivityList, DatabaseList, ProductCategories, CustomTags , Competitors , Values , Unvalues , Roles , Moods, BusinessNatures } = many('lists', ['Dreams', 'Problems', 'Features', 'Education', 'Bags', 'Books', 'LifeAreas', 'Quotes', 'Clothing', 'SkinCare', 'Courses', 'Videos', 'Documentaries', 'Podcasts', 'Blogs', 'WebSeries', 'Ideas', 'Decisions', 'ListsOverview', 'StudyOverview', 'Movies', 'Music', 'Words', 'Subjects', 'Passwords', 'Places', 'Skills', 'Software', 'Organization', 'Weaknesses', 'ActivityList', 'DatabaseList', 'ProductCategories', 'CustomTags', 'Competitors', 'Values', 'Unvalues', 'Roles', 'Moods', 'BusinessNatures']);
const { Goals } = many('goals', ['Goals']);
const { Marketing } = many('marketing', ['Marketing']);
const { Contacts, PeopleLogger, Team, Designations, NotMet } = many('people', ['Contacts', 'PeopleLogger', 'Team', 'Designations', 'NotMet']);
const { Photos } = many('photos', ['Photos']);
const { Notes } = many('notes', ['Notes']);
const { Docs } = many('docs', ['Docs']);
const { BugReports, FeatureRequests, Profile, RelationshipSettings, Settings } = many('settings', ['BugReports', 'FeatureRequests', 'Profile', 'RelationshipSettings', 'Settings']);

// 🔐 pages showing passwords or ID numbers ask for the passphrase first (only once encryption is on)
const gated = (P: ComponentType): ComponentType => function Gated() { return <VaultGate><P /></VaultGate>; };

export const PAGES: Record<string, ComponentType> = {
  'home:x': Home,
  'fin:overview': FinOverview, 'fin:stmt': Statements, 'fin:exp': Expenses, 'fin:inc': Income, 'fin:out': MoneyOut, 'fin:banks': Banks, 'fin:cash': CashPage, 'fin:sav': Savings, 'fin:budget': Budget, 'fin:cats': Categories, 'fin:debt': Debt, 'fin:invest': Invest, 'fin:goal': EarningGoal,
  'fin:salesForecast': ProductSalesForecast,
  'diet:x': Diet, 'health:x': Physical,
  'work:wk': Jobs, 'work:frl': Freelance, 'work:biz': Business,
  // (All Contacts is gone: an old link opens My Contacts)
  'rel:all': Contacts, 'rel:contacts': Contacts, 'rel:peopleLog': PeopleLogger, 'rel:team': Team, 'rel:leads': RelLeads, 'rel:customers': RelCustomers, 'rel:designations': Designations, 'rel:notmet': NotMet, 'rel:settings': RelationshipSettings,
  'goals:x': Goals, 'todo:x': Goals, 'habits:x': Habits, 'cal:x': Calendar, 'sched:ideal': ScheduleIdeal, 'timer:x': TimeTracker, 'timer:app': AppUsage, 'jr:x': Journal,
  'lists:ov': ListsOverview, 'lists:database': DatabaseList, 'lists:lifeLeft': LifeLeftComing, 'lists:weak': Weaknesses, 'lists:act': ActivityList, 'lists:activityAchievementLog': onDemand('lists', 'ActivityAchievementsLogger'), 'lists:tags': CustomTags, 'lists:prodcat': ProductCategories, 'lists:comp': Competitors, 'lists:feat': Features, 'lists:val': Values, 'lists:uval': Unvalues, 'lists:role': Roles, 'lists:bnat': BusinessNatures, 'lists:mood': Moods, 'lists:dream': Dreams, 'lists:prob': Problems, 'study:edu': Education, 'lists:area': LifeAreas, 'lists:cloth': Clothing, 'lists:skin': SkinCare, 'study:bk': Books, 'study:mv': Movies, 'study:wser': WebSeries, 'study:pod': Podcasts, 'study:blog': Blogs, 'study:mus': Music, 'study:word': Words, 'study:subj': Subjects, 'study:sk': Skills, 'study:dcm': Documentaries, 'study:crs': Courses, 'study:video': Videos, 'lists:plc': Places, 'places:x': Places, 'places:plog': onDemand('placeLogger', 'PlaceLogger'), 'lists:sw': Software, 'lists:pw': gated(Passwords), 'lists:idea': Ideas, 'lists:decision': Decisions, 'lists:bag': Bags, 'study:qt': Quotes, 'study:ov': StudyOverview, 'lists:ven': Organization, 'org:x': Organization,
  'notes:x': Notes,
  'photos:x': Photos, 'mkt:x': Marketing,
  'docs:x': gated(Docs),
  'feedback:fb': FeatureRequests, 'feedback:bug': BugReports,
  'profile:x': Profile, 'set:x': Settings,
};

// The Finance sub-pages use short keys in the nav tree; map them to the page keys above.
const ALIAS: Record<string, string> = { 'fin:expenses': 'fin:exp', 'fin:income': 'fin:inc' };

export function useTheme() {
  const { S, setKey, readOnly } = useStore();
  const p = S.prof || {};
  const latest = useRef(p);
  latest.current = p;
  // D: light to dark and back, unless you're typing or in a pop-up
  useEffect(() => {
    if (readOnly) return;
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (e.key.toLowerCase() !== 'd' || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      if ((el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable)) || document.querySelector('.modal-bg')) return;
      e.preventDefault();
      setKey('prof', { ...latest.current, mode: flippedTheme(latest.current, matchMedia('(prefers-color-scheme: dark)').matches) });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [readOnly, setKey]);
  useEffect(() => {
    const apply = () => {
      const r = document.documentElement;
      const mode = themeNow(p);
      r.dataset.theme = mode;
      // 🪟 Glass or Solid surfaces
      if (p.look === 'glass') r.dataset.look = 'glass'; else delete r.dataset.look;
      const dark = mode === 'dark' || (mode === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
      const accent = Object.hasOwn(THEMES, p.accent) ? p.accent : 'black';
      const t = THEMES[accent];
      r.dataset.accent = accent;
      r.style.setProperty('--ac', dark ? t[4] : t[1]);
      r.style.setProperty('--acs', dark ? t[5] : t[2]);
      r.style.setProperty('--acx', dark ? t[6] : t[3]);
      document.body.style.fontFamily = (FONTS[p.font] || FONTS.system)[1];
      // 🗺️ the Google Maps key typed in Settings, for lookups outside a form (cities, distances)
      setMapsKey(p.gmapsKey);
    };
    apply();
    const mq = matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', apply);
    // by time of day: changes over when the hour comes
    const i = setInterval(apply, 60000);
    return () => { mq.removeEventListener('change', apply); clearInterval(i); };
  }, [p.mode, p.accent, p.font, p.darkFrom, p.darkTo, p.look, p.gmapsKey]);
}

/** ☑ In any editor, a click on a checklist item's box ticks / unticks it (saved with the text). */
function ChecklistClicks() {
  useEffect(() => {
    const on = (e: MouseEvent) => {
      const li = (e.target as HTMLElement | null)?.closest?.('.ed ul[data-chk] > li') as HTMLElement | null;
      if (!li || e.clientX - li.getBoundingClientRect().left > 26) return;
      if (li.hasAttribute('data-done')) li.removeAttribute('data-done'); else li.setAttribute('data-done', '1');
    };
    document.addEventListener('click', on);
    return () => document.removeEventListener('click', on);
  }, []);
  return null;
}

/** ↶ Undo your last change (add, edit or delete in any list): top right of every page, and Ctrl / ⌘ Z when you're not typing. */
function UndoButton() {
  const { undo, undoLabel } = useStore();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey || e.key.toLowerCase() !== 'z') return;
      const el = e.target as HTMLElement | null;
      if (el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable)) return; // the box's own undo
      if (!undoLabel || !undo) return;
      e.preventDefault();
      undo();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, undoLabel]);
  if (!undoLabel || !undo) return null;
  return <button type="button" className="fclear undo-btn" onClick={undo} title={`Undo ${undoLabel} (Ctrl / ⌘ Z)`}>↶ Undo</button>;
}

/** 📌 The note sticks right under the top strip: its top follows the strip's height (which wraps on a phone). */
function stickUnderStrip(el: HTMLElement | null) {
  if (!el || el.dataset.stuck) return;
  el.dataset.stuck = '1';
  const fit = () => { const bar = document.querySelector('.nownext-bar') as HTMLElement | null; el.style.top = (bar ? bar.getBoundingClientRect().height : 0) + 'px'; };
  fit();
  const bar = document.querySelector('.nownext-bar');
  if (bar && typeof ResizeObserver !== 'undefined') new ResizeObserver(fit).observe(bar);
}

/** 🙏 The greeting, above the page cover (the time and the running timer are in the top strip, beside Up next). */
export function Clock() {
  const [n, setN] = useState(new Date());
  useEffect(() => {
    const i = setInterval(() => setN(new Date()), 60000);
    return () => clearInterval(i);
  }, []);
  const h = n.getHours();
  const greet = t(h < 12 ? 'Good morning' : h < 16 ? 'Good afternoon' : 'Good evening');
  const { S } = useStore();
  return (
    <div className="greetbar">
      {/* 🙏 with your name from Profile, or just "Namaste" until it's set */}
      <div className="gr">🙏 {t('Namaste')}{String(S.me?.name || '').trim() ? ` ${String(S.me.name).trim()}` : ''}, {greet}</div>
    </div>
  );
}

/** ⏺ The running timer and 🕒 the time, on the right of the top strip: tap the timer to open the Time Tracker, ⏹ to stop (and save) it. */
export function TimeAndTimer({ onTimer }: { onTimer?: () => void }) {
  const [n, setN] = useState(new Date());
  useEffect(() => {
    const i = setInterval(() => setN(new Date()), 1000);
    return () => clearInterval(i);
  }, []);
  const { S, add, setKey } = useStore();
  const run = S[RUN_KEY];
  const secs = run ? Math.max(0, Math.floor((n.getTime() - new Date(run.start).getTime()) / 1000)) : 0;
  const clock = [Math.floor(secs / 3600), Math.floor((secs % 3600) / 60), secs % 60].map((x) => String(x).padStart(2, '0')).join(':');
  const over = !!run && +run.plan > 0 && secs >= +run.plan * 60;
  return (
    <>
      {run ? (
        <div className={'runchip' + (over ? ' over' : '')}>
          <button type="button" className="runchip-open" title={`Open the Time Logger${+run.plan > 0 ? ` (planned ${run.plan} min)` : ''}`} onClick={onTimer}>
            <span className="runchip-dot" aria-hidden="true">⏺</span> <span className="runchip-task">{run.task || 'Timer'}</span> <b>{clock}</b>
          </button>
          <button type="button" className="runchip-stop" title="Stop and save" aria-label={`Stop the timer on ${run.task || 'Timer'}`} onClick={() => stopTimer(run, add, setKey)}>⏹</button>
        </div>
      ) : null}
      <button type="button" className="lock-btn" title="Privacy cover (L); tap to dismiss" aria-label="Privacy cover" onClick={() => window.dispatchEvent(new Event('lifemgr-lock'))}>🔒</button>
      <div className="clk" title={n.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}>
        <b>{n.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: is12h() })}</b>
        <small>{n.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}</small>
      </div>
    </>
  );
}

/**
 * Sidebar search: type part of a tab's name (or its section's) and press Enter to open it. ↑ / ↓ move through the
 * matches, Esc clears; Ctrl/⌘ + K or "/" jumps here from anywhere.
 */
function NavSearch({ go, mini, expand }: { go: (tab: string, sub: string) => void; mini: boolean; expand: () => void }) {
  const { list, readOnly } = useStore();
  const scope = useScope();
  const [kind, setKind] = useState('all');
  const [q, setQ] = useState('');
  const [hi, setHi] = useState(0);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement)?.tagName || '') || (e.target as HTMLElement)?.isContentEditable;
      // S: this list's search bar, or on a page without one, the sidebar's
      if (e.key.toLowerCase() === 's' && !typing && !e.metaKey && !e.ctrlKey && !e.altKey && !document.querySelector('.modal-bg')) {
        e.preventDefault();
        const here = document.querySelector('input.lsearch') as HTMLInputElement | null;
        if (here) { here.focus(); return; }
        if (mini) expand();
        setTimeout(() => ref.current?.focus(), 0);
        return;
      }
      if (((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') || (e.key === '/' && !typing)) {
        e.preventDefault();
        if (mini) expand();
        setTimeout(() => ref.current?.focus(), 0);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mini, expand]);
  const deferred = useDeferredValue(q);
  const words = deferred.trim().toLowerCase().split(/\s+/).filter(Boolean);
  // page tabs inside a page can be opened directly from this search too
  // (lib/innerTabs: e.g. "food log" → Diet › Food logger, opened on that tab)
  const innerTabs = INNER_TABS.flatMap(([section, page, name, slug]) => {
    const n = NAV.find((x) => x.k === section), s = n?.subs.find((x) => x.k === page);
    if (!n || !s || (scope !== 'all' && ((n.scope && n.scope !== scope) || (s.scope && s.scope !== scope)))) return [];
    return [{ n, s, name, target: `${s.k}#${slug}`, label: `${n.subs.length > 1 ? `${n.t} › ${s.t}` : n.t} › ${name}` }];
  });
  // every page as "Section › Tab", plus the searchable tabs inside selected pages
  const pageHits = NAV.filter((n) => !readOnly || !WORK_HIDDEN_TABS.includes(n.k)).filter((n) => scope === 'all' || !n.scope || n.scope === scope).flatMap((n) => n.subs.filter((s) => scope === 'all' || !s.scope || s.scope === scope).map((s) => ({ n, s, name: s.t, target: s.k, label: n.subs.length > 1 ? `${n.t} › ${s.t}` : n.t })));
  const hits = words.length
    ? [...pageHits, ...innerTabs]
        .filter((x) => (kind === 'all' || x.n.k === kind) && words.every((w) => x.label.toLowerCase().includes(w)))
        .sort((a, b) => Number(!b.name.toLowerCase().startsWith(words[0])) - Number(!a.name.toLowerCase().startsWith(words[0])))
        .slice(0, 5)
    : [];
  // …then your own data (words, habits, activities, tasks, notes…), opened on its page
  const data = words.length ? searchData(list, words, 8, { scope, section: kind === 'all' ? undefined : kind, readOnly }) : [];
  const total = hits.length + data.length;
  const open = (i: number) => {
    if (i < 0 || i >= total) return;
    if (i < hits.length) { const x = hits[i]; go(x.n.k, x.target); }
    else { const d = data[i - hits.length]; if (!d) return; go(d.tab, d.k === 'note' ? `${d.sub}#all` : d.k === 'con' ? 'all' : d.sub); findInList(d.k, d.name, d.id); }
    setQ(''); setHi(0); ref.current?.blur();
  };
  if (mini) return <button className="nsearch-mini" title="Search tabs (Ctrl/⌘ K)" aria-label="Search tabs" onClick={() => { expand(); setTimeout(() => ref.current?.focus(), 0); }}>🔎</button>;
  return (
    <div className="nsearch">
      <input
        ref={ref}
        type="search"
        value={q}
        placeholder={`🔎 ${t('Go to…')}  (Ctrl/⌘ K)`}
        title="Search tabs and your data (words, habits, activities, tasks, notes…)"
        aria-label="Search tabs and your data"
        role="combobox"
        aria-expanded={words.length > 0}
        aria-controls="nsearch-list"
        onChange={(e) => { setQ(e.target.value); setHi(0); }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setHi((h) => Math.max(0, Math.min(h + 1, total - 1))); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setHi((h) => Math.max(h - 1, 0)); }
          else if (e.key === 'Enter') { e.preventDefault(); open(hi); }
          else if (e.key === 'Escape') { setQ(''); ref.current?.blur(); }
        }}
      />
      {q.trim() ? <select aria-label="Search section" value={kind} onChange={(e) => { setKind(e.target.value); setHi(0); }}><option value="all">All sections</option>{NAV.filter((n) => (!readOnly || !WORK_HIDDEN_TABS.includes(n.k)) && (scope === 'all' || !n.scope || n.scope === scope)).map((n) => <option key={n.k} value={n.k}>{n.t}</option>)}</select> : null}
      {words.length ? (
        <div id="nsearch-list" className="nsearch-list" role="listbox">
          {hits.map((x, i) => (
            <button key={x.n.k + x.s.k} role="option" aria-selected={i === hi} className={i === hi ? 'on' : ''} onMouseEnter={() => setHi(i)} onMouseDown={(e) => e.preventDefault()} onClick={() => open(i)}>
              {x.n.i} {x.label}
            </button>
          ))}
          {data.length ? <div className="nsearch-g">Your data</div> : null}
          {data.map((d, j) => {
            const i = hits.length + j;
            return (
              <button key={d.k + d.id} role="option" aria-selected={i === hi} className={'nsearch-d' + (i === hi ? ' on' : '')} onMouseEnter={() => setHi(i)} onMouseDown={(e) => e.preventDefault()} onClick={() => open(i)}>
                <span>{d.icon} {d.name}</span>
                <small className="mu">{d.where}{d.detail ? ` · ${d.detail}` : ''}</small>
              </button>
            );
          })}
          {!total ? <div className="mu" style={{ fontSize: 12, padding: '6px 10px' }}>Nothing matches “{q.trim()}”</div> : null}
        </div>
      ) : null}
    </div>
  );
}

function Login() {
  const { login, signup, resetPassword } = useStore();
  // 📱 phone (as always) or ✉️ email; remembered on this device
  const [by, setByState] = useState<'phone' | 'email'>('phone');
  useEffect(() => { try { if (localStorage.getItem('lifemgr-login-by') === 'email') setByState('email'); } catch {} }, []);
  const setBy = (v: 'phone' | 'email') => { setByState(v); setError(''); setNote(''); try { localStorage.setItem('lifemgr-login-by', v); } catch {} };
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [creating, setCreating] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true); setNote('');
    try {
      if (forgot) {
        const err = await (resetPassword ? resetPassword(email) : Promise.resolve('Password reset isn’t available here.'));
        setError(err);
        if (!err) setNote(`A link to set a new password is on its way to ${email.trim()}. Open it on this device. Check spam if you can’t see it.`);
      } else setError(await (creating ? signup : login)(by === 'email' ? email : phone, password));
    } catch (err) {
      console.error('Could not sign in.', err);
      setError('Could not sign in. Check your internet connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="login-wrap">
      <section className="card login-card">
        <h2 className="login-logo"><Logo size={40} /></h2>
        <p className="mu">{forgot ? 'Reset your password.' : creating ? 'Create your account.' : 'Sign in to continue.'}</p>
        {forgot ? null : (
          <div className="vtog login-by" role="group" aria-label="Sign in with">
            <button type="button" className={by === 'phone' ? 'on' : ''} aria-pressed={by === 'phone'} onClick={() => setBy('phone')}>📱 Phone</button>
            <button type="button" className={by === 'email' ? 'on' : ''} aria-pressed={by === 'email'} onClick={() => setBy('email')}>✉️ Email</button>
          </div>
        )}
        <form onSubmit={submit}>
          {by === 'email' || forgot ? (
            <label>
              ✉️ Email
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com" required />
              {/* ✉️ an account made with a phone number logs in with the email on its Profile too */}
              {!forgot && !creating ? <small className="mu login-email-hint">Signed up with your phone number? Use the email in your Profile, with the same password.</small> : null}
            </label>
          ) : (
            <label>
              📱 Phone number
              <span className="login-phone-control">
                <span className="login-country-code" aria-label="Country code">+91</span>
                <input
                  type="tel"
                  inputMode="numeric"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  autoComplete="tel-national"
                  maxLength={10}
                  pattern="[0-9]{10}"
                  title="Enter your 10-digit phone number"
                  placeholder="10-digit phone number"
                  required
                />
              </span>
            </label>
          )}
          {forgot ? null : (
            <label>
              🔑 Password
              <PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={creating ? 'new-password' : 'current-password'} minLength={creating ? 6 : undefined} required />
            </label>
          )}
          {error ? <p role="alert" style={{ color: 'var(--rd)' }}>{error}</p> : null}
          {note ? <p role="status" style={{ color: 'var(--ac)' }}>{note}</p> : null}
          <button className="btn" disabled={busy}>{busy ? 'Please wait…' : forgot ? 'Send reset link' : creating ? 'Create account' : 'Login'}</button>
        </form>
        {forgot ? (
          <p className="mu login-warning"><a href="#" onClick={(e) => { e.preventDefault(); setForgot(false); setError(''); setNote(''); }}>← Back to log in</a></p>
        ) : (
          <>
            {!creating ? (
              <p className="mu login-warning" style={{ marginTop: 0 }}>
                {by === 'email'
                  ? <a href="#" onClick={(e) => { e.preventDefault(); setForgot(true); setError(''); }}>Forgot password?</a>
                  : <>Forgot your password? A phone-number account can’t get a reset email, so ask the app’s owner to reset it, or sign in with email next time.</>}
              </p>
            ) : null}
            <p className="mu login-warning">
              {creating ? 'Already have an account? ' : 'New here? '}
              <a href="#" onClick={(e) => { e.preventDefault(); setCreating(!creating); setError(''); setNote(''); }}>{creating ? 'Log in' : 'Create an account'}</a>
              {' '}· Your data is saved to your account, so it is the same on every device you sign in on.
            </p>
          </>
        )}
      </section>
    </main>
  );
}

/** 🔑 Opened from a password-reset email: choose a new password, then the app opens. */
function NewPassword() {
  const { setNewPassword } = useStore();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <main className="login-wrap">
      <section className="card login-card">
        <h2 className="login-logo"><Logo size={40} /></h2>
        <p className="mu">Set a new password for your account.</p>
        <form onSubmit={async (e) => { e.preventDefault(); setBusy(true); setError(setNewPassword ? await setNewPassword(password) : 'Not available here.'); setBusy(false); }}>
          <label>
            🔑 New password
            <PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" required />
          </label>
          {error ? <p role="alert" style={{ color: 'var(--rd)' }}>{error}</p> : null}
          <button className="btn" disabled={busy}>{busy ? 'Please wait…' : 'Save new password'}</button>
        </form>
      </section>
    </main>
  );
}

export default function Shell() {
  const { authReady, authenticated, recovering } = useStore();
  if (!authReady) return <Preloader />;
  if (authenticated && recovering) return <NewPassword />;
  return authenticated ? <AppShell /> : <Login />;
}

/** 🗂️ All · 👤 Personal · 💼 Work: what every page shows (see Scope in config; Personal is stored as 'life'). */
function ScopeSwitch({ mini }: { mini: boolean }) {
  const scope = useScope();
  const opts: [Scope, string, string][] = [['all', '🗂️', 'All'], ['life', '👤', 'Personal'], ['work', '💼', 'Work']];
  // collapsed sidebar: one button cycling through them
  if (mini) {
    const i = opts.findIndex(([v]) => v === scope), [, ic, l] = opts[i];
    return <div className="scope mini"><button type="button" title={`Showing: ${l} (click to switch)`} aria-label={`Showing ${l}, switch`} onClick={() => setScope(opts[(i + 1) % 3][0])}>{ic}</button></div>;
  }
  return (
    <div className="scope" role="radiogroup" aria-label="Show">
      {opts.map(([v, ic, l]) => <button key={v} type="button" role="radio" aria-checked={scope === v} className={scope === v ? 'on' : ''} onClick={() => setScope(v)}>{ic} {t(l)}</button>)}
    </div>
  );
}

function AppShell() {
  const store = useStore();
  const { S, setKey, saveError, saveStatus, retrySync, syncedAt, readOnly } = store;
  const locked = useEditLock();
  // (the sidebar shows every page: no favorites row or All pages switch)
  const scope = useScope();
  const docsNeedUpdate = DOC_LINKS.some(([key]) => (S?.[key] || []).some((doc: any) =>
    !doc.updated && (scope === 'all' || (key === 'cdoc' ? onSide(doc, scope) : scope === 'life')),
  ));
  useEffect(() => {
    if (readOnly) return;
    const urlScope = parseRouteScope(location.pathname);
    if (urlScope) setScope(urlScope);
  }, [readOnly]);
  // G cycles the shared All / Personal / Work scope switch, unless focus is in a control or a pop-up is open.
  useEffect(() => {
    if (readOnly) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'g' || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      const el = e.target as HTMLElement | null;
      if (el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable)) return;
      if (document.querySelector('.modal-bg')) return;
      const scopes: Scope[] = ['all', 'life', 'work'];
      const index = scopes.indexOf(scope);
      setScope(scopes[(index + 1) % scopes.length]);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [readOnly, scope]);
  // N opens this page's ＋ Add (its first one on screen), unless you're typing, a pop-up is open or a modifier is held
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'n' || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      const el = e.target as HTMLElement | null;
      if (el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable)) return;
      if (document.querySelector('.modal-bg')) return;
      const btn = [...document.querySelectorAll<HTMLButtonElement>('main button.addbtn')].find((b) => b.offsetParent !== null && !b.disabled);
      if (!btn) return;
      e.preventDefault();
      btn.click();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const [route, setRoute] = useState(() => {
    if (readOnly) return { tab: 'home', sub: 'x' };
    let recent = null;
    try { recent = JSON.parse(sessionStorage.getItem('lifemgr-route') || 'null'); } catch {}
    return openingRoute(location.pathname, location.search, recent, S.prof?.startupTab, scope);
  });
  const [open, setOpen] = useState<Record<string, boolean>>({});
  // collapsed sidebar (icons only) is a per-browser preference
  const [mini, setMini] = useState(false);
  useEffect(() => {
    try { setMini(localStorage.getItem('lifemgr-nav-mini') === '1'); } catch {}
  }, []);
  // phones: the sidebar is a drawer opened from the top bar
  const [drawer, setDrawer] = useState(false);
  const [phone, setPhone] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 720px), (orientation: landscape) and (max-height: 540px) and (pointer: coarse)');
    const apply = () => { setPhone(mq.matches); if (!mq.matches) setDrawer(false); };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, []);
  useEffect(() => {
    if (!drawer) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && setDrawer(false);
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [drawer]);
  const toggleMini = () => {
    const v = !mini;
    setMini(v);
    try { localStorage.setItem('lifemgr-nav-mini', v ? '1' : '0'); } catch {}
  };
  useTheme();
  usePastePhotos();
  // 🖼️ a photo that doesn't load shows the standard default picture
  useEffect(() => watchBrokenPhotos(), []);
  // 📱 in the Android app: marks the page, so what's pinned to the bottom keeps clear of the phone's own bottom bar
  useEffect(() => { if ((window as any).Capacitor?.isNativePlatform?.()) document.documentElement.classList.add('in-app'); }, []);

  // the address follows the page; Back and Forward move between them
  useEffect(() => {
    if (readOnly) return; // 💼 Work access keeps its own address
    const path = routePath(route.tab, route.sub, scope);
    const urlScope = parseRouteScope(location.pathname);
    if (urlScope && urlScope !== scope) return;
    if (location.pathname !== path) history.replaceState(null, '', path);
    const back = () => {
      const urlScope = parseRouteScope(location.pathname);
      if (urlScope) setScope(urlScope);
      const r = parseRoute(location.pathname, location.search);
      if (r) setRoute(r);
    };
    window.addEventListener('popstate', back);
    return () => window.removeEventListener('popstate', back);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope, route.tab, route.sub]);
  const go = (tab: string, sub: string) => {
    // "budget#buy-asap": a page, opened on one of its tabs
    let tabSlug = '';
    if (sub.includes('#')) [sub, tabSlug] = sub.split('#');
    // ✅ Todo is a tab of Vision and Goals now: a link to it opens that tab there
    if (tab === 'todo') { try { localStorage.setItem('lifemgr-goal-level', 'todo'); } catch {} window.dispatchEvent(new Event('lm-goal-level')); tab = 'goals'; sub = 'x'; }
    // a page that's gone (an old link) opens the Overview rather than breaking the app
    if (!NAV.some((n) => n.k === tab)) { tab = 'home'; sub = 'x'; }
    // a link to one tab of a page (a progress photo's origin)
    const path = routePath(tab, sub, scope) + (tabSlug ? `?tab=${tabSlug}` : TAB_LINKS[`${tab}:${sub}`] ? `?tab=${TAB_LINKS[`${tab}:${sub}`]}` : '');
    if (!readOnly && location.pathname + location.search !== path) history.pushState(null, '', path);
    setRoute({ tab, sub });
    try { sessionStorage.setItem('lifemgr-route', JSON.stringify({ tab, sub })); } catch {}
    setDrawer(false);
    window.scrollTo({ top: 0 });
    const item = NAV.find((n) => n.k === tab);
    if (item && item.subs.length > 1) setOpen((o) => ({ ...o, [tab]: true }));
  };

  const item = NAV.find((n) => n.k === route.tab) || NAV[0];
  useUsageTracker(item.t);
  const pageBody = useRef<HTMLDivElement>(null);
  // once settled, warm page bundles in the background (staggered to avoid loading mutually-importing chunks all at once)
  useEffect(() => {
    const ids: ReturnType<typeof setTimeout>[] = [];
    const keys = Object.keys(LOADERS);
    const run = () => { keys.forEach((k, i) => { ids.push(setTimeout(() => { LOADERS[k]().catch(() => {}); }, i * 350)); }); };
    const ric = (window as any).requestIdleCallback as undefined | ((cb: () => void, opts?: { timeout?: number }) => void);
    const t = setTimeout(() => { if (typeof ric === 'function') ric(run, { timeout: 4000 }); else run(); }, 2500);
    return () => { clearTimeout(t); ids.forEach(clearTimeout); };
  }, []);
  const sub = item.subs.find((s) => s.k === route.sub) || item.subs[0];
  // the browser tab says which page: "Expenses | Life Manager" (a page on its own by its own name)
  const pageName = item.subs.length > 1 ? sub.t : item.t;
  useEffect(() => { document.title = `${pageName} | Life Manager`; }, [pageName]);
  // the browser tab's icon is the page's own (💰 Finance, 🥗 Diet…); the dashboard keeps the app's logo
  useEffect(() => {
    let l = document.getElementById('page-ic') as HTMLLinkElement | null;
    if (item.k === 'home' || !item.i) { l?.remove(); return; }
    if (!l) { l = document.createElement('link'); l.id = 'page-ic'; l.rel = 'icon'; l.type = 'image/svg+xml'; }
    l.href = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text y=".9em" font-size="90">${item.i}</text></svg>`)}`;
    document.head.append(l); // last, so it wins over the logo
  }, [item.k, item.i]);
  // an @mention in rich text (a journal entry, a note) opens what it names
  useEffect(() => {
    const open = (e: MouseEvent) => {
      const a = (e.target as HTMLElement)?.closest?.('a[data-m], [role="link"][data-m]') as HTMLElement | null;
      if ((e.target as HTMLElement)?.closest?.('a:not([data-m])')) return; // a link of its own inside it (a social media button)
      if (!a || a.closest('[contenteditable="true"]')) return;
      e.preventDefault();
      const [tab, sub] = String(a.dataset.go || '').split('/');
      if (!NAV.some((n) => n.k === tab)) return;
      go(tab, sub || NAV.find((n) => n.k === tab)!.subs[0].k);
      const k = String(a.dataset.m || '').split(':')[0];
      if (k !== 'page' && a.dataset.n) findInList(k, a.dataset.n);
    };
    document.addEventListener('click', open);
    return () => document.removeEventListener('click', open);
  });
  // every button says what it does on hover: its own title, else its label or text
  useEffect(() => {
    const tip = (e: Event) => {
      const b = (e.target as HTMLElement)?.closest?.('button, [role="button"], a.btn, summary') as HTMLElement | null;
      if (!b || b.hasAttribute('title') || b.hasAttribute('data-tip')) return;
      const t = (b.getAttribute('aria-label') || b.textContent || '').replace(/\s+/g, ' ').trim();
      if (t) b.title = t.length > 80 ? t.slice(0, 79) + '…' : t;
    };
    document.addEventListener('mouseover', tip, true);
    document.addEventListener('focusin', tip, true);
    return () => { document.removeEventListener('mouseover', tip, true); document.removeEventListener('focusin', tip, true); };
  }, []);
  const pageKey = ALIAS[`${item.k}:${sub.k}`] || `${item.k}:${sub.k}`;
  const Page = PAGES[pageKey] || (() => null);

  return (
    <NavCtx.Provider value={go}>
      {readOnly ? null : (
        <Suspense fallback={null}>
          <ShellRuntime go={go} locked={locked} />
          <AutoBackup />
          <MuscleWords />
          {S.prof?.tools?.ask === false ? null : <AskClaude go={go} />}
          {locked || scope === 'work' ? null : <JournalFab go={go} here={route.tab === 'jr'} />}
          <MoodCheckIn />
          <Countdown />
          <TimerNudge go={go} />
          <SitReminder />
          {scope === 'work' ? null : <WaterReminder />}
          <LockScreen />
          <WorkShareSync />
          <NoteShareSync />
          <VendorSidesSync />
          <TidyData />
          <MeContactSync />
        </Suspense>
      )}
      <Suspense fallback={null}><PhotoZoom /></Suspense>
      <TableResize />
      <ModalFocus />
      <a href="#main-content" className="skip-link">Skip to content</a>
      <header className="mbar">
        <button type="button" aria-label="Open menu" aria-expanded={drawer} onClick={() => setDrawer(true)}>☰</button>
        <b>{item.i} {t(item.subs.length > 1 ? sub.t : item.t)}</b>
        {scope !== 'all' ? <span className="mscope" title={`Showing ${scope === 'life' ? 'Personal' : 'Work'} only`}>{scope === 'life' ? '👤' : '💼'}</span> : null}
        <InstallButton compact />
        <button type="button" aria-label="Search tabs" onClick={() => { setDrawer(true); setTimeout(() => (document.querySelector('.nsearch input') as HTMLInputElement | null)?.focus(), 230); }}>🔎</button>
      </header>
      {drawer ? <div className="nav-bg" onClick={() => setDrawer(false)} aria-hidden="true" /> : null}
      <nav className={(mini && !phone ? 'mini' : '') + (drawer ? ' open' : '')} aria-label="Sections">
        <div className="nh">
          <h1 className="nav-logo"><Logo size={26} compact={mini && !phone} /></h1>
          <button className="ntog" onClick={toggleMini} title={mini ? 'Expand sidebar' : 'Collapse sidebar'} aria-label={mini ? 'Expand sidebar' : 'Collapse sidebar'} aria-expanded={!mini}>
            {mini ? '»' : '«'}
          </button>
        </div>
        {readOnly ? null : <ScopeSwitch mini={mini && !phone} />}
        <NavSearch go={go} mini={mini && !phone} expand={toggleMini} />
        {!(mini && !phone) ? (
          <div className="ncoll">
            {Object.values(open).some(Boolean) ? (
              <button type="button" onClick={() => setOpen({})} title="Close every section's sub-tabs">⊟ {t('Collapse all')}</button>
            ) : (
              <button type="button" onClick={() => setOpen(Object.fromEntries(NAV.filter((n) => n.subs.length > 1).map((n) => [n.k, true])))} title="Show every section's sub-tabs">⊞ {t('Expand all')}</button>
            )}
          </div>
        ) : null}
        {NAV.filter((n) => (scope === 'all' || !n.scope || n.scope === scope) && !(readOnly && WORK_HIDDEN_TABS.includes(n.k))).map((n, ni, nav) => {
          const multi = n.subs.length > 1;
          const isOpen = multi && open[n.k];
          return (
            <div key={n.k} className={n.sub ? 'nsub-item' : undefined}>
              {n.group ? <div className="g">{t(n.group)}</div> : null}
              {/* a group within a section (e.g. ⏰ Time: Calendar, Schedule, Time Tracker), headed where it starts */}
              {n.sub && n.sub !== nav[ni - 1]?.sub ? <div className="nsub">{n.sub}</div> : null}
              <button
                className={route.tab === n.k && (!multi || mini) ? 'on' : ''}
                style={route.tab === n.k && multi && !mini ? { fontWeight: 600 } : undefined}
                title={mini ? n.t : undefined}
                onClick={() => {
                  // collapsed: a second click on a section with sub-pages opens the sidebar to show them
                  if (mini && multi && route.tab === n.k) { toggleMini(); setOpen({ ...open, [n.k]: true }); }
                  else if (multi && route.tab === n.k) setOpen({ ...open, [n.k]: !open[n.k] });
                  else go(n.k, n.subs[0].k);
                }}
              >
                {n.i}<span className="lbl"> {t(n.t)}</span>
                {n.k === 'docs' && docsNeedUpdate ? <span role="img" aria-label="Documents need updating" title="Documents need updating"> ⚠️</span> : null}
                {multi ? <span className="ch">{isOpen ? '▾' : '▸'}</span> : null}
              </button>
              {isOpen ? (
                <div className="kids">
                  {n.subs.filter((s) => (scope === 'all' || !s.scope || s.scope === scope) && s.hideIn !== scope).map((s, i) => (
                    <div key={s.k}>
                      {s.g && s.g !== (i ? n.subs[i - 1].g : '') ? <div className="kg">{s.g}</div> : null}
                      <button className={'nk ' + (route.tab === n.k && sub.k === s.k ? 'on' : '')} onClick={() => go(n.k, s.k)}>{t(s.t)}</button>
                    </div>
                  ))}
                </div>
              ) : null}
              {n.hrAfter ? <hr /> : null}
            </div>
          );
        })}
        <div className="ninstall"><InstallButton compact={mini && !phone} /></div>
      </nav>
      <main id="main-content" tabIndex={-1}>
        {readOnly ? <p role="status" className="card" style={{ padding: '8px 12px' }}>👁️ View only: this is someone’s Work side, shared with you. It updates when they make changes.</p> : null}
        <div className="context-status">
          <span className={'context-badge ' + scope}>{scope === 'life' ? '👤 Personal' : scope === 'work' ? '💼 Work' : '🗂️ Personal + Work'}</span>
          {!readOnly ? <span role="status" aria-live="polite" title={syncedAt ? `Last saved ${new Date(syncedAt).toLocaleString()}` : undefined}>{saveError || (saveStatus === 'saving' ? 'Saving…' : '✓ Saved')}{saveError && retrySync ? <button type="button" className="fclear" onClick={() => { retrySync(); }}>Retry sync</button> : null}</span> : null}
        </div>
        <Suspense fallback={<TimeAndTimer onTimer={() => go('timer', 'x')} />}><ScheduleStrip go={go} right={<TimeAndTimer onTimer={() => go('timer', 'x')} />} /></Suspense>
        {/* 📌 your note on every screen (Settings › Note on every screen), to keep what matters in sight */}
        {!readOnly && String(S.prof?.topNote || '').trim() ? <p className="top-note" role="note" ref={stickUnderStrip}><span aria-hidden="true">📌</span> <span>{String(S.prof.topNote).trim()}</span></p> : null}
        <Clock />
        <Suspense fallback={null}><RenewalAlert /></Suspense>
        <PageCover key={'cover-' + pageKey} page={pageKey} />
        {item.k === 'home' ? <Suspense fallback={null}><Banner /></Suspense> : null}
        <div className="hd">
          <h2>{item.i} {t(item.t)}{item.subs.length > 1 ? ` › ${t(sub.t)}` : ''}</h2>
          {!readOnly && <EditLock />}
          {readOnly || locked ? null : <UndoButton />}
          <ChecklistClicks />
          <button type="button" className="fclear" title="Print this page as it's set up now: its tab, view, filters and sort" onClick={() => { if (pageBody.current) printView(pageBody.current, `${t(item.t)}${item.subs.length > 1 ? ` › ${t(sub.t)}` : ''}`); }}>🖨️ Print</button>
          {/* These are lazy: without their own boundary a slow chunk would suspend the whole shell (including the page). */}
          <Suspense fallback={null}>
            {readOnly || locked ? null : <ShareView root={pageBody} page={pageKey} title={`${t(item.t)}${item.subs.length > 1 ? ` › ${t(sub.t)}` : ''}`} />}
            {S.prof?.tools?.cast === false ? null : <CastButton />}
            <ExportMenu root={pageBody} title={`${t(item.t)}${item.subs.length > 1 ? ` › ${t(sub.t)}` : ''}`} />
          </Suspense>
          {/* the sidebar's search, one tap away on a phone too */}
          <button type="button" className="fclear hd-search" title="Search everything (Ctrl/⌘ K)" onClick={() => { setDrawer(true); setTimeout(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true })), 0); }}>🔎 Search</button>
        </div>
        <div style={{ height: 14 }} />
        {item.subs.length > 1 ? (
          // Places and Relationships show their page tabs on desktop as well as on phones.
          <div className={item.k === 'places' || item.k === 'rel' ? 'sub' : 'msubs'} role="tablist" aria-label={`${item.t} tabs`}>
            {item.subs.filter((s) => scope === 'all' || !s.scope || s.scope === scope).map((s, i) => [
              // a group's heading (e.g. Learning resources) where the group starts
              s.g && s.g !== (i ? item.subs[i - 1].g : '') ? <span key={'g' + s.k} className="msubs-g" role="presentation">{s.g}</span> : null,
              <button key={s.k} role="tab" aria-selected={sub.k === s.k} className={sub.k === s.k ? 'on' : ''} onClick={() => go(item.k, s.k)}>{t(s.t)}</button>,
            ])}
          </div>
        ) : null}
        <div ref={pageBody} className="page-body">
          <Suspense fallback={<p className="mu" role="status">Loading…</p>}>
            <StoreCtx.Provider value={locked ? { ...store, readOnly: true } : store}>
              <Page key={pageKey} />
            </StoreCtx.Provider>
          </Suspense>
        </div>
      </main>
    </NavCtx.Provider>
  );
}
