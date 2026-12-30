'use client';
import { contactLeadBoardView } from '../LeadBoard';
import { Fragment, ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { NotesTemplates, VendorDirectory } from './lists';
import { analyzeImport, applyImport, contactsToCSV, contactsToVCard, downloadText, ImportAction, ImportMatch } from '@/lib/contacts-io';
import { photoToAlbum, useStore } from '@/lib/store';
import { bizCatList, bizIds, C, type Field, inBiz, jobLabel, LANGUAGES, relCatOptions, tabBiz, delegIds } from '@/lib/config';
import { cm, daysUntilAnnual, fmtDate, fmtTime, ld, money, today, weekDays, weekPos, ym } from '@/lib/util';
import { Card, ChartModeToggle, CopyBtn, Empty, FullView, ListOrAnalytics, Pie, Popup, Stat, Stats, Tabbed, useChartMode, useScopedList } from '../ui';
import { GroupedCards, LinkText, AttImg, Avatar, Crud, Hint, isUrl, readFileField, setFieldValue, SearchPick, RichText, fieldVal, exportCell, fieldApplies } from '../Crud';
import { guessGender } from '@/lib/gender-guess';
import { syncBackLinks } from '@/lib/backlinks';
import { FOLLOW_EVERY, followDue } from '@/lib/today';
import { fmtDur, timeWith, TimeSpent, totalMins } from './timer';
import { activeHabits, cleanHtml, runTool, stampOnAt, TOOLBAR } from './planner';
import { notesFromTemplate } from '@/lib/notesTemplate';
import { useScope } from '@/lib/scope';
import { nameKey } from '@/lib/categories';

type TeamStatus = 'Active' | 'Applicant' | 'Left';
const inTeamStatus = (c: any, status?: TeamStatus) => !status || (c.teamStatus || 'Active') === status;

const titleCase = (s: string) => s.trim().toLowerCase().replace(/\b\w/g, (m) => m.toUpperCase());

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Twelve columns in calendar order (one hue); the busiest month is labelled, hover any month for its count. */
function MonthCols({ title, months, unit, currentMonth = new Date().getMonth() }: {
  title: string;
  months: number[];
  unit: [string, string];
  currentMonth?: number;
}) {
  const top = Math.max(...months, 1), total = months.reduce((a, b) => a + b, 0);
  const peak = months.indexOf(Math.max(...months));
  return (
    <Card title={title}>
      {total ? (
        <div className="cols" style={{ height: 150 }} role="img" aria-label={`${title}: ` + months.map((n, i) => `${MONTHS[i]} ${n}`).join(', ')}>
          {months.map((n, i) => {
            const tip = `${MONTHS[i]}: ${n} ${unit[n === 1 ? 0 : 1]}`;
            return (
              <div className={'col' + (i === currentMonth ? ' cur' : '')} key={i} title={tip} tabIndex={0} aria-label={tip}>
                <span className="cv">{i === peak && n ? n : ''}</span>
                <span className="cbar"><i style={{ height: `${(n / top) * 100}%`, opacity: n ? undefined : 0 }} /></span>
                <span className="cl">{MONTHS[i]}</span>
              </div>
            );
          })}
        </div>
      ) : (
        <Empty>No dates added yet.</Empty>
      )}
    </Card>
  );
}

/**
 * A contact's money ledger: Money In received from them (+) and expenses paid to / for them (−), oldest first with a
 * running balance, plus totals. Linked from Finance › Expenses "Paid to / for" and Money In "Received from".
 */
/** Open tasks and habits delegated to a contact, or (`vendor`) to a vendor (Todo / Habits › Delegated to). */
function Delegated({ contact, vendor }: { contact: any; vendor?: boolean }) {
  const { list } = useStore();
  const mine = (r: any) => delegIds(r.deleg).includes(vendor ? `ven:${contact.id}` : String(contact.id));
  const tasks = list('todo').filter(mine), habits = activeHabits(list('hab')).filter(mine);
  const open = tasks.filter((x: any) => x.status !== 'Completed');
  return (
    <>
      <h3 style={{ margin: '18px 0 8px' }}>🤝 Delegated to {contact.name}</h3>
      {tasks.length || habits.length ? (
        <div className="deleg">
          {tasks.length ? <p className="mu" style={{ margin: '0 0 4px', fontSize: 13 }}>✅ Tasks · {open.length} open of {tasks.length}</p> : null}
          {tasks.slice().sort((a: any, b: any) => Number(a.status === 'Completed') - Number(b.status === 'Completed') || String(a.due || '9').localeCompare(String(b.due || '9'))).map((x: any) => (
            <div key={'t' + x.id} className={'row' + (x.status === 'Completed' ? ' done' : '')}>
              <span>{x.text}</span>
              <span className="mu" style={{ whiteSpace: 'nowrap' }}>{x.due ? `⏳ ${fmtDate(x.due)} · ` : ''}{x.status || 'Not started'}</span>
            </div>
          ))}
          {habits.length ? <p className="mu" style={{ margin: '10px 0 4px', fontSize: 13 }}>🔁 Habits</p> : null}
          {habits.map((h: any) => {
            const done = Object.keys(h.log || {}).filter((d) => (h.log || {})[d] === 1 || (h.log || {})[d] === true);
            return (
              <div key={'h' + h.id} className="row">
                <span>{h.icon ? h.icon + ' ' : ''}{h.name}</span>
                <span className="mu" style={{ whiteSpace: 'nowrap' }}>{(Array.isArray(h.rec) ? h.rec.join(', ') : (h.rec || 'Daily'))} · {done.includes(today()) ? '✓ done today' : 'not done today'}</span>
              </div>
            );
          })}
        </div>
      ) : (
        <Empty>Nothing delegated to {contact.name}. In Todo or Habits, pick them under “Delegated to”.</Empty>
      )}
    </>
  );
}

/**
 * Money in and out with a contact, or (`vendor`) every expense whose Merchant is this vendor, with a running balance.
 * `contact` is the contact, or a vendor as { id, name, photo }.
 */
/** A contact's designations (several can be picked; older rows saved one as text). */
export const desigsOf = (c: any): string[] => [...new Set(([] as any[]).concat(c?.desig || []).map((v) => String(v || '').trim()).filter(Boolean))];
/** What a contact's pay means for its budget item. */
const budgetRoleName = (c: any) => desigsOf(c)[0] || '';
const payPatch = (c: any, b: any) => { const cost = +c.budCost || 0; return { name: budgetRoleName(c) || c.name, rec: c.budRec || b.rec || 'Monthly', biz: bizIds(c).filter((x) => !x.startsWith('wk:')), edited: new Date().toISOString(), ...(cost ? { ideal: cost, lim: cost * (+b.qty || 1) } : {}) }; };
/** A work budget item already there under this contact's name or designation, not yet linked: reused rather than entered twice. */
export const findPayBudget = (buds: any[], c: any) => {
  const name = budgetRoleName(c) || c.name;
  return buds.find((b: any) => !b.conId && !b.arch && b.share !== 'Personal' && String(b.name || '').trim().toLowerCase() === String(name || '').trim().toLowerCase());
};
/** The budget item a contact's "Add in budget?" creates: what the business pays them. */
export const budgetFromContact = (c: any, id: number, cats: any[]) => ({
  id, share: 'Work', qty: '1', kind: 'Service', nw: 'Need', ctype: 'Fixed cost', cdir: 'Indirect cost', ...(!budgetRoleName(c) ? { conId: c.id } : {}), madeByCon: true, created: new Date().toISOString(),
  cat: cats.find((x: any) => /salar|wage/i.test(x.name))?.name || '', ...payPatch(c, {}),
});

/** A vendor's (or organization's) people: contacts whose 🏢 Organization is it, with their designation and how to reach them. */
export const vendorContacts = (cons: any[], venId: any) => cons.filter((c: any) => !c.arch && ([] as any[]).concat(c.org || []).some((k) => String(k).split('@')[0] === `ven:${venId}`))
  .sort((a: any, b: any) => String(a.name || '').localeCompare(String(b.name || '')));
function VendorContacts({ venId, name }: { venId: any; name: string }) {
  const { list } = useStore();
  const people = vendorContacts(list('con'), venId);
  const phoneOf = (c: any) => { const p = String(c.phone || '').trim(); return p ? (p.startsWith('+') ? p : [c.cc, p].filter(Boolean).join(' ')) : ''; };
  return (
    <>
      <h3 style={{ margin: '18px 0 8px' }}>👥 Contacts related to it ({people.length})</h3>
      {people.length ? (
        <div className="tw">
          <table>
            <thead><tr><th>Name</th><th>Designation</th><th>Phone</th><th>Email</th></tr></thead>
            <tbody>
              {people.map((c: any) => (
                <tr key={c.id}>
                  <td><span className="withpic">{c.photo ? <AttImg att={c.photo} alt="" className="logo" /> : <Avatar r={c} className="logo-ic" />}{c.name || 'Unnamed'}</span></td>
                  <td>{([] as any[]).concat(c.desig || []).filter(Boolean).join(', ') || '—'}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>{phoneOf(c) ? <a className="lk" href={`tel:${phoneOf(c).replace(/[^\d+]/g, '')}`}>{phoneOf(c)}</a> : '—'}</td>
                  <td>{c.email ? <a className="lk" href={`mailto:${c.email}`}>{c.email}</a> : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <Empty>No contacts linked to {name} yet. In Relationships, pick it as a contact’s 🏢 Organization.</Empty>}
    </>
  );
}

/** 📍 Each kind of place, for an organization's places tables. */
const PLACE_KINDS: Record<string, [string, string]> = {
  plc: ['📍', 'Place'], sect: ['🏘️', 'Sector / locality'], road: ['🛣️', 'Road'], bldg: ['🏢', 'Office building'], soc: ['🏡', 'Residential'],
  hotel: ['🏨', 'Hotel'], banq: ['🎉', 'Banquet hall / resort'], pg: ['🛏️', 'Co-living / PG'], school: ['🏫', 'School'], mall: ['🛍️', 'Mall'], metro: ['🚇', 'Metro station'],
  chowk: ['🚦', 'Chowk'], cowork: ['💻', 'Co-working space'], room: ['🛏️', 'Room'],
};

/**
 * 📍 An organization's places, a table for each way it's linked: the co-working spaces it runs (Brand / operator), what it
 * built or developed, the office buildings it sits in (its own, or as one of the companies there), the malls it has a shop
 * in, and any other place that names it. Each table: name, (kind,) locality, city, status, contact and website.
 */
function VendorPlaces({ id }: { id: any }) {
  const { list } = useStore();
  const is = (v: any) => ([] as any[]).concat(v ?? []).map(String).includes(String(id));
  const me = list('ven').find((v: any) => String(v.id) === String(id));
  const known = new Set(['cowork.brand', '*.dev', 'bldg.orgs', 'mall.shops']);
  const rowsOf = (k: string, test: (r: any) => boolean) => list(k).filter(test).map((r: any) => ({ k, r }));
  type G = [string, { k: string; r: any }[]];
  const groups: G[] = ([
    ['💻 Co-working spaces it runs', rowsOf('cowork', (r) => is(r.brand))],
    ['🏗️ Built / developed', Object.keys(PLACE_KINDS).flatMap((k) => (C[k]?.f.some((f) => f.n === 'dev') ? rowsOf(k, (r) => is(r.dev)) : []))],
    ['🏢 Office in', rowsOf('bldg', (r) => is(r.orgs) || (!!me?.bldg && String(r.id) === String(me.bldg)))],
    ['🛍️ Malls it has a shop in', rowsOf('mall', (r) => is(r.shops))],
    // any other link to Organization in a place's form
    ...Object.keys(PLACE_KINDS).flatMap((k) => (C[k]?.f || []).filter((f) => f.ref === 'ven' && !known.has(`${k}.${f.n}`) && !(f.n === 'dev' && known.has('*.dev')))
      .map((f) => [`${PLACE_KINDS[k][0]} ${PLACE_KINDS[k][1]}s · ${f.l}`, rowsOf(k, (r) => is(r[f.n]))] as G)),
  ] as G[]).filter(([, xs]) => xs.length);
  if (!groups.length) return null;
  const sectName = (sid: any) => (sid ? list('sect').find((x: any) => String(x.id) === String(sid))?.name || '' : '');
  const statusOf = (r: any) => r.opStat || r.pstat || r.status || r.vstatus || '';
  const dash = <span className="mu">—</span>;
  return (
    <div className="ven-places">
      <h4 style={{ margin: '10px 0 4px' }}>📍 Places</h4>
      {groups.map(([l, xs]) => {
        const mixed = new Set(xs.map((x) => x.k)).size > 1;
        return (
          <div key={l} className="ven-places-grp">
            <h5 style={{ margin: '10px 0 4px' }}>{l} <span className="mu">({xs.length})</span></h5>
            <div className="tw"><table>
              <thead><tr><th>Name</th>{mixed ? <th>Type</th> : null}<th>Locality</th><th>City</th><th>Status</th><th>Contact</th><th>Website</th></tr></thead>
              <tbody>{xs.map(({ k, r }) => (
                <tr key={`${k}-${r.id}`}>
                  <td className="tname"><span className="withpic">{r.photo ? <AttImg att={r.photo} alt="" className="logo" /> : <span aria-hidden="true">{PLACE_KINDS[k]?.[0]}</span>}<b>{r.name || r.title || 'Untitled'}</b></span></td>
                  {mixed ? <td>{PLACE_KINDS[k]?.[0]} {PLACE_KINDS[k]?.[1]}</td> : null}
                  <td>{sectName(r.sect) || dash}</td>
                  <td>{r.city || dash}</td>
                  <td>{statusOf(r) || dash}</td>
                  <td>{r.phone ? <span>{r.phone}{r.phoneWho ? <span className="mu"> · {r.phoneWho}</span> : null}</span> : dash}</td>
                  <td>{r.web ? <LinkText text={String(r.web)} /> : dash}</td>
                </tr>
              ))}</tbody>
            </table></div>
          </div>
        );
      })}
    </div>
  );
}

/** 💬 A contact's, organization's or place's comments: dated notes about them, newest first; ✏️ edit or ✕ delete each. */
export function Comments({ k, id, name }: { k: string; id: any; name: string }) {
  const { list, patch } = useStore();
  const row = list(k).find((r: any) => String(r.id) === String(id));
  const [text, setText] = useState('');
  const [editing, setEditing] = useState<string | null>(null), [draft, setDraft] = useState('');
  if (!row) return null;
  const all: { id: string; at: string; text: string; edited?: string }[] = Array.isArray(row.comments) ? row.comments : [];
  const save = (next: typeof all) => patch(k, row.id, { comments: next, edited: new Date().toISOString() });
  const add = () => { const t = text.trim(); if (!t) return; save([{ id: `c${Date.now()}`, at: new Date().toISOString(), text: t }, ...all]); setText(''); };
  const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
  return (
    <div className="con-comments">
      <h3 style={{ margin: '18px 0 8px' }}>💬 Comments <span className="mu">({all.length})</span></h3>
      <form className="con-comment-add" onSubmit={(e) => { e.preventDefault(); add(); }}>
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={2} placeholder={`A note about ${name || 'them'}…`} aria-label="New comment"
          onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); add(); } }} />
        <button className="btn" disabled={!text.trim()}>Add</button>
      </form>
      {!all.length ? <p className="mu" style={{ fontSize: 13 }}>No comments yet.</p> : null}
      {all.map((c) => (
        <div key={c.id} className="con-comment">
          <div className="con-comment-h"><small className="mu">{when(c.at)}{c.edited ? ' · edited' : ''}</small>
            <span>{editing === c.id ? null : <button type="button" className="x" aria-label="Edit comment" onClick={() => { setEditing(c.id); setDraft(c.text); }}>✏️</button>}
              <button type="button" className="x" aria-label="Delete comment" onClick={() => { if (confirm('Delete this comment?')) save(all.filter((x) => x.id !== c.id)); }}>✕</button></span></div>
          {editing === c.id ? (
            <form className="con-comment-add" onSubmit={(e) => { e.preventDefault(); const t = draft.trim(); if (t) save(all.map((x) => (x.id === c.id ? { ...x, text: t, edited: new Date().toISOString() } : x))); setEditing(null); }}>
              <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={2} autoFocus aria-label="Edit comment" />
              <button className="btn">Save</button><button type="button" className="fclear" onClick={() => setEditing(null)}>Cancel</button>
            </form>
          ) : <p style={{ whiteSpace: 'pre-wrap', margin: '2px 0 0', overflowWrap: 'anywhere' }}><LinkText text={c.text} /></p>}
        </div>
      ))}
    </div>
  );
}

export function Ledger({ contact, onClose, vendor, noComments }: { contact: any; onClose: () => void; vendor?: boolean; noComments?: boolean }) {
  const { list } = useStore();
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  const same = (v: any) => String(v || '').trim().toLowerCase() === String(contact.name || '').trim().toLowerCase();
  const mine = (r: any) => (vendor ? same(r.merch) || same(r.brand) : String(r.con) === String(contact.id));
  const rows = [
    ...list('inc').filter((r: any) => (vendor ? String(r.con) === `ven:${contact.id}` : mine(r))).map((r: any) => ({ id: 'i' + r.id, date: r.date, what: r.type || 'Money in', pay: r.pay, amt: +r.amt || 0 })),
    ...list('exp').filter(mine).map((r: any) => ({ id: 'e' + r.id, date: r.date, what: r.desc || r.cat || 'Expense', pay: r.pay, amt: -(+r.amt || 0) })),
  ].sort((a, b) => String(a.date).localeCompare(String(b.date)) || a.id.localeCompare(b.id));
  let bal = 0;
  const withBal = rows.map((r) => ({ ...r, bal: (bal += r.amt) }));
  const got = rows.filter((r) => r.amt > 0).reduce((a, r) => a + r.amt, 0);
  const gave = -rows.filter((r) => r.amt < 0).reduce((a, r) => a + r.amt, 0);
  const linkedDebts = vendor ? [] : list('debt').filter((r: any) => String(r.con) === String(contact.id));
  const owedToContact = linkedDebts.filter((r: any) => r.direction === 'Lent').reduce((a: number, r: any) => a + (+r.bal || 0), 0);
  const owedByContact = linkedDebts.filter((r: any) => !r.direction || r.direction === 'Owed').reduce((a: number, r: any) => a + (+r.bal || 0), 0);
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal wide" role="dialog" aria-modal="true" aria-labelledby="ledger-title" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <h3 id="ledger-title" className="withpic" style={{ margin: 0 }}>{contact.photo ? <AttImg att={contact.photo} alt="" className="logo" /> : '📒'} {contact.name} · {vendor ? 'Ledger' : 'Ledger & time'}</h3>
          <button type="button" className="x" aria-label="Close" onClick={onClose}>✕</button>
        </div>
        {vendor ? (
          <Stats>
            <Stat l="💸 Paid to them" v={money(gave)} c="var(--rd)" />
            <Stat l="🗓️ This month" v={money(-rows.filter((r) => ym(r.date) === cm()).reduce((a, r) => a + r.amt, 0))} />
            <Stat l="🧾 Purchases" v={rows.length} s={rows.length ? `Avg ${money(gave / rows.length)}` : ''} />
          </Stats>
        ) : (
          <Stats>
            <Stat l="💰 Received from them" v={money(got)} c="var(--ac)" />
            <Stat l="💸 Paid to / for them" v={money(gave)} c="var(--rd)" />
            <Stat l={got - gave >= 0 ? '⬆️ Net received' : '⬇️ Net paid'} v={money(Math.abs(got - gave))} />
          </Stats>
        )}
        {vendor ? <VendorPlaces id={contact.id} /> : null}
        {rows.length ? (
          <div className="tw">
            <table>
              <thead><tr><th>Date</th><th>What</th><th>Payment</th><th style={{ textAlign: 'right' }}>Amount</th><th style={{ textAlign: 'right' }}>{vendor ? 'Total so far' : 'Balance'}</th></tr></thead>
              <tbody>
                {withBal.map((r) => (
                  <tr key={r.id}>
                    <td style={{ whiteSpace: 'nowrap' }}>{fmtDate(r.date)}</td>
                    <td>{r.amt > 0 ? '💰' : '💸'} {r.what}</td>
                    <td className="mu">{r.pay || '—'}</td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap', color: r.amt > 0 ? 'var(--ac)' : 'var(--rd)', fontWeight: 600 }}>{r.amt > 0 ? '+' : '−'}{money(Math.abs(r.amt))}</td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{r.bal < 0 && !vendor ? '−' : ''}{money(Math.abs(r.bal))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty>{vendor ? `No expenses with “${contact.name}” as the Merchant yet.` : `Nothing linked to ${contact.name} yet. In Finance, pick them as “Paid to / for” on an expense or “Received from” in Money In.`}</Empty>
        )}
        {vendor ? <VendorContacts venId={contact.id} name={contact.name} /> : null}
        {linkedDebts.length ? (
          <>
            <h3 style={{ margin: '18px 0 8px' }}>💳 Linked debts</h3>
            <Stats>
              <Stat l="🤝 Lent to them" v={money(owedToContact)} />
              <Stat l="💸 Owed to them" v={money(owedByContact)} c={owedByContact ? 'var(--rd)' : undefined} />
            </Stats>
            <div className="tw">
              <table>
                <thead><tr><th>Direction</th><th>Debt</th><th style={{ textAlign: 'right' }}>Balance</th><th>Payment type</th><th style={{ textAlign: 'right' }}>Payment amount</th></tr></thead>
                <tbody>
                  {linkedDebts.map((r: any) => (
                    <tr key={r.id}>
                      <td>{r.direction === 'Lent' ? '🤝 Lent' : '💸 Owed'}</td>
                      <td>{r.name}</td>
                      <td style={{ textAlign: 'right' }}>{money(r.bal)}</td>
                      <td>{r.payType || 'Monthly'}</td>
                      <td style={{ textAlign: 'right' }}>{money(r.pay)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : null}
        <Delegated contact={contact} vendor={vendor} />
        {vendor ? null : (
          <>
            <h3 style={{ margin: '18px 0 8px' }}>⏱️ Time together</h3>
            <TimeSpent rows={timeWith(list, contact.name)} empty={`No time logged with ${contact.name} yet. In the Time Tracker, add them under “With” on an entry.`} />
          </>
        )}
        {noComments ? null : <Comments k={vendor ? 'ven' : 'con'} id={contact.id} name={contact.name} />}
      </div>
    </div>
  );
}

const PERSON_TEMPLATES = { con: 'contactNoteTemplates', nm: 'figureNoteTemplates' } as const;
const DEFAULT_PERSON_NOTES = '<h3>Name</h3><p><br></p><h3>Notes</h3><p><br></p>';

function PersonNoteTemplates({ collection }: { collection: keyof typeof PERSON_TEMPLATES }) {
  return <NotesTemplates collection={collection} templateCollection={PERSON_TEMPLATES[collection]} templateField="notesTemplate"
    title={collection === 'con' ? '📄 Contact notes templates' : '📄 Figure notes templates'}
    description="Create reusable sections for your notes. If the template includes a Name heading, the person’s name fills in automatically."
    builtIn={DEFAULT_PERSON_NOTES} />;
}

function PersonNotes({ collection, person, startEditing = false }: {
  collection: keyof typeof PERSON_TEMPLATES;
  person: { id: number; name?: string; notesHtml?: string; notesTemplate?: string };
  startEditing?: boolean;
}) {
  const { list, patch, readOnly } = useStore();
  const current = list(collection).find((row) => String(row.id) === String(person.id)) || person;
  const templates = list(PERSON_TEMPLATES[collection]);
  const defaultTemplate = templates.find((template) => template.def) || templates[0];
  const assigned = current.notesTemplate === 'built-in' ? undefined
    : templates.find((template) => String(template.id) === String(current.notesTemplate)) || defaultTemplate;
  const [editing, setEditing] = useState(startEditing && !readOnly);
  const [picked, setPicked] = useState(() => String(assigned?.id ?? ''));
  const [applied, setApplied] = useState(picked);
  const editor = useRef<HTMLDivElement>(null);
  const fromTemplate = (id: string) => {
    const template = templates.find((item) => String(item.id) === id);
    return cleanHtml(notesFromTemplate({ name: String(current.name || '') }, template?.html || DEFAULT_PERSON_NOTES));
  };
  const saved = cleanHtml(current.notesHtml || '');
  return (
    <section className="person-notes">
      <h3>📄 Notes sheet</h3>
      {editing && !readOnly ? <>
        <div className="tb">
          {TOOLBAR.map(([command, label, title, arg]) => <button key={title} type="button" className="tbb"
            aria-label={title} data-tip={title} onMouseDown={(event) => { event.preventDefault(); runTool(command, arg); }}>{label}</button>)}
        </div>
        <div className="ed rt" role="textbox" aria-label="Notes sheet" aria-multiline="true" contentEditable suppressContentEditableWarning
          ref={(element) => {
            editor.current = element;
            if (element && !element.dataset.init) {
              element.dataset.init = '1';
              element.innerHTML = current.notesHtml === undefined ? fromTemplate(applied) : saved;
            }
          }}
          onKeyDown={(event) => { if (editor.current) stampOnAt(event, editor.current); }} />
        <div className="modal-act">
          <select aria-label="Notes template" value={picked} onChange={(event) => setPicked(event.target.value)} style={{ width: 'auto' }}>
            <option value="">Built-in template</option>
            {templates.map((template) => <option key={template.id} value={String(template.id)}>{template.def ? '⭐ ' : ''}{template.name}</option>)}
          </select>
          <button type="button" className="fclear" onClick={() => {
            if (!editor.current) return;
            editor.current.innerHTML = fromTemplate(picked);
            setApplied(picked);
          }}>Apply template</button>
          <button type="button" className="fclear" onClick={() => setEditing(false)}>Cancel</button>
          <button type="button" className="btn" onClick={() => {
            if (!editor.current) return;
            patch(collection, current.id, { notesHtml: cleanHtml(editor.current.innerHTML), notesTemplate: applied || 'built-in', edited: new Date().toISOString() });
            setEditing(false);
          }}>Save notes</button>
        </div>
      </> : <>
        {saved ? <div className="rt" dangerouslySetInnerHTML={{ __html: saved }} /> : null}
        {!readOnly ? <button type="button" className="fclear" onClick={() => {
          const template = String(assigned?.id ?? '');
          setPicked(template);
          setApplied(template);
          setEditing(true);
        }}>{saved ? '✏️ Edit notes sheet' : '＋ Add notes sheet'}</button> : null}
      </>}
    </section>
  );
}

/** 👤 A contact's own page (click a contact): photo, every filled-in detail, notes, 📒 ledger & time, and 💬 comments. */
export function ContactPage({ contact, onClose, onEdit }: { contact: any; onClose: () => void; onEdit?: () => void }) {
  const { list } = useStore();
  const [ledger, setLedger] = useState(false);
  const c = list('con').find((x: any) => String(x.id) === String(contact.id)) || contact;
  const shown = (f: Field): ReactNode => {
    if (f.t === 'checkbox') return fieldVal(f, c) ? (f.yn ? f.yn[0] : 'Yes') : null;
    const v = exportCell(f, c, list);
    if (v === '' || v === null || v === undefined) return null;
    if (f.t === 'date') return fmtDate(String(v));
    if (f.t === 'number' && f.m) return money(+v);
    const t = String(v);
    return isUrl(t) ? <LinkText text={t} /> : t;
  };
  const facts = C.con.f
    .filter((f) => f !== C.con.f[0] && f.n !== 'notes' && !['file', 'password'].includes(f.t || '') && !f.hide && !f.mask && fieldApplies(f, c))
    .map((f) => [f, shown(f)] as const)
    .filter(([, v]) => v !== null);
  const name = String(c.name || 'Contact');
  return (
    <FullView title={<span className="withpic">{c.photo ? <AttImg att={c.photo} alt="" className="logo" /> : null}{name}</span>} onClose={onClose} onEdit={onEdit}>
      <div className="sect-page con-page">
        {c.photo ? <AttImg att={c.photo} alt={name} className="sect-cover" /> : null}
        <SocialLinks r={c} />
        {facts.length ? <dl className="kv">{facts.map(([f, v]) => <div key={f.n}><dt>{f.ic} {f.l}</dt><dd>{v}</dd></div>)}</dl> : <p className="mu">No details yet: ✏️ Edit to add some.</p>}
        {c.notes ? <section><h3>🗒️ Notes</h3><RichText text={String(c.notes)} /></section> : null}
        <PersonNotes key={c.id} collection="con" person={c} />
        <div><button type="button" className="fclear" onClick={() => setLedger(true)}>📒 Ledger & time together</button></div>
        <Comments k="con" id={c.id} name={name} />
      </div>
      {ledger ? <Ledger contact={c} onClose={() => setLedger(false)} noComments /> : null}
    </FullView>
  );
}

/** A contacts list's click-to-open page: spread `props` on its Crud and render `page`. ✏️ Edit on the page opens the usual form. */
export function useContactPage() {
  const [open, setOpen] = useState<any>(null);
  const api = useRef<{ edit: (r: any) => void } | null>(null);
  return {
    props: { onOpen: (c: any) => setOpen(c), openInTable: 'Open contact page', controller: (a: { edit: (r: any) => void }) => { api.current = a; } },
    page: open ? <ContactPage contact={open} onClose={() => setOpen(null)} onEdit={() => { const c = open; setOpen(null); api.current?.edit(c); }} /> : null,
  };
}

/** People you know of but haven't met — authors, directors, artists… — with what of theirs is in your lists. */
/** 🌐 A contact's social media, one small button each (only those filled in), opening the profile in a new tab. */
const SOCIALS: [string, string, string, string][] = [['li', 'LinkedIn', 'in', '#0a66c2'], ['ig', 'Instagram', 'IG', '#d62976'], ['x', 'X', '𝕏', '#111'], ['fb', 'Facebook', 'f', '#1877f2'], ['yt', 'YouTube', '▶', '#ff0000']];
export function SocialLinks({ r, k = 'con' }: { r: any; k?: string }) {
  const got = SOCIALS.map(([n, l, ic, bg]) => ({ f: C[k]?.f.find((x) => x.n === n), n, l, ic, bg })).filter((x) => x.f?.link && String(r?.[x.n] || '').trim());
  if (!got.length) return null;
  return (
    <span className="socials" onClick={(e) => e.stopPropagation()}>
      {got.map((x) => (
        <a key={x.n} className="social" style={{ background: x.bg }} href={x.f!.link!.tpl.replace('{v}', encodeURIComponent(String(r[x.n]).trim().replace(/^@+/, '')))} target="_blank" rel="noopener noreferrer" title={`${x.l}: @${String(r[x.n]).trim().replace(/^@+/, '')}`} aria-label={`${r.name || 'Contact'} on ${x.l}`}>{x.ic}</a>
      ))}
    </span>
  );
}

/** The 🌐 Social column, right after the name: its own column in the table, its own line on a card. */
const SOCIAL_COL = (k: string) => ({ l: 'Social', ic: '🌐', after: 'name', cell: (r: any) => <SocialLinks r={r} k={k} /> });

/**
 * 🗂️ All Contacts: your own contacts and the figures you haven't met (authors, musicians…) in one list, A–Z. Each opens
 * where it lives (My Contacts or Figures), to see or edit it.
 */
export function AllContacts() {
  const list = useScopedList();
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<'' | 'con' | 'nm'>('');
  const rel = (r: any) => [].concat(r.rel || r.prel || []).filter(Boolean).join(', ');
  const all = [
    ...list('con').filter((r: any) => !r.arch).map((r: any) => ({ k: 'con' as const, r, go: 'rel/contacts', tag: '👤 My contact', about: [rel(r), [r.cc, r.phone].filter(Boolean).join(' ')].filter(Boolean).join(' · ') })),
    ...list('nm').map((r: any) => ({ k: 'nm' as const, r, go: 'rel/notmet', tag: '⭐ Figure', about: [].concat(r.roles || []).join(', ') })),
  ].filter((x) => String(x.r.name || '').trim());
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = all
    .filter((x) => (!kind || x.k === kind) && words.every((w) => `${x.r.name} ${x.r.nick || ''} ${x.about}`.toLowerCase().includes(w)))
    .sort((a, b) => String(a.r.name).localeCompare(String(b.r.name)));
  const n = (k: 'con' | 'nm') => all.filter((x) => x.k === k).length;
  return (
    <>
      <div className="lbar" style={{ flexWrap: 'wrap', gap: 8 }}>
        <input type="search" placeholder="Search everyone…" aria-label="Search all contacts" value={q} onChange={(e) => setQ(e.target.value)} style={{ flex: '1 1 200px', maxWidth: 360 }} />
        <div className="sub" role="group" aria-label="Show" style={{ margin: 0 }}>
          {([['', `All (${all.length})`], ['con', `👤 My contacts (${n('con')})`], ['nm', `⭐ Figures (${n('nm')})`]] as const).map(([k, l]) => (
            <button key={k} type="button" className={kind === k ? 'on' : ''} aria-pressed={kind === k} onClick={() => setKind(k)}>{l}</button>
          ))}
        </div>
      </div>
      {shown.length ? (
        <div className="card lines allc">
          {shown.map((x) => (
            // opens it on its own tab (the same as an @link in a journal entry)
            <div key={x.k + x.r.id} className="line allc-row" role="link" tabIndex={0} data-m={`${x.k}:${x.r.id}`} data-go={x.go} data-n={x.r.name}
              onKeyDown={(e) => { if (e.key === 'Enter') (e.currentTarget as HTMLElement).click(); }}>
              {x.r.photo ? <AttImg att={x.r.photo} alt="" className="logo" /> : <Avatar r={x.r} className="logo-ic" />}
              <span className="line-t">{x.r.name}</span>
              <span className={'tag ' + (x.k === 'nm' ? 'allc-fig' : 'allc-mine')}>{x.tag}</span>
              {x.about ? <span className="mu allc-about">{x.about}</span> : null}
              <SocialLinks r={x.r} k={x.k} />
            </div>
          ))}
        </div>
      ) : (
        <Empty>{all.length ? 'No one matches.' : 'Add people in My Contacts, and authors, musicians and others in Figures.'}</Empty>
      )}
    </>
  );
}

export function NotMet() {
  const { list, setKey, patch, readOnly } = useStore();
  const [notesPerson, setNotesPerson] = useState<any>(null);
  const people = list('nm');
  const same = (a: any, b: any) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
  const WORKS: [string, string, string][] = [['bk', 'author', '📖'], ['mv', 'dir', '🎬'], ['dcm', 'dir', '📽️'], ['wser', 'creator', '📺'], ['mus', 'artist', '🎵'], ['crs', 'inst', '🎓'], ['video', 'creator', '▶️'], ['pod', 'host', '🎙️'], ['blog', 'author', '📰']];
  // every credit that links a list item to a person (lyricists too); "Known for" titles only fill the main credit above
  const CREDITS: [string, string, string][] = [...WORKS, ['mus', 'lyr', '✍️']];
  /**
   * "Known for": every book / movie / documentary / song credited to this person by name, plus titles picked on the
   * person that aren't in your lists (shown without an icon).
   */
  const works = (p: any) => {
    const linked = CREDITS.flatMap(([k, f, i]) => list(k).filter((r: any) => same(r[f], p.name)).map((r: any) => ({ id: k + r.id, i, t: r.title })));
    const extra = ([].concat(p.known || []) as string[]).filter((t) => !linked.some((w) => same(w.t, t))).map((t) => ({ id: 'k' + t, i: '🏆', t }));
    return [...linked, ...extra];
  };
  // picking a title in "Known for" credits this person on it, where nobody is credited yet
  const credit = (p: any) => {
    ([].concat(p.known || []) as string[]).forEach((t) =>
      WORKS.forEach(([k, f]) => list(k).filter((r: any) => same(r.title, t) && !String(r[f] || '').trim()).forEach((r: any) => patch(k, r.id, { [f]: p.name })))
    );
  };
  // names already in your lists that aren't here yet, with the role they'd get
  const ROLE_OF: Record<string, string> = { bk: 'Author', mv: 'Director', dcm: 'Director', wser: 'Creator / showrunner', mus: 'Musician / Artist', 'mus:lyr': 'Lyricist', crs: 'Instructor', video: 'Creator / YouTuber' };
  const missing = new Map<string, { name: string; roles: Set<string>; known: string[] }>();
  CREDITS.forEach(([k, f]) => list(k).forEach((r: any) => {
    const name = String(r[f] || '').trim();
    if (!name || people.some((p: any) => same(p.name, name))) return;
    const m = missing.get(name.toLowerCase()) || { name, roles: new Set<string>(), known: [] as string[] };
    m.roles.add(ROLE_OF[`${k}:${f}`] || ROLE_OF[k]);
    if (!m.known.includes(r.title)) m.known.push(r.title);
    missing.set(name.toLowerCase(), m);
  }));
  const importMissing = () => {
    const base = Date.now(), now = new Date().toISOString();
    setKey('nm', [...list('nm'), ...[...missing.values()].map((m, i) => ({ id: base + i, name: m.name, photo: null, roles: [...m.roles], known: m.known, notes: '', created: now }))]);
  };
  const roles: Record<string, number> = {};
  people.forEach((p: any) => [].concat(p.roles || []).forEach((r: string) => (roles[r] = (roles[r] || 0) + 1)));
  return (
    <Tabbed
      label="⭐ Figures"
      more={readOnly ? undefined : [['📄 Templates', <PersonNoteTemplates collection="nm" />]]}
      analytics={
        <Stats>
          <Stat l="🌟 People" v={people.length} />
          {Object.entries(roles).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([r, n]) => <Stat key={r} l={r} v={n} />)}
        </Stats>
      }
      main={
        <>
          <Hint>People you know of but haven’t met — authors, directors, artists, speakers… Books, Movies, Documentaries and Music pick their author / director / artist from here, and a new name typed there is added here automatically. “Known for” lists everything of theirs in your lists — pick a title there to credit them on it.</Hint>
          {missing.size ? (
            <div className="card" style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
              <span>📥 {missing.size} author{missing.size === 1 ? '' : 's'} / director{missing.size === 1 ? '' : 's'} / artist{missing.size === 1 ? '' : 's'} in your lists aren’t here yet.</span>
              <button type="button" className="btn" onClick={importMissing}>Add them</button>
            </div>
          ) : null}
          <Crud
            k="nm"
            empty="No one here yet — add a favourite author, director or artist."
            editable
            confirmDelete="person"
            rowAct={(person) => !readOnly || person.notesHtml ? <button type="button" className="fclear"
              aria-label={`Notes for ${person.name}`} onClick={(event) => { event.stopPropagation(); setNotesPerson(person); }}>📄 Notes</button> : null}
            onAdded={credit}
            onEdited={(_, p) => credit(p)}
            extra={[SOCIAL_COL('nm'), {
              l: 'Known for', ic: '🏆',
              cell: (p) => { const w = works(p); return w.length ? <>{w.slice(0, 6).map((x) => <div key={x.id}>{x.i} {x.t}</div>)}{w.length > 6 ? <small className="mu">+{w.length - 6} more</small> : null}</> : null; },
            }]}
          />
          {notesPerson ? <Popup title={`📄 Notes · ${notesPerson.name}`} onClose={() => setNotesPerson(null)} expandable>
            <PersonNotes key={notesPerson.id} collection="nm" person={notesPerson} startEditing={!notesPerson.notesHtml} />
          </Popup> : null}
        </>
      }
    />
  );
}

/** Keep a copy of a contact's profile photo in Photos (album "Contacts", tagged with their name); each picture once per contact. */
const photoToGallery = (c: any) => photoToAlbum(c.photo, 'Contacts', c.name, [c.name], { con: c.id });

/** Import a Google Contacts export (CSV or vCard) and export the saved contacts in the same formats. */
const ACTION_LABEL: Record<ImportAction, string> = { merge: '🔀 Merge (fill in what’s missing)', replace: '♻️ Replace with imported', both: '➕ Keep both', skip: '⏭️ Skip' };
const FIELD_LABEL: Record<string, string> = { name: 'name', nick: 'nickname', phone: 'phone', cc: 'country code', email: 'email', bday: 'birthday', anniv: 'anniversary', gender: 'gender', desig: 'job title', li: 'LinkedIn', ig: 'Instagram', x: 'X', notes: 'notes' };

/** 🙏 The people you're grateful to, and what for. */
export function GratefulContacts() {
  const { list, patch } = useStore();
  const said = (c: any) => !!String(c.grateful || '').trim();
  const rows = list('con').filter((c: any) => !c.arch && said(c)).sort((a: any, b: any) => String(a.name).localeCompare(String(b.name)));
  // the one being written: someone picked to add, or a row's ✏️
  const [writing, setWriting] = useState<any>(null);
  const [removing, setRemoving] = useState<any>(null);
  const others = list('con').filter((c: any) => !c.arch && !said(c) && c.id !== writing?.id).sort((a: any, b: any) => String(a.name).localeCompare(String(b.name)));
  const save = (c: any, v: string) => { if (String(c.grateful || '') !== v.trim()) patch('con', c.id, { grateful: v.trim(), edited: new Date().toISOString() }); };
  const face = (c: any) => (c.photo ? <AttImg att={c.photo} alt="" className="logo" /> : <Avatar r={c} className="logo-ic" />);
  const form = (c: any) => (
    <form key={c.id} className="grate" onSubmit={(e) => { e.preventDefault(); save(c, String(new FormData(e.currentTarget).get('why') || '')); setWriting(null); }}>
      {face(c)}
      <label><b>{c.name}</b>
        <textarea name="why" rows={3} autoFocus defaultValue={c.grateful || ''} aria-label={`What you’re grateful to ${c.name} for`} onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); setWriting(null); } }} />
        <span className="grate-act">
          <button className="btn">Save</button>
          <button type="button" className="fclear" onClick={() => setWriting(null)}>Cancel</button>
        </span>
      </label>
    </form>
  );
  const row = (c: any) => (writing?.id === c.id ? form(c) : (
    <div key={c.id} className="grate">
      {face(c)}
      <div className="grate-txt"><b>{c.name}</b><p><LinkText text={c.grateful} /></p></div>
      {removing?.id === c.id ? (
        <span className="grate-act" role="group" aria-label={`Remove ${c.name} from Grateful`}>
          <span className="mu">Remove?</span>
          <button type="button" className="fclear" onClick={() => { save(c, ''); setRemoving(null); }}>Yes</button>
          <button type="button" className="fclear" onClick={() => setRemoving(null)}>No</button>
        </span>
      ) : (
        <span className="ract">
          <button type="button" className="x" title="Edit" aria-label={`Edit what you’re grateful to ${c.name} for`} onClick={() => { setRemoving(null); setWriting(c); }}>✏️</button>
          <button type="button" className="x" title="Delete" aria-label={`Remove ${c.name} from Grateful`} onClick={() => setRemoving(c)}>✕</button>
        </span>
      )}
    </div>
  ));
  const isNew = writing && !said(list('con').find((c: any) => c.id === writing.id) || writing);
  return (
    <Card title={`🙏 Grateful (${rows.length})`}>
      <div style={{ marginBottom: 12 }}><SearchPick value="" none="＋ Add someone you’re grateful to…" label="Add someone you’re grateful to" opts={others.map((c: any) => ({ v: String(c.id), l: String(c.name), img: c.photo }))} onPick={(id) => setWriting(list('con').find((c: any) => String(c.id) === id) || null)} /></div>
      {isNew ? form(writing) : null}
      {rows.map(row)}
      {!rows.length && !writing ? <Empty>Nobody yet: pick someone above and say why.</Empty> : null}
    </Card>
  );
}

function ContactsIO() {
  const { list, setKey } = useStore();
  const file = useRef<HTMLInputElement>(null);
  const [note, setNote] = useState('');
  const cs = list('con');
  // a small button; the import / export options open in a pop-up
  const [open, setOpen] = useState(false);
  // contacts you already have (same phone, email or name) with new or different details wait here for a decision
  const [review, setReview] = useState<null | { fresh: any[]; matches: ImportMatch[]; same: number; skipped: number; pick: Record<number, ImportAction> }>(null);
  const finish = (r: NonNullable<typeof review>) => {
    const merged = r.matches.filter((m, i) => (r.pick[i] || 'merge') === 'merge').length;
    const replaced = r.matches.filter((m, i) => r.pick[i] === 'replace').length;
    const both = r.matches.filter((m, i) => r.pick[i] === 'both').length;
    const skippedM = r.matches.filter((m, i) => r.pick[i] === 'skip').length;
    setKey('con', applyImport(list('con'), r.fresh, r.matches, (m) => r.pick[r.matches.indexOf(m)] || 'merge'));
    setNote([
      `Added ${r.fresh.length + both} new contact${r.fresh.length + both === 1 ? '' : 's'}`,
      merged ? `merged ${merged}` : '', replaced ? `replaced ${replaced}` : '', skippedM ? `skipped ${skippedM} you chose to skip` : '',
      r.same ? `${r.same} already saved with nothing new` : '', r.skipped ? `${r.skipped} without a name` : '',
    ].filter(Boolean).join(' · ') + '.');
    setReview(null);
  };
  const onFile = async (f: File | undefined) => {
    if (!f) return;
    try {
      const r = { ...analyzeImport(await f.text(), cs), pick: {} as Record<number, ImportAction> };
      if (r.matches.length) setReview(r); else finish(r);
    } catch {
      setNote('Could not read that file. Export from Google Contacts as Google CSV or vCard and try again.');
    }
    if (file.current) file.current.value = '';
  };
  return (
    <>
    <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 8 }}>
      <button type="button" className="fclear" onClick={() => { setOpen(true); setNote(''); }} title="Import from or export to Google Contacts, iPhone and Android">⇅ Import / Export</button>
    </div>
    {open ? (
    <Popup title="⇅ Import / Export contacts" onClose={() => setOpen(false)}>
      <p className="mu" style={{ marginTop: 0, fontSize: 13 }}>In Google Contacts, choose Export → Google CSV or vCard, then import that file here. Contacts already saved here (same name, phone and email) are skipped. Exports open in Google Contacts, iPhone and Android.</p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
        <button type="button" className="btn" onClick={() => file.current?.click()}>📥 Import Google contacts</button>
        <input ref={file} type="file" accept=".csv,.vcf,text/csv,text/vcard,text/x-vcard" hidden onChange={(e) => onFile(e.target.files?.[0])} />
        <button type="button" className="fclear" disabled={!cs.length} onClick={() => downloadText(contactsToCSV(cs), `contacts-${today()}.csv`, 'text/csv')}>📤 Export CSV (Google)</button>
        <button type="button" className="fclear" disabled={!cs.length} onClick={() => downloadText(contactsToVCard(cs), `contacts-${today()}.vcf`, 'text/vcard')}>📤 Export vCard</button>
      </div>
      {note ? <p className="mu" style={{ margin: '10px 0 0', fontSize: 13 }}>{note}</p> : null}
      {review ? (
        <div className="imp-rev">
          <p style={{ margin: '12px 0 6px' }}><b>{review.matches.length} contact{review.matches.length === 1 ? '' : 's'} you already have</b> came with new or different details — choose what to do with each. {review.fresh.length ? `${review.fresh.length} new contact${review.fresh.length === 1 ? '' : 's'} will be added.` : ''}</p>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8, fontSize: 13 }}>
            Set all to: {(['merge', 'replace', 'both', 'skip'] as ImportAction[]).map((a) => <button key={a} type="button" className="fclear" onClick={() => setReview({ ...review, pick: Object.fromEntries(review.matches.map((_, i) => [i, a])) })}>{ACTION_LABEL[a]}</button>)}
          </div>
          <div className="imp-list">
            {review.matches.map((m, i) => (
              <div key={i} className="imp-row">
                <div>
                  <b>📥 {m.incoming.name}</b> ↔ <b>👤 {m.existing.name}</b> <span className="tag">{m.why}</span>
                  <div className="mu" style={{ fontSize: 12 }}>
                    {m.adds.length ? <>New: {m.adds.map((k) => FIELD_LABEL[k] || k).join(', ')}. </> : null}
                    {m.differs.length ? <>Different: {m.differs.map((k) => `${FIELD_LABEL[k] || k} (${String(m.existing[k])} → ${String(m.incoming[k])})`).join(', ')}.</> : null}
                  </div>
                </div>
                <select value={review.pick[i] || 'merge'} onChange={(e) => setReview({ ...review, pick: { ...review.pick, [i]: e.target.value as ImportAction } })} style={{ width: 'auto' }}>
                  {(['merge', 'replace', 'both', 'skip'] as ImportAction[]).map((a) => <option key={a} value={a}>{ACTION_LABEL[a]}</option>)}
                </select>
              </div>
            ))}
          </div>
          <div className="modal-act">
            <button type="button" className="fclear" onClick={() => { setReview(null); setNote('Import cancelled — nothing was changed.'); }}>Cancel</button>
            <button type="button" className="btn" onClick={() => finish(review)}>Import</button>
          </div>
        </div>
      ) : null}
    </Popup>
    ) : null}
    </>
  );
}

/**
 * Contact form: the name and photo suggest a gender while the Gender box is empty (or still holds an earlier suggestion).
 * The suggestion says what it's based on and "please check"; a gender picked by hand is never replaced.
 */
let bornTimer: ReturnType<typeof setTimeout> | undefined;
const genderTimers = new WeakMap<HTMLFormElement, ReturnType<typeof setTimeout>>();
const genderRuns = new WeakMap<HTMLFormElement, number>();
function suggestGender(form: HTMLFormElement, name: string) {
  const sel = form.elements.namedItem('gender') as HTMLSelectElement | null;
  if (!sel) return;
  if (name === 'gender') { delete sel.dataset.auto; genderNote(sel, ''); return; }
  if (!['name', 'photo', 'photo__url'].includes(name)) return;
  // wait until typing stops, so a name typed letter by letter is looked up once
  clearTimeout(genderTimers.get(form));
  genderTimers.set(form, setTimeout(() => suggestGenderNow(form, sel), name === 'name' ? 600 : 0));
}
function genderNote(sel: HTMLSelectElement, t: string) {
  const wrap = sel.closest('label') as HTMLElement | null;
  let n = wrap?.querySelector('.gguess') as HTMLElement | null;
  if (!t) { n?.remove(); return; }
  if (!n && wrap) { n = document.createElement('small'); n.className = 'gguess'; wrap.appendChild(n); }
  if (n) n.textContent = t;
}
async function suggestGenderNow(form: HTMLFormElement, sel: HTMLSelectElement) {
  if (sel.value && !sel.dataset.auto) return;
  const el = (n: string) => form.elements.namedItem(n) as HTMLInputElement | null;
  const nm = String(el('name')?.value || '').trim();
  const file = el('photo')?.files?.[0];
  const link = String(el('photo__url')?.value || '').trim();
  const photo = file && file.type.startsWith('image/') ? file : isUrl(link) ? link : null;
  if (!nm && !photo) return;
  const run = (genderRuns.get(form) || 0) + 1;
  genderRuns.set(form, run);
  genderNote(sel, photo ? '🤖 Checking the name and photo…' : '🤖 Checking the name…');
  const r = await guessGender(nm, photo);
  if (genderRuns.get(form) !== run) return; // a newer name / photo is being checked
  if (sel.value && !sel.dataset.auto) { genderNote(sel, ''); return; } // picked by hand while it was checking
  if (!r || 'conflict' in r) {
    // an earlier suggestion doesn't stay behind when the new name / photo can't settle it
    if (sel.dataset.auto) { sel.value = ''; delete sel.dataset.auto; }
    genderNote(sel, r && 'conflict' in r ? `🤖 The name looks ${r.name.toLowerCase()} but the photo looks ${r.photo.toLowerCase()} — choose yourself` : `🤖 Can’t tell from the ${nm && photo ? 'name or photo' : photo ? 'photo' : 'name'} — choose a gender yourself`);
    return;
  }
  sel.value = r.gender;
  sel.dataset.auto = '1';
  genderNote(sel, `🤖 Guessed ${r.why} — please check`);
}

/* 👪 Family links go both ways: Brother / sister of and Married to are mutual, and Father of / Mother of ↔ Son / daughter
 * of (a parent is the father, or the mother when she's female). Links are stored as "con:<id>". */
const FAMILY = ['sibOf', 'spouse', 'fatherOf', 'motherOf', 'childOf'] as const;
const linkIds = (c: any, f: string) => [].concat(c?.[f] || []).map((v: any) => String(v).replace(/^con:/, '')).filter(Boolean);
/**
 * What the other contacts need so each link in `changes` ([before, after] of a contact; before null = all its links are
 * new) is there both ways, and a removed one is gone both ways: contact id → the fields to patch.
 */
export function familyFixes(cons: any[], changes: [any, any][]): Map<string, Record<string, string[]>> {
  const byId = new Map(cons.map((c: any) => [String(c.id), c]));
  changes.forEach(([, a]) => a && byId.set(String(a.id), a));
  const work = new Map<string, Record<string, string[]>>();
  const cur = (id: string, f: string) => work.get(id)?.[f] ?? linkIds(byId.get(id), f);
  const put = (id: string, f: string, v: string[]) => work.set(id, { ...(work.get(id) || {}), [f]: v });
  const rev = (f: string, target: string) => (f === 'sibOf' || f === 'spouse' ? [f] : f === 'childOf' ? [byId.get(target)?.gender === 'Female' ? 'motherOf' : 'fatherOf'] : ['childOf']);
  changes.forEach(([b, a]) => {
    const me = String((a || b).id);
    FAMILY.forEach((f) => {
      const now = a ? linkIds(a, f) : [], was = b ? linkIds(b, f) : [];
      now.filter((id) => !was.includes(id) && id !== me && byId.has(id)).forEach((id) => rev(f, id).forEach((rf) => { if (!cur(id, rf).includes(me)) put(id, rf, [...cur(id, rf), me]); }));
      // a removed child link leaves either parent field of theirs
      was.filter((id) => !now.includes(id) && byId.has(id)).forEach((id) => (f === 'childOf' ? ['fatherOf', 'motherOf'] : rev(f, id)).forEach((rf) => { if (cur(id, rf).includes(me)) put(id, rf, cur(id, rf).filter((x) => x !== me)); }));
    });
  });
  const out = new Map<string, Record<string, string[]>>();
  work.forEach((fs, id) => out.set(id, Object.fromEntries(Object.entries(fs).map(([f, v]) => [f, v.map((x) => `con:${x}`)]))));
  return out;
}

/** `cons` with `fixes` applied (as patches would be). */
const withFixes = (cons: any[], fixes: Map<string, Record<string, string[]>>) => cons.map((c: any) => (fixes.has(String(c.id)) ? { ...c, ...fixes.get(String(c.id)) } : c));
/** Two sets of fixes as one (the later wins field by field). */
const mergeFixes = (a: Map<string, Record<string, string[]>>, b: Map<string, Record<string, string[]>>) => {
  const out = new Map(a);
  b.forEach((fs, id) => out.set(id, { ...(out.get(id) || {}), ...fs }));
  return out;
};
/**
 * Brothers and sisters, as families: siblings of siblings are siblings too, and they all share the father and mother any
 * of them has (each child listed under that parent and the parent on each child), so the 🌳 Hierarchy draws one family.
 */
export function siblingFixes(cons: any[]): Map<string, Record<string, string[]>> {
  const byId = new Map(cons.map((c: any) => [String(c.id), c]));
  const work = new Map<string, Record<string, string[]>>();
  const cur = (id: string, f: string) => work.get(id)?.[f] ?? linkIds(byId.get(id), f);
  const add = (id: string, f: string, v: string) => { if (!cur(id, f).includes(v)) work.set(id, { ...(work.get(id) || {}), [f]: [...cur(id, f), v] }); };
  // groups of siblings, linked either way and through each other
  const up = new Map<string, string>();
  const root = (id: string): string => { while (up.has(id) && up.get(id) !== id) id = up.get(id)!; return id; };
  cons.forEach((c: any) => linkIds(c, 'sibOf').filter((o) => byId.has(o)).forEach((o) => { const a = root(String(c.id)), b = root(o); up.set(a, a); if (a !== b) up.set(b, a); }));
  const groups = new Map<string, string[]>();
  [...up.keys()].forEach((id) => { const g = root(id); groups.set(g, [...(groups.get(g) || []), id]); });
  // each child's father and mother, from either side of the link
  const father = new Map<string, string>(), mother = new Map<string, string>();
  cons.forEach((p: any) => {
    linkIds(p, 'fatherOf').forEach((k) => { if (!father.has(k)) father.set(k, String(p.id)); });
    linkIds(p, 'motherOf').forEach((k) => { if (!mother.has(k)) mother.set(k, String(p.id)); });
  });
  cons.forEach((c: any) => linkIds(c, 'childOf').forEach((pid) => {
    const id = String(c.id), p = byId.get(pid);
    if (!p || father.get(id) === pid || mother.get(id) === pid) return;
    if (p.gender === 'Female') { if (!mother.has(id)) mother.set(id, pid); } else if (!father.has(id)) father.set(id, pid); else if (!mother.has(id)) mother.set(id, pid);
  }));
  [...groups.values()].filter((g) => g.length > 1).forEach((g) => {
    g.forEach((a) => g.forEach((b) => { if (a !== b) add(a, 'sibOf', b); }));
    const f = g.map((id) => father.get(id)).find((p) => p && !g.includes(p)), m = g.map((id) => mother.get(id)).find((p) => p && !g.includes(p));
    g.forEach((id) => {
      if (f && !father.has(id)) { add(f, 'fatherOf', id); add(id, 'childOf', f); }
      if (m && !mother.has(id)) { add(m, 'motherOf', id); add(id, 'childOf', m); }
    });
  });
  const out = new Map<string, Record<string, string[]>>();
  work.forEach((fs, id) => out.set(id, Object.fromEntries(Object.entries(fs).map(([fld, v]) => [fld, v.map((x) => `con:${x}`)]))));
  return out;
}

/**
 * The title said after a contact's name, else '': a teacher or mentor (any relation with that word in it) is "Sir" /
 * "Ma’am" by their gender; otherwise a man older than you (both birthdays known) who isn't a friend or family is "Bhaiya".
 */
const titleOf = (c: any, myDob?: string) => {
  const rels = [...[].concat(c.rel || []), ...[].concat(c.prel || [])].map(String);
  if (rels.some((v) => /\b(teacher|mentor)s?\b/i.test(v))) return c.gender === 'Male' ? 'Sir' : c.gender === 'Female' ? 'Ma’am' : '';
  const older = /^\d{4}-\d{2}-\d{2}/.test(c.bday || '') && /^\d{4}-\d{2}-\d{2}/.test(myDob || '') && c.bday < myDob!;
  if (older && c.gender === 'Male' && !rels.some((v) => /\bfriends?\b/i.test(v) || /^\s*famil(y|ies)\b/i.test(v))) return 'Bhaiya';
  return '';
};

/**
 * 🌳 Hierarchy: the family tree from contacts' Father of / Mother of, Son / daughter of and Brother / sister of. Parents who
 * share children show as one couple ("Ramesh 💍 Sunita") with their children under them; a mother whose children all have
 * a father shows beside him. Brothers and sisters share the parents any of them has, or, with none known, are drawn
 * together as a 👫 Siblings branch. Married to puts husband and wife side by side even without children.
 */
/** ✋ Hold and drag (a mouse) to move around something that scrolls; a click that didn't drag still opens what it's on. Touch scrolls as usual. */
function useHandPan() {
  const at = useRef<{ x: number; y: number; l: number; t: number; moved: boolean } | null>(null);
  return {
    onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      const el = e.currentTarget;
      at.current = { x: e.clientX, y: e.clientY, l: el.scrollLeft, t: el.scrollTop, moved: false };
    },
    onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => {
      const a = at.current;
      if (!a) return;
      const dx = e.clientX - a.x, dy = e.clientY - a.y;
      if (!a.moved && Math.abs(dx) + Math.abs(dy) < 5) return;
      if (!a.moved) { a.moved = true; e.currentTarget.setPointerCapture(e.pointerId); e.currentTarget.classList.add('panning'); }
      e.currentTarget.scrollLeft = a.l - dx;
      e.currentTarget.scrollTop = a.t - dy;
    },
    onPointerUp: (e: React.PointerEvent<HTMLDivElement>) => {
      const a = at.current;
      at.current = null;
      e.currentTarget.classList.remove('panning');
      // a drag isn't a click on the card it ended on
      if (a?.moved) {
        const el = e.currentTarget, eat = (c: MouseEvent) => { c.stopPropagation(); c.preventDefault(); };
        el.addEventListener('click', eat, { capture: true, once: true });
        setTimeout(() => el.removeEventListener('click', eat, { capture: true }), 0);
      }
    },
    onPointerCancel: (e: React.PointerEvent<HTMLDivElement>) => { at.current = null; e.currentTarget.classList.remove('panning'); },
  };
}

function FamilyTree({ rows, act }: { rows: any[]; act: { edit: (r: any) => void } }) {
  const { S } = useStore();
  const pan = useHandPan();
  const meRow = rows.find((r) => r.self);
  const meId = meRow ? String(meRow.id) : '';
  const ids = new Set(rows.map((r) => String(r.id)));
  const byId = new Map(rows.map((r) => [String(r.id), r]));
  const kidsIn = (r: any, field: string) => [].concat(r[field] || []).map((v: any) => String(v).replace(/^con:/, '')).filter((id) => ids.has(id) && id !== String(r.id));
  const father = new Map<string, string>(), mother = new Map<string, string>();
  rows.forEach((r) => {
    kidsIn(r, 'fatherOf').forEach((k) => { if (!father.has(k)) father.set(k, String(r.id)); });
    kidsIn(r, 'motherOf').forEach((k) => { if (!mother.has(k)) mother.set(k, String(r.id)); });
  });
  // a child's own "Son / daughter of": a woman is the mother, anyone else the father (or the mother, when a father is set)
  rows.forEach((r) => kidsIn(r, 'childOf').forEach((pid) => {
    const id = String(r.id), p = byId.get(pid);
    if (father.get(id) === pid || mother.get(id) === pid) return;
    if (p?.gender === 'Female') { if (!mother.has(id)) mother.set(id, pid); }
    else if (!father.has(id)) father.set(id, pid);
    else if (!mother.has(id)) mother.set(id, pid);
  }));
  // brothers and sisters (linked either way, and through each other) form one group
  const grp = new Map<string, string>();
  const root = (id: string): string => { let r = id; while (grp.get(r) && grp.get(r) !== r) r = grp.get(r)!; return r; };
  rows.forEach((r) => kidsIn(r, 'sibOf').forEach((o) => { const a = root(String(r.id)), b = root(o); grp.set(a, a); grp.set(b, a); }));
  const groups = new Map<string, string[]>();
  [...grp.keys()].forEach((id) => { const g = root(id); groups.set(g, [...(groups.get(g) || []), id]); });
  const sibGroups = [...groups.values()].filter((g) => g.length > 1);
  // a parent any of them has is all of theirs
  sibGroups.forEach((g) => {
    const f = g.map((id) => father.get(id)).find((p) => p && !g.includes(p)), m = g.map((id) => mother.get(id)).find((p) => p && !g.includes(p));
    g.forEach((id) => { if (f && !father.has(id)) father.set(id, f); if (m && !mother.has(id)) mother.set(id, m); });
  });
  // with no parent known, they're drawn together
  const orphanSibs = sibGroups.filter((g) => g.every((id) => !father.has(id) && !mother.has(id)));
  const inSibBranch = new Set(orphanSibs.flat());
  // husbands and wives, linked either way
  const spouses = new Map<string, Set<string>>();
  const wed = (a: string, b: string) => { spouses.set(a, (spouses.get(a) || new Set()).add(b)); spouses.set(b, (spouses.get(b) || new Set()).add(a)); };
  rows.forEach((r) => kidsIn(r, 'spouse').forEach((o) => wed(String(r.id), o)));
  // a child with only a mother set is drawn with her husband too (when she's married to one), so the couple's
  // family is one tree: not hers with Dev and again his with Soumya, the mother shown in both
  [...mother.entries()].forEach(([kid, m]) => {
    const hs = [...(spouses.get(m) || [])];
    if (!father.has(kid) && hs.length === 1 && hs[0] !== kid && byId.get(hs[0])?.gender !== 'Female') father.set(kid, hs[0]);
  });
  const inTree = new Set([...father.keys(), ...mother.keys(), ...father.values(), ...mother.values(), ...sibGroups.flat(), ...spouses.keys()]);
  const byName = (a: string, b: string) => String(byId.get(a)?.name || '').localeCompare(String(byId.get(b)?.name || ''));
  // the children this person is drawn with: theirs as father, and as mother those without a father
  const kidsOf = (id: string) => [...byId.keys()].filter((k) => father.get(k) === id || (mother.get(k) === id && !father.has(k))).sort(byName);
  const partners = (id: string) => [...new Set([...kidsOf(id).map((k) => (father.get(k) === id ? mother.get(k) : '')).filter(Boolean) as string[], ...(spouses.get(id) || [])])];
  const parentless = (id: string) => !father.has(id) && !mother.has(id);
  // a married couple with no parents known and no children is a tree of its own, led by the husband (else the first by name)
  const leads = (id: string) => [...(spouses.get(id) || [])].every((o) => parentless(o) && !kidsOf(o).length && (byId.get(id)?.gender === 'Male' || (byId.get(o)?.gender !== 'Male' && byName(id, o) < 0)));
  // a mother shown beside the father of all her children isn't a tree of her own
  const tops = [...inTree].filter((id) => parentless(id) && !inSibBranch.has(id) && (kidsOf(id).length || (spouses.has(id) && leads(id)))).sort(byName);
  const meFamilyTop = (id: string, seen = new Set<string>()) => {
    if (!id || seen.has(id)) return '';
    seen.add(id);
    const parents = [father.get(id), mother.get(id)].filter(Boolean) as string[];
    return parents.length ? parents.map((p) => meFamilyTop(p, seen)).find(Boolean) || meFamilyTop(parents[0], seen) : id;
  };
  const meTop = meId ? meFamilyTop(meId) : '';
  const orderedTops = meId ? [...tops].sort((a, b) => (a === meTop ? -1 : b === meTop ? 1 : 0)) : tops;
  const out = rows.filter((r) => !inTree.has(String(r.id))).length;
  // a card per person: photo (or initials), name and title, birth – death years; blue for a man, pink for a woman
  const yr = (d: any) => (/^\d{4}/.test(String(d || '')) ? String(d).slice(0, 4) : '');
  const who = (id: string) => {
    const r = byId.get(id), t = titleOf(r, S.me?.dob), b = yr(r.bday), dd = yr(r.died);
    return (
      <button key={id} type="button" className={'ftc' + (id === meId ? ' me' : '') + (r.gender === 'Male' ? ' m' : r.gender === 'Female' ? ' f' : '')} title={`Open ${r.name}${id === meId ? ' (You)' : ''}`} onClick={() => act.edit(r)}>
        {r.photo ? <AttImg att={r.photo} alt="" className="ftc-pic" /> : <Avatar r={r} className="ftc-pic" />}
        <b>{r.name}{t ? ` ${t}` : ''}</b>
        {id === meId ? <small>YOU</small> : null}
        {b || dd ? <small>{b}{dd ? ` – ${dd}` : b ? ' –' : ''}</small> : null}
      </button>
    );
  };
  // a person with their husband / wife beside them (joined by a line), and their children hanging below
  const node = (id: string, seen: Set<string>): ReactNode => {
    if (seen.has(id)) return null; // a loop (A a parent of B, B of A) stops here
    const next = new Set(seen).add(id);
    const sub = kidsOf(id);
    return (
      <li key={id}>
        <div className="ft-couple">{who(id)}{partners(id).map((p) => who(p))}</div>
        {sub.length ? <ul>{sub.map((k) => node(k, next))}</ul> : null}
      </li>
    );
  };
  return (
    <div className="card">
      {tops.length || orphanSibs.length ? (
        // each family is a tree of its own, side by side, scrolling sideways when wide
        <div className="ftree" {...pan} title="Drag to move around the tree">
          {orderedTops.map((id) => <ul key={id}>{node(id, new Set())}</ul>)}
          {orphanSibs.map((g) => (
            <ul key={'sib-' + g.join('-')}>
              <li>
                <div className="ft-couple"><span className="ft-sib">👫 Siblings</span></div>
                <ul>{[...g].sort(byName).map((id) => node(id, new Set()))}</ul>
              </li>
            </ul>
          ))}
        </div>
      ) : <p className="mu" style={{ margin: 0 }}>No families yet — set <b>Father of</b>, <b>Mother of</b>, <b>Son / daughter of</b>, <b>Brother / sister of</b> or <b>Married to</b> on a contact to draw the tree.</p>}
      {(tops.length || orphanSibs.length) && out ? <p className="mu" style={{ fontSize: 12, marginBottom: 0 }}>{out} contact{out === 1 ? ' isn’t' : 's aren’t'} in a family yet.</p> : null}
    </div>
  );
}

/** ✏️ Edit in the selection bar: make personal / professional / both (and pick the business), set the gender or the place first met at, or add / replace / remove a relation (and sub-relation), on every ticked contact. */
function BulkContacts({ rows, onDone }: { rows: any[]; onDone: (after: any[]) => void }) {
  const { list, patch } = useStore();
  const [open, setOpen] = useState(false);
  const [side, setSide] = useState(''); // '' = don't change
  const [biz, setBiz] = useState(''); // '' = don't change, '-' = none, else a business's id
  const [gender, setGender] = useState('');
  const [metAt, setMetAt] = useState(''); // '' = don't change, '-' = clear, else a place's id
  const [cat, setCat] = useState('');
  const [sub, setSub] = useState('');
  const [mode, setMode] = useState<'add' | 'replace' | 'remove'>('add');
  const [lang, setLang] = useState('');
  const [langMode, setLangMode] = useState<'add' | 'replace' | 'remove'>('add');
  // the usual languages, plus any typed on contacts
  const langs = [...new Set([...LANGUAGES, ...list('con').flatMap((c: any) => [].concat(c.langs || []).map(String))])].filter(Boolean);
  const genders = C.con.f.find((f) => f.n === 'gender')?.o || [];
  // each side's categories; a professional one is filed under the contact's professional relations (`prel`)
  const sideCats = (sd: string) => relCatOptions(list, sd).map((o: any) => (typeof o === 'string' ? { name: o, subs: [] as string[], sd } : { name: o.g, subs: o.o as string[], sd }));
  const cats = [...sideCats('Personal'), ...sideCats('Professional')];
  const subs = cats.find((c) => c.name === cat)?.subs || [];
  const close = () => { setOpen(false); setSide(''); setBiz(''); setGender(''); setMetAt(''); setCat(''); setSub(''); setMode('add'); setLang(''); setLangMode('add'); };
  const n = rows.length;
  const apply = () => {
    const value = cat && sub ? `${cat} › ${sub}` : cat;
    // a relation and everything under it ("Family" covers "Family › Brother")
    const under = (v: string) => v === cat || v.startsWith(cat + ' › ');
    const after = rows.map((c) => {
      const changes: any = {};
      if (side) changes.side = side;
      // personal only: no business or professional relations; professional only: no personal relations
      if (side === 'Personal') { changes.biz = ''; changes.prel = []; }
      if (side === 'Other') { changes.biz = ''; changes.prel = []; changes.rel = []; }
      if (side === 'Professional') changes.rel = [];
      if (biz) changes.biz = biz === '-' ? '' : biz;
      if (gender) changes.gender = gender === '-' ? '' : gender;
      if (metAt) changes.metAt = metAt === '-' ? '' : metAt;
      if (lang) {
        const had: string[] = [].concat(c.langs || []).map(String).filter(Boolean);
        changes.langs = langMode === 'replace' ? [lang] : langMode === 'remove' ? had.filter((x) => x !== lang) : [...new Set([...had, lang])];
      }
      if (cat) {
        const fld = cats.find((x) => x.name === cat)?.sd === 'Professional' ? 'prel' : 'rel';
        const rels: string[] = [].concat(changes[fld] ?? c[fld] ?? []).map(String).filter(Boolean);
        changes[fld] = mode === 'replace' ? [value]
          : mode === 'remove' ? rels.filter((v) => (sub ? v !== value : !under(v)))
          // adding a sub-relation replaces its bare category ("Family" → "Family › Brother")
          : [...new Set([...rels.filter((v) => !(sub && v === cat)), value])];
      }
      const row = { ...c, ...changes, edited: new Date().toISOString() };
      patch('con', c.id, row);
      return row;
    });
    onDone(after);
    close();
  };
  const bizName = (id: string) => (id.startsWith('wk:') ? jobLabel(list('wk').find((j: any) => `wk:${j.id}` === id) || {}) : list('biz').find((b: any) => String(b.id) === id)?.name || 'a business');
  const places = [...list('plc')].sort((a: any, b: any) => String(a.title || '').localeCompare(String(b.title || '')));
  const placeName = (id: string) => places.find((p: any) => String(p.id) === id)?.title || 'a place';
  const langWhat = lang ? (langMode === 'add' ? `add language ${lang}` : langMode === 'replace' ? `set languages to ${lang}` : `remove language ${lang}`) : '';
  const what = [langWhat, side ? `make ${side === 'Both' ? 'personal and professional' : side.toLowerCase()}` : '', biz ? (biz === '-' ? 'clear the work' : `work → ${bizName(biz)}`) : '', gender ? `gender → ${gender === '-' ? 'not set' : gender}` : '', metAt ? `met first at → ${metAt === '-' ? 'not set' : placeName(metAt)}` : '', cat ? `${mode === 'add' ? 'add' : mode === 'replace' ? 'set relation to' : 'remove'} ${cat && sub ? `${cat} › ${sub}` : cat}${mode === 'remove' && !sub && subs.length ? ' (and its sub-relations)' : ''}` : ''].filter(Boolean).join(' · ');
  return (
    <>
      <button type="button" className="btn" onClick={() => setOpen(true)}>✏️ Edit {n}</button>
      {open ? (
        <Popup title={`✏️ Edit ${n} contact${n === 1 ? '' : 's'}`} onClose={close}>
          <p className="mu" style={{ marginTop: 0 }}>Only what you pick here changes — everything else on these contacts stays as it is.</p>
          <label>🧭 Personal or professional?
            <select value={side} onChange={(e) => { setSide(e.target.value); if (e.target.value === 'Personal' || e.target.value === 'Other') setBiz(''); }}>
              <option value="">— Don’t change —</option>
              {['Personal', 'Professional', 'Both', 'Other'].map((x) => <option key={x} value={x}>{x}</option>)}
            </select>
          </label>
          {side !== 'Personal' && side !== 'Other' ? (
            <label>🏢 Which work
              <select value={biz} onChange={(e) => setBiz(e.target.value)}>
                <option value="">— Don’t change —</option>
                {list('biz').map((b: any) => <option key={b.id} value={String(b.id)}>🏢 {b.name}</option>)}
                {list('wk').map((j: any) => <option key={j.id} value={`wk:${j.id}`}>{jobLabel(j)}</option>)}
                <option value="-">Clear (none)</option>
              </select>
            </label>
          ) : null}
          <label>⚧️ Gender
            <select value={gender} onChange={(e) => setGender(e.target.value)}>
              <option value="">— Don’t change —</option>
              {genders.map((g) => <option key={g} value={g}>{g}</option>)}
              <option value="-">Clear (not set)</option>
            </select>
          </label>
          <label>📍 Met first at
            <select value={metAt} onChange={(e) => setMetAt(e.target.value)}>
              <option value="">— Don’t change —</option>
              {places.map((p: any) => <option key={p.id} value={String(p.id)}>{p.title}</option>)}
              <option value="-">Clear (not set)</option>
            </select>
          </label>
          <label>🗣️ Languages spoken
            <select value={lang} onChange={(e) => setLang(e.target.value)}>
              <option value="">— Don’t change —</option>
              {langs.map((x) => <option key={x} value={x}>{x}</option>)}
            </select>
          </label>
          {lang ? (
            <div role="radiogroup" aria-label="What to do with the language" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', margin: '8px 0' }}>
              {([['add', '➕ Add to their languages'], ['replace', '🔁 Replace their languages'], ['remove', '➖ Remove it']] as const).map(([m, l]) => (
                <button key={m} type="button" role="radio" aria-checked={langMode === m} className="fclear" style={langMode === m ? { background: 'var(--acs)', fontWeight: 600 } : undefined} onClick={() => setLangMode(m)}>{l}</button>
              ))}
            </div>
          ) : null}
          <label>🤝 Relation
            <select value={cat} onChange={(e) => { setCat(e.target.value); setSub(''); }}>
              <option value="">— Don’t change —</option>
              {(['Personal', 'Professional'] as const).map((sd) => cats.some((c) => c.sd === sd) ? (
                <optgroup key={sd} label={sd === 'Personal' ? '👤 Personal' : '💼 Professional'}>
                  {cats.filter((c) => c.sd === sd).map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
                </optgroup>
              ) : null)}
            </select>
          </label>
          {cat && subs.length ? (
            <label>🏷️ Sub-relation
              <select value={sub} onChange={(e) => setSub(e.target.value)}>
                <option value="">{mode === 'remove' ? `— All of ${cat} —` : `— Just ${cat} —`}</option>
                {subs.map((x) => <option key={x} value={x}>{x}</option>)}
              </select>
            </label>
          ) : null}
          {cat ? (
            <div className="chips" role="radiogroup" aria-label="What to do with the relation" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', margin: '8px 0' }}>
              {([['add', '➕ Add to their relations'], ['replace', '🔁 Replace their relations'], ['remove', '➖ Remove it']] as const).map(([m, l]) => (
                <button key={m} type="button" role="radio" aria-checked={mode === m} className={'fclear' + (mode === m ? ' on' : '')} style={mode === m ? { background: 'var(--acs)', fontWeight: 600 } : undefined} onClick={() => setMode(m)}>{l}</button>
              ))}
            </div>
          ) : null}
          {what ? <p style={{ fontSize: 13 }}>Will {what} on {n} contact{n === 1 ? '' : 's'}.</p> : null}
          <div className="modal-act">
            <button type="button" className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} onClick={close}>Cancel</button>
            <button type="button" className="btn" disabled={!what} onClick={apply}>Apply to {n}</button>
          </div>
        </Popup>
      ) : null}
    </>
  );
}

/** 📤 Share a contact as text: the device's own share sheet (WhatsApp, SMS, DMs…), or a small menu where there isn't one. */
const contactShareNumber = (c: any) => c.phone
  ? `${c.cc && !String(c.phone).startsWith('+') ? `${c.cc} ` : ''}${c.phone}` : '';
export const contactText = (c: any) => `Name :- ${String(c.name || '').trim()}\nContact number :- ${contactShareNumber(c) || '—'}`;

export function CopySelectedContacts({ contacts }: { contacts: any[] }) {
  if (!contacts.length) return null;
  const text = contacts.map((contact, index) =>
    `#${index + 1} Name :- ${String(contact.name || '').trim()}\nContact number :- ${contactShareNumber(contact)}\nDesignation : ${desigsOf(contact).join(', ')}`,
  ).join('\n\n');
  return <CopyBtn key={contacts.map((contact) => contact.id).join(',')} text={text}
    label={`Copy ${contacts.length} contact${contacts.length === 1 ? '' : 's'}`} showLabel />;
}

function ShareContact({ c }: { c: any }) {
  // the menu's spot on screen (fixed, so a scrolling table can't cut it off); null when closed
  const [menu, setMenu] = useState<{ top: number; left: number } | null>(null);
  const [copied, setCopied] = useState(false);
  const text = contactText(c), q = encodeURIComponent(text);
  const share = async (e: React.MouseEvent<HTMLButtonElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    if (navigator.share) {
      try { await navigator.share({ text }); return; } catch (err: any) { if (err?.name === 'AbortError') return; }
    }
    setMenu(menu ? null : { top: Math.min(box.bottom + 4, window.innerHeight - 180), left: Math.min(box.left, window.innerWidth - 150) });
  };
  const copy = async () => { try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => { setCopied(false); setMenu(null); }, 1200); } catch {} };
  return (
    <span className="share-c">
      <button type="button" className="fclear" aria-expanded={!!menu} onClick={share}>📤 Share</button>
      {menu ? (
        <span className="share-menu" style={menu}>
          <a href={`https://wa.me/?text=${q}`} target="_blank" rel="noreferrer" onClick={() => setMenu(null)}>WhatsApp</a>
          <a href={`sms:?&body=${q}`} onClick={() => setMenu(null)}>SMS</a>
          <a href={`mailto:?subject=${encodeURIComponent(String(c.name || 'Contact'))}&body=${q}`} onClick={() => setMenu(null)}>Email</a>
          <button type="button" onClick={copy}>{copied ? 'Copied ✓' : 'Copy'}</button>
        </span>
      ) : null}
    </span>
  );
}

/** Whether a contact is a customer, someone on the team or a vendor: from their relations, or their own ticks. */
const WORK_ROLES = ['Lead', 'Customer', 'Vendor', 'Team', 'Operator', 'Competitor', 'Broker', 'Other'];
/** The work roles a contact's relations name ("Professional › 🛒 Customer › Regular" → customer), lower case. */
const roleWords = (c: any) => [...[].concat(c.prel || []), ...[].concat(c.rel || []), ...[].concat(c.bizRel || [])]
  .map((v: any) => String(v || '').replace(/[🛒🏪👥💼]/gu, '').replace(/^.*Professional\s*›\s*/i, '').split('›')[0].trim().toLowerCase())
  .filter((w) => w !== 'other' && WORK_ROLES.some((r) => r.toLowerCase() === w));
/**
 * Whether a contact is a lead / customer / team member… of your work. 💼 Professional Relationship decides when it's set;
 * otherwise the roles its relations name; only with neither do the old marks count (Customer? / Lead? / Vendor? ticks, a team status).
 */
/** 💼 Professional Relationship includes this role (just that field: e.g. who's listed in Relationships › Customers). */
export const isBizRel = (c: any, role: string) => ([] as string[]).concat(c.bizRel || []).flatMap((v) => String(v).split(/\s*,\s*/)).includes(role);
export const hasWorkRole = (c: any, role: 'Lead' | 'Customer' | 'Team' | 'Vendor' | 'Operator' | 'Broker') => {
  const wanted = role.toLowerCase();
  const selected = ([] as string[]).concat(c.bizRel || []).flatMap((v) => String(v).split(/\s*,\s*/)).filter((value) => WORK_ROLES.includes(value));
  if (selected.length) return selected.some((value) => value.toLowerCase() === wanted);
  const words = roleWords(c);
  if (words.length) return words.includes(wanted);
  // someone with a team status is on the team, not a lead or customer left over from an old tick
  if (c.teamStatus) return wanted === 'team';
  if (wanted === 'lead') return !!c.isLead;
  if (wanted === 'vendor') return !!c.isVen;
  if (wanted === 'customer') return !!c.isCust || (!!c.custOf && inBiz(c, c.custOf));
  return false;
};

/** The team grouped by designation (role), starred people first in each; ☆ / ⭐ stars someone right there. */
export function TeamByRole({ rows, onOpen }: { rows: any[]; onOpen: (r: any) => void }) {
  const { S, setKey } = useStore();
  const roleData = S.teamRoles || {};
  const [editing, setEditing] = useState('');
  const edit = roleData[editing] || {};
  const [draftCover, setDraftCover] = useState<any>(edit.cover || null);
  const openEdit = (role: string) => {
    const data = roleData[role] || {};
    setEditing(role);
    setDraftCover(data.cover || null);
  };
  const saveRole = () => {
    setKey('teamRoles', { ...roleData, [editing]: { cover: draftCover, star: edit.star } });
    setEditing('');
  };
  return <Fragment>
    <GroupedCards k="con" rows={rows} extraGroups={Object.keys(roleData).filter((name) => roleData[name]?.star)} groupOf={(c) => desigsOf(c)} groupLabel={(g) => <>💼 {g}</>} none="No designation"
      mark={{ field: 'star', on: '⭐', off: '☆', word: 'Star', done: 'Starred' }} onOpen={onOpen}
      groupExtra={(role) => {
        const data = roleData[role] || {};
        return <div className="role-extra">
          <button type="button" className="fclear role-edit" aria-pressed={!!data.star}
            onClick={() => setKey('teamRoles', { ...roleData, [role]: { ...data, star: !data.star } })}>
            {data.star ? '⭐ Starred designation' : '☆ Star designation'}
          </button>
          {data.cover && <AttImg att={data.cover} alt="" className="role-cover" />}
          <button type="button" className="fclear role-edit" onClick={() => openEdit(role)}>✏️ Edit role details</button>
        </div>;
      }}
      img={(c) => (c.photo ? <AttImg att={c.photo} alt="" className="logo" /> : <Avatar r={c} className="logo-ic" />)} />
    {editing && <Popup title={`Edit role: ${editing}`} onClose={() => setEditing('')}>
      <div className="mf">
        <span className="field-label">Cover photo</span>
        {draftCover && <AttImg att={draftCover} alt="" className="role-cover" />}
        <input type="file" accept="image/*" aria-label="Role cover photo" onChange={async (e) => {
          const file = e.currentTarget.files?.[0];
          if (!file) return;
          const fd = new FormData();
          fd.set('cover', file);
          const result = await readFileField({ n: 'cover', l: 'Cover photo', img: true } as any, fd, draftCover, `team-role-${Date.now()}`);
          if ('v' in result) setDraftCover(result.v);
        }} />
      </div>
      <div className="actions">
        <button type="button" className="b" onClick={() => setEditing('')}>Cancel</button>
        <button type="button" className="p" onClick={saveRole}>Save role details</button>
      </div>
    </Popup>}
  </Fragment>;
}

export const ATTEND_KEY = 'attend'; // { [business or "wk:<job>"]: { [date]: { [contact id]: 'P' | 'H' | 'A' | 'L' } } }
const MARKS: [string, string, string][] = [['P', '✓ Present', 'Present'], ['H', '½ Half day', 'Half day'], ['A', '✕ Absent', 'Absent'], ['L', '🌴 Leave', 'On leave']];
/** A month's tally per person: days present, half, absent and on leave, and attendance (a half day counts half) of the days marked. */
export function attendTally(days: Record<string, Record<string, string>>, month: string, id: string) {
  const t = { P: 0, H: 0, A: 0, L: 0 } as Record<'P' | 'H' | 'A' | 'L', number>;
  Object.entries(days || {}).forEach(([d, marks]) => { const m = marks?.[id] as keyof typeof t; if (d.startsWith(month) && m in t) t[m]++; });
  const marked = t.P + t.H + t.A + t.L;
  return { ...t, marked, pct: marked ? Math.round(((t.P + t.H / 2) / marked) * 100) : null };
}

/** 🗓️ Attendance for a business's (or job's) team: mark each day, and see the month. */
export function Attendance({ biz }: { biz: string }) {
  const { S, list, setKey } = useStore();
  const team = list('con').filter((c: any) => !c.arch && inBiz(c, biz) && hasWorkRole(c, 'Team')).sort((a: any, b: any) => String(a.name).localeCompare(String(b.name)));
  const all = S[ATTEND_KEY] || {}, mine = all[biz] || {};
  const [day, setDay] = useState(today());
  const [month, setMonth] = useState(today().slice(0, 7));
  const marks = mine[day] || {};
  const save = (next: Record<string, string>) => setKey(ATTEND_KEY, { ...all, [biz]: { ...mine, [day]: next } });
  // the same mark again clears it
  const mark = (id: string, v: string) => { const next = { ...marks }; if (next[id] === v) delete next[id]; else next[id] = v; save(next); };
  const shift = (n: number) => { const d = new Date(day + 'T12:00'); d.setDate(d.getDate() + n); setDay(ld(d)); };
  if (!team.length) return <Empty>Nobody in this team yet. Give a contact the 👥 Team relation (Professional › Team) for this business to take their attendance here.</Empty>;
  return (
    <>
      <Card title="🗓️ Attendance">
        <div className="att-bar">
          <button type="button" className="fclear" aria-label="Previous day" onClick={() => shift(-1)}>‹</button>
          <input type="date" value={day} max={today()} aria-label="Day" onChange={(e) => e.target.value && setDay(e.target.value)} />
          <button type="button" className="fclear" aria-label="Next day" disabled={day >= today()} onClick={() => shift(1)}>›</button>
          {day !== today() ? <button type="button" className="fclear" onClick={() => setDay(today())}>Today</button> : null}
          <button type="button" className="fclear" onClick={() => save(Object.fromEntries(team.map((c: any) => [String(c.id), marks[String(c.id)] || 'P'])))}>✓ Everyone else present</button>
        </div>
        <div className="att-list">
          {team.map((c: any) => (
            <div key={c.id} className="att-row">
              <span className="withpic">{c.photo ? <AttImg att={c.photo} alt="" className="logo" /> : <Avatar r={c} className="logo-ic" />}<b>{c.name}</b></span>
              <span className="att-marks" role="group" aria-label={`${c.name} on ${fmtDate(day)}`}>
                {MARKS.map(([v, l, t]) => <button key={v} type="button" className={'att-' + v + (marks[String(c.id)] === v ? ' on' : '')} aria-pressed={marks[String(c.id)] === v} title={t} onClick={() => mark(String(c.id), v)}>{l}</button>)}
              </span>
            </div>
          ))}
        </div>
        <small className="mu">{Object.keys(marks).length} of {team.length} marked for {fmtDate(day)}. Tap a mark again to clear it.</small>
      </Card>
      <Card title="📊 Month">
        <label style={{ maxWidth: 200 }}>Month<input type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} /></label>
        <div className="tw">
          <table>
            <thead><tr><th>Name</th><th>✓ Present</th><th>½ Half day</th><th>✕ Absent</th><th>🌴 Leave</th><th>Attendance</th></tr></thead>
            <tbody>
              {team.map((c: any) => { const t = attendTally(mine, month, String(c.id)); return (
                <tr key={c.id}><td>{c.name}</td><td>{t.P}</td><td>{t.H}</td><td>{t.A}</td><td>{t.L}</td><td>{t.pct === null ? '—' : `${t.pct}%`}</td></tr>
              ); })}
            </tbody>
          </table>
        </div>
        <small className="mu">Attendance is of the days marked; a half day counts as half.</small>
      </Card>
    </>
  );
}

export function Contacts({ teamOnly = false, designationOnly = false, organizationRole }: { teamOnly?: boolean; designationOnly?: boolean; organizationRole?: 'All' | 'Lead' | 'Customer' }) {
  const scope = useScope();
  const { S, list, add, patch, del, readOnly } = useStore();
  const [ledger, setLedger] = useState<any>(null);
  const conPage = useContactPage();
  const [showArch, setShowArchState] = useState(false);
  useEffect(() => { try { setShowArchState(localStorage.getItem('lifemgr-con-arch') === '1'); } catch {} }, []);
  const setShowArch = (v: boolean) => { setShowArchState(v); try { localStorage.setItem('lifemgr-con-arch', v ? '1' : '0'); } catch {} };
  // no nickname: the first word of the name (Ramesh Kumar → Ramesh)
  const firstWord = (n: any) => String(n || '').trim().split(/\s+/)[0] || '';
  // saved with a 🍼 Born in place / 🏠 living address but no country / state / city: worked out from it
  const PLACE_FILL: [string, string, string, string][] = [['bplace', 'bcountry', 'bstate', 'bcity'], ['addr', 'lcountry', 'lstate', 'lcity']];
  const bornFill = async (c: any, before?: any) => {
    for (const [pl, co, st, ci] of PLACE_FILL) {
      if (!c[pl] || (c[co] && c[st] && c[ci]) || (before && before[pl] === c[pl] && c[co])) continue;
      const { regionOfPlace } = await import('@/lib/geo');
      const g = await regionOfPlace(c[pl]);
      if (g) patch('con', c.id, { ...(c[co] ? {} : { [co]: g.country }), ...(c[st] ? {} : { [st]: g.state }), ...(c[ci] ? {} : { [ci]: g.city }) });
    }
  };
  // the nickname filled in for you (first name, plus Sir / Ma'am): kept up to date, while one you typed is left alone
  // 💰 "Add in budget?": ticked, the contact has one budget item (kept up to date, and picking up one already there under their name); unticked, one it made goes, unless expenses use it
  const budOfCon = (c: any) => list('bud').find((b: any) => String(b.conId || '') === String(c.id));
  const toBudget = (c: any) => {
    const have = budOfCon(c);
    if (!c.inBud) {
      if (!have) return;
      if (have.madeByCon && !list('exp').some((e: any) => String(e.bud) === String(have.id))) del('bud', have.id);
      else patch('bud', have.id, { conId: '' });
      return;
    }
    const match = have || findPayBudget(list('bud'), c);
    if (match) {
      if (budgetRoleName(c)) patch('bud', match.id, { ...payPatch(c, match), conId: '' });
      else patch('bud', match.id, { ...payPatch(c, match), conId: c.id });
      return;
    }
    add('bud', budgetFromContact(c, Date.now() + 9, bizCatList(list, [])));
  };
  const nickFill = (c: any) => {
    const first = firstWord(c.name);
    if (!first) return;
    const nick = String(c.nick || '').trim(), title = titleOf(c, S.me?.dob);
    const auto = !nick || [first, `${first} Sir`, `${first} Ma’am`, `${first} Ma'am`, `${first} Bhaiya`].includes(nick);
    const want = title ? `${first} ${title}` : first;
    if (auto && nick !== want) patch('con', c.id, { nick: want });
  };
  // contacts saved before this get theirs once
  useEffect(() => { list('con').forEach((c: any) => nickFill(c)); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // family links set on one contact are added to the other (e.g. Sunil's brother Kaushal: Kaushal lists Sunil too)
  const famPatch = (fixes: Map<string, Record<string, string[]>>) => fixes.forEach((fs, id) => { const c = list('con').find((x: any) => String(x.id) === id); if (c) patch('con', c.id, fs); });
  // …both ways, then brothers and sisters share their parents (worked out on the contacts as they'll be after the first)
  const famAll = (changes: [any, any][]) => {
    const cons = list('con').map((c: any) => changes.find(([, a]) => a && String(a.id) === String(c.id))?.[1] || c);
    const both = familyFixes(cons, changes);
    famPatch(mergeFixes(both, siblingFixes(withFixes(cons, both))));
  };
  const famSync = (before: any, after: any) => famAll([[before, after]]);
  // links set before they went both ways (or before siblings shared parents) get filled in, once per visit
  useEffect(() => { famAll(list('con').filter((c: any) => FAMILY.some((f) => linkIds(c, f).length)).map((c: any) => [null, c] as [any, any])); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // in the personal list: personal and both-sides contacts (older ones without a side: those without a business)
  const personal = (c: any) => (c.side ? c.side !== 'Professional' : !bizIds(c).length);
  // ⚡ each contact's money in and out, grouped once (not searched again for every contact)
  const incs = list('inc'), exps = list('exp');
  const ledgerIx = useMemo(() => { const m = new Map<string, any[]>(); [...incs, ...exps].forEach((r: any) => { if (r.con == null || r.con === '') return; const k = String(r.con); const a = m.get(k); if (a) a.push(r); else m.set(k, [r]); }); return m; }, [incs, exps]);
  const ledgerOf = (c: any) => ledgerIx.get(String(c.id)) || [];
  const [chartMode, setChartMode] = useChartMode('rel');
  // 🗄️ archived contacts are kept (and still linked from expenses, tasks…) but left out of the lists, analytics and birthdays
  const cs = list('con').filter((c: any) => !c.arch);
  const soon = cs
    .filter((c: any) => c.bday && !c.died)
    .map((c: any) => ({ n: c.name, d: daysUntilAnnual(c.bday) }))
    .filter((x: any) => x.d <= 30)
    .sort((a: any, b: any) => a.d - b.d);

  // 📊 analytics for one tab's contacts: '*' all, '' personal, else a business's
  const scoped = useScopedList();
  const conAnalytics = (biz: string, workRole?: 'Lead' | 'Customer' | 'Team' | 'Vendor' | 'Operator' | 'Broker', teamStatus?: TeamStatus) => {
    const cs = scoped('con').filter((c: any) => !c.arch && inTeamStatus(c, teamStatus) &&
      ((biz === '*' || (biz ? inBiz(c, biz) : personal(c))) && (!workRole || hasWorkRole(c, workRole)))
    );
    const count = (get: (c: any) => string, norm?: boolean) => {
      const o: Record<string, number> = {};
      cs.forEach((c: any) => {
        let v = String(get(c) || '').trim();
        if (!v) return;
        if (norm) v = titleCase(v);
        o[v] = (o[v] || 0) + 1;
      });
      return o;
    };
    const countries = count((c) => c.bcountry, true);
    const states = count((c) => c.bstate, true);
    const cities = count((c) => c.bcity, true);
    // each designation a contact has counts once
    const desigs: Record<string, number> = {};
    cs.forEach((c: any) => new Set(desigsOf(c).map(titleCase)).forEach((v) => { desigs[v] = (desigs[v] || 0) + 1; }));
    // each relation a contact has counts once (personal and professional)
    const relations: Record<string, number> = {};
    cs.forEach((c: any) => [...[].concat(c.rel || []), ...[].concat(c.prel || [])].forEach((v: any) => { if (v) relations[v] = (relations[v] || 0) + 1; }));
    const genders = count((c) => c.gender);
    // the place first met at (Met first at), by its name in Lists › Places
    const metAt = count((c) => (c.metAt ? list('plc').find((p: any) => String(p.id) === String(c.metAt))?.title || '' : ''));
    const alive = { Living: cs.filter((c: any) => !c.died).length, 'Passed away': cs.filter((c: any) => c.died).length };
    const byMonth = (field: string, skip?: (c: any) => boolean) => {
      const m = Array(12).fill(0);
      cs.forEach((c: any) => { if (c[field] && !skip?.(c)) m[+c[field].slice(5, 7) - 1]++; });
      return m;
    };
    // ages of living contacts with a birthday
    const t = new Date(today() + 'T12:00');
    const ages = cs
      .filter((c: any) => c.bday && !c.died)
      .map((c: any) => {
        const b = new Date(c.bday + 'T12:00');
        return t.getFullYear() - b.getFullYear() - (t < new Date(t.getFullYear(), b.getMonth(), b.getDate()) ? 1 : 0);
      })
      .filter((a: number) => a >= 0);
    const avgAge = ages.length ? ages.reduce((a: number, b: number) => a + b, 0) / ages.length : 0;
    return (
          <>
            <div className="an-bar">
              <span className="mu" style={{ fontSize: 13 }}>Show charts as</span>
              <ChartModeToggle mode={chartMode} setMode={setChartMode} />
            </div>
            <Stats>
              <Stat l="👥 Total contacts" v={cs.length} />
              <Stat l="🎂 Average age" v={ages.length ? `${avgAge.toFixed(1)} yrs` : '—'} s={ages.length ? `youngest ${Math.min(...ages)} · oldest ${Math.max(...ages)} · ${ages.length} with a birthday` : 'Add birthdays to see this'} />
              <Stat l="🌍 Countries" v={Object.keys(countries).length} />
              <Stat l="🗺️ States" v={Object.keys(states).length} />
              <Stat l="🏙️ Cities" v={Object.keys(cities).length} />
            </Stats>
            <div className="pie-grid">
              <Pie mode={chartMode} title="🌍 By country" data={countries} />
              <Pie mode={chartMode} title="🗺️ By state" data={states} />
              <Pie mode={chartMode} title="🏙️ By city" data={cities} />
              <Pie mode={chartMode} title="💼 By designation" data={desigs} />
              <Pie mode={chartMode} title="🤝 By relationship type" data={relations} />
              <Pie mode={chartMode} title="⚧️ By gender" data={genders} />
              <Pie mode={chartMode} title="📍 By place first met" data={metAt} />
              <Pie mode={chartMode} title="🕊️ Living vs passed away" data={cs.length ? alive : {}} />
            </div>
            <div className="an-grid">
              <MonthCols title="🎂 Birthdays by month" months={byMonth('bday', (c) => !!c.died)} unit={['birthday', 'birthdays']} />
              <MonthCols title="💍 Marriage anniversaries by month" months={byMonth('anniv')} unit={['anniversary', 'anniversaries']} />
            </div>
            <p className="mu" style={{ fontSize: 12 }}>Each chart leaves out contacts with that detail empty. Average age counts living contacts with a birthday.</p>
          </>
    );
  };

  // a business's or a job's (wk:id) name, for its tab
  const tabName = (id: string) => (id.startsWith('wk:') ? jobLabel(list('wk').find((j: any) => `wk:${j.id}` === id) || {}) : list('biz').find((b: any) => String(b.id) === id)?.name || '');
  // whose contacts a tab shows, archived or not
  const inConTab = (c: any, biz?: string, workRole?: 'Lead' | 'Customer' | 'Team' | 'Vendor' | 'Operator' | 'Broker', teamStatus?: TeamStatus) => inTeamStatus(c, teamStatus) && (biz === '*' || (biz ? inBiz(c, biz) : personal(c))) && (!workRole || (workRole === 'Customer' ? isBizRel(c, 'Customer') : hasWorkRole(c, workRole)));
  const conList = (biz?: string, workRole?: 'Lead' | 'Customer' | 'Team' | 'Vendor' | 'Operator' | 'Broker', archived?: boolean, teamStatus?: TeamStatus) => (
    <>
      {soon.length && !archived ? (
        <Card title="🎂 Upcoming birthdays">
          {soon.map((x: any) => <div key={x.n + x.d}>{x.n} — {x.d ? `in ${x.d} days` : 'today!'}</div>)}
        </Card>
      ) : null}
      {archived ? null : <ContactsIO />}
      <Crud
        key={`${archived ? 'archived-' : ''}${biz || 'personal'}-${workRole || 'all'}-${teamStatus || 'all'}`}
        k="con"
        freeze
        editInName
        photoInTitle
        tableHide={['photo', 'gender', 'skills', 'langs', 'biz', 'ig', 'x', 'bplace', 'bcountry', 'bstate', 'bcity', 'lcountry', 'lstate', 'lcity', 'bday', 'anniv', 'died', 'notes', ...(scope === 'work' ? ['side', 'nick', 'close', 'addr'] : []), ...(workRole === 'Team' ? ['side', 'nick', 'addr', 'metOnline', 'met', 'known', 'metAt', 'via', 'last', 'followOn', 'org'] : [])]}
        tableHideExtras={workRole === 'Team' ? ['Follow-up'] : []}
        hideCols={workRole === 'Team' ? [] : ['teamStatus']}
        // how many contacts are listed (filters included), under the Name heading
        fieldTotals={{ name: (rows) => `${rows.length} contact${rows.length === 1 ? '' : 's'}` }}
        empty={biz === '*' ? 'Add the people who matter.' : biz ? `No contacts for ${tabName(biz) || 'this business'} yet — add suppliers, staff and customers.` : 'Add the people who matter.'}
        // personal contacts, or (biz) one business's — each in its own tab
        filter={(c) => !!c.arch === !!archived && inConTab(c, biz, workRole, teamStatus)}
        noAdd={archived}
        // 📤 Export: this tab's contacts (filters apply), or the ticked ones, to Excel, CSV or Google Sheets
        exportable={['Contacts', archived ? 'Archived' : biz === '*' ? 'All' : biz ? tabName(biz) || 'Business' : 'Personal', workRole ? `${workRole}s` : ''].filter(Boolean).join(' – ')}
        // "Sunita Sharma Ma’am", "Rohit Verma Bhaiya": the title after the name, in every view
        titleSuffix={(c) => (titleOf(c, S.me?.dob) ? ` ${titleOf(c, S.me?.dob)}` : null)}
        ownView={workRole === 'Team'
          ? { label: 'By role', ic: '⭐', first: true, render: (rows, act) => <TeamByRole rows={rows} onOpen={act.edit} /> }
          // 🎯 leads: also a 📋 Board, a column per lead status
          : [...(workRole === 'Lead' ? [contactLeadBoardView] : []), { label: 'Hierarchy', ic: '🌳', render: (rows, act) => <FamilyTree rows={rows} act={act} /> }]}
        // a new contact starts as Not so close, speaking Hindi and English (still editable); in a business's tab it's that business's
        defaults={{ langs: ['Hindi', 'English'], close: 'Not so close', budRec: 'Monthly', ...(biz && biz !== '*' ? { side: 'Professional', biz } : { side: scope === 'work' ? 'Professional' : 'Personal' }), ...(workRole ? { bizRel: workRole } : {}), ...(workRole === 'Vendor' ? { isVen: 'on' } : workRole === 'Team' ? { prel: ['Team'], teamStatus: teamStatus || 'Active' } : {}) }}
        editable
        confirmDelete="contact"
        prepEdit={(c) => { const b = budOfCon(c); return { ...c, bizRel: c.bizRel || ['Lead', 'Customer', 'Vendor', 'Team', 'Operator', 'Broker'].filter((role) => hasWorkRole(c, role as 'Lead' | 'Customer' | 'Vendor' | 'Team' | 'Operator' | 'Broker')) || '', inBud: !!b, budCost: b ? b.ideal || b.lim || '' : '', budRec: b?.rec || 'Monthly' }; }}
        onAdded={(c) => { toBudget(c); famSync(null, c); photoToGallery(c); nickFill(c); bornFill(c); syncBackLinks(list, patch, 'con', 'edu', 'people', null, c); }}
        onEdited={(b, c) => { toBudget(c); famSync(b, c); photoToGallery(c); nickFill(c); bornFill(c, b); syncBackLinks(list, patch, 'con', 'edu', 'people', b, c); }}
        onDeleted={(c) => { const b = budOfCon(c); if (b) patch('bud', b.id, { conId: '' }); syncBackLinks(list, patch, 'con', 'edu', 'people', c, null); }}
        onChange={(form, name) => {
          suggestGender(form, name);
          // 🍼 Born in / 🏠 Living in: the place found fills in the country, state and city below (still editable)
          const fill = PLACE_FILL.find(([pl]) => pl === name);
          if (fill) {
            const [pl, co, st, ci] = fill;
            const el = form.elements as any, v = String(el[pl]?.value || '');
            // looked up once typing pauses (or a suggestion is picked), not on every key
            clearTimeout(bornTimer);
            if (v.trim().length < 3) return;
            bornTimer = setTimeout(() => import('@/lib/geo').then(({ regionOfPlace }) => regionOfPlace(v)).then((g) => {
              if (!g || String(el[pl]?.value || '') !== v) return; // typed on since
              if (g.country && el[co]) setFieldValue(el[co], g.country);
              if (g.state && el[st]) setFieldValue(el[st], g.state);
              if (g.city && el[ci]) setTimeout(() => setFieldValue(el[ci], g.city), 50); // after the state's city list updates
            }).catch(() => {}), 700);
          }
        }}
        // 👤 click a contact: its own page (details, 💬 comments); ✏️ Edit there opens the form
        {...conPage.props}
        bulk={(rows, clear) => (
          <>
            <CopySelectedContacts contacts={rows} />
            <button type="button" className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }}
              onClick={() => { rows.forEach((c) => patch('con', c.id, { arch: !archived, edited: new Date().toISOString() })); clear(); }}>
              {archived ? `📤 Unarchive ${rows.length}` : `🗄️ Archive ${rows.length}`}
            </button>
            {archived ? null : (
              // 📞 keep in touch with everyone ticked, e.g. all your leads
              <select aria-label="Stay in touch" value="" onChange={(e) => { const v = e.target.value; if (!v) return; rows.forEach((c) => patch('con', c.id, { followEvery: v === '-' ? '' : v, edited: new Date().toISOString() })); clear(); }}>
                <option value="">📞 Stay in touch…</option>
                {Object.keys(FOLLOW_EVERY).map((o) => <option key={o}>{o}</option>)}
                <option value="-">Stop</option>
              </select>
            )}
            {archived ? null : <BulkContacts rows={rows} onDone={(after) => { after.forEach((c) => { nickFill(c); }); clear(); }} />}
          </>
        )}
        extra={[SOCIAL_COL('con'), { l: 'Follow-up', ic: '📞', cell: (c) => {
          const due = followDue(c, today());
          return due || c.followEvery ? <span className="follow"><small className={due && due <= today() ? 'late' : 'mu'}>{due ? fmtDate(due) : ''}</small><button type="button" className="fclear" onClick={() => patch('con', c.id, { last: today(), followOn: '', edited: new Date().toISOString() })}>✓ Spoke today</button></span> : null;
        } }, { l: 'Share', ic: '📤', cell: (c) => <ShareContact c={c} /> }, { l: 'Introduced', ic: '🧑‍🤝‍🧑', cell: (c) => {
          // the contacts this one is the "Met reference of"
          const met = list('con').filter((x: any) => String(x.via || '') === String(c.id));
          return met.length ? met.map((x: any) => <button key={x.id} type="button" className="tag" style={{ cursor: 'pointer', border: 0 }} onClick={(e) => { e.stopPropagation(); setLedger(x); }}>{x.name}</button>) : null;
        } }, { l: 'Ledger', ic: '📒', cell: (c) => { const n = ledgerOf(c).length; return <button type="button" className="fclear" onClick={() => setLedger(c)}>📒 {n ? `${n} entr${n === 1 ? 'y' : 'ies'}` : 'Ledger'}</button>; } }, { l: 'Time together', ic: '⏱️', cell: (c) => { const t = timeWith(list, c.name); return t.length ? <button type="button" className="fclear" onClick={() => setLedger(c)}>⏱️ {fmtDur(totalMins(t))}</button> : null; } }]}
      />
      {archived ? null : (() => {
        // 🗄️ this tab's archived contacts, in their own section at the bottom, folded away until opened
        const n = list('con').filter((c: any) => c.arch && inConTab(c, biz, workRole, teamStatus)).length;
        return n ? (
          <div className="done-sec">
            <button type="button" className="done-h" aria-expanded={showArch} onClick={() => setShowArch(!showArch)}>
              <span>{showArch ? '▾' : '▸'}</span> 🗄️ Archived ({n})
            </button>
            {showArch ? conList(biz, workRole, true, teamStatus) : null}
          </div>
        ) : null;
      })()}
      {ledger && !archived ? <Ledger contact={ledger} onClose={() => setLedger(null)} /> : null}
      {archived ? null : conPage.page}
    </>
  );
  const teamStatusTabs = (biz: string) => {
    const page = (status: TeamStatus) => <ListOrAnalytics key={status} list={conList(biz, 'Team', false, status)} analytics={conAnalytics(biz, 'Team', status)} />;
    return <Tabbed key={`team-${biz}`} label="✅ Active" main={page('Active')} more={[
      ['📝 Applicant', page('Applicant')],
      ['🚪 Left', page('Left')],
      ['🗓️ Attendance', <Attendance key={`attendance-${biz}`} biz={biz} />],
    ]} />;
  };
  // a business's tab: the ones set to have one, and any other open business you've saved contacts for
  const bizTabs = organizationRole ? list('biz') : list('biz').filter((b: any) => tabBiz(list).includes(b) || (!['Closed', 'Sold'].includes(b.status) && [...list('con'), ...list('ven')].some((c: any) => !c.arch && inBiz(c, b.id))));
  // and a job's tab (e.g. Cofynd) once you've saved contacts for it
  const jobTabs = list('wk').filter((w: any) => organizationRole || [...list('con'), ...list('ven')].some((c: any) => !c.arch && inBiz(c, `wk:${w.id}`)));
  const allWorkTabs = [...bizTabs.map((b: any) => ({ id: String(b.id), name: b.name })), ...jobTabs.map((w: any) => ({ id: `wk:${w.id}`, name: w.company || 'Job' }))];
  const workTabs = organizationRole === 'All' ? allWorkTabs.filter((work) => list('con').some((c: any) => !c.arch && inBiz(c, work.id))) : allWorkTabs;
  if (organizationRole) {
    if (!workTabs.length) return <Empty>{organizationRole === 'Lead' ? 'No leads linked to a business or job yet.' : organizationRole === 'Customer' ? 'No customers linked to a business or job yet.' : 'No work contacts linked to a business or job yet.'}</Empty>;
    const page = (work: { id: string; name: string }) => <ListOrAnalytics key={work.id} list={conList(work.id, organizationRole === 'All' ? undefined : organizationRole)} analytics={conAnalytics(work.id, organizationRole === 'All' ? undefined : organizationRole)} />;
    const [first, ...rest] = workTabs;
    return <Tabbed label={`🏢 ${first.name}`} main={page(first)} more={rest.map((work) => [`🏢 ${work.name}`, page(work)] as [string, ReactNode])} />;
  }
  if (designationOnly) return <ListOrAnalytics list={conList('*', 'Team')} analytics={conAnalytics('*', 'Team')} />;
  if (teamOnly) {
    const teamTabs = workTabs.filter((work) => list('con').some((c: any) => !c.arch && inBiz(c, work.id) && hasWorkRole(c, 'Team')));
    if (!teamTabs.length) return <Empty>Add a company or job to a team contact to see it here.</Empty>;
    const [first, ...rest] = teamTabs;
    const teamPage = (work: { id: string; name: string }) => (
      teamStatusTabs(work.id)
    );
    return (
      <Tabbed
        label={`🏢 ${first.name}`}
        main={teamPage(first)}
        more={rest.map((work) => [`🏢 ${work.name}`, teamPage(work)] as [string, ReactNode])}
      />
    );
  }
  return (
    <Tabbed
      // next to a business's tab, the main one is your personal list
      label={workTabs.length > 0 ? '👤 Personal' : 'Contacts'}
      main={<Tabbed label="🗂️ All" main={<ListOrAnalytics list={conList()} analytics={conAnalytics('')} />} more={[
        ['👤 Vendor People', <ListOrAnalytics key="personal-vendors" list={<><Hint>People at your personal vendors. Link their vendor using the Organization field.</Hint>{conList(undefined, 'Vendor')}</>} analytics={conAnalytics('', 'Vendor')} />],
      ]} />}
      // always: 🗂️ All, then 👤 Personal, then each business
      before={workTabs.length ? [['🗂️ All', <ListOrAnalytics key="all" list={conList('*')} analytics={conAnalytics('*')} />]] : undefined}
      more={[...workTabs.map((b) => [`🏢 ${b.name}`, (
        <Tabbed key={b.id}
          label="🗂️ All"
          main={<ListOrAnalytics list={conList(b.id)} analytics={conAnalytics(b.id)} />}
          analytics={conAnalytics(b.id)}
          more={([
            ['🎯 Leads', <ListOrAnalytics key="leads" list={conList(b.id, 'Lead')} analytics={conAnalytics(b.id, 'Lead')} />],
            // 🏢 organizations (Lists › Organization) that are this business's leads / customers, beside the people
            ['🏢 Lead (company)', <VendorDirectory key="lead-co" business={b.id} role="Lead" />],
            ['🛒 Customers', <ListOrAnalytics key="customers" list={conList(b.id, 'Customer')} analytics={conAnalytics(b.id, 'Customer')} />],
            ['🏢 Customer (company)', <VendorDirectory key="cust-co" business={b.id} role="Customer" />],
            ['⚙️ Operators', <ListOrAnalytics key="operators" list={conList(b.id, 'Operator')} analytics={conAnalytics(b.id, 'Operator')} />],
            ['🤝 Brokers', <ListOrAnalytics key="brokers" list={conList(b.id, 'Broker')} analytics={conAnalytics(b.id, 'Broker')} />],
            ['👥 Team', teamStatusTabs(b.id)],
            ['👤 Vendor People', <ListOrAnalytics key="vendor-people" list={<><Hint>People who work at your vendor organizations. Link each person using the Organization field.</Hint>{conList(b.id, 'Vendor')}</>} analytics={conAnalytics(b.id, 'Vendor')} />],
          ] as [string, ReactNode][])}
        />
      )] as [string, ReactNode]),
        ['🙏 Grateful', <GratefulContacts key="grateful" />],
        ...(!readOnly ? [['📄 Templates', <PersonNoteTemplates collection="con" />] as [string, ReactNode]] : []),
      ]}
    />
  );
}

type PeopleInteraction = { id: number | string; date: string; person: string; time?: string; notes?: string };

const interactionDay = (date: string) => /^(\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01]))(?:$|[T ])/.exec(date)?.[1] ?? '';

function PeopleLoggerCalendar({ rows, onEdit, onAdd }: {
  rows: PeopleInteraction[];
  onEdit: (row: PeopleInteraction) => void;
  onAdd: (defaults: Record<string, string>) => void;
}) {
  const [pickedDate, setDate] = useState<string | null>(null);
  const currentDay = today();
  const byDate = new Map<string, PeopleInteraction[]>();
  const latestByMonth = new Map<string, string>();
  let latest = '';
  for (const row of rows) {
    const day = interactionDay(row.date);
    if (!day) continue;
    const month = day.slice(0, 7);
    if (day > (latestByMonth.get(month) || '')) latestByMonth.set(month, day);
    if (day > latest) latest = day;
    const entries = byDate.get(day) || [];
    entries.push(row);
    byDate.set(day, entries);
  }
  const date = pickedDate ?? (byDate.has(currentDay) ? currentDay : latestByMonth.get(currentDay.slice(0, 7)) || latest || currentDay);
  const month = date.slice(0, 7);
  const first = new Date(month + '-01T12:00');
  const year = first.getFullYear(), index = first.getMonth();
  const days = new Date(year, index + 1, 0).getDate();
  const selected = [...(byDate.get(date) || [])].sort((a, b) => (a.time || '24:00').localeCompare(b.time || '24:00'));
  const openMonth = (month: string) => setDate(latestByMonth.get(month) || month + '-01');
  const move = (delta: number) => openMonth(ld(new Date(year, index + delta, 1, 12)).slice(0, 7));

  return (
    <>
      <section className="card finance-calendar" aria-label="People logger calendar">
        <div className="cn">
          <button type="button" className="fclear" aria-label="Previous month" onClick={() => move(-1)}>‹</button>
          <input type="month" aria-label="Interaction month" value={month} onChange={(e) => { if (e.target.value) openMonth(e.target.value); }} />
          <button type="button" className="fclear" aria-label="Next month" onClick={() => move(1)}>›</button>
          <button type="button" className="fclear" onClick={() => setDate(today())}>Today</button>
        </div>
        <div className="finance-calendar-grid">
          {weekDays().map((day) => <div key={day} className="finance-calendar-weekday">{day.slice(0, 3)}</div>)}
          {Array.from({ length: weekPos(first) }, (_, i) => <div key={i} aria-hidden="true" />)}
          {Array.from({ length: days }, (_, i) => {
            const day = `${month}-${String(i + 1).padStart(2, '0')}`;
            const entries = byDate.get(day) || [];
            const count = entries.length;
            return (
              <button type="button" key={day} className={`finance-calendar-day${count ? ' has-total' : ''}${day === currentDay ? ' is-today' : ''}`} data-past={day < currentDay || undefined}
                aria-label={`${fmtDate(day)}, ${count} interaction${count === 1 ? '' : 's'}`} aria-pressed={day === date}
                title={entries.map((row) => row.person).join('\n') || undefined}
                style={day === date ? { background: 'var(--acs)', borderColor: 'var(--ac)' } : undefined} onClick={() => setDate(day)}>
                <time dateTime={day}>{i + 1}</time>
                {entries.slice(0, 2).map((row) => (
                  <span key={row.id} style={{ maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{row.person}</span>
                ))}
                {count > 2 ? <span>+${count - 2} more</span> : null}
              </button>
            );
          })}
        </div>
      </section>
      <Card title={fmtDate(date)}>
        <button type="button" className="btn" onClick={() => onAdd({ date })}>＋ Log an interaction on this date</button>
        {selected.length ? selected.map((row) => (
          <div className="row" key={row.id}>
            <div>
              <button type="button" className="lk" onClick={() => onEdit(row)}>{row.person}</button>
              {row.notes ? <div className="mu">{row.notes}</div> : null}
            </div>
            {row.time ? <span className="mu">{fmtTime(row.time)}</span> : null}
          </div>
        )) : <p className="mu">No interactions on this date.</p>}
      </Card>
    </>
  );
}

function PeopleLoggerAnalytics({ rows }: { rows: PeopleInteraction[] }) {
  const now = today();
  const currentYear = now.slice(0, 4);
  const dated = rows.flatMap((row) => {
    const date = interactionDay(row.date);
    return date ? [{ ...row, date }] : [];
  });
  const loggedYears = [...new Set(dated.map((row) => row.date.slice(0, 4)))].sort().reverse();
  const years = [...new Set([currentYear, ...loggedYears])].sort().reverse();
  const [selectedYear, setSelectedYear] = useState('');
  const year = years.includes(selectedYear) ? selectedYear : loggedYears.includes(currentYear) ? currentYear : loggedYears[0] ?? currentYear;
  const months = Array<number>(12).fill(0);
  const days = new Set<string>();
  const people = new Map<string, { name: string; count: number; last: string }>();
  let total = 0;
  for (const row of dated) {
    if (!row.date.startsWith(year + '-')) continue;
    total++;
    months[Number(row.date.slice(5, 7)) - 1]++;
    days.add(row.date);
    const key = nameKey(row.person);
    if (!key) continue;
    const previous = people.get(key);
    if (previous) {
      previous.count++;
      if (row.date > previous.last) previous.last = row.date;
    } else people.set(key, { name: row.person.trim(), count: 1, last: row.date });
  }
  const ranked = [...people.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  return (
    <section aria-label="People logger analytics">
      <div className="cn">
        <label>Year <select value={year} onChange={(event) => setSelectedYear(event.target.value)}>
          {years.map((option) => <option key={option}>{option}</option>)}
        </select></label>
      </div>
      <Stats>
        <Stat l="Interactions logged" v={total} />
        <Stat l="People logged" v={people.size} />
        <Stat l="Days with interactions" v={days.size} />
      </Stats>
      {total > 0 ? <>
        <MonthCols title="Interactions by month" months={months} unit={['interaction', 'interactions']} currentMonth={year === currentYear ? Number(now.slice(5, 7)) - 1 : -1} />
        {ranked.length ? <Card title="Most logged people">
          <div className="tw">
            <table aria-label="Interactions by person">
              <thead><tr><th scope="col">Person</th><th scope="col">Interactions</th><th scope="col">Last interaction</th></tr></thead>
              <tbody>{ranked.map((person) => (
                <tr key={nameKey(person.name)}><th scope="row">{person.name}</th><td>{person.count}</td><td>{fmtDate(person.last)}</td></tr>
              ))}</tbody>
            </table>
          </div>
        </Card> : null}
      </> : <Empty>No interactions logged in {year}.</Empty>}
    </section>
  );
}

export function PeopleLogger() {
  return (
    <Crud k="peopleLog" editable dayBreak="date" confirmDelete="interaction"
      addLabel="Log an interaction" empty="No interactions logged yet." tableOrder={['person', 'date', 'time', 'notes']}
      ownView={[
        { label: 'Calendar', ic: '📅', showEmpty: true, render: (rows, act) => <PeopleLoggerCalendar rows={rows} onEdit={act.edit} onAdd={act.add} /> },
        { label: 'Analytics', ic: '📊', showEmpty: true, render: (rows) => <PeopleLoggerAnalytics rows={rows} /> },
      ]} />
  );
}

export function Team() {
  return <Contacts teamOnly />;
}

export function Designations() {
  return <Contacts designationOnly />;
}
