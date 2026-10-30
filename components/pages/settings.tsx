'use client';
import { ChangeEvent, FormEvent, useContext, useEffect, useRef, useState } from 'react';
import { catTxn, renameCat, SUB_SEP } from '@/lib/categories';
import { BIZ_CATS_KEY, bizIds, COUNTRY_CODES, CURRENCIES, DEFAULT_BIZ_CATS, Field, FONTS, LANGUAGES, REL_CATS_KEY, relPath, relSideOf, THEMES, WORK_CATS_KEY } from '@/lib/config';
import { backupDB, useStore } from '@/lib/store';
import { phoneEmail, supabase } from '@/lib/supabase';
import { daysUntilAnnual, today, DATE_FORMATS, fmtDate, WEEK_STARTS } from '@/lib/util';
import { Card, CopyBtn, Stat, Stats, Tabbed } from '../ui';
import { AttImg, Combo, Crud, PasswordInput, readFileField } from '../Crud';
import { InstallButton, useInstall } from '../InstallApp';
import { COUNTRIES, INDIAN_CITIES, INDIAN_STATES } from '@/lib/countries';
import { applyBackup, BAK_FREQS, BAK_KEY, bakSettings, buildBackup, downloadBackup, fmtSize, KEEP_DAYS, takeBackup } from '@/lib/backup';
import { WeatherLocation } from '../Weather';
import { NavCtx } from './home';
import { VaultSettings } from '../Vault';
import { previewSound, SOUNDS } from '../Reminders';
import { APP_LANGS } from '@/lib/i18n';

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

export function Profile() {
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
  const load = () => backupDB.list().then(setSaved).catch(() => setSaved([]));
  useEffect(() => { load(); }, [b.last]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (ch: Partial<typeof b>) => setKey(BAK_KEY, { ...b, ...ch });
  const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
  const now = async () => {
    setBusy('Backing up…');
    try { const at = await takeBackup(S, b, false); set({ last: at, err: '' }); onNote('Backup saved ✓'); }
    catch (e) { console.error(e); onNote(b.photos ? 'Backup failed. With photos included it may be too large: try without photos.' : 'Backup failed. Check your internet connection.'); }
    setBusy(''); load();
  };
  const download = async (id: string, at: string) => {
    setBusy('Downloading…');
    try { const x = await backupDB.get(id); if (x) downloadBackup(x.data, `life-manager-backup-${at.slice(0, 16).replace('T', '-').replace(':', '')}.json`); }
    catch { onNote('Could not download that backup.'); }
    setBusy('');
  };
  const restore = async (id: string) => {
    setAsk(null); setBusy('Restoring…');
    try { const x = await backupDB.get(id); await applyBackup(x?.data, replaceAll, S[BAK_KEY]); onNote(`Restored the backup from ${when(x.at)} ✓`); }
    catch { onNote('Could not restore that backup.'); }
    setBusy('');
  };
  const remove = async (id: string) => { try { await backupDB.remove(id); } catch {} load(); };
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
          <table>
            <thead><tr><th>Saved</th><th>Size</th><th>Contents</th><th /></tr></thead>
            <tbody>
              {saved.map((x) => (
                <tr key={x.id}>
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
            <p>Everything in the app goes back to how it was on <b>{when(ask.at)}</b>. Changes made since then will be lost, so you may want to <b>Back up now</b> first.</p>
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
    if (nw.length < 6) return setMsg({ t: 'The new password needs at least 6 characters.' });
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
          <label>New password<PasswordInput name="nw" autoComplete="new-password" required minLength={6} /></label>
          <label>New password again<PasswordInput name="again" autoComplete="new-password" required minLength={6} /></label>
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
  const { list, patch, add, setKey } = useStore();
  // a starting set of business categories the first time (edit them freely)
  useEffect(() => {
    if (!list(BIZ_CATS_KEY).length) DEFAULT_BIZ_CATS.forEach(([name, icon], i) => add(BIZ_CATS_KEY, { id: Date.now() + i, name, icon, subs: [], created: new Date().toISOString() }));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const nav = useContext(NavCtx);
  const bizs = list('biz');
  const closed = (b: any) => ['Closed', 'Sold'].includes(b.status);
  // a finance category and a main Work category with the same name are one category: name, emoji, sub-categories and deleting go to both
  const sameName = (a: any, b: any) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
  const finTwin = (name: any) => list(BIZ_CATS_KEY).find((c: any) => sameName(c.name, name));
  const workTwin = (name: any) => list(WORK_CATS_KEY).find((c: any) => !c.parent && sameName(c.name, name));
  type Txn = ReturnType<typeof catTxn>;
  // what's filed under a category moves with its new name (only work rows: a personal category can share the name)
  const moveFinUses = (t: Txn, from: string, to: string) => ([['exp', 'cat'], ['bud', 'cat'], ['ven', 'vcat']] as const).forEach(([k, n]) => {
    const isWork = (r: any) => r.share === 'Work' || r.share === 'Both' || bizIds(r).length > 0;
    const next = (r: any) => (r[n] && isWork(r) ? renameCat(r[n], from, to) : r[n]);
    if (t.list(k).some((r: any) => next(r) !== r[n])) t.setKey(k, t.list(k).map((r: any) => ({ ...r, [n]: next(r) })));
  });
  const moveWorkUses = (t: Txn, from: string, to: string) => {
    const moved = (v: any) => (v === from ? to : String(v || '').startsWith(from + SUB_SEP) ? to + String(v).slice(from.length) : v);
    ['todo', 'hab', 'sch', 'schi', 'tt'].forEach((k) => { if (t.list(k).some((r: any) => moved(r.wcat) !== r.wcat)) t.setKey(k, t.list(k).map((r: any) => (moved(r.wcat) !== r.wcat ? { ...r, wcat: moved(r.wcat) } : r))); });
  };
  // the other list's row takes only what was changed; a new name it already has elsewhere is left alone
  const twinChanges = (before: any, after: any, others: any[], twin: any) => ({
    ...(before.name !== after.name ? (others.some((c: any) => c !== twin && sameName(c.name, after.name)) ? {} : { name: after.name }) : {}),
    ...((before.icon || '') !== (after.icon || '') ? { icon: after.icon || '' } : {}),
  });
  const subsOf = (c: any): string[] => ([] as string[]).concat(c?.subs || []);
  const kidsOf = (rows: any[], w: any) => rows.filter((c: any) => String(c.parent || '') === String(w.id));
  const newKid = (w: any, name: string, i = 0) => ({ id: Date.now() + i, name, icon: '', parent: String(w.id), created: new Date().toISOString() });
  // linked pairs share their sub-categories, and a blank emoji takes the other's (on opening, and when a new one makes a pair)
  const alignTwins = (fin: any[], work: any[]) => {
    let nf = fin, nw = work, n = 0;
    fin.forEach((f: any) => {
      const w = nw.find((c: any) => !c.parent && sameName(c.name, f.name));
      if (!w) return;
      const kids = kidsOf(nw, w).map((c: any) => c.name);
      const subs = [...subsOf(f), ...kids.filter((x: string) => !subsOf(f).some((y) => sameName(x, y)))];
      const icon = f.icon || w.icon || '';
      if (subs.length !== subsOf(f).length || (f.icon || '') !== icon) nf = nf.map((c: any) => (c === f ? { ...c, subs, icon } : c));
      nw = nw.map((c: any) => (c === w && (c.icon || '') !== icon ? { ...c, icon } : c));
      const add = subs.filter((x) => !kids.some((y: string) => sameName(x, y)));
      if (add.length) nw = [...nw, ...add.map((x) => newKid(w, x, ++n))];
    });
    if (nf !== fin) setKey(BIZ_CATS_KEY, nf);
    if (nw !== work) setKey(WORK_CATS_KEY, nw);
  };
  useEffect(() => { alignTwins(list(BIZ_CATS_KEY), list(WORK_CATS_KEY)); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const onFinEdited = (before: any, after: any) => {
    const t = catTxn(list, setKey);
    if (before.name !== after.name) moveFinUses(t, before.name, after.name);
    const gone = subsOf(before).filter((x) => !subsOf(after).includes(x)), fresh = subsOf(after).filter((x) => !subsOf(before).includes(x));
    // one sub-category out and one in is a rename: what's filed under it follows
    const renamed = gone.length === 1 && fresh.length === 1;
    if (renamed) moveFinUses(t, after.name + SUB_SEP + gone[0], after.name + SUB_SEP + fresh[0]);
    let twin = workTwin(before.name);
    if (!twin) return;
    const ch: any = twinChanges(before, after, list(WORK_CATS_KEY), twin);
    if (Object.keys(ch).length) {
      t.setKey(WORK_CATS_KEY, t.list(WORK_CATS_KEY).map((c: any) => (c.id === twin.id ? { ...c, ...ch } : c)));
      if (ch.name) moveWorkUses(t, twin.name, ch.name);
    }
    // a new name the other list already has ends the link
    if (before.name !== after.name && !ch.name) return;
    twin = { ...twin, ...ch };
    let rows = t.list(WORK_CATS_KEY);
    const kid = (name: string) => kidsOf(rows, twin).find((c: any) => sameName(c.name, name));
    if (renamed) {
      const k = kid(gone[0]);
      if (k) {
        rows = rows.map((c: any) => (c.id === k.id ? { ...c, name: fresh[0] } : c));
        moveWorkUses(t, twin.name + SUB_SEP + k.name, twin.name + SUB_SEP + fresh[0]);
      } else rows = [...rows, newKid(twin, fresh[0])];
    } else {
      // a removed one's own sub-categories move up, as when it's deleted in the Work list
      gone.forEach((x) => { const k = kid(x); if (k) rows = rows.filter((c: any) => c.id !== k.id).map((c: any) => (String(c.parent || '') === String(k.id) ? { ...c, parent: String(twin.id) } : c)); });
      fresh.forEach((x, i) => { if (!kid(x)) rows = [...rows, newKid(twin, x, i)]; });
    }
    if (rows !== t.list(WORK_CATS_KEY)) t.setKey(WORK_CATS_KEY, rows);
  };
  // the linked finance category of the main Work category a sub-category sits under
  const finOfParent = (rows: any[], parent: any) => {
    const p = rows.find((c: any) => String(c.id) === String(parent || ''));
    return p && !p.parent ? finTwin(p.name) : null;
  };
  const onWorkEdited = (before: any, after: any) => {
    const t = catTxn(list, setKey);
    // renaming or moving one renames it on everything filed under it ("Kitchen" covers "Kitchen › Prep")
    const rows = list(WORK_CATS_KEY);
    const from = relPath(rows, before), to = relPath(rows.map((r: any) => (r.id === after.id ? after : r)), after);
    if (from && from !== to) moveWorkUses(t, from, to);
    const twin = !before.parent && !after.parent ? finTwin(before.name) : null;
    if (twin) {
      const ch: any = twinChanges(before, after, list(BIZ_CATS_KEY), twin);
      if (Object.keys(ch).length) t.setKey(BIZ_CATS_KEY, list(BIZ_CATS_KEY).map((c: any) => (c === twin ? { ...c, ...ch } : c)));
      if (ch.name) moveFinUses(t, twin.name, ch.name);
      return;
    }
    // a sub-category renamed or moved between main categories
    const was = finOfParent(rows, before.parent), now = finOfParent(rows, after.parent);
    if (!was && !now) return;
    if (was && was === now && before.name !== after.name) moveFinUses(t, was.name + SUB_SEP + before.name, was.name + SUB_SEP + after.name);
    t.setKey(BIZ_CATS_KEY, t.list(BIZ_CATS_KEY).map((c: any) => {
      if (was && now && c.id === was.id && was === now) return { ...c, subs: subsOf(c).map((x) => (sameName(x, before.name) ? after.name : x)) };
      if (was && c.id === was.id) return { ...c, subs: subsOf(c).filter((x) => !sameName(x, before.name)) };
      if (now && c.id === now.id && !subsOf(c).some((x) => sameName(x, after.name))) return { ...c, subs: [...subsOf(c), after.name] };
      return c;
    }));
  };
  // a new category with the other list's name joins it; a new sub-category goes to both
  const onFinAdded = (r: any) => alignTwins([...list(BIZ_CATS_KEY).filter((c: any) => c.id !== r.id), r], list(WORK_CATS_KEY));
  const onWorkAdded = (r: any) => alignTwins(list(BIZ_CATS_KEY), [...list(WORK_CATS_KEY).filter((c: any) => c.id !== r.id), r]);
  // deleted here, deleted there (rows filed under it keep their value); its Work sub-categories go with it, as finance ones do
  // several deleted together (bulk) build on each other's result
  const dels = catTxn(list, setKey);
  const onFinDeleted = (r: any) => {
    const w = dels.list(WORK_CATS_KEY).find((c: any) => !c.parent && sameName(c.name, r.name));
    if (!w) return;
    const rows = dels.list(WORK_CATS_KEY), gone = new Set<string>([String(w.id)]);
    for (let grew = true; grew;) { grew = false; rows.forEach((c: any) => { if (c.parent && gone.has(String(c.parent)) && !gone.has(String(c.id))) { gone.add(String(c.id)); grew = true; } }); }
    dels.setKey(WORK_CATS_KEY, rows.filter((c: any) => !gone.has(String(c.id))));
  };
  const onWorkDeleted = (r: any) => {
    const rows = list(WORK_CATS_KEY);
    const fins = dels.list(BIZ_CATS_KEY), p = rows.find((c: any) => String(c.id) === String(r.parent || ''));
    const f = fins.find((c: any) => sameName(c.name, r.parent ? (p && !p.parent ? p.name : '') : r.name));
    if (!f) return;
    dels.setKey(BIZ_CATS_KEY, r.parent
      ? fins.map((c: any) => (c === f ? { ...c, subs: subsOf(c).filter((x) => !sameName(x, r.name)) } : c))
      : fins.filter((c: any) => c !== f));
  };
  const linked = (show: boolean, other: string) => (show ? <span className="tag" title={`Its name, emoji and sub-categories stay the same in ${other}, and deleting it removes both`}>🔗 Linked</span> : null);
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
      <h4 style={{ margin: '18px 0 4px' }}>🏷️ Finance categories for business (Work)</h4>
      <p className="mu" style={{ marginTop: 0, fontSize: 13 }}>An expense Related to <b>Work</b>, and a budget marked for a business, choose their Category from these instead of your personal ones. One with the same name as a main Work category is 🔗 linked to it: its name, emoji and sub-categories stay the same in both, and deleting it removes both.</p>
      <Crud k={BIZ_CATS_KEY} empty="No business categories — add one." editable reorderable confirmDelete="category" onAdded={onFinAdded} onEdited={onFinEdited} onDeleted={onFinDeleted}
        extra={[{ l: 'Linked', ic: '🔗', cell: (c) => linked(!!workTwin(c.name), 'Work categories') }]} />
      <h4 style={{ margin: '18px 0 4px' }}>🧩 Work categories (Todo, Habits, Schedule, Time Tracker)</h4>
      <p className="mu" style={{ marginTop: 0, fontSize: 13 }}>A task, habit, schedule activity or time entry in the <b>Work</b> life area picks its <b>Work category</b> from these (↳＋ adds a sub-category, e.g. Kitchen › Prep).</p>
      <Crud k={WORK_CATS_KEY} empty="No work categories — add one." editable reorderable confirmDelete="work category" parentField="parent" childLabel="sub-category"
        onAdded={onWorkAdded}
        onEdited={onWorkEdited}
        onDeleted={onWorkDeleted}
        extra={[{ l: 'Linked', ic: '🔗', cell: (c) => linked(!c.parent && !!finTwin(c.name), 'Finance categories for business') }]} />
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

export function Settings() {
  const { S, setKey, replaceAll, logout } = useStore();
  const canInstall = useInstall().show;
  const [note, setNote] = useState('');
  const p = S.prof || {};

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

  const importData = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await applyBackup(JSON.parse(await file.text()), replaceAll, S[BAK_KEY]);
      setNote(`Data imported ✓ (${file.name})`);
    } catch {
      setNote('Import failed: not a valid backup file.');
    }
    e.target.value = '';
  };

  return (
    <Tabbed
      label="👤 Personal"
      more={[['🏢 Business', <BusinessSettings key="biz" />]]}
      main={
    <>
      {note ? <Card style={{ color: 'var(--ac)' }}>{note}</Card> : null}
      {canInstall ? (
        <Card title="📲 Install app">
          <p className="mu" style={{ marginTop: 0 }}>Install Life Manager on this device to open it from your Home Screen, Dock or Start menu in its own window, like any other app.</p>
          <InstallButton className="btn" />
        </Card>
      ) : null}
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
            <select name="mode" defaultValue={p.mode || 'light'}>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
              <option value="auto">Auto (system)</option>
            </select>
          </label>
          <label>
            🎨 Color theme
            <select name="accent" defaultValue={p.accent || 'black'}>
              {Object.entries(THEMES).map(([k, t]) => <option key={k} value={k}>{t[0]}</option>)}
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
      <Card title="🗺️ Google Maps">
        <form onSubmit={saveLook}>
          <label>
            🔑 Google Maps API key
            <PasswordInput name="gmapsKey" defaultValue={p.gmapsKey || ''} placeholder={process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY ? 'Using the app’s built-in key — type one to use your own' : 'AIza…'} autoComplete="off" spellCheck={false} />
          </label>
          <button className="btn">Save</button>
        </form>
        <p className="mu" style={{ marginBottom: 0, fontSize: 13 }}>
          With a key, address boxes (e.g. Vendors) suggest addresses from Google Places; without one they use OpenStreetMap.
          To get a key: in <a href="https://console.cloud.google.com/google/maps-apis" target="_blank" rel="noopener noreferrer">Google Cloud Console</a>,
          enable <b>Places API (New)</b>, create an API key, and restrict it to this site and to Places API. Google bills per search beyond its free
          monthly allowance. The key is stored only in this browser and included in Export data.
        </p>
      </Card>
      <Card title="🔔 Reminders">
        <label className="toggle">
          <input type="checkbox" role="switch" checked={p.reminders !== 'off'} onChange={(e) => setKey('prof', { ...p, reminders: e.target.checked ? 'on' : 'off' })} />
          <span className="sw" aria-hidden="true" />
          <span>
            <b>⏰ Schedule, habit &amp; task reminders</b>
            <br />
            <small className="mu">A pop-up and a pop sound that repeats until you dismiss it, a few minutes before an activity in Current or Ideal Schedule, a habit or a task due today starts (only items with a start time, on the days they’re due). Keep this app open in a tab to get them. The timer’s “For how long?” alarm rings even with this off.</small>
          </span>
        </label>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '8px 0', flexWrap: 'wrap' }}>
          ⏱️ Remind me
          <input type="number" min="0" max="120" style={{ width: 80 }} defaultValue={p.remLead ?? 2} key={p.remLead ?? 2}
            onBlur={(e) => { const v = Math.max(0, Math.min(120, Math.round(+e.target.value || 0))); if (v !== (p.remLead ?? 2)) { setKey('prof', { ...p, remLead: v }); setNote('Reminder time saved ✓'); } }} />
          minutes before it starts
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
        <p className="mu" style={{ marginBottom: 0 }}>Date and time formats apply throughout the app. The selected time zone is used for Journal auto-creation at 4:01 AM; other dates and times continue to use your device’s local time. Date boxes in forms follow your browser’s own format.</p>
      </Card>
      <Card title="🌦️ Weather">
        <WeatherLocation />
        <p className="mu" style={{ marginBottom: 0 }}>Used by the weather card on the Overview page. Forecasts come from Open-Meteo (free, no account); only this place is sent to it.</p>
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
      <Backups onNote={setNote} />
      <Card title="Data">
        <p className="mu" style={{ marginTop: 0 }}>
          Your data is saved to your account. Export a backup, or import one to replace what’s there. Backups from the earlier single-page
          version of this app can be imported too.
        </p>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <button className="btn" onClick={exportData}>⬇ Export data</button>
          <label style={{ flex: 'none', minWidth: 0 }}>📥 Import data (.json)<input type="file" accept=".json,application/json" onChange={importData} /></label>
        </div>
      </Card>
    </>
      }
    />
  );
}
