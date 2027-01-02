'use client';
import { DAY_HORIZON, DEFAULT_HORIZON_STARTS, dayHorizonStarts, horizonLabel, validHorizon } from '@/lib/dayHorizon';
import { locStatus } from '../LocationTracker';
import { HealthConnectCard } from '../HealthConnectTab';
import { MeditationDndCard } from '../MeditationDnd';
import { Recovery } from '../Recovery';
import { ChangeEvent, FormEvent, Fragment, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { SUB_SEP } from '@/lib/categories';
import { COUNTRY_CODES, CURRENCIES, Field, FONTS, LANGUAGES, MONTH_NAMES, NAV, REL_CATS_KEY, relPath, relSideOf, THEMES } from '@/lib/config';
import { backupDB, useStore } from '@/lib/store';
import { seasonGaps, seasonList, seasonOf } from '@/lib/seasons';
import { phoneEmail, supabase } from '@/lib/supabase';
import { daysUntilAnnual, today, DATE_FORMATS, fmtDate, WEEK_STARTS } from '@/lib/util';
import { Card, CopyBtn, Stat, Stats, Tabbed } from '../ui';
import { Updates } from '../Updates';
import { SettingsFold } from '../SettingsFold';
import { AddressInput, AttImg, Combo, Crud, PasswordInput, readFileField } from '../Crud';
import { InstallButton, useInstall } from '../InstallApp';
import { COUNTRIES, INDIAN_CITIES, INDIAN_STATES } from '@/lib/countries';
import { readBackup, applyBackup, BAK_FREQS, BAK_KEY, bakSettings, buildBackup, downloadBackup, fmtSize, KEEP_DAYS, takeBackup, backupError, backupSummary, mergeBackup, SNAP_KEEP_HOURS, SNAP_MINS, snapshotList, takeSnapshot, readSnapshot, type Snapshot } from '@/lib/backup';
import { sectionLabel } from '@/lib/askdata';
import { WeatherLocation } from '../Weather';
import { StorageSettings } from '../StorageSettings';
import { NavCtx } from '@/lib/navigation';
import { VaultSettings } from '../Vault';
import { WorkShareSettings } from '../WorkShare';
import { MIN_PASSWORD } from '@/lib/store';
import { DARK_FROM, DARK_TO, dndOn, dndPatch } from '@/lib/dnd';
import { previewSound, SOUNDS } from '../Reminders';
import { firstName, speak, testCloudVoice, withName, listVoices, setVoicePrefs, VoiceOption } from '@/lib/speak';
import { WidgetLinks } from '../WidgetInstall';
import { BusinessProfiles } from '../BusinessProfile';
import { useScope } from '@/lib/scope';
import { activeSched, remOn, REM_KEYS, type RemKind } from './planner';
import { APP_LANGS } from '@/lib/i18n';
import { startupTabRoute } from '@/lib/slug';

const TIME_ZONES = (() => {
  const intl = Intl as typeof Intl & { supportedValuesOf?: (key: 'timeZone') => string[] };
  const current = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  return [...new Set([...(intl.supportedValuesOf?.('timeZone') || ['UTC']), current])].sort();
})();

/* ---------- Feedback ---------- */

function FeedbackList({ k, label, doneLabel, hint }: { k: string; label: string; doneLabel: string; hint: string }) {
  const { list } = useStore();
  const r = list(k);
  return (
    <Tabbed
      label={label}
      analytics={
        <Stats>
          <Stat l="Total" v={r.length} />
          <Stat l="Open" v={r.filter((x: any) => !x.done).length} />
          <Stat l={doneLabel} v={r.filter((x: any) => x.done).length} />
        </Stats>
      }
      main={
        <>
          <p className="mu" style={{ marginTop: 0 }}>{hint}</p>
          <Crud k={k} empty="Nothing here yet." />
        </>
      }
    />
  );
}
export const FeatureRequests = () => (
  <FeedbackList k="fb" label="Suggest a Feature" doneLabel="Implemented" hint="Describe the feature you’d like to see. Tick the box once it’s implemented." />
);
export const BugReports = () => (
  <FeedbackList k="bug" label="Report a Bug" doneLabel="Fixed" hint="Describe what went wrong and how to make it happen again. Tick the box once it’s fixed." />
);

/* ---------- Profile ---------- */

// each takes a profile link or just the username (with or without @), which becomes the link to that profile
const SOCIALS = [
  { k: 'ig', t: 'Instagram', i: '📸', p: '(https?://)?(www\\.)?instagram\\.com/.+', tpl: 'https://www.instagram.com/', ph: 'Username or instagram.com/username' },
  { k: 'li', t: 'LinkedIn', i: '💼', p: '(https?://)?([a-z]{2,3}\\.)?linkedin\\.com/.+', tpl: 'https://www.linkedin.com/in/', ph: 'Username or linkedin.com/in/username' },
  { k: 'x', t: 'X', i: '𝕏', p: '(https?://)?(www\\.)?(x|twitter)\\.com/.+', tpl: 'https://x.com/', ph: 'Username or x.com/username' },
];
const HANDLE = '@?[A-Za-z0-9._-]+';
/** "@asha" → "https://www.instagram.com/asha"; a link stays a link (https:// added if missing). */
const socialUrl = (s: (typeof SOCIALS)[number], v: string) => {
  const x = v.trim();
  if (!x) return '';
  if (new RegExp(`^(${HANDLE})$`).test(x)) return s.tpl + x.replace(/^@+/, '');
  return /^https?:\/\//i.test(x) ? x : 'https://' + x;
};

const CITY_F: Field = { n: 'bcity', l: 'Born in (city)', t: 'combo', opt: true, from: [] };
const STATE_F: Field = { n: 'bstate', l: 'Born in (state)', t: 'combo', opt: true, o: INDIAN_STATES, from: [], ph: 'Search or type a state' };
const COUNTRY_F: Field = { n: 'bcountry', l: 'Born in (country)', t: 'combo', opt: true, o: COUNTRIES, from: [], ph: 'Search countries' };
const PHOTO_F: Field = { n: 'photo', l: 'Profile picture', ic: '🖼️', t: 'file', img: true, opt: true };
/** The avatar at the top of Profile: click it to upload a photo, paste a link or remove the picture. Saves straight away. */
function AvatarEdit({ photo, initials, onChange }: { photo: any; initials: string; onChange: (photo: any) => void }) {
  const [open, setOpen] = useState(false);
  const [link, setLink] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!boxRef.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', away);
    window.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', away); window.removeEventListener('keydown', esc); };
  }, [open]);
  const apply = async (fill: (fd: FormData) => void) => {
    const fd = new FormData();
    fill(fd);
    setBusy(true);
    const r = await readFileField(PHOTO_F, fd, photo, 'me-photo');
    setBusy(false);
    if ('err' in r) { setErr(r.err); return; }
    setErr('');
    setLink('');
    setOpen(false);
    onChange(r.v);
  };
  return (
    <div className="pf-avwrap" ref={boxRef}>
      <button type="button" className="pf-avatar" onClick={() => setOpen(!open)} aria-haspopup="true" aria-expanded={open} title="Change profile picture">
        {photo ? <AttImg att={photo} alt="Profile picture" className="pf-avatar-img" /> : initials || '🙋'}
        <span className="pf-avedit" aria-hidden="true">✏️</span>
      </button>
      {open ? (
        <div className="pf-avmenu" role="dialog" aria-label="Profile picture">
          <b>Profile picture</b>
          <button type="button" className="btn" disabled={busy} onClick={() => fileRef.current?.click()}>📷 Upload photo</button>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) apply((fd) => fd.set('photo', f)); e.target.value = ''; }} />
          <div className="pf-avlink">
            <input type="url" inputMode="url" placeholder="…or paste a photo link" value={link} onChange={(e) => setLink(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && link.trim()) { e.preventDefault(); apply((fd) => fd.set('photo__url', link)); } }} />
            <button type="button" className="btn" disabled={busy || !link.trim()} onClick={() => apply((fd) => fd.set('photo__url', link))}>Use</button>
          </div>
          {photo ? <button type="button" className="lk" style={{ color: 'var(--rd)' }} disabled={busy} onClick={() => apply((fd) => fd.set('photo__rm', '1'))}>🗑 Remove photo</button> : null}
          {err ? <small style={{ color: 'var(--rd)' }} role="alert">{err}</small> : null}
        </div>
      ) : null}
    </div>
  );
}

/** A text field (or textarea) with a copy button for whatever is in it. */
function CopyInput({ name, initial, label, multiline, ...rest }: { name: string; initial: string; label: string; multiline?: boolean } & Record<string, any>) {
  const [v, setV] = useState(initial);
  return (
    <span className="inwrap">
      {multiline ? (
        <textarea name={name} value={v} onChange={(e) => setV(e.target.value)} rows={2} {...rest} />
      ) : (
        <input name={name} value={v} onChange={(e) => setV(e.target.value)} {...rest} />
      )}
      {v.trim() ? <CopyBtn text={v.trim()} label={`Copy ${label}`} /> : null}
    </span>
  );
}

/** Phone number with its country code; the copy button copies both, e.g. "+91 9876543210". */
function PhoneInput({ cc, phone }: { cc: string; phone: string }) {
  const [c, setC] = useState(cc || '+91');
  const [n, setN] = useState(phone);
  return (
    <div style={{ display: 'flex', gap: 6 }}>
      <select name="cc" value={c} onChange={(e) => setC(e.target.value)} style={{ width: 'auto', flex: 'none' }} aria-label="Country code">
        {COUNTRY_CODES.map(([code, f]) => <option key={code} value={code}>{f} {code}</option>)}
      </select>
      <span className="inwrap" style={{ flex: 1, minWidth: 0 }}>
        <input name="phone" type="tel" value={n} onChange={(e) => setN(e.target.value)} placeholder="Number" style={{ width: '100%' }} autoComplete="tel-national" />
        {n.trim() ? <CopyBtn text={`${c} ${n.trim()}`} label="Copy phone number" /> : null}
      </span>
    </div>
  );
}

/** A social profile link field with a copy button for whatever link is in it. */
function SocialInput({ s, initial }: { s: (typeof SOCIALS)[number]; initial: string }) {
  const [v, setV] = useState(initial);
  const full = socialUrl(s, v);
  return (
    <label>
      {s.i} {s.t} <span className="field-mark optional">(optional)</span>
      <span className="inwrap">
        <input name={s.k} inputMode="url" autoCapitalize="off" spellCheck={false} value={v} onChange={(e) => setV(e.target.value)} placeholder={s.ph} pattern={`${HANDLE}|${s.p}`} title={`Your ${s.t} username, or a link to your ${s.t} profile`} />
        {full ? <CopyBtn text={full} label={`Copy ${s.t} link`} /> : null}
      </span>
    </label>
  );
}

const PROFICIENCY = ['Native', 'Fluent', 'Advanced', 'Intermediate', 'Beginner'];

/** Languages spoken, each with a proficiency level; submitted as parallel `lang` / `lprof` fields. */
function LanguagesInput({ initial }: { initial: { lang: string; prof: string }[] }) {
  const [rows, setRows] = useState(initial.length ? initial : [{ lang: '', prof: 'Native' }]);
  const set = (i: number, k: 'lang' | 'prof', v: string) => setRows(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  return (
    <div className="pf-langs">
      <datalist id="langl">{LANGUAGES.map((l) => <option key={l} value={l} />)}</datalist>
      {rows.map((r, i) => (
        <div key={i} className="pf-lang">
          <input name="lang" list="langl" value={r.lang} onChange={(e) => set(i, 'lang', e.target.value)} placeholder="Language, e.g. Hindi" aria-label={`Language ${i + 1}`} />
          <select name="lprof" value={r.prof} onChange={(e) => set(i, 'prof', e.target.value)} aria-label={`Proficiency in ${r.lang || `language ${i + 1}`}`}>
            {PROFICIENCY.map((p) => <option key={p}>{p}</option>)}
          </select>
          <button type="button" className="x" aria-label={`Remove ${r.lang || 'language'}`} onClick={() => setRows(rows.length > 1 ? rows.filter((_, j) => j !== i) : [{ lang: '', prof: 'Native' }])}>✕</button>
        </div>
      ))}
      <button type="button" className="fclear" style={{ alignSelf: 'flex-start' }} onClick={() => setRows([...rows, { lang: '', prof: 'Intermediate' }])}>＋ Add language</button>
    </div>
  );
}

const GENDERS = ['Male', 'Female', 'Non-binary', 'Other', 'Prefer not to say'];
const MARITAL = ['Single', 'Married', 'Divorced', 'Widowed', 'Separated', 'Prefer not to say'];

/** 🙋 Profile: yours; in 💼 Work mode, your businesses' profiles instead. */
export function Profile() {
  return useScope() === 'work' ? <BusinessProfiles /> : <PersonalProfile />;
}

function PersonalProfile() {
  const { S, setKey, loginPhone } = useStore();
  const [note, setNote] = useState('');
  const m = S.me || {};
  let age = '';
  if (m.dob) {
    const b = new Date(m.dob), t = new Date();
    let a = t.getFullYear() - b.getFullYear();
    if (t < new Date(t.getFullYear(), b.getMonth(), b.getDate())) a--;
    if (a >= 0) age = String(a);
  }
  const lifeDay = m.dob ? Math.round((new Date(today()).getTime() - new Date(m.dob).getTime()) / 864e5) : -1;
  const bdayIn = m.dob ? daysUntilAnnual(m.dob) : -1;
  const initials = String(m.name || '').trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
  const socials = SOCIALS.filter((x) => m[x.k]);
  // the state picked in the form (saved or not) decides which cities are suggested
  const [bornState, setBornState] = useState<string>(m.bstate || '');
  const stateKey = Object.keys(INDIAN_CITIES).find((s) => s.toLowerCase() === bornState.toLowerCase());
  const stateCities = stateKey ? INDIAN_CITIES[stateKey] : undefined;
  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const v: any = Object.fromEntries(fd);
    const profs = fd.getAll('lprof').map(String);
    v.langs = fd.getAll('lang').map((l, i) => ({ lang: String(l).trim(), prof: profs[i] || 'Intermediate' })).filter((x) => x.lang);
    delete v.lang; delete v.lprof;
    SOCIALS.forEach((x) => { if (v[x.k]) v[x.k] = socialUrl(x, v[x.k]); });
    setKey('me', { ...m, ...v });
    setNote('Profile saved ✓');
    setTimeout(() => setNote(''), 3000);
  };
  return (
    <>
      <div className="card pf-head">
        <AvatarEdit photo={m.photo} initials={initials} onChange={(photo) => setKey('me', { ...m, photo })} />
        <div className="pf-id">
          <h3>{m.name || 'Add your name'}</h3>
          <div className="mu">{[m.gender, m.ms].filter(Boolean).join(' · ') || 'Fill in your details below'}</div>
          <div className="pf-contact">
            {m.bcity || m.bstate || m.bcountry || m.btime ? <span>📍 Born{m.btime && m.dob ? ` on ${fmtDate(m.dob)} at ${new Date(`2000-01-01T${m.btime}`).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}` : m.btime ? ` at ${m.btime}` : ''}{m.bcity || m.bstate || m.bcountry ? ` in ${[m.bcity, m.bstate, m.bcountry].filter(Boolean).join(', ')}` : ''}</span> : null}
            {m.email ? <span>✉️ {m.email} <CopyBtn text={m.email} label="Copy email" /></span> : null}
            {m.phone ? <span>📞 {m.cc || '+91'} {m.phone} <CopyBtn text={`${m.cc || '+91'} ${m.phone}`} label="Copy phone number" /></span> : null}
            {m.addr ? <span title={m.addr}>🏠 {m.addr.length > 40 ? m.addr.slice(0, 40) + '…' : m.addr} <CopyBtn text={m.addr} label="Copy address" /></span> : null}
          </div>
          {(m.langs || []).length ? (
            <div className="pf-contact">
              <span>🗣️ {m.langs.map((x: any) => `${x.lang} (${x.prof})`).join(' · ')}</span>
            </div>
          ) : null}
          {socials.length ? (
            <div className="sub" style={{ margin: '8px 0 0' }}>
              {socials.map((x) => (
                <span key={x.k} className="pill-link">
                  <a href={m[x.k]} target="_blank" rel="noopener noreferrer" title={m[x.k]}>{x.i} {x.t} ↗</a>
                  <CopyBtn text={m[x.k]} label={`Copy ${x.t} link`} />
                </span>
              ))}
            </div>
          ) : null}
        </div>
        <div className="pf-facts">
          <div><b>{age || '—'}</b><small>{age ? 'years old' : 'Age'}</small></div>
          <div><b>{lifeDay >= 0 ? lifeDay.toLocaleString('en-IN') : '—'}</b><small>day of your life</small></div>
          <div><b>{bdayIn < 0 ? '—' : bdayIn === 0 ? '🎉' : bdayIn}</b><small>{bdayIn === 0 ? 'birthday today!' : 'days to birthday'}</small></div>
        </div>
      </div>

      <form
        onSubmit={save}
        onChange={(e) => { const t = e.target as unknown as HTMLInputElement; if (t.name === 'bstate') setBornState(t.value.trim()); }}
        key={JSON.stringify({ ...m, photo: null })}
        className="card pf-form"
      >
        <section>
          <h4>👤 Personal details</h4>
          <div className="pf-grid">
            <label>Name <span className="field-mark optional">(optional)</span><input name="name" defaultValue={m.name || ''} placeholder="Your full name" autoComplete="name" /></label>
            <label>🎂 Date of birth <span className="field-mark optional">(optional)</span><input type="date" name="dob" defaultValue={m.dob || ''} /></label>
            <label>🕰️ Time of birth <span className="field-mark optional">(optional)</span><input type="time" name="btime" defaultValue={m.btime || ''} /></label>
            <label>🌍 Born in (country) <span className="field-mark optional">(optional)</span><Combo f={COUNTRY_F} k="me" initial={m.bcountry || ''} /></label>
            <label>🗺️ Born in (state) <span className="field-mark optional">(optional)</span><Combo f={STATE_F} k="me" initial={m.bstate || ''} /></label>
            <label>🏙️ Born in (city) <span className="field-mark optional">(optional)</span><Combo f={{ ...CITY_F, o: stateCities || [], ph: stateCities ? `Cities in ${stateKey}` : 'Type a city' }} k="me" initial={m.bcity || ''} /></label>
            <label>
              ⚧️ Gender <span className="field-mark optional">(optional)</span>
              <select name="gender" defaultValue={m.gender || ''}>
                <option value="">Select…</option>
                {GENDERS.map((o) => <option key={o}>{o}</option>)}
              </select>
            </label>
            <label>
              💍 Marriage status <span className="field-mark optional">(optional)</span>
              <select name="ms" defaultValue={m.ms || 'Single'}>
                {MARITAL.map((o) => <option key={o}>{o}</option>)}
              </select>
            </label>
          </div>
        </section>

        <section>
          <h4>📇 Contact</h4>
          <div className="pf-grid">
            <label>✉️ Email <span className="field-mark optional">(optional)</span><CopyInput name="email" label="email" initial={m.email || ''} type="email" placeholder="you@example.com" autoComplete="email" /></label>
            {loginPhone ? (
              <label>
                📞 Phone number <span className="field-mark optional">(your login number)</span>
                <span className="inwrap">
                  <input type="tel" value={`+91 ${loginPhone}`} readOnly className="calc" title="This is the number you log in with, so it can't be changed here." />
                  <CopyBtn text={`+91 ${loginPhone}`} label="Copy phone number" />
                </span>
                <input type="hidden" name="cc" value="+91" />
                <input type="hidden" name="phone" value={loginPhone} />
              </label>
            ) : (
              <label>📞 Phone number <span className="field-mark optional">(optional)</span><PhoneInput cc={m.cc} phone={m.phone || ''} /></label>
            )}
            <label className="pf-wide">🏠 Current address <span className="field-mark optional">(optional)</span><CopyInput name="addr" label="address" initial={m.addr || ''} multiline placeholder="House / flat, street, area, city, PIN" autoComplete="street-address" /></label>
          </div>
        </section>

        <section>
          <h4>🗣️ Languages <span className="field-mark optional">(optional)</span></h4>
          <LanguagesInput initial={m.langs || []} />
        </section>

        <section>
          <h4>🌐 Social profiles</h4>
          <div className="pf-grid">
            {SOCIALS.map((x) => <SocialInput key={x.k} s={x} initial={m[x.k] || ''} />)}
          </div>
        </section>

        <div className="pf-actions">
          {note ? <span style={{ color: 'var(--ac)', fontWeight: 600 }} role="status">{note}</span> : null}
          <button className="btn">Save profile</button>
        </div>
      </form>
    </>
  );
}

/* ---------- Backups ---------- */

/** Settings › Backups: how often a backup is saved to your account, how many are kept, and the saved ones. */
function Backups({ onNote }: { onNote: (s: string) => void }) {
  const { S, setKey, replaceAll } = useStore();
  const b = bakSettings(S);
  const [saved, setSaved] = useState<Awaited<ReturnType<typeof backupDB.list>> | null>(null);
  const [busy, setBusy] = useState('');
  const [ask, setAsk] = useState<{ id: string; at: string } | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const load = () => backupDB.list().then((x) => { setSaved(x); setPicked(new Set()); }).catch(() => setSaved([]));
  useEffect(() => { load(); }, [b.last]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (ch: Partial<typeof b>) => setKey(BAK_KEY, { ...b, ...ch });
  const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
  const now = async () => {
    setBusy('Backing up…');
    try { const at = await takeBackup(S, b, false); set({ last: at, err: '' }); onNote('Backup saved ✓'); }
    catch (e) { console.error(e); onNote(`Backup failed: ${backupError(e)}.`); }
    setBusy(''); load();
  };
  const download = async (id: string, at: string) => {
    setBusy('Downloading…');
    try { const x = await readBackup(id); if (x) downloadBackup(x.data, `life-manager-backup-${at.slice(0, 16).replace('T', '-').replace(':', '')}.json`); }
    catch { onNote('Could not download that backup.'); }
    setBusy('');
  };
  const restore = async (id: string) => {
    setAsk(null); setBusy('Restoring…');
    try { const x = await readBackup(id); await applyBackup(x?.data, replaceAll, S[BAK_KEY], S, setBusy); onNote(`Restored the backup from ${when(x.at)} ✓`); }
    catch (e) { onNote(`Could not restore: ${backupError(e)}. Your recovery backup is kept if one was created.`); }
    setBusy('');
  };
  const remove = async (id: string) => { try { await backupDB.remove(id); } catch {} load(); };
  const removeSelected = async () => { if (!picked.size) return; setBusy('Deleting…'); try { await Promise.all([...picked].map((id) => backupDB.remove(id))); } catch {} setBusy(''); load(); };
  const next = b.freq === 'off' ? '' : !b.last ? 'within the hour' : when(new Date(new Date(b.last).getTime() + { daily: 1, weekly: 7, monthly: 30 }[b.freq] * 864e5).toISOString());
  return (
    <Card title="🗄️ Backups">
      <p className="mu" style={{ marginTop: 0 }}>
        A copy of all your data is saved in your account on a schedule, so you can go back to it if something is deleted or changed by mistake.
        Backups are taken while the app is open, and those older than {KEEP_DAYS} days are deleted (the newest always stays). Download one to keep it longer.
      </p>
      <form onSubmit={(e) => e.preventDefault()} style={{ alignItems: 'flex-end' }}>
        <label>
          🔁 Back up automatically
          <select value={b.freq} onChange={(e) => set({ freq: e.target.value as any })}>{BAK_FREQS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        </label>
        <label className="fcheck"><input type="checkbox" checked={b.photos} onChange={(e) => set({ photos: e.target.checked })} /><span>🖼️ Include photos and files (much larger)</span></label>
        <label className="fcheck"><input type="checkbox" checked={b.dl} onChange={(e) => set({ dl: e.target.checked })} /><span>⬇ Also download a copy to this device</span></label>
      </form>
      <p className="mu" style={{ fontSize: 13 }}>
        {b.last ? <>Last backup: <b style={{ color: 'var(--tx)' }}>{when(b.last)}</b>. </> : 'No backup yet. '}
        {next ? <>Next: {next}.</> : 'Automatic backups are off.'}
        {b.err ? <span style={{ color: 'var(--rd)', display: 'block' }}>⚠️ {b.err}</span> : null}
      </p>
      <button type="button" className="btn" disabled={!!busy} onClick={now}>{busy === 'Backing up…' ? busy : '🗄️ Back up now'}</button>
      {busy && busy !== 'Backing up…' ? <span className="mu" style={{ marginLeft: 10 }}>{busy}</span> : null}
      {saved && saved.length ? (
        <div className="tw" style={{ marginTop: 12 }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8, flexWrap: 'wrap' }}>
            <button type="button" className="fclear" disabled={!picked.size || !!busy} onClick={removeSelected}>🗑️ Delete selected ({picked.size})</button>
            <label className="mu" style={{ fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 4 }}><input type="checkbox" checked={saved.length > 0 && picked.size === saved.length} onChange={(e) => setPicked(e.target.checked ? new Set(saved.map((x) => x.id)) : new Set())} /> Select all</label>
          </div>
          <table>
            <thead><tr><th style={{ width: 32 }}></th><th>Saved</th><th>Size</th><th>Contents</th><th /></tr></thead>
            <tbody>
              {saved.map((x) => (
                <tr key={x.id}>
                  <td><input type="checkbox" aria-label={`Select backup ${x.id}`} checked={picked.has(x.id)} onChange={(e) => { const n = new Set(picked); if (e.target.checked) n.add(x.id); else n.delete(x.id); setPicked(n); }} /></td>
                  <td>{when(x.at)} <span className="mu" style={{ fontSize: 12 }}>{x.auto ? '· automatic' : '· by you'}</span></td>
                  <td>{fmtSize(x.size)}</td>
                  <td>{x.photos ? '📄 Data + 🖼️ photos' : '📄 Data'}</td>
                  <td style={{ whiteSpace: 'nowrap', textAlign: 'right' }}>
                    <button type="button" className="fclear" disabled={!!busy} onClick={() => download(x.id, x.at)}>⬇ Download</button>{' '}
                    <button type="button" className="fclear" disabled={!!busy} onClick={() => setAsk(x)}>↩ Restore</button>{' '}
                    <button type="button" className="x" disabled={!!busy} title="Delete this backup" aria-label="Delete this backup" onClick={() => remove(x.id)}>✕</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : saved ? <p className="mu" style={{ marginBottom: 0 }}>No saved backups yet.</p> : null}
      {ask ? (
        <div className="modal-bg" onClick={() => setAsk(null)}>
          <div className="modal" role="alertdialog" aria-modal="true" aria-labelledby="rs-title" onClick={(e) => e.stopPropagation()}>
            <h3 id="rs-title">Restore this backup?</h3>
            <p>Everything in the app goes back to how it was on <b>{when(ask.at)}</b>. A recovery backup, including files, is saved first. Existing files are kept so you can recover them later.</p>
            <div className="modal-act">
              <button className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} autoFocus onClick={() => setAsk(null)}>Cancel</button>
              <button className="btn" style={{ background: 'var(--rd)', color: '#fff' }} onClick={() => restore(ask.id)}>Restore</button>
            </div>
          </div>
        </div>
      ) : null}
    </Card>
  );
}

/** 🕰️ Notion-style restore: pick any 10-minute point from now going back, and put your data back to how it was then. */
function RestorePoints({ onNote }: { onNote: (s: string) => void }) {
  const { S, replaceAll } = useStore();
  const [snaps, setSnaps] = useState<Snapshot[] | null>(null);
  const [snapData, setSnapData] = useState<Record<string, any>>({});
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState('');
  const [sel, setSel] = useState(0); // index into `slots`, 0 = now
  const [showAll, setShowAll] = useState(false);
  const [ask, setAsk] = useState<{ ms: number; snap: Snapshot } | null>(null);
  const load = () => snapshotList().then(async (x) => {
    setSnaps(x); setSel(0); setPicked(new Set());
    const data: Record<string, any> = {};
    await Promise.all(x.map(async (s) => { try { const r = await readSnapshot(s.id); data[s.id] = r?.data; } catch { /* keep going */ } }));
    setSnapData(data);
  }).catch(() => setSnaps([]));
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const on = () => { if (document.visibilityState === 'visible') load(); };
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const STEP = SNAP_MINS * 60e3, MAX = Math.round(SNAP_KEEP_HOURS * 60 / SNAP_MINS);
  // Every 10-minute slot from now back to the oldest restore point, mapped to the last snapshot saved at or before it.
  const slots = useMemo(() => {
    if (!snaps?.length) return [];
    const asc = [...snaps].sort((a, b) => a.at.localeCompare(b.at));
    const latest = Math.ceil(Date.now() / STEP) * STEP;
    const first = Math.max(latest - (MAX - 1) * STEP, Math.floor(new Date(asc[0].at).getTime() / STEP) * STEP);
    const out: { ms: number; snap: Snapshot }[] = [];
    let j = asc.length - 1;
    for (let ms = latest; ms >= first; ms -= STEP) {
      while (j >= 0 && new Date(asc[j].at).getTime() > ms) j--;
      if (j >= 0) out.push({ ms, snap: asc[j] });
    }
    return out;
  }, [snaps, STEP, MAX]);
  const chosen = slots[Math.min(sel, slots.length - 1)];
  const when = (d: Date | string) => new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  const ago = (ms: number) => {
    const mins = Math.max(0, Math.round((Date.now() - ms) / 60e3));
    if (mins < 1) return 'now';
    if (mins < 60) return `${mins} min ago`;
    const h = Math.floor(mins / 60), m = mins % 60;
    return m ? `${h} hr ${m} min ago` : `${h} hr ago`;
  };
  const removeSelected = async () => { if (!picked.size) return; setBusy('Deleting…'); try { await Promise.all([...picked].map((id) => backupDB.remove(id))); } catch {} setBusy(''); load(); };
  const saveNow = async () => {
    setBusy('Saving restore point…');
    try { await takeSnapshot(S); onNote('Restore point saved ✓'); }
    catch (e) { console.error(e); onNote(`Could not save a restore point: ${backupError(e)}.`); }
    setBusy(''); load();
  };
  const restore = async (ms: number, snap: Snapshot) => {
    setAsk(null); setBusy('Restoring…');
    try {
      // keep this moment in the timeline too, so a restore can itself be undone
      takeSnapshot(S).catch((e) => console.error('Could not save a restore point before restoring.', e));
      const x = snapData[snap.id] !== undefined ? { data: snapData[snap.id] } : await readSnapshot(snap.id);
      await applyBackup(x?.data, replaceAll, S[BAK_KEY], S, setBusy);
      onNote(`Restored to ${when(new Date(ms))} ✓ (a recovery backup was saved first)`);
      load();
    } catch (e) { onNote(`Could not restore: ${backupError(e)}. Your recovery backup is kept if one was created.`); }
    setBusy('');
  };
  const shown = snaps && (showAll ? snaps : snaps.slice(0, 24));
  return (
    <Card title="🕰️ Restore points (every 10 minutes)">
      <p className="mu" style={{ marginTop: 0 }}>
        Like Notion’s version history: a restore point is saved automatically every <b>{SNAP_MINS} minutes</b> while the app is open
        (and when you open it), for the last {SNAP_KEEP_HOURS} hours. Slide to any 10-minute step from now back into the past and restore your data to that moment.
        A recovery backup is saved first, so you can always come back to now.
      </p>
      {snaps === null ? <p className="mu">Loading restore points…</p> : !snaps.length ? (
        <p className="mu" style={{ marginBottom: 0 }}>No restore points yet — the first one is saved shortly after the app opens, or make one now.</p>
      ) : <>
        {chosen ? (
          <div style={{ margin: '12px 0 14px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
              <b>{when(new Date(chosen.ms))}</b>
              <span className="mu">{ago(chosen.ms)} · data from {when(chosen.snap.at)}</span>
            </div>
            <input type="range" min={0} max={slots.length - 1} value={Math.max(0, slots.length - 1 - sel)}
              onChange={(e) => setSel(slots.length - 1 - +e.target.value)} aria-label="Restore time" style={{ width: '100%', margin: '10px 0 4px' }} />
            <div className="mu" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
              <span>{slots.length > 1 ? when(new Date(slots[slots.length - 1].ms)) : 'Oldest'}</span>
              <span>Now</span>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 10 }}>
              <button type="button" className="btn" disabled={!!busy} onClick={() => setAsk(chosen)}>↩ Restore to {when(new Date(chosen.ms))}</button>
              <button type="button" className="fclear" disabled={!!busy} onClick={saveNow}>📸 Save restore point now</button>
              {busy ? <span className="mu" role="status">{busy}</span> : null}
            </div>
          </div>
        ) : null}
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8, flexWrap: 'wrap' }}>
          <button type="button" className="fclear" disabled={!picked.size || !!busy} onClick={removeSelected}>🗑️ Delete selected ({picked.size})</button>
          <label className="mu" style={{ fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 4 }}><input type="checkbox" checked={shown!.length > 0 && picked.size === shown!.length} onChange={(e) => setPicked(e.target.checked ? new Set(shown!.map((x) => x.id)) : new Set())} /> Select all</label>
        </div>
        <div className="tw">
          <table>
            <thead><tr><th style={{ width: 32 }}></th><th>Restore point</th><th>Data saved at</th><th>Size</th><th /></tr></thead>
            <tbody>
              {shown!.map((x) => (
                <tr key={x.id}>
                  <td><input type="checkbox" aria-label={`Select restore point ${x.id}`} checked={picked.has(x.id)} onChange={(e) => { const n = new Set(picked); if (e.target.checked) n.add(x.id); else n.delete(x.id); setPicked(n); }} /></td>
                  <td>{when(x.at)} <span className="mu" style={{ fontSize: 12 }}>· {ago(new Date(x.at).getTime())}</span></td>
                  <td className="mu">{when(x.at)}</td>
                  <td>{fmtSize(x.size)}</td>
                  <td style={{ textAlign: 'right' }}><button type="button" className="fclear" disabled={!!busy} onClick={() => setAsk({ ms: new Date(x.at).getTime(), snap: x })}>↩ Restore</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {snaps.length > 24 ? <button type="button" className="fclear" style={{ marginTop: 8 }} onClick={() => setShowAll(!showAll)}>{showAll ? '▴ Show fewer' : `▾ Show all ${snaps.length} restore points`}</button> : null}
      </>}
      {ask ? (
        <div className="modal-bg" onClick={() => setAsk(null)}>
          <div className="modal" role="alertdialog" aria-modal="true" aria-labelledby="rp-title" onClick={(e) => e.stopPropagation()}>
            <h3 id="rp-title">Restore to {when(new Date(ask.ms))}?</h3>
            <p>Everything in the app goes back to how it was at that 10-minute point (saved at <b>{when(ask.snap.at)}</b>). A restore point and a recovery backup, including files, are saved first. Existing files are kept so you can recover them later.</p>
            <div className="modal-act">
              <button className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} autoFocus onClick={() => setAsk(null)}>Cancel</button>
              <button className="btn" style={{ background: 'var(--rd)', color: '#fff' }} onClick={() => restore(ask.ms, ask.snap)}>Restore</button>
            </div>
          </div>
        </div>
      ) : null}
    </Card>
  );
}

/** 🗄️ Settings › Backup: 10-minute restore points and the scheduled backups. */
function BackupTab({ note, onNote }: { note: string; onNote: (s: string) => void }) {
  return <>
    {note ? <Card style={{ color: 'var(--ac)' }}>{note}</Card> : null}
    <RestorePoints onNote={onNote} />
    <Backups onNote={onNote} />
  </>;
}

/* ---------- Settings ---------- */

/** 🔑 Change password: your current one (to make sure it's you), then the new one twice. */
function ChangePassword() {
  const { loginPhone } = useStore();
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState<{ ok?: boolean; t: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const cur = String(fd.get('cur') || ''), nw = String(fd.get('nw') || ''), again = String(fd.get('again') || '');
    if (nw.length < MIN_PASSWORD) return setMsg({ t: `The new password needs at least ${MIN_PASSWORD} characters.` });
    if (nw !== again) return setMsg({ t: 'The two new passwords don’t match.' });
    if (nw === cur) return setMsg({ t: 'The new password is the same as the current one.' });
    setBusy(true); setMsg(null);
    try {
      const chk = await supabase.auth.signInWithPassword({ email: phoneEmail(loginPhone), password: cur });
      if (chk.error) { setMsg({ t: 'Your current password isn’t right.' }); return; }
      const { error } = await supabase.auth.updateUser({ password: nw });
      if (error) { setMsg({ t: `Couldn’t change it: ${error.message}` }); return; }
      (e.target as HTMLFormElement).reset();
      setMsg({ ok: true, t: 'Password changed ✓ Use the new one next time you log in, on every device.' });
    } catch {
      setMsg({ t: 'Couldn’t reach the server. Check your internet connection and try again.' });
    } finally { setBusy(false); }
  };
  if (!loginPhone) return null;
  return (
    <div style={{ marginTop: 14 }}>
      {!open ? <button type="button" className="fclear" onClick={() => { setOpen(true); setMsg(null); }}>🔑 Change password</button> : (
        <form onSubmit={submit} style={{ display: 'grid', gap: 8, maxWidth: 360 }}>
          <b>🔑 Change password</b>
          <label>Current password<PasswordInput name="cur" autoComplete="current-password" required /></label>
          <label>New password<PasswordInput name="nw" autoComplete="new-password" required minLength={MIN_PASSWORD} /></label>
          <label>New password again<PasswordInput name="again" autoComplete="new-password" required minLength={MIN_PASSWORD} /></label>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn" disabled={busy}>{busy ? 'Changing…' : 'Change password'}</button>
            <button type="button" className="fclear" onClick={() => { setOpen(false); setMsg(null); }}>Cancel</button>
          </div>
        </form>
      )}
      {msg ? <p role="status" style={{ margin: '8px 0 0', fontSize: 13, color: msg.ok ? 'var(--ac)' : 'var(--rd)' }}>{msg.t}</p> : null}
    </div>
  );
}

/** Settings › 🏢 Business: your businesses (Work › Business), and which get their own tab in Expenses, Budget and Contacts. */
function BusinessSettings() {
  const { list, patch } = useStore();
  const nav = useContext(NavCtx);
  const bizs = list('biz');
  const closed = (b: any) => ['Closed', 'Sold'].includes(b.status);
  return (
    <Card title="🏢 Business">
      <p className="mu" style={{ marginTop: 0, fontSize: 13 }}>Each business gets its own tab in <b>Expenses</b>, <b>Budget</b> and <b>Contacts</b>, so its money and people stay apart from your personal ones (the main tab becomes 👤 Personal). Mark an expense, budget or contact for a business with its 🏢 For business field.</p>
      {bizs.length ? bizs.map((b: any) => (
        <label key={b.id} className="toggle" style={{ margin: '8px 0' }}>
          <input type="checkbox" role="switch" checked={!b.noTab && !closed(b)} disabled={closed(b)} onChange={(e) => patch('biz', b.id, { noTab: !e.target.checked })} />
          <span className="sw" aria-hidden="true" />
          <span><b>{b.name}</b>{b.status ? <span className="mu"> · {b.status}</span> : null}<br /><small className="mu">{closed(b) ? 'Closed / sold, so no tab' : b.noTab ? 'No tab in Expenses and Budget (its items only show in All); Contacts still gives it a tab once it has contacts' : 'Has its own tab in Expenses, Budget and Contacts'}</small></span>
        </label>
      )) : <p className="mu">No businesses yet.</p>}
      <button type="button" className="fclear" onClick={() => nav('work', 'biz')}>🏢 Add or edit businesses in Work › Business</button>
      <h4 style={{ margin: '18px 0 4px' }}>🏷️ Finance categories for business</h4>
      <p className="mu" style={{ marginTop: 0, fontSize: 13 }}>What work expenses, budgets and vendors are filed under. They now live next to your personal ones.</p>
      <button type="button" className="fclear" onClick={() => nav('fin', 'cats')}>🏷️ Open Finance › Categories</button>
      <h4 style={{ margin: '18px 0 4px' }}>🧩 Business areas</h4>
      <p className="mu" style={{ marginTop: 0, fontSize: 13 }}>What a work task, habit, schedule activity or time entry is about. They now live with your personal areas.</p>
      <button type="button" className="fclear" onClick={() => nav('lists', 'area')}>🧩 Open Lists › Areas</button>
    </Card>
  );
}

export function RelationshipSettings() {
  const { list, setKey, patch } = useStore();
  // contacts' relations are paths of names ("Family › Parent › Mother"): renaming or moving a category moves them too
  const movePaths = (moves: [string, string][]) => {
    moves = moves.filter(([from, to]) => from && from !== to);
    if (!moves.length) return;
    const moved = (v: string) => { for (const [from, to] of moves) { if (v === from) return to; if (v.startsWith(from + SUB_SEP)) return to + v.slice(from.length); } return v; };
    const fix = (vs: any) => (Array.isArray(vs) && vs.some((v: any) => moved(String(v)) !== v) ? vs.map((v: any) => moved(String(v))) : vs);
    setKey('con', list('con').map((c: any) => { const rel = fix(c.rel), prel = fix(c.prel); return rel !== c.rel || prel !== c.prel ? { ...c, rel, prel } : c; }));
  };
  const tab = (side: string) => (
    <Crud key={side} k={REL_CATS_KEY} empty={`No ${side.toLowerCase()} relationship categories — add one.`} editable reorderable confirmDelete="relationship category"
      parentField="parent" childLabel="sub-category"
      // this tab's main categories and everything under them
      filter={(r) => relSideOf(list(REL_CATS_KEY), r) === side}
      defaults={{ side }}
      onEdited={(before, after) => {
        const rows = list(REL_CATS_KEY);
        movePaths([[relPath(rows, before), relPath(rows.map((r: any) => (r.id === after.id ? after : r)), after)]]);
      }}
      // its sub-categories move up a level (keeping its side), so their contacts' relations drop its name
      onDeleted={(row) => {
        const rows = list(REL_CATS_KEY), path = relPath(rows, row);
        const up = path.split(SUB_SEP).slice(0, -1).join(SUB_SEP);
        const kids = rows.filter((r: any) => String(r.parent || '') === String(row.id));
        if (!row.parent) kids.forEach((kid: any) => patch(REL_CATS_KEY, kid.id, { side: relSideOf(rows, row) }));
        movePaths(kids.map((kid: any) => [path + SUB_SEP + kid.name, (up ? up + SUB_SEP : '') + kid.name]));
      }} />
  );
  return (
    <Card title="🤝 Relationships">
      <p className="mu" style={{ marginTop: 0, fontSize: 13 }}>Create categories that match your culture and community, and put the names you use under them (↳＋ adds one, e.g. Family › Parent › Mother), each with its own icon. A contact asks whether they’re personal, professional or both, then offers the matching categories in <b>Personal relation</b> and <b>Professional relation</b>.</p>
      <Tabbed label="👤 Personal" main={tab('Personal')} more={[['💼 Professional', tab('Professional')]]} />
    </Card>
  );
}

/** 🌦️ When each season falls, in months: India's usual calendar to start with, yours to change. */
function SeasonSettings() {
  const { S, setKey } = useStore();
  const saved = S.seasons || {};
  const set = (name: string, part: 'from' | 'to', v: string) => setKey('seasons', { ...saved, [name]: { ...seasonList(saved).filter((s) => s.name === name).map(({ from, to }) => ({ from, to }))[0], [part]: +v } });
  const { missing, twice } = seasonGaps(saved);
  const months = (ms: number[]) => ms.map((m) => MONTH_NAMES[m - 1]).join(', ');
  const pick = (name: string, part: 'from' | 'to', v: number) => (
    <select value={v} aria-label={`${name} ${part}`} onChange={(e) => set(name, part, e.target.value)}>
      {MONTH_NAMES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
    </select>
  );
  return (
    <Card title="🌦️ Seasons">
      <p className="mu" style={{ marginTop: 0 }}>Months for each season in India. Right now it’s <b style={{ color: 'var(--tx)' }}>{seasonOf(+today().slice(5, 7), saved) || 'no season set'}</b>.</p>
      <div className="tw">
        <table>
          <thead><tr><th>Season</th><th>From</th><th>To</th></tr></thead>
          <tbody>
            {seasonList(saved).map((s) => <tr key={s.name}><td>{s.ic} {s.name}</td><td>{pick(s.name, 'from', s.from)}</td><td>{pick(s.name, 'to', s.to)}</td></tr>)}
          </tbody>
        </table>
      </div>
      {missing.length ? <p role="status" style={{ color: 'var(--am)', margin: '8px 0 0', fontSize: 13 }}>No season covers {months(missing)}.</p> : null}
      {twice.length ? <p role="status" style={{ color: 'var(--am)', margin: '8px 0 0', fontSize: 13 }}>{months(twice)} {twice.length === 1 ? 'is' : 'are'} in more than one season.</p> : null}
      {Object.keys(saved).length ? <button type="button" className="fclear" style={{ marginTop: 10 }} onClick={() => setKey('seasons', {})}>↺ Back to India’s usual months</button> : null}
    </Card>
  );
}

const SHORTCUTS: [string[], string][] = [
  [['S'], 'Search this list (or the sidebar, on a page without a list)'],
  [['N'], 'Add to this page'],
  [['Q'], 'Quick capture'],
  [['L'], 'Privacy cover (a photo and the time; any key goes back)'],
  [['D'], 'Switch between dark and light'],
  [['G'], 'Cycle the sidebar scope: All → Personal → Work'],
  [['/'], 'Go to any page or find your data'],
  [['Ctrl', 'K'], 'The same (⌘ K on a Mac)'],
  [['↑', '↓', 'Enter'], 'Move through search results and open one'],
  [['←', '→'], 'Previous or next, when an item is open full page'],
  [['Tab'], 'In a checklist: make the item a sub-item (Shift + Tab undoes it)'],
  [['Esc'], 'Close a pop-up or menu, or leave a full screen view'],
];
/** ⌨️ The keyboard shortcuts; single letters work whenever you aren't typing or in a pop-up. */
function ShortcutsCard() {
  return (
    <Card title="⌨️ Keyboard shortcuts">
      <dl className="keys">
        {SHORTCUTS.map(([ks, what]) => (
          <div key={what}><dt>{ks.map((k) => <kbd key={k}>{k}</kbd>)}</dt><dd>{what}</dd></div>
        ))}
      </dl>
      <p className="mu" style={{ margin: '8px 0 0', fontSize: 12 }}>S, N, Q, L, D, G and / work whenever you aren’t typing in a box.</p>
    </Card>
  );
}

/** 📍 Settings › Default location: used for distances in Places when this device can't say where you are. */
function DefaultLocation() {
  const { S, setKey } = useStore();
  const p = S.prof || {};
  const cur = p.defLoc as { label?: string; lat?: number; lon?: number } | undefined;
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [n, setN] = useState(0); // a fresh box after saving
  const save = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const text = String(new FormData(e.currentTarget).get('defLoc') || '').trim();
    if (!text) return;
    setBusy(true); setMsg('');
    const { coordsOf } = await import('@/lib/distance');
    const at = await coordsOf(text);
    setBusy(false);
    if (!at) { setMsg('Couldn’t find that place. Pick one of the suggestions, or check the Google Maps key below.'); return; }
    setKey('prof', { ...p, defLoc: { label: text, lat: at.lat, lon: at.lon } });
    setN((x) => x + 1); setMsg('Saved ✓');
  };
  return (
    <Card title="📍 Default location">
      <p className="mu" style={{ marginTop: 0, fontSize: 13 }}>Used for distances and directions in Lists › Places when this device can’t tell where you are (location blocked or not found).</p>
      {cur?.label ? <p style={{ margin: '0 0 8px' }}>Now: <b>{cur.label}</b> <button type="button" className="fclear" onClick={() => { setKey('prof', { ...p, defLoc: undefined }); setMsg(''); }}>✕ Remove</button></p> : null}
      {/* 🔎 suggestions from Google while typing, like any address box */}
      <form onSubmit={save} className="defloc">
        <label style={{ flex: 1, minWidth: 220 }}>
          Search a place
          <AddressInput key={n} f={{ n: 'defLoc', l: 'Default location', ic: '📍', t: 'text', maps: true, ph: 'e.g. Cyber City, Gurugram, or your home address' } as any} initial="" />
        </label>
        <button className="btn" disabled={busy}>{busy ? 'Finding…' : cur?.label ? 'Change' : 'Save'}</button>
      </form>
      {msg ? <p role="status" className="mu" style={{ marginBottom: 0 }}>{msg}</p> : null}
    </Card>
  );
}

function DayHorizonSettings() {
  const { S, patchProfile, readOnly } = useStore();
  const [draft, setDraft] = useState<string[] | null>(null);
  const [message, setMessage] = useState('');
  const starts = draft ?? dayHorizonStarts(S.prof?.dayHorizon);
  const change = (index: number, value: string) => {
    setDraft(starts.map((time, i) => i === index ? value : time));
    setMessage('');
  };
  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!validHorizon(starts)) {
      setMessage('Set six distinct times in the order shown, covering one full day.');
      return;
    }
    patchProfile({ dayHorizon: starts });
    setDraft(null);
    setMessage('Day horizon saved.');
  };
  return <Card title="Day horizon">
    <p className="mu">These ranges are shared by Habit Tracker, Schedule, and Meal time type. Each period ends when the next one starts.</p>
    <form onSubmit={save}>
      <div className="tw"><table>
        <thead><tr><th scope="col">Period</th><th scope="col">From</th><th scope="col">To</th></tr></thead>
        <tbody>{DAY_HORIZON.map((period, i) => {
          const next = (i + 1) % DAY_HORIZON.length;
          return <tr key={period.key}>
            <th scope="row">{horizonLabel(period)}</th>
            <td><input type="time" aria-label={`${period.label} from`} value={starts[i]} required disabled={readOnly} onChange={(event) => change(i, event.target.value)} /></td>
            <td><input type="time" aria-label={`${period.label} to`} value={starts[next]} required disabled={readOnly} onChange={(event) => change(next, event.target.value)} /></td>
          </tr>;
        })}</tbody>
      </table></div>
      <div className="lbar">
        <button type="submit" className="btn" disabled={readOnly || !draft}>Save day horizon</button>
        <button type="button" className="fclear" disabled={readOnly} onClick={() => { setDraft([...DEFAULT_HORIZON_STARTS]); setMessage(''); }}>Restore defaults</button>
      </div>
      {message ? <p role="status">{message}</p> : null}
    </form>
  </Card>;
}

export function Settings() {
  const [modePick, setModePick] = useState<string | null>(null);
  const { S, setKey, patchProfile, replaceAll, logout, syncedAt } = useStore();
  const canInstall = useInstall().show;
  const [note, setNote] = useState('');
  const p = S.prof || {};
  const mobileQuiet = dndOn(p, 'mobile');
  const webQuiet = dndOn(p, 'web');

  const saveLook = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setKey('prof', { ...p, ...Object.fromEntries(new FormData(e.currentTarget)) });
    setNote('Settings saved ✓');
  };

  const exportData = async () => {
    let o: any;
    try { o = await buildBackup(S, true); } catch { o = await buildBackup(S, false); }
    downloadBackup(o);
    setNote('Backup downloaded ✓');
  };

  // 📥 a file picked to import: what's in it is shown first, then it's added to your data or replaces it
  const [pending, setPending] = useState<{ o: any; name: string; sum: ReturnType<typeof backupSummary> } | null>(null);
  const [sure, setSure] = useState(false);
  const importData = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const o = JSON.parse(await file.text());
      setPending({ o, name: file.name, sum: backupSummary(o, S) }); setSure(false);
    } catch {
      setNote('Import failed: not a valid backup file (an exported .json from this app).');
    }
  };
  const addIn = async () => {
    if (!pending) return;
    try { const n = await mergeBackup(pending.o, S, setKey); setNote(`Added ${n.toLocaleString('en-IN')} item${n === 1 ? '' : 's'} from ${pending.name} ✓ (nothing of yours was changed)`); }
    catch { setNote('Import failed: not a valid backup file.'); }
    setPending(null);
  };
  const replaceIn = async () => {
    if (!pending) return;
    try { await applyBackup(pending.o, replaceAll, S[BAK_KEY], S, setNote); setNote(`Data replaced with ${pending.name} ✓`); }
    catch (e) { setNote(`Restore failed: ${backupError(e)}. Your previous data has a recovery backup if one was created.`); }
    setPending(null);
  };

  return (
    <SettingsFold>
    {/* 🚪 always here, whichever tab or mode (the 🔐 Account box is on 👤 Personal) */}
    <div className="lbar" style={{ justifyContent: 'flex-end', margin: '0 0 6px' }}>
      <button type="button" className="fclear set-logout" onClick={() => { if (confirm('Log out of Life Manager on this device?')) logout().catch(() => setNote('Could not log out. Check your internet connection and try again.')); }}>🚪 Log out</button>
    </div>
    <Tabbed
      label="👤 Personal"
      more={[['🏢 Business', <BusinessSettings key="biz" />], ['🗂️ All', (
        <Fragment key="all">
          {note ? <Card style={{ color: 'var(--ac)' }}>{note}</Card> : null}
          {canInstall ? (
            <Card title="📲 Install app">
              <p className="mu" style={{ marginTop: 0 }}>Install Life Manager on this device to open it from your Home Screen, Dock or Start menu in its own window, like any other app.</p>
              <InstallButton className="btn" />
            </Card>
          ) : null}
          {syncedAt ? (
            <Card title="Data sync">
              <p className="mu">Last updated: {new Date(syncedAt).toLocaleString()}</p>
            </Card>
          ) : null}
          <Card title="Optional tools">
            <p className="mu">Choose which tools appear in the app. Turning one off keeps your data and sharing links.</p>
            {([['ask', 'Ask AI'], ['cast', 'Cast to another screen']] as const).map(([key, label]) => <label className="fcheck" key={key}><input type="checkbox" role="switch" checked={p.tools?.[key] !== false} onChange={(e) => setKey('prof', { ...p, tools: { ...(p.tools || {}), [key]: e.target.checked } })} /><span>{label}</span></label>)}
          </Card>
          <DayHorizonSettings />
          <Card title="Startup">
            <label>
              Open this tab on startup
              <select value={startupTabRoute(p.startupTab) ? p.startupTab : 'home:x'}
                onChange={(event) => patchProfile({ startupTab: event.target.value })}>
                {NAV.map((section) => section.subs.length === 1
                  ? <option key={section.k} value={`${section.k}:${section.subs[0].k}`}>{section.t}</option>
                  : <optgroup key={section.k} label={section.t}>
                    {section.subs.map((page) => <option key={page.k} value={`${section.k}:${page.k}`}>{page.t}</option>)}
                  </optgroup>)}
              </select>
            </label>
            <p className="mu">Used when you open the app in a new session.</p>
          </Card>
          <Card title="Appearance">
            <form onSubmit={saveLook}>
              <label>
                🗣️ App language
                <select name="appLang" defaultValue={p.appLang || 'en'}>
                  {APP_LANGS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </label>
              <label>
                🌓 Mode
                <select name="mode" defaultValue={p.mode || 'light'} onChange={(e) => setModePick(e.target.value)}>
                  <option value="light">Light</option>
                  <option value="dark">Dark</option>
                  <option value="auto">Auto (system)</option>
                  <option value="time">Auto (by time of day)</option>
                </select>
              </label>
              {(modePick ?? p.mode) === 'time' ? (
                <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, flexWrap: 'wrap' }}>
                  <label>🌙 Dark from<input type="time" name="darkFrom" defaultValue={p.darkFrom || DARK_FROM} /></label>
                  <label>☀️ until<input type="time" name="darkTo" defaultValue={p.darkTo || DARK_TO} /></label>
                </div>
              ) : null}
              <label>
                🎨 Color theme
                <select name="accent" defaultValue={p.accent || 'black'}>
                  {Object.entries(THEMES).map(([k, t]) => <option key={k} value={k}>{t[0]}</option>)}
                </select>
              </label>
              <label>
                🪟 Style
                <select name="look" defaultValue={p.look || 'solid'}>
                  <option value="solid">Solid</option>
                  <option value="glass">Glass (see-through, frosted)</option>
                </select>
              </label>
              <label>
                🔤 Font
                <select name="font" defaultValue={p.font || 'system'}>
                  {Object.entries(FONTS).map(([k, t]) => <option key={k} value={k}>{t[0]}</option>)}
                </select>
              </label>
              <button className="btn">Save</button>
            </form>
          </Card>
          <Card title="📌 Note on every screen">
            <form onSubmit={saveLook}>
              <label>
                Something important to keep in mind. It shows at the top of every page; leave it empty to hide it.
                <textarea name="topNote" rows={3} defaultValue={p.topNote || ''} placeholder="e.g. Health first. Call Mom every Sunday." />
              </label>
              <button className="btn">Save</button>
            </form>
          </Card>
          <DefaultLocation />
          <Card title="📲 Home-screen shortcuts"><WidgetLinks /></Card>
          <HealthConnectCard />
          <Card title="🔕 Do Not Disturb while meditating"><MeditationDndCard /></Card>
          <Card title="⏱️ Timer in the notification bar">
            <label className="row" style={{ gap: 8, alignItems: 'center' }}>
              <input type="checkbox" checked={p.liveTimer !== 'off'} onChange={(e) => setKey('prof', { ...p, liveTimer: e.target.checked ? 'on' : 'off' })} />
              Show the running timer as a live notification (Android app)
            </label>
            <p className="mu" style={{ marginBottom: 0, fontSize: 13 }}>While a ⏱️ timer runs, the phone’s notification bar shows its task and a live clock: the time left when it has a planned length, else the time so far. Tap it to open the app; it goes when the timer stops.</p>
          </Card>
          <Card title="📍 Location history">
            <label className="row" style={{ gap: 8, alignItems: 'center' }}>
              <input type="checkbox" checked={p.locTrack === 'on'} onChange={(e) => setKey('prof', { ...p, locTrack: e.target.checked ? 'on' : 'off' })} />
              Note where I spend my day (Android app)
            </label>
            <p className="mu" style={{ marginBottom: 0, fontSize: 13 }}>
              The Android app follows your location, also in the background (Android shows a “Life Manager” notification while it does), and keeps each spot where you stay 5+ minutes.
              Each day shows on a Google map in 📍 Places › 📊 Analytics, named after your Lists › Places when you’re at one. Allow location “all the time” or “while using the app” when Android asks;
              keep the app open in the background (don’t swipe it away) so it keeps noting. Only stays are kept, in your own data.{locStatus() === 'denied' ? ' ⚠️ Location permission was denied: allow it in Android Settings › Apps › Life Manager › Permissions.' : ''}
            </p>
          </Card>
          <Card title="🗺️ Google Maps">
            <form onSubmit={saveLook}>
              <label>
                🔑 Google Maps API key
                <PasswordInput name="gmapsKey" defaultValue={p.gmapsKey || ''} placeholder={process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY ? 'Using the app’s built-in key — type one to use your own' : 'AIza…'} autoComplete="off" spellCheck={false} />
              </label>
              <button className="btn">Save</button>
            </form>
            <p className="mu" style={{ marginBottom: 0, fontSize: 13 }}>
              With a key, address boxes (e.g. Vendors) suggest addresses from Google Places, Weather finds cities, and Places works out cities and distances; the app uses only Google for maps.
              To get a key: in <a href="https://console.cloud.google.com/google/maps-apis" target="_blank" rel="noopener noreferrer">Google Cloud Console</a>,
              enable <b>Places API (New)</b> (and <b>Routes API</b> for road distances in Lists › Places), create an API key, and restrict it to this site and to those APIs. Google bills per search beyond its free
              monthly allowance. The key is stored only in this browser and included in Export data.
            </p>
          </Card>
          <Card title="🔷 Gemini (Ask)">
            {/* 🎙️ the wake word: off until turned on (the mic listens while the app is open) */}
            <label className="mini-tick" style={{ marginBottom: 6 }}><input type="checkbox" checked={p.wakeWord !== 'off'} onChange={(e) => setKey('prof', { ...p, wakeWord: e.target.checked ? 'on' : 'off' })} /> 🎙️ Say “Hey {String(p.wakeName || '').trim() || 'Lofi'}” to ask 🔷 Gemini by voice <span className="mu" style={{ fontSize: 12 }}>(the microphone listens while the app is open and on screen; in the Android app, Chrome or Edge)</span></label>
            {/* 🗣️ the language you speak in (to Ask, and the calling words) */}
            <label style={{ marginBottom: 10 }}>🗣️ Voice language
              <select value={p.voiceLang === 'hi-IN' ? 'hi-IN' : 'en-IN'} onChange={(e) => setKey('prof', { ...p, voiceLang: e.target.value })} aria-label="Voice language">
                <option value="en-IN">English (India)</option>
                <option value="hi-IN">हिन्दी (Hindi)</option>
              </select>
            </label>
            {/* 🗣️ the calling name: "Hey <name>" / "Hi <name>" */}
            <label style={{ marginBottom: 10 }}>🗣️ Calling name <span className="mu" style={{ fontSize: 12 }}>(you say “Hey …” / “Hi …” / “हे …” and then this; add other spellings after a comma, e.g. Jarvis, जार्विस)</span>
              <input key={String(p.wakeName || '')} defaultValue={String(p.wakeName || '').trim() || 'Lofi'} placeholder="Lofi" maxLength={30} autoComplete="off" spellCheck={false} aria-label="Calling name"
                onBlur={(e) => { const v = e.target.value.trim(); if (v !== String(p.wakeName || '').trim()) setKey('prof', { ...p, wakeName: v && v.toLowerCase() !== 'lofi' ? v : '' }); }} />
            </label>
            <form onSubmit={saveLook}>
              <label>
                🔑 Gemini API key
                <PasswordInput name="geminiKey" defaultValue={p.geminiKey || ''} placeholder="Leave empty to use the app’s key" autoComplete="off" spellCheck={false} />
              </label>
              <button className="btn">Save</button>
            </form>
            <p className="mu" style={{ marginBottom: 0, fontSize: 13 }}>
              Used when you pick 🔷 Gemini in ✨ Ask. Get a key at <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">Google AI Studio</a> (its project may need billing turned on).
              The key is saved with your account and used only to call Gemini; it’s never shown to Gemini or Claude, nor shared with people you share Work with.
            </p>
          </Card>
          <AlexaSettings />
          <ExtensionSettings />
          <Card title="📅 Date, time & week">
            <form onSubmit={saveLook}>
              <label>
                📅 Date format
                <select name="dfmt" defaultValue={p.dfmt || 'D MMM YYYY'}>
                  {DATE_FORMATS.map(([k]) => <option key={k} value={k}>{k} — e.g. {fmtDate(today(), k)}</option>)}
                </select>
              </label>
              <label>
                🕒 Time format
                <select name="tfmt" defaultValue={p.tfmt || '12h'}>
                  <option value="12h">12-hour — e.g. 10:30 pm</option>
                  <option value="24h">24-hour — e.g. 22:30</option>
                </select>
              </label>
              <label>
                📆 Start week on
                <select name="wstart" defaultValue={p.wstart || 'Mon'}>
                  {WEEK_STARTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </label>
              <label>
                🌍 Time zone
                <select name="timeZone" defaultValue={p.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'}>
                  {TIME_ZONES.map((zone) => <option key={zone} value={zone}>{zone}</option>)}
                  {p.timeZone && !TIME_ZONES.includes(p.timeZone) ? <option value={p.timeZone}>{p.timeZone}</option> : null}
                </select>
              </label>
              <button className="btn">Save</button>
            </form>
            <p className="mu" style={{ marginBottom: 0 }}>Date and time formats apply throughout the app. The selected time zone is used for Journal auto-creation at 3:30 a.m.; other dates and times continue to use your device’s local time. Date boxes in forms follow your browser’s own format.</p>
          </Card>
          <Card title="🌦️ Weather">
            <WeatherLocation />
            <p className="mu" style={{ marginBottom: 0 }}>Used by the weather card on the Overview page. Forecasts come from Open-Meteo (free, no account); only this place is sent to it.</p>
          </Card>
          <SeasonSettings />
          <Card title="Currency">
            <form onSubmit={saveLook}>
              <label>
                💱 Currency
                <select name="cur" defaultValue={p.cur || 'INR'}>
                  {CURRENCIES.map(([c, l]) => <option key={c} value={c}>{l} ({c})</option>)}
                </select>
              </label>
              <button className="btn">Save</button>
            </form>
            <p className="mu" style={{ marginBottom: 0 }}>Changes the symbol and formatting of every amount in the app. Amounts are not converted.</p>
          </Card>
          <ShortcutsCard />
        </Fragment>
      )], ['🗄️ Backup', <BackupTab key="backup" note={note} onNote={setNote} />], ['💾 Storage', <StorageSettings key="storage" S={S} />], ['🆕 Updates', <Updates key="upd" />]]}
      main={
    <>
      {note ? <Card style={{ color: 'var(--ac)' }}>{note}</Card> : null}
      <Card title="🔐 Account">
        <p className="mu" style={{ marginTop: 0 }}>
          Your data is saved to your account in Supabase, so it is the same on every device you sign in on.
        </p>
        <button type="button" className="btn" onClick={() => {
          logout().catch((err) => {
            console.error('Could not log out.', err);
            setNote('Could not log out. Check your internet connection and try again.');
          });
        }}>Log out</button>
        <ChangePassword />
      </Card>
      <VaultSettings />
      <Card title="📱 Devices">
        <form onSubmit={saveLook}>
          <label>
            Mobile applications
            <select name="mobileOS" defaultValue={p.mobileOS || 'both'}>
              <option value="android">🤖 Android user</option>
              <option value="ios">🍎 iOS user</option>
              <option value="both">🤖 Android + 🍎 iOS user</option>
            </select>
          </label>
          <label>
            Desktop and web applications
            <select name="desktopOS" defaultValue={p.desktopOS || 'both'}>
              <option value="android">🤖 Android user</option>
              <option value="ios">🍎 iOS user</option>
              <option value="both">🤖 Android + 🍎 iOS user</option>
            </select>
          </label>
          <button className="btn">Save</button>
        </form>
        <p className="mu" style={{ marginBottom: 0 }}>Only the app-store links for your devices will be asked for when you add software.</p>
      </Card>
      <WorkShareSettings />
      <Card title="🔔 Reminders">
        <label className="toggle">
          <input type="checkbox" role="switch" checked={p.reminders !== 'off'} onChange={(e) => setKey('prof', { ...p, reminders: e.target.checked ? 'on' : 'off' })} />
          <span className="sw" aria-hidden="true" />
          <span>
            <b>⏰ Schedule, habit &amp; task reminders</b>
            <br />
            <small className="mu">A pop-up and a pop sound that repeats until you dismiss it, a few minutes before an activity in Today’s schedule (at today’s own times), a habit or a task due today starts (only items with a start time, on the days they’re due). Keep this app open in a tab to get them. The timer’s “For how long?” alarm rings even with this off.</small>
          </span>
        </label>
        {/* 🔔 each kind on or off */}
        {p.reminders !== 'off' ? (
          <div className="rem-kinds" role="group" aria-label="Which reminders">
            {/* 📅 the schedule switch is for the schedule that's on (✨ early morning or 🦉 night owl) */}
            {([[activeSched(p), activeSched(p) === 'scho' ? '📅 Today’s schedule (🦉 night owl)' : activeSched(p) === 'scha' ? '📅 Today’s schedule (✨ assisted)' : activeSched(p) === 'schs' ? '📅 Today’s schedule (💪 self-dependent)' : activeSched(p) === 'schos' ? '📅 Today’s schedule (🦉 night owl, self-dependent)' : activeSched(p) === 'schsn' ? '📅 Today’s schedule (🌙 night shift, self-dependent)' : activeSched(p) === 'scht' ? '📅 Today’s schedule (⏱️ temporary)' : '📅 Today’s schedule'], ['hab', '🔁 Habits'], ['todo', '✅ To-dos & goals']] as [RemKind, string][]).map(([k, l]) => (
              <label key={k} className="toggle">
                <input type="checkbox" role="switch" checked={remOn(p, k)} onChange={(e) => setKey('prof', { ...p, [REM_KEYS[k]]: e.target.checked ? 'on' : 'off' })} />
                <span className="sw" aria-hidden="true" />
                <span>{l}</span>
              </label>
            ))}
          </div>
        ) : null}
        <div role="group" aria-label="Do Not Disturb">
          <b>🔕 Do Not Disturb</b>
          <p className="mu" style={{ margin: '4px 0' }}>Skips reminder pop-ups, sounds and notifications on the selected apps. Your timer alarm still rings.</p>
          {([['mobile', 'Mobile app', mobileQuiet], ['web', 'Web app', webQuiet]] as const).map(([target, label, on]) => (
            <label key={target} className="toggle">
              <input type="checkbox" role="switch" checked={on} onChange={(e) => patchProfile(dndPatch(target, e.target.checked))} />
              <span className="sw" aria-hidden="true" />
              <span>{label}</span>
            </label>
          ))}
          <div role="group" aria-label="All apps" style={{ display: 'flex', flexWrap: 'wrap', gap: 8, margin: '8px 0' }}>
            <button type="button" className="fclear" disabled={mobileQuiet && webQuiet} onClick={() => patchProfile(dndPatch('all', true))}>Turn on for all</button>
            <button type="button" className="fclear" disabled={!mobileQuiet && !webQuiet} onClick={() => patchProfile(dndPatch('all', false))}>Turn off for all</button>
          </div>
        </div>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '8px 0', flexWrap: 'wrap' }}>
          ⏱️ Remind me
          <input type="number" min="0" max="120" style={{ width: 80 }} defaultValue={p.remLead ?? 2} key={p.remLead ?? 2}
            onBlur={(e) => { const v = Math.max(0, Math.min(120, Math.round(+e.target.value || 0))); if (v !== (p.remLead ?? 2)) { setKey('prof', { ...p, remLead: v }); setNote('Reminder time saved ✓'); } }} />
          minutes before it starts
        </label>
        {/* 🗣️ reminders read out loud as well as the sound */}
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '8px 0', flexWrap: 'wrap' }}>
          <input type="checkbox" style={{ width: 'auto' }} checked={p.remSpeak !== 'off'} onChange={(e) => setKey('prof', { ...p, remSpeak: e.target.checked ? '' : 'off' })} />
          🗣️ Read reminders out loud, with your name (e.g. “{firstName(S.me) || 'Your name'}, Gym, starts at 9:00 AM”)
          <button type="button" className="fclear" onClick={() => speak(withName('Gym, starts at 9:00 AM, in 2 minutes.', firstName(S.me)))}>▶ Hear it</button>
        </label>
        {/* 🗣️ which voice, how fast, how high */}
        <VoicePicker p={p} onSet={(ch) => setKey('prof', { ...p, ...ch })} name={firstName(S.me)} />
        <CastVoice p={p} name={firstName(S.me)} onSet={(v) => setKey('prof', { ...p, remCast: v ? 'on' : '' })} />
        {/* 😊 the mood check-in pop-up: how often (9 AM – 10 PM) */}
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '8px 0', flexWrap: 'wrap' }}>
          😊 Ask how I’m feeling
          <select value={p.moodEvery || '3'} style={{ width: 'auto' }} onChange={(e) => setKey('prof', { ...p, moodEvery: e.target.value })}>
            <option value="2">every 2 hours</option><option value="3">every 3 hours</option><option value="4">every 4 hours</option><option value="off">never</option>
          </select>
          <span className="mu" style={{ fontSize: 12 }}>between 9 AM and 10 PM, on any page (logged in Lists › Feelings &amp; mood)</span>
        </label>
        {/* 🧍 the sedentary reminder: after how long working without a break */}
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '8px 0', flexWrap: 'wrap' }}>
          🧍 Remind me to stand up after
          <select value={p.sitEvery || '60'} style={{ width: 'auto' }} onChange={(e) => setKey('prof', { ...p, sitEvery: e.target.value })}>
            <option value="30">30 minutes</option><option value="45">45 minutes</option><option value="60">1 hour</option><option value="90">1½ hours</option><option value="120">2 hours</option><option value="off">never</option>
          </select>
          <span className="mu" style={{ fontSize: 12 }}>of working without a break (using the app or a running timer; 5 min away counts as a break)</span>
        </label>
        {/* 💧 water: 250 ml glasses to your daily goal, between waking and sleep, away from meals */}
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '8px 0', flexWrap: 'wrap' }}>
          💧 Water reminders
          <select value={p.waterRem === 'off' ? 'off' : 'on'} style={{ width: 'auto' }} onChange={(e) => setKey('prof', { ...p, waterRem: e.target.value })}><option value="on">On</option><option value="off">Off</option></select>
          <span>wake up</span><input type="time" value={p.wakeAt || '07:00'} style={{ width: 'auto' }} onChange={(e) => setKey('prof', { ...p, wakeAt: e.target.value })} aria-label="Wake-up time" />
          <span>sleep</span><input type="time" value={p.sleepAt || '23:00'} style={{ width: 'auto' }} onChange={(e) => setKey('prof', { ...p, sleepAt: e.target.value })} aria-label="Sleep time" />
          <span className="mu" style={{ fontSize: 12 }}>a 250 ml glass at a time, to your daily goal (Diet › Water); none from 45 min before a meal to 1 hr after; your schedule’s Wake up / Sleep times win</span>
        </label>
        {/* 🔊 the alarm's sound and loudness (reminders and the timer's time's-up) */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '8px 0', flexWrap: 'wrap' }}>
          🔊 👤 Personal sound
          <select value={p.alarmSound || 'pop'} style={{ width: 'auto' }} onChange={(e) => { setKey('prof', { ...p, alarmSound: e.target.value }); previewSound(e.target.value, p.alarmVol ?? 100); }}>
            <optgroup label="Loud — to wake you from deep sleep">{SOUNDS.filter((x) => x.loud).map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</optgroup>
            <optgroup label="Calm">{SOUNDS.filter((x) => !x.loud).map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</optgroup>
          </select>
          <button type="button" className="fclear" onClick={() => previewSound(p.alarmSound || 'pop', p.alarmVol ?? 100)}>▶ Preview</button>
        </div>
        {/* a work activity, habit or task (Work life area, or a business's) rings with its own sound */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '8px 0', flexWrap: 'wrap' }}>
          🔊 💼 Work sound
          <select value={p.alarmSoundWork || ''} style={{ width: 'auto' }} onChange={(e) => { setKey('prof', { ...p, alarmSoundWork: e.target.value }); if (e.target.value) previewSound(e.target.value, p.alarmVol ?? 100); }}>
            <option value="">Same as personal</option>
            <optgroup label="Loud — to wake you from deep sleep">{SOUNDS.filter((x) => x.loud).map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</optgroup>
            <optgroup label="Calm">{SOUNDS.filter((x) => !x.loud).map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</optgroup>
          </select>
          <button type="button" className="fclear" onClick={() => previewSound(p.alarmSoundWork || p.alarmSound || 'pop', p.alarmVol ?? 100)}>▶ Preview</button>
        </div>
        {/* 🎯 every habit's reminder, one sound for all */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '8px 0', flexWrap: 'wrap' }}>
          🔊 🎯 Habit sound
          <select aria-label="Habit sound" value={p.alarmSoundHab || ''} style={{ width: 'auto' }} onChange={(e) => { setKey('prof', { ...p, alarmSoundHab: e.target.value }); if (e.target.value) previewSound(e.target.value, p.alarmVol ?? 100); }}>
            <option value="">Same as personal</option>
            <optgroup label="Loud — to wake you from deep sleep">{SOUNDS.filter((x) => x.loud).map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</optgroup>
            <optgroup label="Calm">{SOUNDS.filter((x) => !x.loud).map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</optgroup>
          </select>
          <button type="button" className="fclear" onClick={() => previewSound(p.alarmSoundHab || p.alarmSound || 'pop', p.alarmVol ?? 100)}>▶ Preview</button>
        </div>
        {/* the timer's time's-up, apart from schedule, habits and tasks */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '8px 0', flexWrap: 'wrap' }}>
          🔊 ⏱️ Timer sound
          <select value={p.alarmSoundTimer || ''} style={{ width: 'auto' }} onChange={(e) => { setKey('prof', { ...p, alarmSoundTimer: e.target.value }); if (e.target.value) previewSound(e.target.value, p.alarmVol ?? 100); }}>
            <option value="">Same as personal</option>
            <optgroup label="Loud — to wake you from deep sleep">{SOUNDS.filter((x) => x.loud).map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</optgroup>
            <optgroup label="Calm">{SOUNDS.filter((x) => !x.loud).map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</optgroup>
          </select>
          <button type="button" className="fclear" onClick={() => previewSound(p.alarmSoundTimer || p.alarmSound || 'pop', p.alarmVol ?? 100)}>▶ Preview</button>
        </div>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '8px 0', flexWrap: 'wrap' }}>
          🔉 Volume
          <input type="range" min="10" max="100" step="5" style={{ width: 180 }} defaultValue={p.alarmVol ?? 100} key={'v' + (p.alarmVol ?? 100)}
            onChange={(e) => previewSound(p.alarmSound || 'pop', +e.target.value)}
            onMouseUp={(e) => setKey('prof', { ...p, alarmVol: +(e.target as HTMLInputElement).value })}
            onTouchEnd={(e) => setKey('prof', { ...p, alarmVol: +(e.target as HTMLInputElement).value })}
            onKeyUp={(e) => setKey('prof', { ...p, alarmVol: +(e.target as HTMLInputElement).value })} />
          <span className="mu">{p.alarmVol ?? 100}%</span>
        </label>
        <p className="mu" style={{ fontSize: 12, margin: 0 }}>Turn your device’s volume up too — the app can’t raise it past that. The loud sounds are meant to wake you; keep this tab or the app open (and the device awake).</p>
        {typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default' ? (
          <button type="button" className="fclear" onClick={() => Notification.requestPermission().then(() => setNote('Notification setting updated ✓'))}>🔔 Also show system notifications</button>
        ) : null}
      </Card>
      <Card title="🗓️ Calendars">
        {([
          ['hinduCal', '🕉️ Hindu calendar', 'Show Hindu festivals — Diwali, Holi, Navratri, Raksha Bandhan and more.'],
          ['islamicCal', '☪️ Islamic calendar', 'Show Islamic festivals (Eid al-Fitr, Eid al-Adha, Muharram) and each day’s Hijri date in the Calendar.'],
        ] as const).map(([k, l, d]) => (
          <label key={k} className="toggle">
            <input type="checkbox" role="switch" checked={p[k] !== 'off'} onChange={(e) => setKey('prof', { ...p, [k]: e.target.checked ? 'on' : 'off' })} />
            <span className="sw" aria-hidden="true" />
            <span><b>{l}</b><br /><span className="mu" style={{ fontSize: 13 }}>{d}</span></span>
          </label>
        ))}
        <p className="mu" style={{ marginBottom: 0, fontSize: 12 }}>National days and other festivals always show. Changes apply straight away.</p>
      </Card>
      <Card title="⏳ Life expectancy">
        <form onSubmit={saveLook}>
          <label>
            🎂 Expected lifespan (years)
            <input name="lifeExp" type="number" min={1} max={150} step="any" defaultValue={p.lifeExp || 80} required />
          </label>
          <button className="btn">Save</button>
        </form>
        <p className="mu" style={{ marginBottom: 0 }}>With your date of birth in Profile, the Overview page counts the days and weeks you likely have left. The worldwide average is about 73 years.</p>
      </Card>
      <Card title="🗑️ Deleted items"><Recovery /></Card>
      <Card title="Data">
        <p className="mu" style={{ marginTop: 0 }}>
          Your data is saved to your account. Export a backup, or import one to replace what’s there. Backups from the earlier single-page
          version of this app can be imported too.
        </p>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <button className="btn" onClick={exportData}>⬇ Export data</button>
          <label className="btn" style={{ flex: 'none', minWidth: 0, cursor: 'pointer' }}>📥 Import data (.json)<input type="file" accept=".json,application/json" onChange={importData} hidden /></label>
        </div>
        {pending ? (
          <div className="imp-box" role="region" aria-label="Import a file">
            <b>📄 {pending.name}</b>
            <p className="mu" style={{ margin: '4px 0 8px' }}>
              {pending.sum.lists.length ? pending.sum.lists.slice(0, 12).map((x) => `${sectionLabel(x.k)} ${x.rows.toLocaleString('en-IN')}`).join(' · ') : 'No lists in it.'}
              {pending.sum.lists.length > 12 ? ` · and ${pending.sum.lists.length - 12} more` : ''}{pending.sum.photos ? ` · 🖼️ ${pending.sum.photos} photos` : ''}
            </p>
            <p style={{ margin: '0 0 10px' }}>{(() => { const n = pending.sum.lists.reduce((a, x) => a + x.fresh, 0); return n ? <><b>{n.toLocaleString('en-IN')}</b> item{n === 1 ? '' : 's'} in it aren’t in your data yet.</> : 'Everything in it is already in your data.'; })()}</p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="btn" onClick={addIn}>➕ Add to my data</button>
              {sure ? <>
                <span style={{ color: 'var(--rd)', alignSelf: 'center' }}>Everything now in your account is replaced by the file — sure?</span>
                <button type="button" className="btn" style={{ background: 'var(--rd)', color: '#fff' }} onClick={replaceIn}>Yes, replace everything</button>
              </> : <button type="button" className="fclear" onClick={() => setSure(true)}>♻️ Replace everything with it</button>}
              <button type="button" className="fclear" onClick={() => setPending(null)}>Cancel</button>
            </div>
            <small className="mu">➕ Add only puts in what you don’t have (nothing of yours is changed or removed). ♻️ Replace makes your data exactly the file.</small>
          </div>
        ) : null}
      </Card>
      <Card title="🌐 Open source code">
        <p className="mu" style={{ marginTop: 0 }}>Life Manager is open source under the MIT License. View or download the full source code from GitHub.</p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginBottom: 10 }}>
          <a className="btn" href="https://github.com/lifemangerdev/life-manager-next" target="_blank" rel="noopener noreferrer">Open on GitHub ↗</a>
          <a className="btn" href="https://github.com/lifemangerdev/life-manager-next/archive/refs/heads/main.zip" download>⬇ Download source (.zip)</a>
          <CopyBtn text="git clone https://github.com/lifemangerdev/life-manager-next.git" label="Copy git clone" showLabel />
        </div>
        <p className="mu" style={{ marginBottom: 0 }}><small>Or clone it: <code>git clone https://github.com/lifemangerdev/life-manager-next.git</code></small></p>
      </Card>
    </>
      }
    />
    </SettingsFold>
  );
}

/** 🧩 Settings › Browser extension: save the page, a link, a YouTube video, a word or selected text without leaving the tab. */
function ExtensionSettings() {
  return (
    <Card title="🧩 Browser extension (Chrome, Edge, Brave)">
      <p className="mu" style={{ marginTop: 0 }}>
        Save to Life Manager from any website without switching tabs: the toolbar button (or Alt+Shift+L) saves the page you’re on —
        a YouTube video to Videos, a blog post to Blogs, a course to Courses — and right-clicking selected text adds it to Words,
        saves it as a note or quick-captures it. A small window opens with ⚡ Quick capture filled in; Save closes it.
      </p>
      <a className="btn" href="/download/LifeManager-extension.zip" download>⬇️ Download the extension</a>
      <ol style={{ margin: '12px 0 0', paddingLeft: 20 }}>
        <li>Unzip the download.</li>
        <li>Open <code>chrome://extensions</code> (Edge: <code>edge://extensions</code>) and turn on <b>Developer mode</b>.</li>
        <li>Click <b>Load unpacked</b> and choose the unzipped folder.</li>
        <li>Pin it from the 🧩 menu. Stay signed in to Life Manager in this browser.</li>
      </ol>
    </Card>
  );
}

/**
 * 🗣️ Settings › Alexa: links an Echo to this account. Say "Alexa, open Life Manager" once: Alexa reads out a 6-digit code;
 * saved here, that Echo can answer from your data and add or change things (each change read back first, saved on "yes").
 */
function AlexaSettings() {
  const { S, setKey } = useStore();
  const linked = S.alexa?.code ? S.alexa : null;
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState('');
  const save = (e: FormEvent) => {
    e.preventDefault();
    const c = code.replace(/\D/g, '');
    if (c.length !== 6) return setMsg('The code is 6 digits, as Alexa reads it out.');
    setKey('alexa', { code: c, at: new Date().toISOString() });
    setCode(''); setMsg('Linked ✓ Now ask Alexa, e.g. "Alexa, ask Life Manager what’s on my todo today".');
  };
  return (
    <Card title="🗣️ Alexa">
      <p className="mu" style={{ marginTop: 0, fontSize: 13 }}>
        Ask Alexa about your data, or have it add and change things: “Alexa, ask Life Manager how much I spent on food this week”, “…add a task to call
        the plumber tomorrow”. Alexa reads every change back and saves it only when you say yes. Passwords, card and ID numbers are never read out.
      </p>
      {linked ? (
        <p style={{ margin: '0 0 8px' }}>✅ An Echo is linked (since {String(linked.at || '').slice(0, 10)}). <button type="button" className="fclear" onClick={() => { setKey('alexa', null); setMsg('Unlinked: that Echo can no longer use your data.'); }}>Unlink</button></p>
      ) : null}
      <form onSubmit={save}>
        <label>
          🔢 Code Alexa read out
          <input inputMode="numeric" value={code} onChange={(e) => setCode(e.target.value)} placeholder="Say “Alexa, open Life Manager” to hear it" maxLength={9} />
        </label>
        <button className="btn">{linked ? 'Link another' : 'Link'}</button>
      </form>
      {msg ? <p role="status" style={{ marginBottom: 0, color: 'var(--ac)' }}>{msg}</p> : null}
    </Card>
  );
}

/**
 * 🔊 Spoken reminders when casting (or on a Bluetooth speaker): the browser's own voice plays only on this computer, so
 * this makes what's said into a sound the page plays (Google Cloud Text-to-Speech, with your Google Maps key), which goes
 * wherever the page's sound goes, like the alarm does. The reminder's words are sent to Google to be spoken.
 */
function CastVoice({ p, name, onSet }: { p: any; name: string; onSet: (on: boolean) => void }) {
  const [msg, setMsg] = useState('');
  const key = String(p.gmapsKey || process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY || '').trim();
  const test = async () => {
    if (!key) return setMsg('Add your Maps API key first (Settings › 🗂️ All).');
    setMsg('Playing…');
    const err = await testCloudVoice(withName('Gym, starts at 9:00 AM, in 2 minutes.', name), key);
    setMsg(err ? `Didn’t play: ${err}. In Google Cloud Console, turn on the “Cloud Text-to-Speech API” for this key’s project (and allow it in the key’s API restrictions).` : '✓ Played through the page: it reaches your cast screen too.');
  };
  return (
    <div style={{ margin: '4px 0 8px 26px' }}>
      <label style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <input type="checkbox" style={{ width: 'auto' }} checked={p.remCast === 'on'} disabled={p.remSpeak === 'off'} onChange={(e) => onSet(e.target.checked)} />
        📺 Also when casting or on Bluetooth (speak through the page)
        <button type="button" className="fclear" onClick={test}>▶ Test</button>
      </label>
      <p className="mu" style={{ margin: '4px 0 0', fontSize: 12 }}>The computer’s own voice plays only on the laptop when you cast a tab; the alarm sound already goes to the cast screen. This uses Google Cloud Text-to-Speech with your Maps API key (turn that API on in Google Cloud), so the reminder’s words are sent to Google to be spoken. If it can’t play, the computer’s voice is used.</p>
      {msg ? <p role="status" style={{ margin: '4px 0 0', fontSize: 13 }}>{msg}</p> : null}
    </div>
  );
}

/** 🗣️ The voice everything is read out in: one of this device's voices, its speed and pitch, with ▶ Hear it. */
function VoicePicker({ p, onSet, name }: { p: any; onSet: (ch: Record<string, any>) => void; name: string }) {
  const [voices, setVoices] = useState<VoiceOption[]>([]);
  useEffect(() => { let on = true; listVoices().then((v) => { if (on) setVoices(v); }); return () => { on = false; }; }, []);
  const rate = +p.ttsRate || 1, pitch = +p.ttsPitch || 1;
  const hear = () => { setVoicePrefs({ voice: p.ttsVoice, rate, pitch }); speak(withName('Gym, starts at 9:00 AM, in 2 minutes.', name)); };
  return (
    <div className="voice-pick" style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'flex-end', margin: '8px 0' }}>
      <label style={{ minWidth: 220, flex: '1 1 240px' }}>🗣️ Voice
        <select value={p.ttsVoice || ''} onChange={(e) => onSet({ ttsVoice: e.target.value })} aria-label="Voice">
          <option value="">Default (Indian English)</option>
          {voices.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
        </select>
      </label>
      <label style={{ flex: '0 1 150px' }}>⏩ Speed {rate.toFixed(1)}×
        <input type="range" min={0.5} max={2} step={0.1} value={rate} onChange={(e) => onSet({ ttsRate: +e.target.value })} aria-label="Speed" />
      </label>
      <label style={{ flex: '0 1 150px' }}>🎚️ Pitch {pitch.toFixed(1)}
        <input type="range" min={0.5} max={2} step={0.1} value={pitch} onChange={(e) => onSet({ ttsPitch: +e.target.value })} aria-label="Pitch" />
      </label>
      <button type="button" className="fclear" onClick={hear}>▶ Hear it</button>
      {!voices.length ? <span className="mu" style={{ fontSize: 12 }}>Loading this device’s voices…</span> : null}
    </div>
  );
}
