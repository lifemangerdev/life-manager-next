'use client';
import { DOC_WORD_LABEL } from '@/lib/docWord';
import { ComponentType, ReactNode, useEffect, useRef, useState } from 'react';
import { DOC_LINKS, inBiz, onSide, Side, sideDefaults, tabBiz } from '@/lib/config';
import { Card, Empty, FullView, LinkOut, MaskCell, Popup, Tabbed } from '../ui';
import { useScope } from '@/lib/scope';
import { attDB, useStore } from '@/lib/store';
import { fmtDate, maskLast4 } from '@/lib/util';
import { AttImg, AttQuickActs, copyAtt, Crud, isUrl, RichText } from '../Crud';
import { PassportPhotos } from './photos';
import { BUSINESS_PLAN, businessPlanOwner, businessPlanOwners, withBusinessPlans } from '@/lib/businessPlans';
import { BizPlan } from '../WorkPage';

// `id`: when one collection has two sections (💼 work government docs are custom documents ticked 🏛️ Government)
type DocSection = { k: string; id?: string; t: string; i: string; empty: string; page?: ComponentType; only?: (r: any) => boolean; defaults?: Record<string, any> };
/** 💼 A work custom document ticked 🏛️ Government (GST, company PAN, licences…): it sits with the government docs. */
// 💼 the business's own document sections: each a custom document of its 🗂️ Type, for work
const RENT_AGREEMENT = 'Rent / Lease Agreement';
const RENT_AGREEMENT_ID = 'wrent';
export const WORK_DOC_TYPES: [string, string, string][] = [
  ['wgst', 'GST Certificate', '🧾'], ['wnoc', 'NOC', '📝'], [RENT_AGREEMENT_ID, RENT_AGREEMENT, '🏠'],
  ['welec', 'Electricity Bill', '💡'], ['wwifi', 'Wi-Fi Bill', '📶'], ['wreg', 'Company Registration Doc', '🏢'], ['wtm', 'Trademark Doc', '™️'], ['wpitch', 'Pitch Deck', '📊'], ['wproforma', 'Proforma Invoice', '📃'], ['wbrochure', 'One-page Brochure', '📰'],
  ['wbplan', BUSINESS_PLAN, '📝'],
];
const CANCELLED_CHEQUE = 'Cancelled Cheque';
const sharedDocumentType = (r: any) => r.dtype === CANCELLED_CHEQUE || r.dtype === RENT_AGREEMENT;
const rentAgreement: DocSection = {
  k: 'cdoc', id: RENT_AGREEMENT_ID, t: RENT_AGREEMENT, i: '🏠', empty: 'No rent agreements added.',
  only: (row) => row.dtype === RENT_AGREEMENT, defaults: { dtype: RENT_AGREEMENT, title: RENT_AGREEMENT },
};
const WORK_TYPE_NAMES = WORK_DOC_TYPES.map(([, t]) => t);
const workTyped = (r: any) => WORK_TYPE_NAMES.includes(r.dtype) && onSide(r, 'work');
const workGov = (r: any) => !!r.gov && onSide(r, 'work') && !workTyped(r) && !sharedDocumentType(r);

// All document types live on one page, divided into 🏛️ Government docs and 📁 Other docs
const DOC_GROUPS: { g: string; i: string; items: DocSection[] }[] = [
  {
    g: 'Government docs', i: '🏛️',
    items: [
      { k: 'adh', t: 'Aadhaar Card', i: '🪪', empty: 'No Aadhaar card added.' },
      { k: 'pan', t: 'PAN Card', i: '💳', empty: 'No PAN card added.' },
      { k: 'vid', t: 'Voter ID', i: '🗳️', empty: 'No Voter ID added.' },
      { k: 'psp', t: 'Passport', i: '🛂', empty: 'No passport added.' },
      { k: 'dlc', t: 'Driving Licence', i: '🚗', empty: 'No driving licence added.' },
      { k: 'bcert', t: 'Birth Certificate', i: '📜', empty: 'No birth certificate added.' },
      { k: 'cdoc', id: 'wgov', t: 'Business Government Docs', i: '💼', empty: 'No business government documents yet — add the GST certificate, company PAN / TAN, Udyam, incorporation certificate, licences…', only: workGov, defaults: { gov: true } },
    ],
  },
  {
    g: 'Business docs', i: '💼',
    items: WORK_DOC_TYPES.map(([id, t, i]) => id === RENT_AGREEMENT_ID ? rentAgreement : ({ k: 'cdoc', id, t, i, empty: `No ${t} added yet.`, only: (r: any) => r.dtype === t && onSide(r, 'work'), defaults: { dtype: t, title: t } })),
  },
  {
    g: 'Other docs', i: '📁',
    items: [
      { k: 'cdoc', t: 'My Documents', i: '📄', empty: 'No custom documents yet — add insurance policies, agreements, warranties, certificates…', only: (r) => !workGov(r) && !workTyped(r) && !sharedDocumentType(r) },
      { k: 'cdoc', id: 'cancelled-cheque', t: CANCELLED_CHEQUE, i: '🏦', empty: 'No cancelled cheques added.', only: (r) => r.dtype === CANCELLED_CHEQUE, defaults: { dtype: CANCELLED_CHEQUE, title: CANCELLED_CHEQUE } },
      { k: 'msh', t: 'Formal Education Marksheets', i: '🎓', empty: 'No formal education marksheets added.' },
      { k: 'ppp', t: 'Passport-size Photos', i: '🖼️', empty: '', page: PassportPhotos },
    ],
  },
];

/** The soonest expiry (within 90 days, or already past) among saved documents, for a card's ⌛ badge. */
const expiry = (rows: any[]) => {
  const today = new Date(new Date().toDateString()).getTime();
  const days = rows.map((r) => r.expd || r.valid).filter(Boolean).map((d) => Math.round((new Date(String(d)).getTime() - today) / 864e5)).filter((d) => !isNaN(d) && d <= 90).sort((a, b) => a - b);
  return days.length ? { days: days[0] } : null;
};

/** Docs in tabs: 🗂️ All, 👤 Personal, 💼 Work. */
/** A document's name, as budget items show it. */
const docTitle = (k: string, r: any) => { const n = DOC_LINKS.find(([c]) => c === k)?.[1]; return String((typeof n === 'function' ? n(r) : n ? r[n] : '') || 'Document'); };
/** The budget item a document's "Add in budget?" creates. */
export const budgetFromDoc = (k: string, r: any, id: number) => {
  const cost = +r.budCost || 0;
  return { id, name: docTitle(k, r), share: r.share || 'Personal', biz: [].concat(r.biz ?? []), rec: 'One-time', qty: '1', kind: 'Service', nw: 'Need', docs: [`${k}:${r.id}`], madeByDoc: true, created: new Date().toISOString(), ...(cost ? { ideal: cost, lim: cost } : {}) };
};

const docFiles = (row: any) => {
  const front = row.frontPhoto || row.docImage || (String(row.att?.type || '').startsWith('image/') ? row.att : null);
  const back = row.backPhoto || null;
  const pdf = row.docPdf || (row.att?.type === 'application/pdf' ? row.att : null);
  return { image: front, front, back, pdf };
};

/** 🔗 a safe http(s) link saved on a document, if any. */
const docUrl = (row: any) => isUrl(String(row?.url || '')) ? String(row.url).trim() : '';

async function pdfPreview(pdf: any) {
  if (!pdf?.id || pdf.url) return null;
  const stored = await attDB.get(pdf.id);
  if (!stored?.data) return null;
  const { pdfjs } = await import('@/lib/docscan');
  const lib = await pdfjs();
  const bytes = Uint8Array.from(atob(stored.data.split(',')[1]), (char) => char.charCodeAt(0));
  const task = lib.getDocument({ data: bytes, isEvalSupported: false });
  try {
    const doc = await task.promise;
    const page = await doc.getPage(1);
    const size = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: Math.min(2, 800 / Math.max(size.width, size.height)) });
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    const context = canvas.getContext('2d');
    if (!context) return null;
    await page.render({ canvasContext: context, viewport }).promise;
    return canvas.toDataURL('image/jpeg', 0.85);
  } finally {
    await task.destroy();
  }
}

export async function docBudgetCover(row: any, id: string) {
  const { image, pdf } = docFiles(row);
  if (image) {
    const photo = await copyAtt(image, id);
    if (photo) return photo;
  }
  const data = await pdfPreview(pdf);
  if (!data) return null;
  const photo = { id, type: 'image/jpeg', name: `${pdf.name?.replace(/\.pdf$/i, '') || 'Document'} preview.jpg` };
  await attDB.put({ ...photo, data });
  return photo;
}

function DocPdfPreview({ pdf, revision }: { pdf: any; revision?: string }) {
  const [preview, setPreview] = useState('');
  useEffect(() => {
    let live = true;
    setPreview('');
    pdfPreview(pdf).then((data) => { if (live && data) setPreview(data); }).catch(() => {});
    return () => { live = false; };
  }, [pdf, revision]);
  return preview ? <img src={preview} alt="First page preview" /> : <span className="doc-thumb-ic" aria-hidden="true">📄</span>;
}

/** ⌛ how a document's expiry reads: expired, soon (within 90 days) or the date. */
const expiryOf = (r: any): { t: string; cls: string } | null => {
  const d = r.expd || r.valid;
  if (!d) return null;
  const days = Math.round((new Date(String(d)).getTime() - new Date(new Date().toDateString()).getTime()) / 864e5);
  if (isNaN(days)) return null;
  return days < 0 ? { t: `⌛ Expired ${fmtDate(String(d))}`, cls: 'tag bad' } : days <= 90 ? { t: `⌛ Expires in ${days} d`, cls: 'tag warn' } : { t: `⌛ Valid till ${fmtDate(String(d))}`, cls: 'tag' };
};

/**
 * 📄 An opened document type, as cards with separate document and photo previews, the name, the
 * number (hidden but the last 4, tap to show), who issued it, ⌛ expiry and 🖨️ / 🪪 ready, with 👁️ ⬇️ 📤 ✏️ always there.
 */
function DocCards({ k, rows, act, inBudget }: { k: string; rows: any[]; act: { edit: (r: any) => void; remove: (r: any) => void }; inBudget: (r: any) => boolean }) {
  if (!rows.length) return null;
  return (
    <div className="doc-cards">
      {rows.map((r) => {
        const { front, back, pdf } = docFiles(r);
        const documentFile = pdf || (String(r.att?.type || '').startsWith('image/') ? null : r.att);
        const exp = expiryOf(r), name = docTitle(k, r);
        const url = docUrl(r);
        const sub = [r.qual, r.board, r.year, r.kind, r.cls].filter(Boolean).join(' · ');
        return (
          <article key={r.id} className="doc-cardx">
            <div className="doc-previews">
              <section className="doc-file-panel" aria-label="Document file">
                <button type="button" className="doc-thumb" onClick={() => act.edit(r)} aria-label={`Edit document for ${name}`}>
                  <small className="doc-thumb-name">Document</small>
                  {pdf ? <DocPdfPreview key={pdf.id} pdf={pdf} revision={r.edited} />
                    : <span className="doc-thumb-ic" aria-hidden="true">{documentFile ? (documentFile.url ? '🔗' : '📎') : url ? '🔗' : '📄'}</span>}
                  <small className="doc-thumb-name">{documentFile ? documentFile.name || 'Attachment' : url ? 'Online link' : 'No document'}</small>
                </button>
                <div className="doc-file-acts"><AttQuickActs att={documentFile} name={`${name} document`} labeled /></div>
              </section>
              <section className="doc-file-panel" aria-label="Front photo">
                <button type="button" className="doc-thumb" onClick={() => act.edit(r)} aria-label={`Edit front photo for ${name}`}>
                  <small className="doc-thumb-name">Front photo</small>
                  {front ? <AttImg att={front} alt="Front photo" /> : <>
                    <span className="doc-thumb-ic" aria-hidden="true">🖼️</span>
                    <small className="doc-thumb-name">No front photo</small>
                  </>}
                </button>
                <div className="doc-file-acts"><AttQuickActs att={front} name={`${name} front photo`} labeled /></div>
              </section>
              <section className="doc-file-panel" aria-label="Back photo">
                <button type="button" className="doc-thumb" onClick={() => act.edit(r)} aria-label={`Edit back photo for ${name}`}>
                  <small className="doc-thumb-name">Back photo</small>
                  {back ? <AttImg att={back} alt="Back photo" /> : <>
                    <span className="doc-thumb-ic" aria-hidden="true">🖼️</span>
                    <small className="doc-thumb-name">No back photo</small>
                  </>}
                </button>
                <div className="doc-file-acts"><AttQuickActs att={back} name={`${name} back photo`} labeled /></div>
              </section>
            </div>
            <div className="doc-body">
              <b className="doc-name">{name}</b>
              {r.no && name !== String(r.no) ? <span className="doc-no"><MaskCell value={String(r.no)} hidden={maskLast4(r.no)} /></span> : null}
              {sub ? <span className="mu doc-sub">{sub}</span> : null}
              {r.by ? <span className="mu doc-sub">🏛️ {String(r.by)}</span> : null}
              {url ? <span className="doc-url"><LinkOut url={url}>🔗 Open document link</LinkOut></span> : null}
              <span className="doc-tags">
                {!r.updated ? <span className="tag warn">⚠️ Needs update</span> : null}
                {exp ? <span className={exp.cls}>{exp.t}</span> : null}
                {r.copy ? <span className="tag">🖨️ Copy ready</span> : null}
                {r.orig ? <span className="tag">🪪 Original ready</span> : null}
                {inBudget(r) ? <span className="tag">🎯 In budget</span> : null}
              </span>
            </div>
            <div className="doc-acts">
              <button type="button" className="x" title={`Edit ${name}`} aria-label={`Edit ${name}`} onClick={() => act.edit(r)}>✏️</button>
              <button type="button" className="x" title={`Delete ${name}`} aria-label={`Delete ${name}`} onClick={() => act.remove(r)}>🗑️</button>
            </div>
          </article>
        );
      })}
    </div>
  );
}

export function Docs() {
  const { list } = useStore();
  // 🗂️ All → 👤 Personal → 💼 Work (all of it) → 🏢 each business, then each job
  const owners: [string, string][] = [
    ...tabBiz(list).map((b: any) => [String(b.id), b.name || 'Business'] as [string, string]),
    ...list('wk').filter((w: any) => !w.end || w.end >= new Date().toISOString().slice(0, 10)).map((w: any) => [`wk:${w.id}`, w.company || 'Job'] as [string, string]),
  ];
  return <Tabbed label="👤 Personal" before={[['🗂️ All', <DocsSide key="all" side="*" />]]} main={<DocsSide key="life" side="life" />}
    more={[['💼 Work', <DocsSide key="work" side="work" />], ...owners.map(([id, name]) => [`🏢 ${name}`, <DocsSide key={`biz-${id}`} side="work" biz={id} />] as [string, ReactNode])]} />;
}

// 🏛️ Government docs are separate for 👤 personal (Aadhaar, PAN…, always your own) and 💼 work (business government docs);
// only custom documents can be for work
const WORK_DOCS = ['cdoc', 'wgov', 'cancelled-cheque', ...WORK_DOC_TYPES.map(([id]) => id)];

type FolderStyle = { name?: string; color?: string };

function EditDocFolder({ folder, style, onClose, onSave }: {
  folder: DocSection;
  style?: FolderStyle;
  onClose: () => void;
  onSave: (style: FolderStyle) => void;
}) {
  const [name, setName] = useState(style?.name || folder.t);
  const [color, setColor] = useState(style?.color || '');
  return (
    <Popup title="Edit folder" onClose={onClose}>
      <form onSubmit={(event) => {
        event.preventDefault();
        const next = name.trim();
        if (next) onSave({ ...(next !== folder.t ? { name: next } : {}), ...(color ? { color } : {}) });
      }}>
        <label>Folder name<input autoFocus required value={name} onChange={(event) => setName(event.target.value)} /></label>
        <label>Folder color<input type="color" value={color || '#64748b'} onChange={(event) => setColor(event.target.value)} /></label>
        {color ? <button type="button" className="fclear" onClick={() => setColor('')}>Default color</button> : null}
        <div className="modal-act">
          <button type="button" className="fclear" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn" disabled={!name.trim()}>Save folder</button>
        </div>
      </form>
    </Popup>
  );
}

function BusinessPlanDocs({ plans, readOnly, save, toggleWord }: { plans: any[]; readOnly?: boolean; save: (id: number, notes: string) => void; toggleWord: (id: number, checked: boolean) => void }) {
  const [editId, setEditId] = useState<number | null>(null);
  if (!plans.length) return <Empty>No business plans here yet.</Empty>;
  return <>{plans.map((plan) => {
    const { image, pdf } = docFiles(plan);
    const owner = businessPlanOwner(plan);
    return <Card key={plan.id}>
      <details>
        <summary><b>{plan.title}</b></summary>
        {owner ? <BizPlan bizKey={owner} /> : null}
        <label><input type="checkbox" checked={!!plan.inWords} disabled={readOnly} onChange={(event) => toggleWord(plan.id, event.target.checked)} /> {DOC_WORD_LABEL}</label>
        {editId === plan.id ? <form onSubmit={(event) => {
          event.preventDefault();
          save(plan.id, String(new FormData(event.currentTarget).get('notes') ?? ''));
          setEditId(null);
        }}>
          <label className="fnotes">Plan<textarea name="notes" rows={14} defaultValue={plan.notes || ''} /></label>
          <div className="modal-act">
            <button type="button" className="fclear" onClick={() => setEditId(null)}>Cancel</button>
            <button type="submit" className="btn">Save plan</button>
          </div>
        </form> : <>
          {plan.notes ? <RichText text={plan.notes} /> : null}
          {docUrl(plan) ? <LinkOut url={docUrl(plan)}>🔗 Open document link</LinkOut> : null}
          {pdf || plan.att ? <AttQuickActs att={pdf || plan.att} name={plan.title} labeled /> : null}
          {image && image !== plan.att ? <AttQuickActs att={image} name={`${plan.title} photo`} labeled /> : null}
          {!readOnly && (plan.notes || !owner) ? <button type="button" className="fclear" onClick={() => setEditId(plan.id)}>✏️ Edit document notes</button> : null}
        </>}
      </details>
    </Card>;
  })}</>;
}

export function DocsSide({ side, biz }: { side: Side; biz?: string }) {
  // 💼 Work, by tab or by the top switch, shows only what can be for work
  const scope = useScope();
  const workOnly = side === 'work' || scope === 'work';
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<DocSection | null>(null);
  const [editingFolder, setEditingFolder] = useState(false);
  const { S, list, patch, add, del, setKey, readOnly } = useStore();
  useEffect(() => {
    if (!workOnly || readOnly) return;
    const owners = businessPlanOwners(list);
    const rows = list('cdoc');
    const now = new Date();
    if (withBusinessPlans(rows, owners, now) !== rows) {
      setKey('cdoc', (current: any[] | undefined) => withBusinessPlans(current || [], owners, now));
    }
  }, [workOnly, readOnly, list, setKey]);
  const folderStyles: Record<string, FolderStyle> = S?.docFolderStyles || {};
  const folderStyle = (d: DocSection) => folderStyles[d.id || d.k];
  const folderName = (d: DocSection) => folderStyle(d)?.name || d.t;
  const words = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const matches = (d: DocSection, r?: any) => {
    const text = [folderName(d), d.t, r?.title, r?.no, r?.qual, r?.board, r?.year, r?.by, r?.url, r?.notes, ...(r?.tags || []), r?.frontPhoto?.name, r?.backPhoto?.name, r?.docImage?.name, r?.docPdf?.name, r?.att?.name].filter(Boolean).join(' ').toLocaleLowerCase();
    return words.every((word) => text.includes(word));
  };
  const personalOnly = !workOnly && (side === 'life' || scope === 'life');
  const groups = DOC_GROUPS.map((group) => {
    const items = group.items.filter((d) => {
      if (workOnly) return WORK_DOCS.includes(d.id || d.k) && d.id !== 'wgov';
      return !personalOnly || !(d.id === 'wgov' || WORK_DOC_TYPES.some(([id]) => id === d.id));
    });
    return { ...group, items: personalOnly && group.g === 'Other docs' ? [...items, rentAgreement] : items };
  }).filter((group) => group.items.length);
  const sided = (k: string) => WORK_DOCS.includes(k);
  const latestList = useRef(list);
  latestList.current = list;
  const coverRequests = useRef(new Map<string, string>());
  const fillBudgetCover = async (key: string, row: any, budgetId: number) => {
    const { image, pdf } = docFiles(row);
    if (!image && !pdf) { coverRequests.current.delete(key); return; }
    const id = `bud-${budgetId}-doc-cover-${crypto.randomUUID()}`;
    coverRequests.current.set(key, id);
    try {
      const photo = await docBudgetCover(row, id);
      if (!photo) return;
      const current = latestList.current('bud').find((budget) => budget.id === budgetId);
      if (coverRequests.current.get(key) === id && !current?.photo) patch('bud', budgetId, { photo });
      else if (!photo.url) await attDB.remove(id);
    } catch {
      // The document stays linked if the attachment is unavailable or the PDF cannot be rendered.
    } finally {
      if (coverRequests.current.get(key) === id) coverRequests.current.delete(key);
    }
  };
  const inSide = (k: string, r: any) => (!sided(k) || onSide(r, side)) && (scope === 'all' || !sided(k) || onSide(r, scope === 'work' ? 'work' : 'life')) && (!biz || !sided(k) || inBiz(r, biz)); // 🏢 a business's / job's tab: just its documents
  // 💼 work mode has no 🏛️ Government docs: a work document ticked Government shows in 📄 My Documents there
  const onlyOf = (d: DocSection) => (r: any) => (workOnly && d.k === 'cdoc' && !d.id ? !workTyped(r) && !sharedDocumentType(r) : !d.only || d.only(r));
  const rowsOf = (d: DocSection) => list(d.k).filter((r: any) => inSide(d.k, r) && onlyOf(d)(r));
  const shownGroups = groups.map((g) => ({ ...g, items: g.items.filter((d) => matches(d) || (!d.page && rowsOf(d).some((r: any) => matches(d, r)))) })).filter((g) => g.items.length);
  // documents saved in a group (on this tab)
  const savedIn = (grp: { items: DocSection[] }) => grp.items.reduce((n, d) => n + (d.page ? 0 : rowsOf(d).length), 0);
  const linkedBud = (k: string, r: any) => list('bud').filter((b: any) => ([] as string[]).concat(b.docs || []).includes(`${k}:${r.id}`));
  // 🎯 "Add in budget?": ticked, a budget item is made (or kept up to date) and linked both ways; unticked, one it made goes, unless expenses use it
  const toBudget = (k: string, r: any) => {
    const key = `${k}:${r.id}`, have = linkedBud(k, r), cost = +r.budCost || 0;
    if (r.inBud) {
      if (have.length) {
        const [budget] = have;
        if (cost) patch('bud', budget.id, { ideal: cost, lim: cost * (+budget.qty || 1), edited: new Date().toISOString() });
        if (!budget.photo) void fillBudgetCover(key, r, budget.id);
        return;
      }
      const id = Date.now() + 8;
      add('bud', budgetFromDoc(k, r, id));
      patch(k, r.id, { buds: [`bud:${id}`] });
      void fillBudgetCover(key, r, id);
      return;
    }
    coverRequests.current.delete(key);
    have.forEach((b: any) => {
      if (b.madeByDoc && !list('exp').some((e: any) => String(e.bud) === String(b.id))) del('bud', b.id);
      else patch('bud', b.id, { docs: ([] as string[]).concat(b.docs || []).filter((x) => x !== key) });
    });
    if (have.length) patch(k, r.id, { buds: [] });
  };
  // deleted: its budget item stays, without the link
  const unlink = (k: string, r: any) => {
    const key = `${k}:${r.id}`;
    coverRequests.current.delete(key);
    linkedBud(k, r).forEach((b: any) => patch('bud', b.id, { docs: ([] as string[]).concat(b.docs || []).filter((x) => x !== key) }));
  };
  // opens ticked when it's in the budget, with what it costs there
  const prep = (k: string) => (r: any) => { const b = linkedBud(k, r)[0]; return { ...r, inBud: !!b, budCost: b ? b.ideal || b.lim || '' : '' }; };
  const body = (d: DocSection) => d.id === 'wbplan'
    ? <BusinessPlanDocs plans={rowsOf(d).filter((row) => matches(d, row))} readOnly={readOnly}
      toggleWord={(id, inWords) => patch('cdoc', id, { inWords, edited: new Date().toISOString() })}
      save={(id, notes) => patch('cdoc', id, { notes, edited: new Date().toISOString() })} />
    : (d.page ? <d.page /> : <Crud key={`${side}-${biz || ''}-${d.id || d.k}`} k={d.k} filter={(r) => inSide(d.k, r) && onlyOf(d)(r) && matches(d, r)} defaults={sided(d.k) ? { ...sideDefaults(d.id === 'wgov' || ((d.id === 'cancelled-cheque' || d.id === RENT_AGREEMENT_ID) && workOnly) || WORK_DOC_TYPES.some(([id]) => id === d.id && id !== RENT_AGREEMENT_ID) ? 'work' : side), ...(biz ? { biz: [biz] } : {}), ...d.defaults } : d.defaults} empty={d.empty} editable confirmDelete={d.t} prepEdit={prep(d.k)} onAdded={(r) => toBudget(d.k, r)} onEdited={(_, r) => toBudget(d.k, r)} onDeleted={(r) => unlink(d.k, r)} ownView={{ label: 'Cards', ic: '🪪', only: true, render: (rows, act) => <DocCards k={d.k} rows={rows} act={act} inBudget={(r) => linkedBud(d.k, r).length > 0} /> }} extra={[{ l: 'Budget', ic: '🎯', cell: (r) => (linkedBud(d.k, r).length ? <span className="tag">🎯 In budget</span> : null) }]} />);
  return (
    <>
      <div className="lbar" role="search" aria-label="Search documents" style={{ gap: 8, marginBottom: 12 }}>
        <label style={{ flex: 1, minWidth: 0 }}>🔎 Search Docs
          <input type="search" aria-label="Search Docs" placeholder="Type, name, number, notes, file…" value={query} onChange={(e) => setQuery(e.target.value)} style={{ width: '100%', boxSizing: 'border-box', minWidth: 0 }} />
        </label>
        {query ? <button type="button" className="fclear" onClick={() => setQuery('')}>Clear search</button> : null}
      </div>
      {!shownGroups.length ? <p role="status">No documents match “{query.trim()}”. Try another search or clear it.</p> : null}
      {shownGroups.length > 1 && !words.length ? (
        <div className="dgrp-jump" role="navigation" aria-label="Document groups">
          {shownGroups.map((grp) => <a key={grp.g} href={`#dgrp-${side}-${grp.i}`} onClick={(e) => { e.preventDefault(); document.getElementById(`dgrp-${side}-${grp.i}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}>{grp.i} {grp.g} <span className="mu">({savedIn(grp)})</span></a>)}
        </div>
      ) : null}
      {shownGroups.map((grp) => (
        <section key={grp.g} id={`dgrp-${side}-${grp.i}`} className="dgrp-box" aria-label={grp.g}>
          <h2 className="dgrp">{grp.i} {grp.g} <span className="mu">({savedIn(grp)})</span></h2>
          {words.length ? grp.items.map((d) => (
            // 🔎 searching: the matching documents, right here
            <section key={d.id || d.k} id={`doc-${side}-${d.id || d.k}`} className="dsec">
              <h3>{d.i} {folderName(d)}</h3>
              {body(d)}
            </section>
          )) : (
            <div className="doc-grid">
              {grp.items.map((d) => {
                const rows = d.page ? [] : rowsOf(d), due = expiry(rows);
                const pending = rows.filter((row) => !row.updated).length;
                const color = folderStyle(d)?.color;
                const style = color ? { borderColor: color, backgroundColor: `color-mix(in srgb, ${color} 18%, var(--sf))` } : undefined;
                return (
                  <button style={style} key={d.id || d.k} type="button" className={`doc-card${rows.length || d.page ? ' has' : ''}`} onClick={() => setOpen(d)} aria-label={`Open ${folderName(d)}`}>
                    <span className="doc-ic" aria-hidden>{d.i}</span>
                    <b>{folderName(d)}</b>
                    <span className="mu">{d.page ? 'Photos' : rows.length ? `✅ ${rows.length} saved` : '＋ Not added yet'}</span>
                    {pending ? <span className="tag warn">⚠️ {pending} to update</span> : null}
                    {due ? <span className={`tag${due.days < 0 ? ' bad' : ''}`}>{due.days < 0 ? '⌛ Expired' : `⌛ Expires in ${due.days} d`}</span> : null}
                  </button>
                );
              })}
            </div>
          )}
        </section>
      ))}
      {open ? (
        <FullView title={`${open.i} ${folderName(open)}`} onClose={() => { setEditingFolder(false); setOpen(null); }}>
          {readOnly ? null : <div className="lbar"><button type="button" className="fclear" onClick={() => setEditingFolder(true)}>✏️ Edit folder</button></div>}
          {body(open)}
          {editingFolder ? <EditDocFolder folder={open} style={folderStyle(open)} onClose={() => setEditingFolder(false)} onSave={(style) => {
            setKey('docFolderStyles', { ...folderStyles, [open.id || open.k]: style });
            setEditingFolder(false);
          }} /> : null}
        </FullView>
      ) : null}
    </>
  );
}
