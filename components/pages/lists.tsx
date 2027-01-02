'use client';
import { stockAs, stockText } from '@/lib/budstock';
import { FormEvent, Fragment, ReactNode, useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import { sharedMap } from '@/lib/gmap';
import { buildRows, keyOf, matchField, nameFieldOf, rowsFromPaste, sheetCsvUrl } from '@/lib/importRows';
import { loadXlsx, registerSheet, type Sheet } from '@/lib/export';
import { ListExport } from '../ListExport';
import { InlineTableCell } from '../crud/InlineTableCell';
import { bearing, COMPASS_IC, compass, type Dist, fmtDist, lineMetres, nearestOf, useCoords, usePlaceDistances } from '@/lib/distance';
import { addressParts, googleMapsLinkFor } from '@/lib/geo';
import { ALL_BIZ, ALL_BIZ_LABEL, bizIds, BIZ_NATURES, C, Field, naturesOf, FEAT_STATUS, PROB_STATUS, isCustOrg, isEmailAccount, isLeadOrg, leadIc, leadStatus, isPinned, jobLabel, MOODS, NAV, onSide, PRODCAT_KEY, placeTitle, URGES, URGE_OUTCOMES, sectLabel, inBiz, PLATS, tabBiz, WATCH, WORK_CATS_KEY, workOptionLogo } from '@/lib/config';
import { autoSaver } from '@/lib/autosave';
import { activities, actLists, norm, REMOVED_ACTIVITY_KEYS, roleActivityNames } from '@/lib/activityList';
import { buildDatabaseRows, databaseRoute, DATABASE_PLACE_KINDS, DATABASE_SOURCES, filterDatabaseRows } from '@/lib/databaseList';
import { wordBudgetAttachmentIds } from '@/lib/wordBudget';
import { attDB, shrinkImage, useStore } from '@/lib/store';
import { cm, fmtDate, fmtMins, money, sumOf, today, ym, weekDays, weekPos, weekStartOf, ld } from '@/lib/util';
import { ArchivedFold, Card, ChartModeToggle, ListOrAnalytics, CopyBtn, MaskCell, Empty, FullView, InfoTip, Pie, Popup, Stat, Stats, Tabbed, useChartMode, useScopedList } from '../ui';
import { addInList, AddressInput, AttImg, PasswordInput, SearchPick, RichText, GroupedCards, readFileField, chipValues, copyAtt, Crud, findingIn, findInList, flatOptions, fmtStamp, Hint, linkedItems, RefMany, PicStrip, setChipValues, setFieldValue, LinkText, linkName, textOrder, takeFindInList, useDropdown } from '../Crud';
import { WordSubjectChips } from '../WordSubjectChips';
import { guessArea, guessSubjects } from '@/lib/guessarea';
import { changedRows, fillSubjectPhotos, syncSkillSubjects, syncSubjectSkills } from '@/lib/subjectSkill';
import { wordsContaining } from '@/lib/wordrelated';
import { IMPORT_TAG, parseWords, untouchedImports, wordRows } from '@/lib/wordimport';
import { coursePage, guessLanguage, isSpotifyTrack, linkPreview, mmss, spotifyTrack, ytDuration, ytId, ytInfo, ytThumb } from '@/lib/youtube';
import { HomeCard, NavCtx } from './home';
import { useScope } from '@/lib/scope';
import { VaultGate } from '../Vault';
import { isSealed } from '@/lib/vault';
import { PlacesAnalytics } from './placesAnalytics';
import { CardLinks, SortedToggle } from '../CardLinks';
import { matchingSoftware } from '@/lib/software';
import { catTxn, FIN_CATS_KEY, hasTwin, nameKey, PROD_CATS_KEY, prodCatNames, prodLabel, renameProdUses, syncTwin, topCat } from '@/lib/categories';
import { budgetOf } from './finance';
import { useBizAreas } from '../useBizAreas';
import { syncBackLinks } from '@/lib/backlinks';
import { regionOfPlace } from '@/lib/geo';
import { Comments, CopySelectedContacts, hasWorkRole, isBizRel, Ledger } from './people';
import { crsLink, fmtDur, minsOf, RUN_KEY, startTimerFor, startTimerForCourse, timeAtPlace, TimeSpent, totalMins } from './timer';
import { inertBox } from '@/lib/links';
import { setTabInUrl, slugify } from '@/lib/slug';
import { WordSpiderweb } from './WordSpiderweb';
import { DEFAULT_WORD_TEMPLATE, DEFAULT_SKILL_TEMPLATE, notesFromTemplate } from '@/lib/notesTemplate';
import { CourseNotes } from './notes';
import { cleanHtml, makeChecklist, runTool, JournalDayAssignment, JournalTemplateEditor, stampOnAt, TOOLBAR } from './planner';
import { fromBudget, fromPlace } from '@/lib/placeitems';
export { ActivityList } from './activities';
import { CategoryPage, lifeAreaGroups, openBtn, workAreaGroups } from '../CategoryPage';

type Extra = { l: string; ic?: string; after?: string; cell: (row: any) => ReactNode; total?: (rows: any[]) => ReactNode };

/**
 * A list with a status field: Total + one card per status in the Analytics tab.
 * With `tabs` ([status, label] pairs) the list also gets one sub-tab per status, plus All.
 */
/**
 * A name typed as a book's author, a movie's director or a song's artist is added to Relationships › Not Met
 * (or gets that role added), so the next form can pick it.
 */
export function useNotMet() {
  const { list, add, patch } = useStore();
  return (role: string, field: string) => (r: any) => {
    const name = String(r[field] || '').trim();
    if (!name) return;
    const p = list('nm').find((x: any) => String(x.name || '').trim().toLowerCase() === name.toLowerCase());
    if (!p) add('nm', { id: Date.now() + 2, name, photo: null, roles: [role], known: r.title ? [String(r.title)] : [], notes: '', created: new Date().toISOString() });
    else if (![].concat(p.roles || []).includes(role as never)) patch('nm', p.id, { roles: [...[].concat(p.roles || []), role] });
  };
}

const FLAG = '__flag';
type ListTabGroup = { field: string; label: string; options: [string, string][]; missing?: string; match?: (row: any, value: string) => boolean; defaults?: Record<string, any> | ((value: string) => Record<string, any> | undefined) };

function StatusList({ sections, addDefaults, k, label, statuses, empty, tabs, tabGroups, flagTab, only, allFirst, onChange, extra, person, afterSave, onOpen, sortFields, customSorts, tableHide, editInName, copyNames, filtersExtra, titleSuffix, freeze, parentField, childLabel, photoInTitle, ownView, archivable, charts, copyOf, bulkMore , rowAct, noAnalytics, subRows, stampFilters, pinnable, quickAdd, openInTable, reorderable, cardTop, galleryHide }: { sections?: [string, string[]][]; cardTop?: (r: any) => ReactNode; galleryHide?: string[]; reorderable?: boolean; openInTable?: string; quickAdd?: boolean; pinnable?: boolean; stampFilters?: boolean; rowAct?: (r: any, inTab?: (r: any) => boolean) => ReactNode; noAnalytics?: boolean; subRows?: (r: any) => ReactNode;  only?: (r: any) => boolean; flagTab?: [string | ((r: any) => boolean), string]; bulkMore?: (ticked: any[], clear: () => void) => ReactNode; archivable?: boolean; copyOf?: (r: any) => string; charts?: (rows: any[]) => ReactNode; k: string; label: string; statuses: string[]; empty: string; tabs?: [string, string][]; tabGroups?: ListTabGroup[]; allFirst?: boolean; onChange?: (form: HTMLFormElement, name: string) => void; extra?: Extra[]; person?: [string, string]; afterSave?: (row: any, before?: any) => void; onOpen?: (row: any) => void; sortFields?: string[]; customSorts?: React.ComponentProps<typeof Crud>['customSorts']; tableHide?: string[]; editInName?: boolean; copyNames?: boolean; filtersExtra?: ReactNode; titleSuffix?: (row: any, inTab?: (r: any) => boolean) => ReactNode; freeze?: boolean; parentField?: string; childLabel?: string; photoInTitle?: boolean; ownView?: React.ComponentProps<typeof Crud>['ownView']; addDefaults?: Record<string, any> }) {
  const notMet = useNotMet();
  const toPerson = person ? notMet(person[0], person[1]) : undefined;
  const onSaved = toPerson || afterSave ? (r: any, before?: any) => { toPerson?.(r); afterSave?.(r, before); } : undefined;
  const { list, setKey, patch } = useStore();
  // `only`: just some of the list (e.g. Videos › Shorts), counts and all. Memoised so a parent
  // re-render (a pop-up, a status message, a filter) doesn't re-scan a 60k-row list.
  const everything = useMemo(() => only ? list(k).filter(only) : list(k), [list, k, only]);
  const shelved = useMemo(() => archivable ? everything.filter((r: any) => r.arch).length : 0, [archivable, everything]);
  const rows = useMemo(() => archivable ? everything.filter((r: any) => !r.arch) : everything, [archivable, everything]);
  // ticked rows change together, however many there are
  const archBulk = (archived: boolean) => (ticked: any[], clear: () => void) => (
    <>{bulkMore?.(ticked, clear)}{copyOf ? <span title={`Copy ${ticked.length.toLocaleString('en-IN')}, one a line`}><CopyBtn text={ticked.map(copyOf).join('\n')} label={`Copy ${ticked.length.toLocaleString('en-IN')}, one a line`} /></span> : null}<button type="button" className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }}
      onClick={() => { const ids = new Set(ticked.map((r) => r.id)), edited = new Date().toISOString(); setKey(k, list(k).map((r: any) => (ids.has(r.id) ? { ...r, arch: !archived, edited } : r))); clear(); }}>
      {archived ? `📤 Unarchive ${ticked.length.toLocaleString('en-IN')}` : `🗄️ Archive ${ticked.length.toLocaleString('en-IN')}`}
    </button></>
  );
  const archOne = (archived: boolean) => (r: any) => <>{copyOf ? <CopyBtn text={copyOf(r)} label={`Copy ${copyOf(r)}`} /> : null}<button type="button" className="x" title={archived ? 'Unarchive' : 'Archive'} aria-label={archived ? 'Unarchive' : 'Archive'} onClick={() => patch(k, r.id, { arch: !archived, edited: new Date().toISOString() })}>{archived ? '📤' : '🗄️'}</button></>;
  // allFirst: the All tab comes first and is the one that opens
  // opened from the sidebar search: All, so the item shows whatever its status
  const [tab, setTab] = useState(tabs && !allFirst && !findingIn(k) ? tabs[0][0] : '');
  const [group, setGroup] = useState<ListTabGroup['field'] | ''>('');
  const selectedGroup = tabGroups?.find((entry) => entry.field === group);
  const inGroup = (row: any, value: string) => selectedGroup?.match ? !!selectedGroup.match(row, value) : (selectedGroup ? (row[selectedGroup.field] || selectedGroup.missing) === value : false);
  const selectGroup = (entry?: ListTabGroup) => {
    const field = entry?.field || '';
    if (field === group) return;
    setGroup(field);
    setTab(entry?.options[0]?.[0] || '');
  };
  // 🔎 a search (or filter) on: the tab counts are of what it finds
  const [narrow, setNarrow] = useState<((rs: any[]) => any[]) | null>(null);
  const onNarrow = (f: ((rs: any[]) => any[]) | null) => setNarrow(() => f);
  const counted = useMemo(() => narrow ? narrow(rows) : rows, [narrow, rows]);
  // `flagTab` is a box to be ticked (a field) or a test (e.g. a video of a minute or less)
  const flagged = (r: any) => !!flagTab && (typeof flagTab[0] === 'function' ? flagTab[0](r) : !!r[flagTab[0]]);
  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const r of counted) { const s = String(r.status); counts[s] = (counts[s] || 0) + 1; }
    return counts;
  }, [counted]);
  const count = (s: string) => statusCounts[s] || 0;
  const flaggedCount = useMemo(() => counted.filter(flagged).length, [counted, flagTab]); // eslint-disable-line react-hooks/exhaustive-deps
  const groupCounts = useMemo(() => {
    const m: Record<string, number> = {};
    if (selectedGroup) for (const [value] of selectedGroup.options) m[value] = counted.filter((row) => selectedGroup.match ? selectedGroup.match(row, value) : (row[selectedGroup.field] || selectedGroup.missing) === value).length;
    return m;
  }, [counted, selectedGroup]);
  // a stable filter keeps Crud's 60k-row sort cached between unrelated re-renders (typing, pop-ups, tab clicks)
  const mainFilter = useCallback((r: any) => (!only || only(r)) && (!archivable || !r.arch) && (!tab || (selectedGroup ? inGroup(r, tab) : tab === FLAG ? flagged(r) : r.status === tab)),
    [only, archivable, tab, selectedGroup, flagTab]); // eslint-disable-line react-hooks/exhaustive-deps
  const archivedFilter = useCallback((r: any) => !!r.arch, []);
  const all = <button className={tab === '' ? 'on' : ''} onClick={() => setTab('')}>{allFirst ? `🗂️ All ${label.toLowerCase()}` : 'All'} ({counted.length.toLocaleString('en-IN')})</button>;
  const activeLabel = tab === FLAG ? flagTab?.[1] : (selectedGroup?.options || tabs)?.find(([value]) => value === tab)?.[1];
  const main = tabs || tabGroups ? (
    <>
      {tabGroups ? (
        <>
          <div className="sub" role="group" aria-label={`${label} grouping`}>
            <button type="button" className={!group ? 'on' : ''} aria-pressed={!group} onClick={() => selectGroup()}>All ({counted.length.toLocaleString('en-IN')})</button>
            {tabGroups.map((entry) => (
              <button key={entry.field} type="button" className={group === entry.field ? 'on' : ''} aria-pressed={group === entry.field} onClick={() => selectGroup(entry)}>{entry.label}</button>
            ))}
          </div>
          {selectedGroup ? (
            <div className="sub" role="group" aria-label={`${label} by ${selectedGroup.label.toLowerCase()}`}>
              {selectedGroup.options.map(([value, name]) => (
                <button key={value} type="button" className={tab === value ? 'on' : ''} aria-pressed={tab === value} onClick={() => setTab(value)}>{name} ({(groupCounts[value] || 0).toLocaleString('en-IN')})</button>
              ))}
            </div>
          ) : null}
        </>
      ) : <div className="sub">
        {allFirst ? all : null}
        {tabs?.map(([s, l]) => (
          <button key={s} className={tab === s ? 'on' : ''} onClick={() => setTab(s)}>{l} ({count(s).toLocaleString('en-IN')})</button>
        ))}
        {/* `flagTab` [field, label]: a tab of the rows with that box ticked, whatever their status (e.g. ⭐ Frequently visited) */}
        {flagTab ? <button className={tab === FLAG ? 'on' : ''} onClick={() => setTab(FLAG)}>{flagTab[1]} ({flaggedCount.toLocaleString('en-IN')})</button> : null}
        {allFirst ? null : all}
      </div>}
      {/* Grouped views share the search and filters while the grouping changes. */}
      <Crud
        reorderable={reorderable} cardTop={cardTop} galleryHide={galleryHide} sections={sections}
        key={tabGroups ? k : tab}
        k={k}
        empty={activeLabel ? `Nothing in “${activeLabel}” yet.` : empty}
        filter={mainFilter}
        bulk={archivable ? archBulk(false) : bulkMore}
        rowAct={archivable ? (r) => <>{rowAct?.(r, mainFilter)}{archOne(false)(r)}</> : rowAct ? (r) => rowAct(r, mainFilter) : undefined}
        titleSuffix={titleSuffix ? (r) => titleSuffix(r, mainFilter) : undefined}
        subRows={subRows}
        defaults={{ ...addDefaults, ...(tab === FLAG ? (typeof flagTab![0] === 'string' ? { [flagTab![0]]: 'on' } : {}) : tab && selectedGroup ? (typeof selectedGroup.defaults === 'function' ? (selectedGroup.defaults(tab) || {}) : (selectedGroup.defaults || { [selectedGroup.field]: tab })) : (tab ? { status: tab } : {})) }}
        editable
        confirmDelete={label.toLowerCase().replace(/s$/, '')}
        onChange={onChange}
        extra={extra}
        onAdded={onSaved}
        onEdited={onSaved ? (b, r) => onSaved(r, b) : undefined}
        onOpen={onOpen}
        openInTable={openInTable}
        sortFields={sortFields} customSorts={customSorts} tableHide={tableHide} editInName={editInName} copyNames={copyNames} filtersExtra={filtersExtra}
        freeze={freeze}
        pinnable={pinnable}
        quickAdd={quickAdd}
        parentField={parentField}
        childLabel={childLabel}
        photoInTitle={photoInTitle}
        ownView={ownView}
        stampFilters={stampFilters}
        onNarrow={onNarrow}
      />
      {archivable ? <ArchivedFold n={shelved} id={k}><Crud reorderable={reorderable} cardTop={cardTop} galleryHide={galleryHide} sections={sections} k={k} stampFilters={stampFilters} empty="" editable confirmDelete={label.toLowerCase().replace(/s$/, '')} filter={archivedFilter} bulk={archBulk(true)} rowAct={(r) => <>{rowAct?.(r, archivedFilter)}{archOne(true)(r)}</>} extra={extra} onEdited={onSaved ? (b, r) => onSaved(r, b) : undefined} onOpen={onOpen} sortFields={sortFields} customSorts={customSorts} tableHide={tableHide} editInName={editInName} copyNames={copyNames} filtersExtra={filtersExtra} titleSuffix={titleSuffix ? (r) => titleSuffix(r, archivedFilter) : undefined} freeze={freeze} photoInTitle={photoInTitle} /></ArchivedFold> : null}
    </>
  ) : (
    <Crud reorderable={reorderable} cardTop={cardTop} galleryHide={galleryHide} sections={sections} k={k} empty={empty} editable confirmDelete={label.toLowerCase().replace(/s$/, '')} onChange={onChange} extra={extra} onAdded={onSaved} onEdited={onSaved ? (b, r) => onSaved(r, b) : undefined} onOpen={onOpen} sortFields={sortFields} customSorts={customSorts} tableHide={tableHide} editInName={editInName} copyNames={copyNames} filtersExtra={filtersExtra} titleSuffix={titleSuffix} freeze={freeze} parentField={parentField} childLabel={childLabel} photoInTitle={photoInTitle} ownView={ownView} />
  );
  return (
    <Tabbed
      label={label}
      // noAnalytics: the page has its own 📊 Analytics tab a level up (Videos)
      analytics={noAnalytics ? undefined : <>
          <Stats>
            <Stat l="Total" v={rows.length} />
            {statuses.map((s) => <Stat key={s} l={s} v={rows.filter((r: any) => r.status === s).length} />)}
          </Stats>
          {charts?.(rows)}
        </>
      }
      main={main}
    />
  );
}

/** Every list at a glance: what's in each, what's done, and what was added lately. */
/**
 * 📋 Lists › Overview: what's in Lists itself (Areas, Places, Passwords, Ideas, Weaknesses, and Belongings: Clothing,
 * Software, Bags, Vendors). Books, movies and other learning resources are in Study now.
 */

/** A searchable, live directory of existing records across Lists, Study and the other source pages. */
export function DatabaseList() {
  const { list, S } = useStore();
  const scoped = useScopedList();
  const nav = useContext(NavCtx);
  const [query, setQuery] = useState('');
  const [type, setType] = useState('');
  const activityRows = activities(actLists(scoped));
  const rows = buildDatabaseRows(scoped, activityRows, S[REMOVED_ACTIVITY_KEYS] || [], list, list);
  const shown = filterDatabaseRows(rows, query, type);
  const counts = new Map<string, number>();
  rows.forEach((row) => counts.set(row.type, (counts.get(row.type) || 0) + 1));
  const types = [...DATABASE_SOURCES.map((source) => source.type), 'Activities', 'Places']
    .filter((name) => counts.has(name));
  const open = (row: (typeof rows)[number]) => {
    const route = databaseRoute(row.k);
    if (!route) throw new Error(`No Database list route is configured for “${row.k}”.`);
    findInList(row.k, row.title, row.k === 'act' ? undefined : row.id);
    nav(route[0], route[1]);
  };
  const summary = (row: (typeof rows)[number]) => {
    const record = row.record;
    const parts = [record.meaning, record.subj, record.area, record.cat, record.status, record.author,
      record.publisher, record.year, record.city, record.roleGroup]
      .flatMap((value) => Array.isArray(value) ? value : [value])
      .filter((value) => typeof value === 'string' || typeof value === 'number')
      .map((value) => String(value).trim()).filter(Boolean);
    return [...new Set(parts)].join(' · ').slice(0, 180);
  };
  return (
    <>
      <Hint>One live directory of your existing records. Choose a type or search, then open an item in its original list.</Hint>
      <div className="lbar" style={{ flexWrap: 'wrap', alignItems: 'center' }}>
        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)}
          placeholder="🔎 Search the database list" aria-label="Search Database list" style={{ flex: 1, minWidth: 200 }} />
        <span className="mu" aria-live="polite">{shown.length} of {rows.length}</span>
      </div>
      <div className="sub" role="radiogroup" aria-label="Database list type" style={{ marginTop: 0 }}>
        <button type="button" role="radio" aria-checked={!type} className={!type ? 'on' : ''} onClick={() => setType('')}>
          All ({rows.length})
        </button>
        {types.map((name) => <button key={name} type="button" role="radio" aria-checked={type === name}
          className={type === name ? 'on' : ''} onClick={() => setType(type === name ? '' : name)}>
          {name} ({counts.get(name)})
        </button>)}
      </div>
      {!shown.length ? <Empty>{rows.length ? 'Nothing matches your search.' : 'No records yet in the included lists.'}</Empty> : (
        <div className="cgrid" data-k="database">
          {shown.map((row) => (
            <article key={`${row.k}:${row.id ?? row.title}`} className="card ccard open database-card">
              <button type="button" className="database-card-button" onClick={() => open(row)} aria-label={`Open ${row.title} in ${row.type}`}>
                {row.photo ? <AttImg att={row.photo} alt="" className="cph" /> : <span className="cph" aria-hidden="true">{row.icon}</span>}
                <h4>{row.title}</h4>
                <span className="tag">{row.icon} {row.type}</span>
                {summary(row) ? <span className="mu database-card-summary">{summary(row)}</span> : null}
                <span className="database-card-open-label">Open in original list ↗</span>
              </button>
            </article>
          ))}
        </div>
      )}
    </>
  );
}

/**
 * 📚 Study › Overview: words, subjects, skills, institutes and quotes, then each learning resource (books, videos,
 * courses, music, movies, web series, documentaries, podcasts), and what was added lately — each card opening its page.
 */
export function StudyOverview() {
  const { list } = useStore();
  const [noInfo, setNoInfoState] = useState(false);
  useEffect(() => { try { setNoInfoState(localStorage.getItem('lifemgr-noinfo-studyov') === '1'); } catch {} }, []);
  const setNoInfo = (v: boolean) => { setNoInfoState(v); try { localStorage.setItem('lifemgr-noinfo-studyov', v ? '1' : '0'); } catch {} };
  const n = (k: string, st?: string) => list(k).filter((x: any) => !st || x.status === st).length;
  const of = (k: string, st: string) => `${n(k, st)} / ${n(k)}`;
  const words = list('word').filter((w: any) => !w.arch && !isWeakness(w));
  const LISTS: [string, string, string, string][] = [
    ['word', '🔤', 'Words', 'word'], ['wsub', '📘', 'Subjects', 'name'], ['sk', '🛠️', 'Skills', 'title'], ['edu', '🏫', 'Institutes', 'name'], ['qt', '💬', 'Quotes', 'quote'],
    ['bk', '📖', 'Books', 'title'], ['video', '▶️', 'Videos', 'title'], ['crs', '🎓', 'Courses', 'title'], ['mus', '🎵', 'Music', 'title'], ['mv', '🎬', 'Movies', 'title'], ['wser', '📺', 'Web series', 'title'], ['dcm', '📽️', 'Documentaries', 'title'], ['pod', '🎙️', 'Podcasts', 'title'], ['blog', '📰', 'Blogs', 'title'],
  ];
  const recent = LISTS.flatMap(([k, i, l, nf]) => list(k).map((x: any) => ({ i, l, name: x[nf] || x.name || x.title, at: x.created || '' })))
    .filter((x) => x.at).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 8);
  return (
    <>
      <Stats>
        <Stat l="🔤 Words" v={words.length} />
        <Stat l="📖 Reading now" v={n('bk', 'Reading')} />
        <Stat l="▶️ Watching now" v={n('mv', 'Watching') + n('wser', 'Watching') + n('dcm', 'Watching') + n('video', 'In progress')} />
        <Stat l="🎓 Courses in progress" v={n('crs', 'In progress')} />
      </Stats>
      {/* ℹ️ info on / off: each card's numbers, or just its cover and title (remembered in this browser) */}
      <div className="lbar" style={{ justifyContent: 'flex-end', margin: '0 0 8px' }}>
        <button type="button" className={'fclear info-tog' + (noInfo ? '' : ' set')} aria-pressed={!noInfo} onClick={() => setNoInfo(!noInfo)}>{noInfo ? 'ℹ️ Info off' : 'ℹ️ Info on'}</button>
      </div>
      <div className="hg">
        <HomeCard cover defCover bare={noInfo} go="study:word" icon="🔤" title="Words" rows={[['Words', words.length], ['Archived', list('word').filter((w: any) => w.arch).length]]} />
        <HomeCard cover defCover bare={noInfo} go="study:subj" icon="📘" title="Subjects" rows={[['Subjects', n('wsub')], ['Words in a subject', words.filter((w: any) => w.subj).length]]} />
        <HomeCard cover defCover bare={noInfo} go="study:sk" icon="🛠️" title="Skills" rows={[['Skills', n('sk')]]} />
        <HomeCard cover defCover bare={noInfo} go="study:edu" icon="🏫" title="Formal Educational Institutes" rows={[['Institutes', n('edu')]]} />
        <HomeCard cover defCover bare={noInfo} go="study:qt" icon="💬" title="Quotes" rows={[['Quotes', n('qt')], ['Favourites', list('qt').filter((q: any) => q.fav).length]]} />
        <HomeCard cover defCover bare={noInfo} go="study:bk" icon="📖" title="Books" rows={[['Finished', of('bk', 'Finished')], ['Reading', n('bk', 'Reading')], ['To read', n('bk', 'To read')]]} />
        <HomeCard cover defCover bare={noInfo} go="study:mv" icon="🎬" title="Movies" rows={[['Watched', of('mv', 'Watched')], ['Watching', n('mv', 'Watching')], ['To watch', n('mv', 'To watch')]]} />
        <HomeCard cover defCover bare={noInfo} go="study:wser" icon="📺" title="Web series" rows={[['Watched', of('wser', 'Watched')], ['Watching', n('wser', 'Watching')], ['To watch', n('wser', 'To watch')]]} />
        <HomeCard cover defCover bare={noInfo} go="study:mus" icon="🎵" title="Favourite Music" rows={[['Songs', n('mus')], ['Singers', new Set(list('mus').map((x: any) => String(x.artist || '').trim()).filter(Boolean)).size]]} />
        <HomeCard cover defCover bare={noInfo} go="study:crs" icon="🎓" title="Courses" rows={[['Completed', of('crs', 'Completed')], ['In progress', n('crs', 'In progress')], ['Want to take', n('crs', 'Want to take')]]} />
        <HomeCard cover defCover bare={noInfo} go="study:video" icon="▶️" title="Videos" rows={[['Watched', of('video', 'Watched')], ['In progress', n('video', 'In progress')], ['To watch', n('video', 'To watch')]]} />
        <HomeCard cover defCover bare={noInfo} go="study:dcm" icon="📽️" title="Documentaries" rows={[['Watched', of('dcm', 'Watched')], ['To watch', n('dcm', 'To watch')]]} />
        <HomeCard cover defCover bare={noInfo} go="study:pod" icon="🎙️" title="Podcasts" rows={[['Listened', of('pod', 'Listened')], ['Listening', n('pod', 'Listening')], ['To listen', n('pod', 'To listen')]]} />
        <HomeCard cover defCover bare={noInfo} go="study:blog" icon="📰" title="Blogs" rows={[['Read', of('blog', 'Read')], ['Reading', n('blog', 'Reading')], ['To read', n('blog', 'To read')]]} />
      </div>
      <Card title="🕒 Recently added">
        {recent.length ? recent.map((x, i) => (
          <div className="row" key={i}><span>{x.i} {x.name || '—'} <span className="mu">· {x.l}</span></span><span className="mu" style={{ fontSize: 12 }}>{fmtStamp(x.at)}</span></div>
        )) : <span className="mu">Nothing added yet.</span>}
      </Card>
    </>
  );
}

export function ActivityAchievementsLogger() {
  const { list, add, readOnly } = useStore();
  const scope = useScope();
  const goals = list('goal');
  const entries = list('activityAchievementLog');
  const adding = useRef(new Set<string>());

  useEffect(() => {
    if (readOnly) return;
    const existing = new Set(entries.map((entry: any) => String(entry.goalId || '')).filter(Boolean));
    const completed = goals.filter((goal: any) => !goal.arch && goal.status === 'Completed' && goal.kind !== 'Todo' && String(goal.title || '').trim() && onSide(goal, scope === 'all' ? '*' : scope));
    const pending = completed.filter((goal: any) => !existing.has(String(goal.id)) && !adding.current.has(String(goal.id)));
    if (!pending.length) return;
    const now = new Date().toISOString(), date = today();
    pending.forEach((goal: any, index) => {
      const goalId = String(goal.id);
      adding.current.add(goalId);
      const ids = bizIds(goal);
      const biz = ids.find((id) => !id.startsWith('wk:'));
      add('activityAchievementLog', {
        id: Date.now() + index,
        title: String(goal.title).trim(),
        date,
        type: 'Achievement',
        share: goal.share || (ids.length ? 'Work' : 'Personal'),
        ...(biz ? { biz } : {}),
        goalId,
        notes: [goal.why, goal.notes].filter((value) => String(value || '').trim()).join('\n\n'),
        created: now,
      });
    });
  }, [readOnly, goals, entries, scope, add]);

  return <>
    <Crud k="activityAchievementLog" editable editInName dayBreak="date" addLabel="Log an entry"
      confirmDelete="entry" empty="No activities, failures, or achievements logged yet." />
  </>;
}

export function ListsOverview() {
  const { list, S } = useStore();
  const [noInfo, setNoInfoState] = useState(false);
  useEffect(() => { try { setNoInfoState(localStorage.getItem('lifemgr-noinfo-listsov') === '1'); } catch {} }, []);
  const setNoInfo = (v: boolean) => { setNoInfoState(v); try { localStorage.setItem('lifemgr-noinfo-listsov', v ? '1' : '0'); } catch {} };
  const n = (k: string, st?: string) => list(k).filter((x: any) => !st || x.status === st).length;
  const of = (k: string, st: string) => `${n(k, st)} / ${n(k)}`;
  const skinCareLinks = S.skinCareLinks || {};
  const skinCareCount = (kind: string) => [].concat(skinCareLinks[kind] || []).filter((id: string) => list('bud').some((b: any) => String(b.id) === id)).length;
  const ideas = list('idea').filter((x: any) => !['Done', 'Dropped'].includes(x.status)).length;
  const inStock = list('sw').filter((x: any) => x.stock).length;
  const weak = list('word').filter(isWeakness);
  const scope = useScope(), scoped = useScopedList();
  // only the cards whose tab the sidebar shows in this mode (e.g. 😊 Feelings, mood & urges is personal, 🧑‍💼 Roles is work)
  const shownHere = (k: string) => { const s = NAV.find((x) => x.k === 'lists')?.subs.find((x) => x.k === k); return !s || ((!s.scope || s.scope === scope) && s.hideIn !== scope); };
  const acts = activities(actLists(scoped));
  const activityEntries = scoped('activityAchievementLog');
  const moods = list('mood'), todayMood = moods.filter((m: any) => m.date === today()).sort((a: any, b: any) => String(b.time || '').localeCompare(String(a.time || '')))[0];
  const moodDays = new Set(moods.map((m: any) => m.date)).size;
  const roles = scoped('role');
  // newest items across these lists
  const LISTS: [string, string, string, string][] = [
    ['pcat', '🧭', 'Areas', 'name'], ['plc', '📍', 'Places', 'title'], ['pw', '🔑', 'Passwords', 'site'], ['idea', '💡', 'Ideas', 'title'], ['decision', '⚖️', 'Decisions', 'title'],
    [PRODCAT_KEY, '🛍️', 'Product Categories', 'name'], ['sw', '💻', 'Software', 'name'], ['bag', '👜', 'Bags', 'name'], ['ven', '🏢', 'Organization', 'name'],
  ];
  const recent = [
    ...LISTS.flatMap(([k, i, l, nf]) => list(k).map((x: any) => ({ k, i, l, name: x[nf], at: x.created || '' }))),
    ...weak.map((x: any) => ({ k: 'word', i: '🪫', l: 'Weaknesses', name: x.word, at: x.created || '' })),
  ].filter((x) => x.at).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 8);
  const total = LISTS.reduce((a, [k]) => a + n(k), 0) + weak.length;
  return (
    <>
      <Stats>
        <Stat l="📋 Items in Lists" v={total} />
        <Stat l="💡 Open ideas" v={ideas} />
        <Stat l="📍 Places to visit" v={n('plc', 'Want to visit')} />
        <Stat l="🔑 Saved logins" v={n('pw')} />
      </Stats>
      {/* ℹ️ info on / off: each card's numbers, or just its cover and title (remembered in this browser) */}
      <div className="lbar" style={{ justifyContent: 'flex-end', margin: '0 0 8px' }}>
        <button type="button" className={'fclear info-tog' + (noInfo ? '' : ' set')} aria-pressed={!noInfo} onClick={() => setNoInfo(!noInfo)}>{noInfo ? 'ℹ️ Info off' : 'ℹ️ Info on'}</button>
      </div>
      <div className="hg">
        <HomeCard cover bare={noInfo} go="lists:area" icon="🧭" title="Areas" rows={[['Life areas', n('pcat')], ['With a cover photo', list('pcat').filter((a: any) => a.photo).length]]} />
        <HomeCard cover defCover bare={noInfo} go="lists:prodcat" icon="🛍️" title="Product Categories" rows={[['Categories', n(PRODCAT_KEY)]]} />
        <HomeCard cover bare={noInfo} go="lists:val" icon="💎" title="Values" rows={[['Values', scoped('val').length], ['With a cover photo', scoped('val').filter((v: any) => v.photo).length]]} />
        <HomeCard cover defCover bare={noInfo} go="lists:uval" icon="🚫" title="Un-values" rows={[['Un-values', scoped('uval').length], ['With a cover photo', scoped('uval').filter((v: any) => v.photo).length]]} />
                <HomeCard cover bare={noInfo} go="places:x" icon="📍" title="Places" rows={[['Visited', of('plc', 'Visited')], ['Want to visit', n('plc', 'Want to visit')]]} />
        <HomeCard cover bare={noInfo} go="lists:pw" icon="🔑" title="Passwords" rows={[['Saved logins', n('pw')], ['Linked to software', list('pw').filter((p: any) => p.sw).length]]} />
        <HomeCard cover bare={noInfo} go="lists:idea" icon="💡" title="Ideas" rows={[['Open', ideas], ['In progress', n('idea', 'In progress')], ['Done', n('idea', 'Done')]]} />
        <HomeCard cover defCover bare={noInfo} go="lists:decision" icon="⚖️" title="Decisions" rows={[['Decisions', n('decision')]]} />
        {shownHere('weak') ? <HomeCard cover bare={noInfo} go="lists:weak" icon="🪫" title="Weaknesses" rows={[['Weaknesses', weak.length], ['With details', weak.filter((w: any) => w.html).length]]} /> : null}
        <HomeCard cover bare={noInfo} go="lists:act" icon="🧩" title="Activity list" rows={[['Activities', acts.filter((a) => a.uses.some((u) => u.main)).length], ['Sub-activities', acts.filter((a) => a.uses.some((u) => !u.main)).length], ['With a photo', acts.filter((a) => a.photo).length]]} />
        <HomeCard bare={noInfo} go="lists:activityAchievementLog" icon="🏅" title="Activity , Failures & Achievements Logger"
          rows={[['Activities', activityEntries.filter((entry: any) => entry.type === 'Activity').length], ['Failures', activityEntries.filter((entry: any) => entry.type === 'Failure').length], ['Achievements', activityEntries.filter((entry: any) => entry.type === 'Achievement').length]]} />
        <HomeCard cover defCover bare={noInfo} go="lists:prob" icon="🧱" title="Problems" rows={[['Active', list('prob').filter(isActiveProb).length], ['Past', list('prob').filter((r: any) => !isActiveProb(r)).length]]} />
        {shownHere('dream') ? <HomeCard cover bare={noInfo} go="lists:dream" icon="🌙" title="Sleep dream log" rows={[['Dreams', list('dream').length], ['Last', list('dream').map((d: any) => String(d.date || '')).sort().pop() || '—']]} /> : null}
        {shownHere('mood') ? <HomeCard cover bare={noInfo} go="lists:mood" icon="😊" title="Feelings, mood & urges" rows={[['Today', todayMood ? todayMood.mood : '—'], ['Days logged', moodDays], ['Logs', moods.length], ['🌊 Urges today', list('urge').filter((u: any) => u.date === today()).length]]} /> : null}
        {shownHere('feat') ? <HomeCard cover bare={noInfo} go="lists:feat" icon="✨" title="Features" rows={[['Features', scoped('feat').length], ['In progress', scoped('feat').filter((r: any) => r.status === 'In progress').length], ['Released', scoped('feat').filter((r: any) => r.status === 'Released').length]]} /> : null}
        {shownHere('comp') ? <HomeCard cover bare={noInfo} go="lists:comp" icon="⚔️" title="Competitors" rows={[['Competitors', scoped('comp').length], ['High threat', scoped('comp').filter((c: any) => c.threat === 'High').length]]} /> : null}
        {shownHere('role') ? <HomeCard cover bare={noInfo} go="lists:role" icon="🧑‍💼" title="Roles (designations)" rows={[['Roles', roles.length], ['People with a role', list('con').filter((c: any) => !c.arch && ([] as any[]).concat(c.desig || c.role || []).filter(Boolean).length).length]]} /> : null}
        {shownHere('skin') ? <HomeCard cover bare={noInfo} go="lists:skin" icon="🧴" title="Skin care" rows={[[ 'Face packs', skinCareCount('face')], ['Hair packs', skinCareCount('hair')]]} /> : null}
        {shownHere('cloth') ? <HomeCard cover bare={noInfo} go="lists:cloth" icon="🧴" title="Grooming" rows={[['Today', <span className="cloth-v"><Swatches text={todayOutfit(S.clothing).pick} />{todayOutfit(S.clothing).pick || '—'}</span>], ['Day', `${todayOutfit(S.clothing).day}, ${todayOutfit(S.clothing).wk <= 4 ? ['', '1st', '2nd', '3rd', '4th'][todayOutfit(S.clothing).wk] + ' week' : 'Default'}`]]} /> : null}
        <HomeCard cover bare={noInfo} go="lists:sw" icon="💻" title="Software" rows={[['Apps', n('sw')], ['Downloaded', `${inStock} / ${n('sw')}`], ['With a subscription', list('sw').filter((s: any) => list('bud').some((b: any) => String(b.sw) === String(s.id))).length]]} />
        {shownHere('bag') ? <HomeCard cover bare={noInfo} go="lists:bag" icon="👜" title="Bags (Storage)" rows={[['Bags', n('bag')], ['Items stored', list('bag').reduce((a: number, b: any) => a + [].concat(b.inside || []).length, 0)]]} /> : null}
        <HomeCard cover bare={noInfo} go="lists:ven" icon="🏢" title="Organization" rows={[['Vendors', n('ven')], ['Leads', list('con').filter((c: any) => !c.arch && hasWorkRole(c, 'Lead')).length], ['Customers', list('con').filter((c: any) => !c.arch && isBizRel(c, 'Customer')).length]]} />
      </div>
      <Card title="🕒 Recently added">
        {recent.length ? recent.map((x, i) => (
          <div className="row" key={i}><span>{x.i} {x.name || '—'} <span className="mu">· {x.l}</span></span><span className="mu" style={{ fontSize: 12 }}>{fmtStamp(x.at)}</span></div>
        )) : <span className="mu">Nothing added yet.</span>}
      </Card>
    </>
  );
}

const SKIN_LINKS = 'skinCareLinks';
const SKIN_PACKS = 'skinCarePacks';
const SKIN_GROUPS: [string, string][] = [['face', '🧖 Face pack'], ['hair', '💆 Hair pack']];

function SkinCareItems({ kind, label }: { kind: string; label: string }) {
  const { S, list, setKey } = useStore();
  const nav = useContext(NavCtx);
  const legacyLinks: Record<string, string[]> = S[SKIN_LINKS] || {};
  const savedPacks: Record<string, { id: string; name: string; items: string[] }[]> = S[SKIN_PACKS] || {};
  const packs = Array.isArray(savedPacks[kind]) ? savedPacks[kind] : legacyLinks[kind]?.length ? [{ id: `legacy-${kind}`, name: kind === 'face' ? 'Face pack' : 'Hair pack', items: legacyLinks[kind].map(String) }] : [];
  const budgets = list('bud');
  const available = budgets.filter((b: any) => !b.arch).sort((a: any, b: any) => String(a.name || '').localeCompare(String(b.name || '')));
  const [picking, setPicking] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [pickerSearch, setPickerSearch] = useState('');
  const [newPackName, setNewPackName] = useState('');
  const [packFilter, setPackFilter] = useState('all');
  const [stockFilter, setStockFilter] = useState('all');
  // ▸ / ▾ each pack folds (remembered in this browser)
  const [folded, setFoldedState] = useState<string[]>([]);
  useEffect(() => { try { const v = JSON.parse(localStorage.getItem('lifemgr-skin-fold') || '[]'); if (Array.isArray(v)) setFoldedState(v.map(String)); } catch {} }, []);
  const flipFold = (id: string) => setFoldedState((cur) => { const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]; try { localStorage.setItem('lifemgr-skin-fold', JSON.stringify(next)); } catch {} return next; });
  const matching = available.filter((b: any) => !pickerSearch.trim() || `${b.name || ''} ${b.cat || ''}`.toLowerCase().includes(pickerSearch.trim().toLowerCase()));
  const savePacks = (next: typeof packs) => setKey(SKIN_PACKS, { ...savedPacks, [kind]: next });
  const addPack = () => {
    const name = newPackName.trim();
    if (!name) return;
    savePacks([...packs, { id: `${kind}-${Date.now()}`, name, items: [] }]);
    setNewPackName('');
  };
  const renamePack = (pack: typeof packs[number]) => {
    const name = window.prompt(`Name this ${kind === 'face' ? 'skin care' : 'hair care'} pack`, pack.name);
    if (name?.trim()) savePacks(packs.map((p) => p.id === pack.id ? { ...p, name: name.trim() } : p));
  };
  const toggle = (packId: string, itemId: string) => savePacks(packs.map((p) => p.id === packId ? { ...p, items: p.items.includes(itemId) ? p.items.filter((x) => x !== itemId) : [...p.items, itemId] } : p));
  const addBudgetItem = () => { setPicking(null); nav('fin', 'budget'); addInList('bud', { cat: 'Grooming' }); };
  const activePack = packs.find((pack) => pack.id === picking);
  const shownPacks = packs.flatMap((pack) => {
    const linked = pack.items.map((id) => budgets.find((b: any) => String(b.id) === id)).filter(Boolean);
    const packMatches = !search.trim() || pack.name.toLowerCase().includes(search.trim().toLowerCase());
    const items = linked.filter((b: any) => (packMatches || `${b.name || ''} ${b.cat || ''}`.toLowerCase().includes(search.trim().toLowerCase()))
      && (stockFilter === 'all' || (stockFilter === 'in' ? !!b.stock : !b.stock)));
    const include = (packFilter === 'all' || (packFilter === 'with-items' ? linked.length > 0 : linked.length === 0)) && (packMatches || items.length > 0);
    return include ? [{ pack, linked, items }] : [];
  });

  return (
    <>
      <Card title={label}>
        <p className="mu" style={{ marginTop: 0 }}>Name each pack, then link the budget items it uses.</p>
        <div className="fbar" style={{ marginBottom: 10 }}>
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="🔎 Search packs and budget items…" aria-label={`Search ${label.toLowerCase()} packs and items`} />
          <select value={packFilter} onChange={(e) => setPackFilter(e.target.value)} aria-label="Filter packs">
            <option value="all">All packs</option><option value="with-items">With budget items</option><option value="empty">Empty packs</option>
          </select>
          <select value={stockFilter} onChange={(e) => setStockFilter(e.target.value)} aria-label="Filter by stock status">
            <option value="all">All stock</option><option value="in">In stock</option><option value="out">Out of stock</option>
          </select>
        </div>
        <div style={{ display: 'grid', gap: 10 }}>
          {shownPacks.map(({ pack, linked, items }) => {
            const shut = folded.includes(pack.id) && !search.trim();
            return <section className={'card skin-pack' + (shut ? ' shut' : '')} key={pack.id}>
              <h3 style={{ display: 'flex', alignItems: 'center', gap: 8, margin: shut ? 0 : '0 0 8px' }}><button type="button" className="skin-fold" aria-expanded={!shut} onClick={() => flipFold(pack.id)}><span aria-hidden="true">{shut ? '▸' : '▾'}</span> {pack.name}{shut ? <small className="mu"> · {linked.length} item{linked.length === 1 ? '' : 's'}</small> : null}</button><button type="button" className="x skin-pack-action" aria-label={`Rename ${pack.name}`} title="Rename pack" onClick={() => renamePack(pack)}>✏️</button></h3>
              {shut ? null : <>{items.length ? items.map((b: any) => (
                <div className="row" key={b.id}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    {b.photo ? <AttImg att={b.photo} alt="" className="outfit-pic" /> : <span aria-hidden="true">🎯</span>}
                    <span><b>{b.name || 'Untitled budget item'}</b>{b.cat ? <small className="mu"> · {b.cat}</small> : null}</span>
                  </span>
                  <button type="button" className="x skin-pack-action" title={`Unlink ${b.name || 'budget item'}`} aria-label={`Unlink ${b.name || 'budget item'} from ${pack.name}`} onClick={() => toggle(pack.id, String(b.id))}>🔗</button>
                </div>
              )) : <p className="mu">{linked.length ? 'No linked items match these filters.' : 'No budget items linked yet.'}</p>}
              <button type="button" className="btn skin-pack-action" onClick={() => { setPickerSearch(''); setPicking(pack.id); }}>🔗 Link budget items</button></>}
            </section>;
          })}
          {!shownPacks.length ? <p className="mu">No packs match these filters.</p> : null}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10 }}>
          <input value={newPackName} onChange={(e) => setNewPackName(e.target.value)} placeholder={kind === 'face' ? 'Name a face pack' : 'Name a hair pack'} aria-label={kind === 'face' ? 'New face pack name' : 'New hair pack name'} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addPack(); } }} />
          <button type="button" className="btn" disabled={!newPackName.trim()} onClick={addPack}>＋ Add pack</button>
        </div>
      </Card>
      {activePack ? (
        <Popup title={<>🔗 Link budget items · {activePack.name}</>} onClose={() => setPicking(null)}>
          <p className="mu" style={{ marginTop: 0 }}>Choose existing items from your Budget. Select an item again to unlink it.</p>
          {available.length ? <input type="search" value={pickerSearch} onChange={(e) => setPickerSearch(e.target.value)} placeholder="Search budget items…" aria-label="Search budget items" /> : null}
          {available.length ? (
            <div style={{ display: 'grid', gap: 8 }}>
              {matching.map((b: any) => {
                const id = String(b.id), on = activePack.items.includes(id);
                return (
                  <button key={id} type="button" className={on ? 'on' : ''} aria-pressed={on} onClick={() => toggle(activePack.id, id)}
                    style={{ display: 'flex', alignItems: 'center', gap: 10, padding: 10, border: '1px solid var(--bd)', borderRadius: 10, background: on ? 'var(--sf)' : 'var(--bg)', color: 'var(--tx)', textAlign: 'left', cursor: 'pointer' }}>
                    {b.photo ? <AttImg att={b.photo} alt="" className="outfit-pic" /> : <span aria-hidden="true">🎯</span>}
                    <span style={{ flex: 1 }}><b>{on ? '✓ ' : ''}{b.name || 'Untitled budget item'}</b>{b.cat ? <small className="mu" style={{ display: 'block' }}>{b.cat}</small> : null}</span>
                  </button>
                );
              })}
              {!matching.length ? <p className="mu">No matching budget items.</p> : null}
            </div>
          ) : <p className="mu">No budget items yet. Add one under Grooming in Finance › Budget, then link it here.</p>}
          <div className="modal-act">
            <button type="button" className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} onClick={addBudgetItem}>＋ Add budget item</button>
            <button type="button" className="btn" onClick={() => setPicking(null)}>Done</button>
          </div>
        </Popup>
      ) : null}
    </>
  );
}

export function SkinCare() {
  return <Tabbed label={SKIN_GROUPS[0][1]} main={<SkinCareItems kind={SKIN_GROUPS[0][0]} label={SKIN_GROUPS[0][1]} />} more={[[SKIN_GROUPS[1][1], <SkinCareItems key={SKIN_GROUPS[1][0]} kind={SKIN_GROUPS[1][0]} label={SKIN_GROUPS[1][1]} />]]} />;
}

// marking a book Finished fills "Completed reading on" with today (change it if you finished earlier)
const fillFinished = (form: HTMLFormElement, name: string) => {
  const el = form.elements as any;
  if (name === 'status' && el.status?.value === 'Finished' && el.doneOn && !el.doneOn.value) el.doneOn.value = today();
};
export const Books = () => (
  <StatusList k="bk" label="Books" statuses={['To read', 'Reading', 'Finished']} empty="No books yet." tabs={[['To read', '📚 To read'], ['Reading', '📖 Reading'], ['Finished', '✅ Done']]} person={['Author', 'author']} onChange={fillFinished} extra={[skillsCol('bk')]} />
);
const WATCH_TABS: [string, string][] = [['To watch', '🍿 To watch'], ['Watching', '▶️ Watching'], ['Watched', '✅ Done']];
export const Movies = () => <StatusList k="mv" label="Movies" statuses={WATCH} empty="No movies yet." tabs={WATCH_TABS} person={['Director', 'dir']} />;
/** The items of list `from` whose links field `field` points at `target` ("bk:12"), as tags; nothing when none do. */
function Backlinks({ from, field, target, name }: { from: string; field: string; target: string; name: string }) {
  const { list } = useStore();
  const rows = list(from).filter((r: any) => [].concat(r[field] || []).includes(target as never));
  return rows.length ? <span>{rows.map((r: any) => <span key={r.id} className="tag withpic">{r.photo ? <AttImg att={r.photo} alt="" className="logo" /> : null}{r[name]}</span>)}</span> : null;
}
/** A "🛠️ Skills" column: the skills learned from this course / book / video. */
const skillsCol = (k: string): Extra => ({ l: 'Skills', ic: '🛠️', cell: (r) => <Backlinks from="sk" field="from" target={`${k}:${r.id}`} name="title" /> });

/** Lists › Skills: by status, like Books and Courses. */
/** 🔖 a skill's status as a chip on its card */
const SK_ICON: Record<string, string> = { 'Want to learn': '🎯', Learning: '📖', 'Have it': '✅' };
function GroupSelectedSkills({ rows, groups, clear }: { rows: any[]; groups: Map<string, string>; clear: () => void }) {
  const { setKey } = useStore();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const suggestions = useId();
  const apply = (group = groups.get(nameKey(draft)) ?? draft.trim()) => {
    const ids = new Set(rows.map((r) => r.id));
    const edited = new Date().toISOString();
    setKey('sk', (skills: any[] | undefined) => (skills || []).map((skill) => ids.has(skill.id) && String(skill.skillGroup || '') !== group ? { ...skill, skillGroup: group, edited } : skill));
    clear();
  };
  if (!open) return <button type="button" className="fclear" onClick={() => setOpen(true)}>🗂️ Group selected</button>;
  return (
    <span className="bulkset">
      <input autoFocus aria-label="Skill group" placeholder="Choose or type a group" list={suggestions} value={draft} onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && draft.trim()) { e.preventDefault(); apply(); } }} />
      <datalist id={suggestions}>{[...groups.values()].sort((a, b) => a.localeCompare(b)).map((group) => <option key={group} value={group} />)}</datalist>
      <button type="button" className="fclear" disabled={!draft.trim()} onClick={() => apply()}>Apply to {rows.length}</button>
      <button type="button" className="fclear" onClick={() => apply('')}>Remove from group</button>
    </span>
  );
}
export function Skills() {
  const { S, list, patch, add, setKey } = useStore();
  const [tab, setTab] = useState<'sk' | 'tpl'>('sk');
  const [open, setOpen] = useState<any>(null);
  useEffect(() => {
    if (typeof add === 'function' && !list('sktpl').length) add('sktpl', { id: Date.now(), name: 'Default', html: DEFAULT_SKILL_TEMPLATE, def: true, created: new Date().toISOString() });
    // a subject's cover photo is the source of truth: bring matching skills up to date when Skills opens,
    // then bring any subjects marked on a skill into step
    const currentSkills = list('sk'), currentSubs = list('wsub');
    const skills = syncSubjectSkills(currentSkills, currentSubs);
    if (changedRows(currentSkills, skills)) setKey('sk', (rows: any[] | undefined) => syncSubjectSkills(rows, currentSubs));
    const subs = syncSkillSubjects(currentSubs, skills);
    if (changedRows(currentSubs, subs)) setKey('wsub', (rows: any[] | undefined) => syncSkillSubjects(rows, skills));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const groups = new Map<string, string>();
  for (const skill of list('sk')) {
    const group = String(skill.skillGroup ?? '').trim();
    if (group && !groups.has(nameKey(group))) groups.set(nameKey(group), group);
  }
  let ungrouped = 'Ungrouped';
  while (groups.has(nameKey(ungrouped))) ungrouped += ' (no group)';
  // ▶ the Time Tracker on a skill (filed under Study, linked as "sk:<id>"), and the time put into it so far
  const skLink = (r: any) => `sk:${r.id}`;
  const timeCol: Extra = { l: 'Time invested', ic: '⏱️', cell: (r) => (
    <span className="ttime">
      {fmtDur(totalMins(list('tt').filter((t: any) => String(t.todoId) === skLink(r))))}
      {String(S[RUN_KEY]?.todoId || '') === skLink(r)
        ? <span className="mu">⏺ Running</span>
        : <button type="button" className="ttplay" title={`Start timer for “${r.title}”`} aria-label={`Start timer for ${r.title}`} onClick={(e) => { e.stopPropagation(); startTimerFor(String(r.title || ''), 'Study', skLink(r), S[RUN_KEY], add, setKey); }}>▶</button>}
    </span>
  ) };
  // a skill's 📚 Learned from course is also on the course's 🛠️ Skills
  // (only its courses: books and videos list their skills the other way)
  const crsOnly = (x: any) => (x ? { ...x, from: ([] as string[]).concat(x.from || []).filter((v) => String(v).startsWith('crs:')) } : null);
  const sync = (r: any, b?: any) => syncBackLinks(list, patch, 'sk', 'from', 'skills', crsOnly(b), crsOnly(r));
  const syncToWords = (r: any) => {
    const title = String(r?.title || '').trim();
    if (!title) return;
    if (list('word').some((w: any) => nameKey(w.word) === nameKey(title))) return;
    if (typeof add !== 'function') return;
    const now = new Date().toISOString();
    add('word', { id: Date.now(), word: title, photo: r.photo || null, notes: r.notes || '', meaning: r.notes || '', html: r.html || '', tpl: r.tpl || '', created: now, edited: now });
  };
  const afterSave = (r: any, b?: any) => {
    sync(r, b);
    syncToWords(r);
    const currentSubs = list('wsub');
    const subs = syncSkillSubjects(currentSubs, list('sk'), { after: r, before: b, create: true });
    if (changedRows(currentSubs, subs)) setKey('wsub', (rows: any[] | undefined) => syncSkillSubjects(rows, list('sk'), { after: r, before: b, create: true }));
  };
  // ⭐ one star per sub-tab: shown next to every skill in Table, List, Gallery and By group views
  const starBtn = (r: any, inTab?: (x: any) => boolean) => {
    const on = !!r.star;
    return <button type="button" className={'x role-star sk-star' + (on ? ' on' : '')} aria-pressed={on} aria-label={`${on ? 'Unstar' : 'Star'} ${r.title}`} title={on ? 'Starred' : 'Star'}
      onClick={(e) => {
        e.stopPropagation();
        const now = new Date().toISOString();
        if (on) patch('sk', r.id, { star: false, edited: now });
        else {
          for (const s of list('sk')) if (s.id !== r.id && s.star && (!inTab || inTab(s))) patch('sk', s.id, { star: false, edited: now });
          patch('sk', r.id, { star: true, edited: now });
        }
      }}>{on ? '⭐' : '☆'}</button>;
  };
  return (
    <>
      <div className="sub" role="tablist" aria-label="Skill sections" style={{ flexWrap: 'wrap' }}>
        <button type="button" role="tab" aria-selected={tab === 'sk'} className={tab === 'sk' ? 'on' : ''} onClick={() => setTab('sk')}>🛠️ Skills</button>
        <button type="button" role="tab" aria-selected={tab === 'tpl'} className={tab === 'tpl' ? 'on' : ''} onClick={() => setTab('tpl')}>📄 Templates</button>
      </div>
      {tab === 'tpl' ? <SkillTemplates /> : (
  <StatusList k="sk" reorderable galleryHide={['status']} cardTop={(r) => (r.status ? <span className={'tag sk-chip sk-' + String(r.status).toLowerCase().replace(/\s+/g, '-')}>{SK_ICON[r.status] || '🔖'} {r.status}</span> : null)} afterSave={afterSave} onOpen={setOpen} label="Skills" statuses={['Want to learn', 'Learning', 'Have it']} empty="No skills yet — add one you have or want to learn." tabGroups={[
    { field: 'status', label: 'Learning status', options: [['Learning', 'Learning'], ['Want to learn', 'Want to learn'], ['Have it', 'master']], match: (row, value) => {
      const norm = (v: any) => String(v || '').toLowerCase().replace(/\s+/g, '');
      const aliases: Record<string, string[]> = { learning: ['learning'], 'wanttolearn': ['wanttolearn', 'wantto'], haveit: ['haveit', 'have', 'master', 'mastered', 'done'] };
      return (aliases[norm(value)] || [norm(value)]).includes(norm(row?.status));
    } },
    { field: 'doingFor', label: 'For', options: [['love', 'Love'], ['money', 'Money'], ['survival', 'Survival'], ['love+money', 'Love + Money']], match: (row, value) => {
      const vals = ([] as any[]).concat(row?.doingFor || []).map((v) => String(v || '').toLowerCase().replace(/\s+/g, ''));
      const has = (needle: string) => vals.some((v) => v === needle || v === needle.replace(/\s+/g, ''));
      if (value === 'love') return has('love');
      if (value === 'money') return has('money');
      if (value === 'survival') return has('survival') || has('survial');
      if (value === 'love+money') return has('love') && has('money');
      return false;
    }, defaults: (value) => {
      if (value === 'love') return { doingFor: ['love'] };
      if (value === 'money') return { doingFor: ['money'] };
      if (value === 'survival') return { doingFor: ['survival'] };
      if (value === 'love+money') return { doingFor: ['love', 'money'] };
      return {};
    } },
  ]} sortFields={['lvl', 'stype']}
    bulkMore={(rows, clear) => <GroupSelectedSkills rows={rows} groups={groups} clear={clear} />}
    ownView={{ label: 'By group', ic: '🗂️', render: (rows, actions) => (
      <GroupedCards k="sk" rows={rows} none={ungrouped} groupOf={(skill) => groups.get(nameKey(skill.skillGroup)) || ''}
        mark={{ field: 'star', on: '⭐', off: '☆', word: 'Star', done: 'Starred', single: true }} onOpen={actions.edit} img={(skill) => skill.photo ? <AttImg att={skill.photo} alt="" className="logo" /> : <span aria-hidden="true">🛠️</span>} />
    ) }}
    titleSuffix={starBtn}
    extra={[timeCol, { l: 'People', ic: '👥', cell: (r) => <Backlinks from="con" field="skills" target={`sk:${r.id}`} name="name" /> }, { l: 'Details', ic: '📄', cell: (r) => <button type="button" className="fclear" onClick={() => setOpen(r)}>{r.html ? '📄 Open' : '📄 Fill in'}</button> }]} />
      )}
      {open ? <SkillNotes key={open.id} skill={list('sk').find((x: any) => x.id === open.id) || open} onClose={() => setOpen(null)} /> : null}
    </>
  );
}

function SkillTemplates() {
  return <NotesTemplates collection="sk" templateCollection="sktpl" templateField="tpl" title="📄 Skill notes templates"
    description="A skill’s Details sheet starts from its chosen template or the default." builtIn={DEFAULT_SKILL_TEMPLATE} />;
}

/** A skill's details sheet: rich text, starting from a template; saved on the skill. */
function SkillNotes({ skill, onClose }: { skill: any; onClose: () => void }) {
  const { list, patch, readOnly } = useStore();
  const templates = list('sktpl');
  const assigned = templates.find((t: any) => String(t.id) === String(skill.tpl));
  const [pickTpl, setPickTpl] = useState(() => String((assigned || templates.find((t: any) => t.def) || templates[0])?.id ?? ''));
  const ed = useRef<HTMLDivElement | null>(null);
  const fromTemplate = (id: string) => {
    const t = templates.find((x: any) => String(x.id) === String(id));
    return cleanHtml(notesFromTemplate({ name: String(skill.title || '') }, t?.html || DEFAULT_SKILL_TEMPLATE));
  };
  const opened = useRef('');
  const [saving, setSaving] = useState(false);
  const [wrote, setWrote] = useState(false);
  const saveTo = useRef((_: string) => {});
  saveTo.current = (html) => patch('sk', skill.id, { html: cleanHtml(html), tpl: pickTpl, edited: new Date().toISOString() });
  const saver = useRef(autoSaver<string>((html) => saveTo.current(html), 800, setSaving)).current;
  useEffect(() => saver.flush, [saver]);
  const changed = () => { if (ed.current) { saver.change(ed.current.innerHTML); setWrote(true); } };
  const edRef = (el: HTMLDivElement | null) => {
    ed.current = el;
    if (el && !el.dataset.init) { el.dataset.init = '1'; el.innerHTML = cleanHtml(skill.html || fromTemplate(pickTpl)); opened.current = el.innerHTML; }
  };
  return (
    <Popup title={<>📄 {skill.title}</>} onClose={onClose} expandable>
      <div className="tb">
        {TOOLBAR.map(([cmd, label, title, arg]) => (
          <button key={title} type="button" className="tbb" data-tip={title} aria-label={title} onMouseDown={(e) => { e.preventDefault(); runTool(cmd, arg); }}>{label}</button>
        ))}
      </div>
      <div className="ed rt" ref={edRef} contentEditable={!readOnly} suppressContentEditableWarning data-ph="Write about this skill…" onInput={changed}
        onKeyDown={(e) => { if (ed.current) stampOnAt(e, ed.current); }} />
      <div className="modal-act">
        {templates.length > 1 ? (
          <select value={pickTpl} onChange={(e) => setPickTpl(e.target.value)} title="The template ↺ Start from template uses" style={{ width: 'auto' }}>
            {templates.map((t: any) => <option key={t.id} value={String(t.id)}>{t.def ? '⭐ ' : ''}{t.name}</option>)}
          </select>
        ) : null}
        <button type="button" className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} title="Replace what's here with a fresh copy of the template" onClick={() => { if (ed.current) { ed.current.innerHTML = fromTemplate(pickTpl); changed(); } }}>↺ Start from template</button>
        {wrote ? <span className="mu" role="status" style={{ fontSize: 13, alignSelf: 'center' }}>{saving ? 'Saving…' : '✓ Saved'}</span> : null}
        {wrote ? <button type="button" className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} title="Go back to how it was when you opened it" onClick={() => { if (ed.current) { ed.current.innerHTML = opened.current; changed(); } }}>↩ Undo changes</button> : null}
        <button type="button" className="btn" onClick={() => { saver.flush(); onClose(); }}>Done</button>
      </div>
    </Popup>
  );
}

/* ---------- Words: each word's details sheet, from a template (like the journal's) ---------- */

/** A new sheet: the template, with the line under "Name" / "Meaning" and the first example filled from the word. */
function wordSheet(w: any, tpl?: string) {
  return notesFromTemplate({ name: w.word, meaning: w.meaning, example: w.ex }, tpl);
}

/** The template a word's sheet starts from: the one picked on the word, else the ⭐ default, else the first (else the built-in). */
const wordTplFor = (list: (k: string) => any[], legacy: string | undefined, w: any, id?: string) => {
  const ts = list('wtpl');
  const t = ts.find((x: any) => String(x.id) === String(id ?? w.tpl ?? '')) || ts.find((x: any) => x.def) || ts[0];
  return t?.html || legacy || DEFAULT_WORD_TEMPLATE;
};

export function NotesTemplates({ collection, templateCollection, templateField, title, description, builtIn, legacy }: {
  collection: string; templateCollection: string; templateField: string;
  title: string; description: string; builtIn: string; legacy?: string;
}) {
  const { list, add, patch, del: remove } = useStore();
  const ts = list(templateCollection);
  const [sel, setSel] = useState<string>(() => String((ts.find((x: any) => x.def) || ts[0])?.id ?? ''));
  const cur = ts.find((x: any) => String(x.id) === sel) || ts[0];
  const [ask, setAsk] = useState<null | 'new' | 'rename'>(null);
  const [name, setName] = useState('');
  const used = (t: any) => list(collection).filter((w: any) => String(w[templateField]) === String(t.id)).length;
  const create = () => {
    const n = name.trim();
    if (!n) return;
    if (ask === 'rename' && cur) patch(templateCollection, cur.id, { name: n });
    else { const id = Date.now(); add(templateCollection, { id, name: n, html: cur?.html || legacy || builtIn, def: !ts.length, created: new Date().toISOString() }); setSel(String(id)); }
    setAsk(null); setName('');
  };
  const makeDefault = (t: any) => ts.forEach((x: any) => { if (!!x.def !== (x.id === t.id)) patch(templateCollection, x.id, { def: x.id === t.id }); });
  const del = (t: any) => {
    remove(templateCollection, t.id);
    list(collection).filter((w: any) => String(w[templateField]) === String(t.id)).forEach((w: any) => patch(collection, w.id, { [templateField]: '' }));
    const rest = ts.filter((x: any) => x.id !== t.id);
    if (t.def && rest[0]) patch(templateCollection, rest[0].id, { def: true });
    setSel(String(rest[0]?.id ?? ''));
  };
  return (
    <Card title={title}>
      <p className="mu" style={{ marginTop: 0, fontSize: 13 }}>{description}</p>
      <div className="sub" role="tablist" aria-label="Templates" style={{ flexWrap: 'wrap' }}>
        {ts.map((t: any) => <button key={t.id} role="tab" aria-selected={cur?.id === t.id} className={cur?.id === t.id ? 'on' : ''} onClick={() => setSel(String(t.id))}>{t.def ? '⭐ ' : ''}{t.name} ({used(t)})</button>)}
        <button type="button" onClick={() => { setAsk('new'); setName(''); }}>＋ New template</button>
      </div>
      {ask ? (
        <div className="refadd" style={{ margin: '0 0 10px' }}>
          <input autoFocus value={name} placeholder={ask === 'new' ? 'New template’s name' : 'Template name'} onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); create(); } else if (e.key === 'Escape') setAsk(null); }} />
          <button type="button" className="fclear" onClick={create}>{ask === 'new' ? 'Create' : 'Rename'}</button>
          <button type="button" className="x" aria-label="Cancel" onClick={() => setAsk(null)}>✕</button>
        </div>
      ) : null}
      {cur ? (
        <>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
            {cur.def ? <span className="tag">⭐ Default</span> : <button type="button" className="fclear" onClick={() => makeDefault(cur)}>⭐ Make default</button>}
            <button type="button" className="fclear" onClick={() => { setAsk('rename'); setName(cur.name); }}>✏️ Rename</button>
            {ts.length > 1 ? <button type="button" className="fclear" onClick={() => del(cur)} title={used(cur) ? `${used(cur)} notes use it; they'll use the default` : undefined}>✕ Delete</button> : null}
          </div>
          <JournalTemplateEditor key={cur.id} def={builtIn} value={cur.html} onSave={(html) => patch(templateCollection, cur.id, { html, edited: new Date().toISOString() })} ph="Write this template…" />
        </>
      ) : null}
    </Card>
  );
}

function WordTemplates() {
  const { S } = useStore();
  return <NotesTemplates collection="word" templateCollection="wtpl" templateField="tpl" title="📄 Word templates"
    description="A word’s Details sheet starts from its chosen template or the default. Name, Meaning, and the first Example are filled in from the word."
    builtIn={DEFAULT_WORD_TEMPLATE} legacy={S.wordTemplate} />;
}

/** A word's details sheet: rich text, starting from the template; saved on the word. */
/** 🔗 The other words with this word in them; clicking one opens it. */
function WordsContaining({ word, onOpen }: { word: string; onOpen: (r: any) => void }) {
  const { list } = useStore();
  const [drawn, setDrawn] = useState(30);
  const all = list('word');
  const found = useMemo(() => wordsContaining(word, all), [word, all]);
  if (!found.length) return null;
  return (
    <div className="wsheet-rel">
      <b>🔗 Words containing “{word.replace(/\s*\(.*$/, '')}” ({found.length.toLocaleString('en-IN')})</b>
      <div>
        {found.slice(0, drawn).map((r: any) => <button key={r.id} type="button" className="tag" style={{ cursor: 'pointer', border: 0 }} onClick={() => onOpen(r)}>{r.word}</button>)}
        {drawn < found.length ? <button type="button" className="fclear" onClick={() => setDrawn((n) => n + 100)}>Show more</button> : null}
      </div>
    </div>
  );
}

/** 🖼️ A word's cover photo, changed right in its details page: a photo from the device, a link to one, or removed. */
function WordCover({ w }: { w: any }) {
  const { patch, list } = useStore();
  const [linking, setLinking] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const f = C.word.f.find((x) => x.n === 'photo')!;
  const put = async (fd: FormData) => {
    setBusy(true); setErr('');
    const res = await readFileField(f, fd, w.photo, `word-${w.id}-photo`, wordBudgetAttachmentIds(list, 'word', w));
    setBusy(false);
    if ('err' in res) { setErr(res.err); return; }
    setLinking(false);
    patch('word', w.id, { photo: res.v, picTried: true, edited: new Date().toISOString() });
  };
  const one = (name: string, v: string | File) => { const fd = new FormData(); fd.set(name, v); return fd; };
  return (
    <div className="wsheet-cover-act">
      <label className="fclear" style={{ cursor: 'pointer' }}>
        {busy ? '⏳ Saving…' : w.photo ? '🖼️ Change cover photo' : '🖼️ Add a cover photo'}
        <input type="file" accept="image/*" hidden aria-label="Cover photo" onChange={(e) => { const file = e.currentTarget.files?.[0]; e.currentTarget.value = ''; if (file) put(one('photo', file)); }} />
      </label>
      {linking ? (
        <input autoFocus type="url" inputMode="url" placeholder="Paste a photo link, then Enter" aria-label="Cover photo link" style={{ flex: '1 1 220px', minWidth: 0 }}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); const v = e.currentTarget.value.trim(); if (v) put(one('photo__url', v)); } else if (e.key === 'Escape') { e.stopPropagation(); setLinking(false); setErr(''); } }} />
      ) : <button type="button" className="fclear" onClick={() => setLinking(true)}>🔗 Use a link</button>}
      {w.photo ? <button type="button" className="fclear" onClick={() => put(one('photo__rm', 'on'))}>✕ Remove</button> : null}
      {err ? <span role="alert" style={{ color: 'var(--rd)', fontSize: 13 }}>{err}</span> : null}
    </div>
  );
}

/** The kinds of a word's details that can be changed right in its details page. */
const WORD_INLINE = ['text', 'select', 'combo', 'checkbox', 'chips', 'tags', 'date', 'number'];
function WordSubjectInput({ initial, save, cancel }: { initial: string; save: (value: string) => void; cancel: () => void }) {
  const { list } = useStore();
  const [selected, setSelected] = useState(() => initial.split(',').map(v => v.trim()).filter(Boolean));
  const [value, setValue] = useState('');
  const parts = value.split(',');
  const query = parts.pop() || '';
  const merge = (extra: string[]) => [...new Map([...selected, ...extra].map(v => v.trim()).filter(Boolean).map(v => [norm(v), v])).values()];
  const chosen = new Set(merge(parts).map(v => norm(v)));
  const finish = () => save(merge([...parts, query]).join(','));
  const suggestions = new Map<string, { v: string; img: any }>();
  for (const subject of list('wsub')) {
    const name = String(subject.name || '').trim();
    const key = norm(name);
    if (name && !subject.arch && !chosen.has(key) && !suggestions.has(key)) suggestions.set(key, { v: name, img: subject.photo });
  }
  const dropdown = useDropdown([...suggestions.values()].sort((a, b) => a.v.localeCompare(b.v)), query,
    name => { setSelected(merge([...parts, name])); setValue(''); },
    undefined, '', false, undefined, true);
  return <div className="chips sug">
    {selected.map(name => <span className="tag" key={name}>{name}
      <button type="button" aria-label={`Remove ${name}`} onMouseDown={e => e.preventDefault()}
        onClick={() => setSelected(selected.filter(item => item !== name))}>×</button>
    </span>)}
    <input {...dropdown.inputProps} autoFocus value={value} aria-label="Subjects" placeholder="Pick or type subjects"
      onChange={event => { setValue(event.target.value); dropdown.setHi(0); }}
      onBlur={() => { dropdown.inputProps.onBlur(); finish(); }}
      onKeyDown={event => {
        if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); cancel(); }
        else if (!dropdown.onKey(event) && event.key === 'Enter') { event.preventDefault(); finish(); }
      }} />
    <button type="button" className="fclear" onMouseDown={e => e.preventDefault()} onClick={finish}>Done</button>
    {dropdown.menu}
  </div>;
}

/**
 * ✏️ One of a word's details, changed right in its details page: a click on it (or Enter) opens it to edit; leaving
 * it, or Enter (Ctrl + Enter in a paragraph), saves; Esc puts it back. Lists (subjects, tags) are comma separated.
 */
function WordProp({ f, w }: { f: Field; w: any }) {
  const { list, patch } = useStore();
  const [editing, setEditingState] = useState(false);
  // Esc closes without saving, even if the closing box then reports losing focus
  const done = useRef(false);
  const setEditing = (v: boolean) => { done.current = !v; setEditingState(v); };
  const t = f.t || 'text', many = t === 'chips' || t === 'tags';
  const shown = many ? ([] as any[]).concat(w[f.n] || []).join(', ') : t === 'checkbox' ? (w[f.n] ? 'Yes' : 'No') : String(w[f.n] ?? '');
  const save = (v: any) => {
    if (done.current) return;
    const value = many ? [...new Set(String(v).split(',').map((x) => x.trim().replace(t === 'tags' ? /^#+/ : /^$/, '')).filter(Boolean))] : t === 'number' ? (String(v).trim() === '' ? '' : +v) : typeof v === 'string' ? (f.para ? v.replace(/\s+$/, '') : v.trim()) : v;
    setEditing(false);
    if (JSON.stringify(value) === JSON.stringify(w[f.n] ?? (many ? [] : t === 'checkbox' ? false : ''))) return;
    if (f.n === 'word' && !String(value).trim()) return; // a word can't be left blank
    patch('word', w.id, { [f.n]: value, edited: new Date().toISOString() });
  };
  if (t === 'checkbox') return <label className="wprop-ck"><input type="checkbox" checked={!!w[f.n]} aria-label={f.l} onChange={(e) => patch('word', w.id, { [f.n]: e.target.checked, edited: new Date().toISOString() })} /> {w[f.n] ? 'Yes' : 'No'}</label>;
  if (!editing) return (
    <button type="button" className="wprop" title={`Change ${f.l.toLowerCase()}`} aria-label={`${f.l}: ${shown || 'not set'}, change it`} onClick={() => setEditing(true)}>
      {shown ? (f.n === 'word' ? shown : <LinkText text={shown} />) : <span className="mu">＋ Add</span>} <span className="wprop-ic" aria-hidden="true">✏️</span>
    </button>
  );
  if (f.n === 'subj') return <WordSubjectInput initial={shown} save={save} cancel={() => setEditing(false)} />;
  const opts: string[] = t === 'select' || t === 'combo' ? flatOptions([...(Array.isArray(f.o) ? f.o : []), ...(f.opts ? f.opts(list) : [])]).map((o) => o.v) : [];
  const keys = (e: any) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setEditing(false); }
    else if (e.key === 'Enter' && (!f.para || e.ctrlKey || e.metaKey)) { e.preventDefault(); save(e.currentTarget.value); }
  };
  if (t === 'select') return (
    <select autoFocus defaultValue={shown} aria-label={f.l} onChange={(e) => save(e.target.value)} onBlur={() => setEditing(false)} onKeyDown={keys}>
      <option value="">—</option>
      {[...new Set(opts)].map((o) => <option key={o} value={o}>{f.vic?.(list, o) ? `${f.vic(list, o)} ` : ''}{o}</option>)}
    </select>
  );
  if (f.para) return <textarea autoFocus rows={4} defaultValue={shown} aria-label={f.l} placeholder={f.ph} onBlur={(e) => save(e.target.value)} onKeyDown={keys} style={{ width: '100%' }} />;
  const listId = opts.length ? `wprop-${f.n}` : undefined;
  return (
    <>
      <input autoFocus type={t === 'date' ? 'date' : t === 'number' ? 'number' : 'text'} defaultValue={shown} aria-label={f.l} placeholder={many ? 'Comma separated, e.g. economics, exam' : f.ph} list={listId} onBlur={(e) => save(e.target.value)} onKeyDown={keys} style={{ width: '100%' }} />
      {listId ? <datalist id={listId}>{[...new Set(opts)].map((o) => <option key={o} value={o} />)}</datalist> : null}
    </>
  );
}

export function WordSheet({ w, onClose, onOpen }: { w: any; onClose: () => void; onOpen: (r: any) => void }) {
  const { S, patch, list } = useStore();
  const parentName = w.parent ? list('word').find((x: any) => String(x.id) === String(w.parent))?.word || '' : '';
  const templates = list('wtpl');
  const assignedTemplate = templates.find((t: any) => String(t.id) === String(w.tpl));
  // the template ↺ Start from template uses: the word's own, else the default
  const [pickTpl, setPickTpl] = useState(() => String((assignedTemplate || templates.find((t: any) => t.def) || templates[0])?.id ?? ''));
  const ed = useRef<HTMLDivElement | null>(null);
  // 📑 the sheet's headings, as an index at the top (click one to jump to it); kept up to date as you write
  const [heads, setHeads] = useState<{ text: string; lvl: number }[]>([]);
  const readHeads = () => setHeads(Array.from(ed.current?.querySelectorAll('h1, h2, h3') || []).map((h) => ({ text: (h.textContent || '').trim(), lvl: +h.tagName[1] })).filter((h) => h.text));
  const jump = (i: number) => (ed.current?.querySelectorAll('h1, h2, h3')[i] as HTMLElement | undefined)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const edRef = (el: HTMLDivElement | null) => {
    ed.current = el;
    if (el && !el.dataset.init) { el.dataset.init = '1'; el.innerHTML = cleanHtml(w.html || wordSheet(w, wordTplFor(list, S.wordTemplate, w))); opened.current = el.innerHTML; setTimeout(readHeads, 0); }
  };
  // 💾 saves as you write, and on closing however it's closed; opening alone changes nothing
  const opened = useRef('');
  const [saving, setSaving] = useState(false);
  const [wrote, setWrote] = useState(false);
  const saveTo = useRef((_: string) => {});
  saveTo.current = (html) => patch('word', w.id, { html: cleanHtml(html), edited: new Date().toISOString() });
  const saver = useRef(autoSaver<string>((html) => saveTo.current(html), 800, setSaving)).current;
  useEffect(() => saver.flush, [saver]);
  const changed = () => { if (ed.current) { saver.change(ed.current.innerHTML); setWrote(true); } };
  const run = (cmd: string, arg?: string) => {
    runTool(cmd, arg);
  };
  // 🖨️ the word with its details (meaning, example…) and the sheet as written (unsaved changes too)
  const print = async () => {
    const { printRich } = await import('@/lib/print');
    const esc = (v: any) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' } as any)[c]);
    const tr = [w.sa, w.hi].filter(Boolean).join(', ');
    const rows = (parentName ? `<tr><th style="width:170px">Sub-word of</th><td>${esc(parentName)}</td></tr>` : '') + C.word.f.filter((f) => !['word', 'pos', 'lang', 'status'].includes(f.n) && f.n !== 'tpl' && f.t !== 'file' && !f.derive && !f.noShow && String([].concat(w[f.n] ?? '').join(', ')).trim())
      .map((f) => `<tr><th style="width:170px">${esc(f.l)}</th><td style="white-space:pre-line">${esc(f.t === 'links' ? linkedItems(f, w[f.n], list).map((x) => `${x.label} — ${x.name}`).join(', ') : [].concat(w[f.n]).join(', '))}</td></tr>`).join('');
    const sheet = ed.current ? cleanHtml(ed.current.innerHTML) : '';
    printRich(`${w.word}${tr ? ` (${tr})` : ''}`, [w.pos, w.lang, w.status].filter(Boolean).join(' · '), `${rows ? `<table>${rows}</table>` : ''}${sheet ? `<h2>📄 Details</h2>${sheet}` : ''}`);
  };
  return (
    <Popup title={<>📄 {w.word}</>} onClose={onClose} expandable>
      {w.photo ? <AttImg att={w.photo} alt={w.word} className="wsheet-cover" /> : <div className="wsheet-cover cph-text">{w.word}</div>}
      <WordCover w={w} />
      <PicStrip pics={w.pics} alt={w.word} />
      {/* the word's own details: ✏️ click one to change it right here (saved as you leave it); the sheet below is for writing about it */}
      <dl className="kv wsheet-kv">
        {w.parent && parentName ? <div><dt>↳ Sub-word of</dt><dd>{parentName}</dd></div> : null}
        {assignedTemplate?.name ? <div><dt>📄 Template</dt><dd>{assignedTemplate.name}</dd></div> : null}
        {C.word.f.filter((f) => f.n !== 'tpl' && f.t !== 'file' && !f.derive && !f.noShow && (WORD_INLINE.includes(f.t || 'text') || String([].concat(w[f.n] ?? '').join(', ')).trim())).map((f) => (
          <div key={f.n} className={f.para || f.n === 'notes' ? 'wide' : undefined}>
            <dt>{f.ic} {f.l}</dt>
            <dd style={f.para || f.n === 'notes' ? { whiteSpace: 'pre-line' } : undefined}>
              {WORD_INLINE.includes(f.t || 'text') ? <WordProp f={f} w={w} /> : f.t === 'links' ? linkedItems(f, w[f.n], list).map((x) => `${x.label.split(' ')[0]} ${x.name}`).join(', ') : <LinkText text={[].concat(w[f.n]).join(', ')} />}
              {f.n === 'word' && (w.sa || w.hi) ? <span className="mu"> ({[w.sa, w.hi].filter(Boolean).join(', ')})</span> : null}
            </dd>
          </div>
        ))}
      </dl>
      <WordsContaining word={String(w.word || '')} onOpen={onOpen} />
      <div className="tb">
        {TOOLBAR.map(([cmd, label, title, arg]) => (
          <button key={title} type="button" className="tbb" data-tip={title} aria-label={title} onMouseDown={(e) => { e.preventDefault(); run(cmd, arg); }}>{label}</button>
        ))}
      </div>
      {/* full page: the index sits in a column beside the sheet (and stays in view); in the pop-up it's above it */}
      <div className={'wsheet-body' + (heads.length ? ' has-idx' : '')}>
        {heads.length ? (
          <div className="wsheet-idx" role="navigation" aria-label="Index">
            <b>📑 Index</b>
            <ol>{heads.map((h, i) => <li key={i} style={{ marginLeft: (h.lvl - Math.min(...heads.map((x) => x.lvl))) * 14 }}><button type="button" className="lk" onClick={() => jump(i)}>{h.text}</button></li>)}</ol>
          </div>
        ) : null}
        <div className="ed rt" ref={edRef} contentEditable suppressContentEditableWarning data-ph="Write about this word… (type @ to add a dated comment)" onInput={() => { readHeads(); changed(); }}
          onKeyDown={(e) => { if (ed.current) stampOnAt(e, ed.current); }} />
      </div>
      <div className="modal-act">
        <button type="button" className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} onClick={() => { patch('word', w.id, { arch: !w.arch, edited: new Date().toISOString() }); onClose(); }}>{w.arch ? '📤 Unarchive' : '🗄️ Archive'}</button>
        <button type="button" className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} title="Replace what's here with a fresh copy of the template" onClick={() => { if (ed.current) { ed.current.innerHTML = wordSheet(w, wordTplFor(list, S.wordTemplate, w, pickTpl)); readHeads(); changed(); } }}>↺ Start from template</button>
        {templates.length > 1 ? (
          <select value={pickTpl} onChange={(e) => setPickTpl(e.target.value)} title="The template ↺ Start from template uses" style={{ width: 'auto' }}>
            {templates.map((t: any) => <option key={t.id} value={String(t.id)}>{t.def ? '⭐ ' : ''}{t.name}</option>)}
          </select>
        ) : null}
        <button type="button" className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} onClick={print}>🖨️ Print</button>
        {wrote ? <span className="mu" role="status" style={{ fontSize: 13, alignSelf: 'center' }}>{saving ? 'Saving…' : '✓ Saved'}</span> : null}
        {wrote ? <button type="button" className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} title="Go back to how it was when you opened it" onClick={() => { if (ed.current) { ed.current.innerHTML = opened.current; readHeads(); changed(); } }}>↩ Undo changes</button> : null}
        <button type="button" className="btn" onClick={onClose}>Done</button>
      </div>
    </Popup>
  );
}

/** 🌳 Words as a tree: main words, each with its sub-words (and theirs) indented under it; a word whose parent isn't listed sits at the top. */
function WordTree({ rows, act, onOpen, rowAct }: { rows: any[]; act: { edit: (r: any) => void; add: (d?: Record<string, string>) => void }; onOpen: (r: any) => void; rowAct: (r: any) => ReactNode }) {
  const { patch } = useStore();
  const [drawn, setDrawn] = useState(50);
  const ids = new Set(rows.map((r) => String(r.id)));
  const byName = (a: any, b: any) => textOrder.compare(String(a.word), String(b.word));
  // grouped once, so a long list isn't searched again for every word
  const under = new Map<string, any[]>();
  rows.forEach((r) => { if (r.parent) { const p = String(r.parent), l = under.get(p); if (l) l.push(r); else under.set(p, [r]); } });
  under.forEach((l) => l.sort(byName));
  const kids = (id: any) => under.get(String(id)) || [];
  const tops = rows.filter((r) => !r.parent || !ids.has(String(r.parent))).sort(byName);
  const seen = new Set<string>();
  let more = false;
  const renderNodes = (group: any[]): ReactNode[] => {
    const nodes: ReactNode[] = [];
    for (const row of group) {
      if (seen.has(String(row.id))) continue;
      if (seen.size >= drawn) { more = true; break; }
      seen.add(String(row.id));
      nodes.push(node(row));
    }
    return nodes;
  };
  const node = (r: any): ReactNode => {
    const sub = kids(r.id);
    const tr = [r.sa, r.hi].filter(Boolean).join(', ');
    const children = renderNodes(sub);
    return (
      <li key={r.id}>
        <div className="wt-row">
          {r.photo ? <AttImg att={r.photo} alt="" className="logo" /> : null}
          <b>{r.word}</b>{tr ? <span className="mu"> ({tr})</span> : null}
          {r.status ? <span className="tag">{r.status}</span> : null}
          {sub.length ? <span className="mu wt-n">{sub.length} sub-word{sub.length === 1 ? '' : 's'}</span> : null}
          <span className="ract">
            <CopyBtn text={String(r.word || '')} label={`Copy ${r.word}`} />
            <button type="button" className="x" title="Add a sub-word under this" onClick={() => act.add({ parent: String(r.id) })}>↳＋</button>
            <button type="button" className="x" title="Details sheet" onClick={() => onOpen(r)}>📄</button>
            <button type="button" className="x" title="Edit" onClick={() => act.edit(r)}>✏️</button>
            {rowAct(r)}
            <button type="button" className="x" title="Archive" aria-label="Archive" onClick={() => patch('word', r.id, { arch: true, edited: new Date().toISOString() })}>🗄️</button>
          </span>
        </div>
        {r.meaning ? <div className="mu wt-m">{String(r.meaning).split('\n')[0]}</div> : null}
        {children.length ? <ul>{children}</ul> : null}
      </li>
    );
  };
  const visible = renderNodes(tops);
  return (
    <div className="card wtree">
      <ul>{visible}</ul>
      {more ? <p className="mu" style={{ textAlign: 'center' }}>Showing {seen.size.toLocaleString('en-IN')} words. <button type="button" className="fclear" onClick={() => setDrawn((n) => n + 50)}>Show more</button></p> : null}
    </div>
  );
}

function WordsCalendar({ rows, onOpen }: { rows: any[]; onOpen: (row: any) => void }) {
  const [selected, setSelected] = useState(today);
  const currentDay = today();
  const [showCreated, setShowCreated] = useState(true);
  const [showMastered, setShowMastered] = useState(true);
  const [showLearning, setShowLearning] = useState(true);
  const byDate = useMemo(() => {
    const map = new Map<string, { row: any; label: string }[]>();
    const add = (date: string, row: any, label: string) => {
      const entries = map.get(date);
      if (entries) entries.push({ row, label }); else map.set(date, [{ row, label }]);
    };
    for (const row of rows) {
      if (showCreated && row.created) {
        const date = /^\d{4}-\d{2}-\d{2}$/.test(row.created) ? row.created : null;
        const d = date || (Number.isFinite(new Date(row.created).getTime()) ? ld(new Date(row.created)) : '');
        if (d) add(d, row, 'Created');
      }
      if (showMastered && row.status === 'Mastered' && row.doneOn) add(row.doneOn, row, 'Mastered');
      if (showLearning && row.date) {
        const date = /^\d{4}-\d{2}-\d{2}$/.test(row.date) ? row.date : null;
        const d = date || (Number.isFinite(new Date(row.date).getTime()) ? ld(new Date(row.date)) : '');
        if (d) add(d, row, 'Learning');
      }
    }
    return map;
  }, [rows, showCreated, showMastered, showLearning]);
  const month = selected.slice(0, 7);
  const first = new Date(month + '-01T12:00');
  const year = first.getFullYear(), index = first.getMonth();
  const days = new Date(year, index + 1, 0).getDate();
  const move = (delta: number) => setSelected(ld(new Date(year, index + delta, 1, 12)));
  const entries = byDate.get(selected) || [];
  return (
    <>
      <section className="card finance-calendar" aria-label="Words calendar">
        <div className="cn">
          <button type="button" className="fclear" aria-label="Previous month" onClick={() => move(-1)}>‹</button>
          <input type="month" aria-label="Words calendar month" value={month} onChange={(e) => { if (e.target.value) setSelected(e.target.value + '-01'); }} />
          <button type="button" className="fclear" aria-label="Next month" onClick={() => move(1)}>›</button>
          <button type="button" className="fclear" onClick={() => setSelected(today())}>Today</button>
        </div>
        <div className="dayv-tools" role="group" aria-label="Show word dates">
          <label className="mini-tick"><input type="checkbox" checked={showCreated} onChange={(e) => setShowCreated(e.target.checked)} /> Created date</label>
          <label className="mini-tick"><input type="checkbox" checked={showMastered} onChange={(e) => setShowMastered(e.target.checked)} /> Mastered date</label>
          <label className="mini-tick"><input type="checkbox" checked={showLearning} onChange={(e) => setShowLearning(e.target.checked)} /> Learning date</label>
        </div>
        <div className="finance-calendar-grid">
          {weekDays().map((day) => <div key={day} className="finance-calendar-weekday">{day}</div>)}
          {Array.from({ length: weekPos(first) }, (_, i) => <div key={i} aria-hidden="true" />)}
          {Array.from({ length: days }, (_, i) => {
            const day = `${month}-${String(i + 1).padStart(2, '0')}`;
            const events = byDate.get(day) || [];
            return (
              <button key={day} type="button" className={`finance-calendar-day${events.length ? ' has-total' : ''}${day === currentDay ? ' is-today' : ''}`} data-past={day < currentDay || undefined}
                aria-label={`${fmtDate(day)}, ${events.length} word ${events.length === 1 ? 'event' : 'events'}`} aria-pressed={day === selected}
                style={day === selected ? { background: 'var(--acs)', borderColor: 'var(--ac)' } : undefined} onClick={() => setSelected(day)}>
                <time dateTime={day}>{i + 1}</time>
                {events.slice(0, 2).map(({ row, label }) => (
                  <span key={`${row.id}:${label}`} style={{ maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={`${row.word} · ${label}`}>{row.word}</span>
                ))}
                {events.length > 2 ? <span>+${events.length - 2} more</span> : null}
              </button>
            );
          })}
        </div>
      </section>
      <Card title={fmtDate(selected)}>
        {entries.length ? <>
          {entries.slice(0, 500).map(({ row, label }) => (
            <div key={`${row.id}:${label}`} className="row">
              <button type="button" className="lk" onClick={() => onOpen(row)}>{row.word}</button>
              <span className="mu">{label}</span>
            </div>
          ))}
          {entries.length > 500 ? <p className="mu">Showing 500 of {entries.length.toLocaleString('en-IN')} events on this date.</p> : null}
        </> : <p className="mu">No word events shown for this date.</p>}
      </Card>
    </>
  );
}

/** Word counts and dated study activity for the current Words list. */
function WordAnalytics({ rows }: { rows: any[] }) {
  const { list } = useStore();
  const [shownDays, setShownDays] = useState(30);
  const count = (of: (r: any) => string) => { const m: Record<string, number> = {}; rows.forEach((r) => { const v = of(r) || 'Not set'; m[v] = (m[v] || 0) + 1; }); return m; };
  const subjectNames = new Map<string, string>(list('wsub').map((r: any) => [nameKey(r.name), String(r.name).trim()]));
  const subjectCounts = new Map<string, number>();
  const daily = new Map<string, { learned: number; mastered: number }>();
  const currentDay = today();
  const record = (date: string, kind: 'learned' | 'mastered') => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > currentDay) return;
    const day = new Date(date + 'T00:00:00Z');
    if (!Number.isFinite(day.getTime()) || day.toISOString().slice(0, 10) !== date) return;
    const totals = daily.get(date) || { learned: 0, mastered: 0 };
    totals[kind]++;
    daily.set(date, totals);
  };
  for (const row of rows) {
    const subjects = new Set<string>();
    for (const raw of ([] as string[]).concat(row.subj || [])) {
      const key = nameKey(raw);
      if (!key) continue;
      if (!subjectNames.has(key)) subjectNames.set(key, String(raw).trim());
      subjects.add(subjectNames.get(key)!);
    }
    if (!subjects.size) subjects.add('No subject');
    for (const subject of subjects) subjectCounts.set(subject, (subjectCounts.get(subject) || 0) + 1);
    record(row.date, 'learned');
    if (row.status === 'Mastered') record(row.doneOn, 'mastered');
  }
  const byDay = [...daily].sort(([a], [b]) => b.localeCompare(a));
  const firstDay = byDay.at(-1)?.[0];
  const daysTracked = firstDay ? (Date.parse(currentDay) - Date.parse(firstDay)) / 864e5 + 1 : 0;
  const avg = (kind: 'learned' | 'mastered') => daysTracked
    ? (byDay.reduce((total, [, day]) => total + day[kind], 0) / daysTracked).toFixed(2)
    : '—';

  return (
    <>
      <Card title="📅 Daily word progress">
        <Stats>
          <Stat l="Average learned per day" v={avg('learned')} />
          <Stat l="Average mastered per day" v={avg('mastered')} />
        </Stats>
        {firstDay ? <>
          <p className="mu">Averages cover {fmtDate(firstDay)} through {fmtDate(currentDay)}, including days with zero activity. Learning uses the Date learned field.</p>
          <table aria-label="Words learned and mastered by date">
            <thead><tr><th scope="col">Date</th><th scope="col">Learned</th><th scope="col">Mastered</th></tr></thead>
            <tbody>{byDay.slice(0, shownDays).map(([date, day]) => (
              <tr key={date}><th scope="row"><time dateTime={date}>{fmtDate(date)}</time></th><td>{day.learned}</td><td>{day.mastered}</td></tr>
            ))}</tbody>
          </table>
          {byDay.length > shownDays ? <button type="button" className="fclear" onClick={() => setShownDays((count) => count + 30)}>Show more days</button> : null}
        </> : <Empty>Add a Date learned or mark a word Mastered to see daily progress.</Empty>}
      </Card>
      <div className="pie-grid">
        <Pie title="Words by subject" mode="pie" showAllSlices data={Object.fromEntries(subjectCounts)} />
        <Pie title="Part of speech" mode="pie" data={count((r) => r.pos)} />
        <Pie title="Life area" mode="pie" data={count((r) => r.area)} />
      </div>
    </>
  );
}

/** The selection bar's choices for ticked words: life area, priority, part of speech and tags. The words stay ticked, so several can be set in a row. */
function WordBulk({ rows }: { rows: any[] }) {
  const { list, setKey } = useStore();
  const [tag, setTag] = useState('');
  // all in one save, however many are ticked
  const change = (fn: (r: any) => any) => {
    const ids = new Set(rows.map((r) => r.id)), edited = new Date().toISOString();
    setKey('word', list('word').map((r: any) => (ids.has(r.id) ? { ...r, ...fn(r), edited } : r)));
  };
  const tagsOf = (r: any): string[] => [].concat(r.tags || []);
  const opts = (n: string): string[] => (C.word.f.find((f) => f.n === n)?.o as string[]) || [];
  const pick = (label: string, n: string, choices: string[]) => (
    <select aria-label={label} value="" onChange={(e) => { const v = e.target.value; if (v) change(() => ({ [n]: v === '-' ? '' : v })); }}>
      <option value="">{label}…</option>
      {choices.map((o) => <option key={o} value={o}>{o}</option>)}
      <option value="-">Clear</option>
    </select>
  );
  const addTags = () => {
    const more = tag.split(',').map((t) => t.trim()).filter(Boolean);
    if (!more.length) return;
    change((r) => ({ tags: [...new Set([...tagsOf(r), ...more])] }));
    setTag('');
  };
  const onThem = [...new Set(rows.flatMap(tagsOf))].sort((a, b) => textOrder.compare(a, b));
  return (
    <>
      {pick('🧩 Life area', 'area', prodCatNames(list(PROD_CATS_KEY)))}
      {pick('🚩 Priority', 'prio', opts('prio'))}
      {pick('🔤 Part of speech', 'pos', opts('pos'))}
      <input aria-label="Add tags" placeholder="🔖 Add tags, then Enter" value={tag} style={{ width: 170 }} onChange={(e) => setTag(e.target.value)} onBlur={addTags} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addTags(); } }} />
      {onThem.length ? (
        <select aria-label="Remove a tag" value="" onChange={(e) => { const v = e.target.value; if (v) change((r) => ({ tags: tagsOf(r).filter((t) => t !== v) })); }}>
          <option value="">🔖 Remove tag…</option>
          {onThem.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
      ) : null}
    </>
  );
}

/** 📥 Add many words at once from a text file or pasted lines, one word a line; the ones already in Words are skipped. */
/** ＋ Add many words at once: one a line (or comma-separated); ones already in the list are skipped. */
function AddManyWords({ onClose, after }: { onClose: () => void; after?: (r: any) => void }) {
  const { list, add } = useStore();
  const [text, setText] = useState('');
  const [inBudget, setInBudget] = useState(false);
  // 📷 words read from photos (a line each), added to the box to check before adding
  const [ocr, setOcr] = useState('');
  const fromPhotos = async (files: FileList | null) => {
    if (!files?.length) return;
    try {
      const { readImageText, textLines } = await import('@/lib/ocr');
      let got: string[] = [];
      for (let i = 0; i < files.length; i++) {
        setOcr(`Reading photo ${i + 1} of ${files.length}…`);
        got = [...got, ...textLines(await readImageText(files[i], (p) => setOcr(`Reading photo ${i + 1} of ${files.length}… ${p}%`)))];
      }
      setText((t) => [t.trim(), ...got].filter(Boolean).join('\n'));
      setOcr(got.length ? `✓ ${got.length} line${got.length === 1 ? '' : 's'} read: check them below, then add.` : 'No text found in that photo.');
    } catch (e: any) { setOcr(String(e?.message || 'Couldn’t read that photo.')); }
  };
  const names = [...new Set(text.split(/[\n,]/).map((x) => x.trim()).filter(Boolean))];
  const have = new Set(list('word').map((w: any) => String(w.word || '').trim().toLowerCase()));
  const fresh = names.filter((n) => !have.has(n.toLowerCase()));
  const go = () => {
    const now = Date.now(), at = new Date().toISOString();
    fresh.forEach((n, i) => { const r = { id: now + i, word: n, status: 'Not started', ...(inBudget ? { inBudget } : {}), created: at }; add('word', r); after?.(r); });
    onClose();
  };
  return (
    <Popup title="＋ Add many words" onClose={onClose}>
      <label className="fclear" style={{ display: 'inline-flex', gap: 6, cursor: 'pointer', marginBottom: 8 }}>📷 Read words from a photo
        <input type="file" accept="image/*" multiple style={{ display: 'none' }} onChange={(e) => { void fromPhotos(e.target.files); e.target.value = ''; }} />
      </label>
      {ocr ? <p className="mu" role="status" style={{ fontSize: 13, margin: '0 0 6px' }}>{ocr}</p> : null}
      <textarea autoFocus rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder={'One word a line, or comma-separated:\nserendipity\nephemeral, ubiquitous'} style={{ width: '100%' }} />
      <p className="mu" style={{ fontSize: 13 }}>{fresh.length} new{names.length - fresh.length ? ` · ${names.length - fresh.length} already in your words` : ''}</p>
      <label><input type="checkbox" checked={inBudget} onChange={(e) => setInBudget(e.target.checked)} /> Add these words to Budget too?</label>
      <div className="modal-act"><button type="button" className="btn" disabled={!fresh.length} onClick={go}>Add {fresh.length} word{fresh.length === 1 ? '' : 's'}</button></div>
    </Popup>
  );
}

function WordImport({ onClose }: { onClose: () => void }) {
  const { list, setKey } = useStore();
  const [text, setText] = useState('');
  const [done, setDone] = useState('');
  const rows = list('word');
  const found = parseWords(text, rows.map((r: any) => r.word));
  const removable = rows.filter(untouchedImports).length;
  const n = (x: number) => x.toLocaleString('en-IN');
  const save = () => {
    setKey('word', [...rows, ...wordRows(found.words, rows.map((r: any) => r.id))]);
    setDone(`✓ Added ${n(found.words.length)} words, tagged “${IMPORT_TAG}”.`);
    setText('');
  };
  const remove = () => {
    if (!window.confirm(`Remove ${n(removable)} imported words? Any you've written a meaning or details for stay.`)) return;
    setKey('word', rows.filter((r: any) => !untouchedImports(r)));
    setDone(`✓ Removed ${n(removable)} imported words.`);
  };
  return (
    <Popup title="📥 Import words" onClose={onClose}>
      <p className="mu" style={{ marginTop: 0 }}>One word a line. Headings starting with #, single letters and words you already have are skipped.</p>
      <label style={{ display: 'block', marginBottom: 10 }}>📄 Text file<input type="file" accept=".txt,.csv,text/plain" onChange={async (e) => { const f = e.target.files?.[0]; if (f) { setDone(''); setText(await f.text()); } }} /></label>
      <label style={{ display: 'block' }}>Or paste them<textarea rows={6} value={text.length > 20000 ? '' : text} placeholder={text.length > 20000 ? 'File loaded' : undefined} onChange={(e) => { setDone(''); setText(e.target.value); }} /></label>
      {text.trim() ? <p role="status"><b>{n(found.words.length)}</b> new word{found.words.length === 1 ? '' : 's'}{found.repeats ? `, ${n(found.repeats)} repeats skipped` : ''}.</p> : null}
      {done ? <p role="status">{done}</p> : null}
      <div className="modal-act">
        {removable ? <button type="button" className="fclear" onClick={remove}>↩ Remove {n(removable)} imported</button> : null}
        <button type="button" className="btn" disabled={!found.words.length} onClick={save}>Add {found.words.length ? n(found.words.length) : ''} words</button>
      </div>
    </Popup>
  );
}

// hoisted so `StatusList` gets the same `tabGroups` array (and `selectedGroup` object) on every render
const WORD_TAB_GROUPS: ListTabGroup[] = [
  { field: 'status', label: 'Status', missing: 'Not started', options: [['Not started', 'Not started'], ['Learning', 'In progress'], ['Mastered', 'Completed']] },
  { field: 'prio', label: 'Priority', options: [['Must', 'Must'], ['Should', 'Should'], ['Could', 'Could']] },
];

/** Words: the list (each word has a 📄 Details sheet), and a Template tab for the sheet new words start from. */
export function Words() {
  const [tab, setTab] = useState<'w' | 'tpl'>('w');
  const [open, setOpen] = useState<any>(null);
  const [journalWord, setJournalWord] = useState<any>(null);
  const [importing, setImporting] = useState(false);
  const [many, setMany] = useState(false);
  const { S: St, list, add: addRow, del, patch, setKey, transaction, readOnly } = useStore();
  const nav = useContext(NavCtx);
  const [moving, setMoving] = useState<{ id: number; destination: 'nm' | 'ven' } | null>(null);
  const [moved, setMoved] = useState<{ name: string; destination: 'nm' | 'ven' } | null>(null);
  const movingWord = moving && list('word').find((w: any) => w.id === moving.id);
  const toVendor = moving?.destination === 'ven';
  const destinationLabel = toVendor ? 'Organizations / Vendors' : 'Figures';
  const matchingEntry = moving && movingWord && list(moving.destination).find((r: any) => (!toVendor || !r.arch) && nameKey(r.name) === nameKey(movingWord.word));
  const moveWord = () => {
    if (readOnly || !moving || !movingWord || !nameKey(movingWord.word)) return;
    const { destination } = moving;
    const name = String(movingWord.word).trim();
    const sheet = inertBox();
    sheet.innerHTML = cleanHtml(movingWord.html || '').replace(/<br\s*\/?\s*>|<\/(?:p|div|li|h[1-6]|tr|blockquote)>/gi, '$&\n');
    const notes = [...new Set([matchingEntry?.notes, movingWord.meaning, movingWord.notes, movingWord.ex && `Example: ${movingWord.ex}`, sheet.textContent]
      .map((text) => String(text || '').trim()).filter(Boolean))].join('\n\n');
    const imageField = toVendor ? 'logo' : 'photo';
    const photo = matchingEntry?.[imageField] || movingWord.photo || null;
    const pics = [...(matchingEntry?.pics || [])];
    for (const image of [movingWord.photo, ...(movingWord.pics || [])]) {
      if (image && image.id !== photo?.id && !pics.some((p) => p.id === image.id)) pics.push(image);
    }
    const now = new Date().toISOString();
    const details = {
      notes, [imageField]: photo, pics,
      ...(toVendor ? { tags: [...new Set(([] as string[]).concat(matchingEntry?.tags || [], movingWord.tags || []))] } : {}),
    };
    const transfer = () => {
      if (matchingEntry) patch(destination, matchingEntry.id, { ...details, edited: now });
      else {
        let id = Date.now();
        while (list(destination).some((r: any) => String(r.id) === String(id))) id++;
        const defaults = toVendor ? { share: 'Personal', vcat: '' } : { roles: [], known: [] };
        addRow(destination, { id, name, ...details, ...defaults, created: now });
      }
      list('word').filter((w: any) => String(w.parent ?? '') === String(movingWord.id) && w.id !== movingWord.id)
        .forEach((w: any) => patch('word', w.id, { parent: String(movingWord.parent) === String(w.id) ? '' : movingWord.parent || '' }));
      del('word', movingWord.id);
    };
    if (transaction) transaction(transfer); else transfer();
    if (open?.id === movingWord.id) setOpen(null);
    setMoving(null);
    setMoved({ name, destination });
  };
  const wordActions = useCallback((r: any) => readOnly || !nameKey(r.word) ? null : (
    <>
      <button type="button" className="x" title="Assign word of the day" aria-label={`Assign ${r.word} as word of the day`} onClick={() => setJournalWord(r)}>📓</button>
      <button type="button" className="x" title="Move to Figures" aria-label={`Move ${r.word} to Figures`} onClick={() => setMoving({ id: r.id, destination: 'nm' })}>⭐</button>
      <button type="button" className="x" title="Move to Organizations / Vendors" aria-label={`Move ${r.word} to Organizations / Vendors`} onClick={() => setMoving({ id: r.id, destination: 'ven' })}>🏪</button>
    </>
  ), [readOnly]);
  // ⚡ The word list can be very large: never guess parts of speech or fetch cover photos on page open.
  // Both jobs are opt-in from the buttons below, so opening Words stays instant.
  const words = St.word || list('word');
  const noPosCount = useMemo(() => {
    let n = 0;
    for (const w of words) { if (!w.pos && !w.arch && String(w.word || '').trim()) n++; }
    return n;
  }, [words]);
  const photoTodoCount = useMemo(() => {
    let n = 0;
    for (const w of words) { if (!w.arch && !w.photo && !w.picTried && String(w.word || '').trim()) { n++; if (n >= 8) break; } }
    return n;
  }, [words]);
  const [busyWordJob, setBusyWordJob] = useState<'' | 'pos' | 'photos'>('');
  const [wordJobNote, setWordJobNote] = useState('');
  const stopWordJob = useRef(false);
  const releaseStop = useRef<(() => void) | null>(null);
  useEffect(() => () => { stopWordJob.current = true; releaseStop.current?.(); }, []);
  const stopJob = () => { stopWordJob.current = true; releaseStop.current?.(); setWordJobNote('Stopped.'); };
  // a click finishes a small batch: a 60k-word list must never look frozen while a job runs
  const POS_BATCH = 500;
  const fillPos = async () => {
    if (readOnly || busyWordJob) return;
    setBusyWordJob('pos'); setWordJobNote(''); stopWordJob.current = false;
    let release: () => void = () => {};
    const stopped = new Promise<null>((resolve) => { release = () => resolve(null); releaseStop.current = release; });
    try {
      const todo = (list('word') || []).filter((w: any) => !w.pos && !w.arch && String(w.word || '').trim()).slice(0, POS_BATCH);
      if (!todo.length) return;
      const work = (async () => {
        const { posFor } = await import('@/lib/wordpos');
        return posFor(todo, () => stopWordJob.current);
      })();
      const found = await Promise.race([work, stopped]);
      if (!found || stopWordJob.current || !found.size) return;
      const guessedWords = new Map(todo.map((word: any) => [word.id, word.word]));
      setKey('word', (current: any[]) => current.map((w: any) => (
        !w.pos && !w.arch && found.has(w.id) && guessedWords.get(w.id) === w.word ? { ...w, pos: found.get(w.id) } : w
      )));
      if (!stopWordJob.current) setWordJobNote(`Filled parts of speech for ${found.size.toLocaleString('en-IN')} word${found.size === 1 ? '' : 's'}.`);
    } finally { releaseStop.current = null; setBusyWordJob(''); }
  };
  const fillPhotos = async () => {
    if (readOnly || busyWordJob) return;
    setBusyWordJob('photos'); setWordJobNote(''); stopWordJob.current = false;
    let release: () => void = () => {};
    const stopped = new Promise<null>((resolve) => { release = () => resolve(null); releaseStop.current = release; });
    try {
      const todo = (list('word') || []).filter((w: any) => !w.arch && !w.photo && !w.picTried && String(w.word || '').trim()).slice(0, 8);
      if (!todo.length) return;
      // the lookups don't depend on each other: run them together so eight slow sites can't make the button wait a minute
      const work = (async () => {
        const { findImage } = await import('@/lib/autoimage');
        return Promise.all(todo.map(async (w: any) => {
          if (stopWordJob.current) return null;
          const hint = String(w.meaning || '').split('\n')[0].replace(/[^\p{L}\p{N} ]+/gu, ' ').split(/\s+/).filter((x: string) => x.length > 2).slice(0, 4).join(' ');
          const url = await findImage(w.word, hint, true).catch(() => '');
          return stopWordJob.current ? null : { id: w.id, word: w.word, url };
        }));
      })();
      const found = await Promise.race([work, stopped]);
      if (!found || stopWordJob.current) return;
      const updates = new Map<any, any>();
      found.forEach((hit) => {
        if (hit) updates.set(hit.id, hit.url ? { photo: { id: `word-${hit.id}-photo`, name: `${hit.word} (auto)`, type: 'link', url: hit.url, auto: true }, picTried: true } : { picTried: true });
      });
      if (!updates.size) return;
      setKey('word', (current: any[]) => (current || []).map((w: any) => {
        const u = updates.get(w.id);
        return u && !w.arch && !w.photo && !w.picTried ? { ...w, ...u, edited: w.edited } : w;
      }));
      if (!stopWordJob.current) setWordJobNote(`Checked cover photos for ${updates.size} word${updates.size === 1 ? '' : 's'}.`);
    } finally { releaseStop.current = null; setBusyWordJob(''); }
  };
  // 🧩🎓 typing a word suggests its life area and subjects; whichever you pick or clear yourself is left alone
  const suggestFromWord = (form: HTMLFormElement, name: string) => {
    if (name !== 'word') return;
    const el = form.elements.namedItem('area') as HTMLInputElement | HTMLSelectElement | null, word = form.elements.namedItem('word') as HTMLInputElement | null;
    if (!word) return;
    if (el && el.value === (el.dataset.auto || '')) {
      const g = guessArea(word.value, prodCatNames(list(PROD_CATS_KEY)), list('word'));
      if (g !== el.value) {
        el.dataset.auto = g;
        if (el instanceof HTMLSelectElement) el.value = g; else setFieldValue(el, g);
      }
    }
    const now = JSON.stringify(chipValues(form, 'subj'));
    if (now !== (form.dataset.autoSubj || '[]')) return;
    const known = list('wsub').map((x: any) => String(x.name || ''));
    const subjects = guessSubjects(word.value, known, list('word'));
    if (JSON.stringify(subjects) === now) return;
    form.dataset.autoSubj = JSON.stringify(subjects);
    setChipValues(form, 'subj', subjects);
  };
  // ⏱️ minutes per word from the time log, indexed once instead of scanning `tt` for every drawn row
  const ttRows = list('tt');
  const ttMinsByLink = useMemo(() => {
    const m = new Map<string, number>();
    for (const t of ttRows) { const link = String(t.todoId || ''); if (link) m.set(link, (m.get(link) || 0) + minsOf(t)); }
    return m;
  }, [ttRows]);
  const runState = St[RUN_KEY];
  const wsubRows = list('wsub');
  const wordExtra = useMemo<Extra[]>(() => [
    // ⏱️ one click starts the timer on this word (Study), and shows how much time it has so far
    { l: 'Timer', ic: '⏱️', cell: (r) => {
      const link = `word:${r.id}`;
      const task = `learning about ${String(r.word || '').trim()}`;
      return (
        <span className="ttime">
          {fmtDur(ttMinsByLink.get(link) || 0)}
          {String(runState?.todoId || '') === link
            ? <span className="mu">⏺ Running</span>
            : <button type="button" className="ttplay" title={`Start timer for “${task}”`} aria-label={`Start timer for ${task}`} onClick={(e) => { e.stopPropagation(); startTimerFor(task, 'Study', link, runState, addRow, setKey); }}>▶</button>}
        </span>
      );
    } },
    { l: 'Details', ic: '📄', cell: (r) => <button type="button" className="fclear" onClick={() => setOpen(r)}>{r.html ? '📄 Open' : '📄 Fill in'}</button> },
  ], [ttMinsByLink, runState, addRow, setKey]);
  const wordOwnViews = useMemo(() => [
    { label: 'Hierarchy', ic: '🌳', render: (rows: any[], act: any) => <WordTree rows={rows} act={act} onOpen={setOpen} rowAct={wordActions} /> },
    { label: 'Calendar', ic: '📅', showEmpty: true, render: (rows: any[]) => <WordsCalendar rows={rows} onOpen={setOpen} /> },
    { id: 'spiderweb', label: 'Spiderweb', ic: '🕸️', showEmpty: true, render: (rows: any[]) => <WordSpiderweb rows={rows} subjectRows={wsubRows} onOpen={setOpen} /> },
  ], [wordActions, wsubRows]);
  const wordCardTop = useCallback((r: any) => <WordSubjectChips word={r} editable={!readOnly} />, [readOnly]);
  const wordTitleSuffix = useCallback((r: any) => (trOf(r).length ? <span className="mu" style={{ fontWeight: 400 }}> ({trOf(r).join(', ')})</span> : null), []);
  const wordBulk = useCallback((ticked: any[]) => <WordBulk rows={ticked} />, []);
  const wordCharts = useCallback((rows: any[]) => <WordAnalytics rows={rows} />, []);
  // after saving: an empty Sanskrit / Hindi is filled in (and redone when the word changes, unless you typed it yourself)
  const fillTr = async (r: any, before?: any) => {
    const changed = !!before && before.word !== r.word;
    const need = (k: 'sa' | 'hi') => !String(r[k] || '').trim() || (changed && r[k] === before?.[k] && (r.trAuto || []).includes(k));
    const todo = (['sa', 'hi'] as const).filter(need);
    if (!todo.length || !String(r.word || '').trim()) return;
    const { translate } = await import('@/lib/translate');
    const got: Record<string, string> = {};
    for (const k of todo) { const v = await translate(r.word, k); if (v) got[k] = v; }
    if (Object.keys(got).length) patch('word', r.id, { ...got, trAuto: [...new Set([...(r.trAuto || []), ...Object.keys(got)])] });
  };
  const trOf = (r: any) => [r.sa, r.hi].map((x) => String(x || '').trim()).filter(Boolean);
  // the single template from before becomes the first (⭐ default) of the templates list
  useEffect(() => {
    if (!list('wtpl').length) addRow('wtpl', { id: Date.now(), name: 'Default', html: St.wordTemplate || DEFAULT_WORD_TEMPLATE, def: true, created: new Date().toISOString() });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <div className="sub">
        <button className={tab === 'w' ? 'on' : ''} onClick={() => setTab('w')}>🔤 Words</button>
        <button className={tab === 'tpl' ? 'on' : ''} onClick={() => setTab('tpl')}>📄 Templates</button>
        <button onClick={() => setImporting(true)}>📥 Import</button>
        <button onClick={() => setMany(true)}>＋ Add many</button>
        {!readOnly && noPosCount ? <button type="button" disabled={!!busyWordJob} onClick={fillPos} title={`Best guess on this device for the next ${Math.min(noPosCount, POS_BATCH)} words; ones you’ve set are left alone`}>{busyWordJob === 'pos' ? '⏳ Filling…' : `🧠 Fill parts of speech (${Math.min(noPosCount, POS_BATCH)})`}</button> : null}
        {!readOnly && photoTodoCount ? <button type="button" disabled={!!busyWordJob} onClick={fillPhotos} title="Look for cover photos for the next 8 words without one">{busyWordJob === 'photos' ? '⏳ Finding photos…' : `🖼️ Find cover photos (${photoTodoCount})`}</button> : null}
        {busyWordJob ? <button type="button" className="fclear" onClick={stopJob}>⏹ Stop</button> : null}
      </div>
      {wordJobNote ? <p role="status" className="mu" style={{ margin: '4px 0' }}>{wordJobNote} <button type="button" className="fclear" onClick={() => setWordJobNote('')}>✕</button></p> : null}
      {moved ? <p role="status">Moved “{moved.name}” to {moved.destination === 'ven' ? 'Organizations / Vendors' : 'Figures'}.{' '}
        {moved.destination === 'ven'
          ? <button type="button" className="lk" onClick={() => nav('lists', 'ven')}>Open Organizations</button>
          : <button type="button" className="lk" onClick={() => nav('rel', 'notmet')}>Open Figures</button>}
      </p> : null}
      {many ? <AddManyWords onClose={() => setMany(false)} after={fillTr} /> : null}
      {tab === 'tpl' ? (
        <WordTemplates />
      ) : (
        <StatusList
          k="word" label="Words" statuses={['Not started', 'Learning', 'Mastered']} empty="No words yet — add a new word you came across."
          // 🔎 a word searched that isn't there: ＋ Add it right from the search box (several, comma-separated)
          quickAdd
          tabGroups={WORD_TAB_GROUPS}
          sortFields={['prio', 'pos']}
          extra={wordExtra}
          onOpen={setOpen}
          afterSave={fillTr}
          freeze
          photoInTitle
          rowAct={wordActions}
          archivable
          // 🔎 Filter: 🆕 Added on and ✏️ Edited on (from – to)
          stampFilters
          bulkMore={wordBulk}
          onChange={suggestFromWord}
          copyOf={(r) => String(r.word || '')}
          charts={wordCharts}
          cardTop={wordCardTop}
          galleryHide={['subj']}
          // 🌳 Hierarchy: each word with the narrower ones under it (Capitalism under Economics); the other views stay a flat list
          ownView={wordOwnViews}
          titleSuffix={wordTitleSuffix}
        />
      )}
      {journalWord ? <JournalDayAssignment kind="word" item={journalWord} onClose={() => setJournalWord(null)} /> : null}
      {importing ? <WordImport onClose={() => setImporting(false)} /> : null}
      {open ? <WordSheet key={open.id} w={list('word').find((x: any) => x.id === open.id) || open} onClose={() => setOpen(null)} onOpen={setOpen} /> : null}
      {movingWord ? <Popup title={`Move to ${destinationLabel}?`} onClose={() => setMoving(null)}>
        <p>{matchingEntry ? <>Move the details from “{movingWord.word}” into the existing {toVendor ? 'vendor' : 'figure'} “{matchingEntry.name}” and remove the entry from Words?</> : <>Move “{movingWord.word}” from Words to {toVendor ? 'Lists → Organization → Vendors' : 'Relationships → Figures'}?</>}</p>
        <div className="modal-act">
          <button type="button" className="fclear" onClick={() => setMoving(null)}>Cancel</button>
          <button type="button" className="btn" onClick={moveWord}>Move to {destinationLabel}</button>
        </div>
      </Popup> : null}
    </>
  );
}

/** 💪 A word that names a weakness of yours: ticked "Is it a weakness of mine?", or tagged "weakness". */
export const isWeakness = (w: any) => !!w?.weak || ([] as any[]).concat(w?.tags || []).some((t) => /^weakness(es)?$/i.test(String(t).trim()));

/** Lists › 💪 Weaknesses: the words marked as a weakness in Study › Words; one added here is a word marked so. */
export function Weaknesses() {
  const { list } = useStore();
  const [open, setOpen] = useState<any>(null);
  return (
    <>
      <Hint>Your weaknesses: a word, a line or a whole paragraph. Words marked as a weakness in Study › Words (ticked “Is it a weakness of mine?”, or tagged “weakness”) are here too; one added here goes to Words, already marked.</Hint>
      {/* a weakness can be a line or a paragraph, not only a word */}
      <Crud k="word" filter={isWeakness} defaults={{ weak: 'on' }} editable photoInTitle confirmDelete="weakness" onOpen={setOpen} addLabel="Add weakness"
        // not shown in the list, table or cards (they're still in the form): status, date learned, "is it a weakness of mine?", part of speech (e.g. Phrase / Idiom)
        hideCols={['status', 'date', 'weak', 'pos']}
        fieldPatch={{ word: { l: 'Weakness', ic: '🪫', para: true, ph: 'A word, a line or a paragraph, e.g. I put things off when they feel big' } }}
        empty="No weaknesses yet — add one here (a word, a line or a paragraph), or mark a word as a weakness in Study › Words."
        extra={[{ l: 'Details', ic: '📄', cell: (r) => <button type="button" className="fclear" onClick={() => setOpen(r)}>{r.html ? '📄 Open' : '📄 Fill in'}</button> }]} />
      {open ? <WordSheet key={open.id} w={list('word').find((x: any) => x.id === open.id) || open} onClose={() => setOpen(null)} onOpen={setOpen} /> : null}
    </>
  );
}

/** 🎓 Study › Subjects: what your words are filed under, how many are in each, and those words a click away. Renaming or deleting one changes its words too. */
export function Subjects() {
  const { list, setKey, add } = useStore();
  const [openSub, setOpenSub] = useState<string | null>(null);
  const [openWord, setOpenWord] = useState<any>(null);
  const [subjectTab, setSubjectTab] = useState<'all' | 'fav'>('all');
  const words = list('word'), subs = list('wsub');
  // several deleted at once each build on the last
  const wordsNow = useRef(words);
  wordsNow.current = words;
  const inSub = (r: any, name: string) => ([].concat(r.subj || []) as string[]).some((s) => s.toLowerCase() === name.toLowerCase());
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    words.forEach((w: any) => { if (!w.arch) ([].concat(w.subj || []) as string[]).forEach((s) => { const k = String(s).toLowerCase(); m.set(k, (m.get(k) || 0) + 1); }); });
    return m;
  }, [words]);
  // a subject typed on a word appears here too
  const missing = useMemo(() => {
    const have = new Set(subs.map((s: any) => String(s.name || '').trim().toLowerCase())), out = new Map<string, string>();
    words.forEach((w: any) => ([].concat(w.subj || []) as string[]).forEach((s) => { const k = String(s).trim().toLowerCase(); if (k && !have.has(k) && !out.has(k)) out.set(k, String(s).trim()); }));
    return [...out.values()];
  }, [words, subs]);
  useEffect(() => {
    if (!missing.length) return;
    const now = Date.now();
    setKey('wsub', [...list('wsub'), ...missing.map((name, i) => ({ id: now + i, name, created: new Date().toISOString() }))]);
  }, [missing.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const syncSkill = (after: any, before?: any) => {
    const current = list('sk');
    const next = syncSubjectSkills(current, [], { after, before, create: true });
    if (changedRows(current, next)) setKey('sk', (rows: any[] | undefined) => syncSubjectSkills(rows, [], { after, before, create: true }));
  };
  // existing subjects (e.g. the built-in Mathematics) already have a cover photo: bring their Skills into step on open
  const didSync = useRef(false);
  useEffect(() => {
    if (didSync.current) return;
    didSync.current = true;
    const currentSkills = list('sk'), currentSubs = list('wsub');
    const skills = syncSubjectSkills(currentSkills, currentSubs);
    if (changedRows(currentSkills, skills)) setKey('sk', (rows: any[] | undefined) => syncSubjectSkills(rows, currentSubs));
    const subs = fillSubjectPhotos(currentSubs, skills);
    if (changedRows(currentSubs, subs)) setKey('wsub', (rows: any[] | undefined) => fillSubjectPhotos(rows, skills));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const changeWords = (name: string, to: (subj: string[]) => string[]) => {
    const edited = new Date().toISOString();
    wordsNow.current = wordsNow.current.map((w: any) => (inSub(w, name) ? { ...w, subj: to([].concat(w.subj || [])), edited } : w));
    setKey('word', wordsNow.current);
  };
  const shown = openSub ? words.filter((w: any) => !w.arch && inSub(w, openSub)) : [];
  return (
    <>
      <div className="sub" role="tablist" aria-label="Subject list">
        <button type="button" role="tab" aria-selected={subjectTab === 'all'} className={subjectTab === 'all' ? 'on' : ''} onClick={() => setSubjectTab('all')}>All subjects ({subs.length.toLocaleString('en-IN')})</button>
        <button type="button" role="tab" aria-selected={subjectTab === 'fav'} className={subjectTab === 'fav' ? 'on' : ''} onClick={() => setSubjectTab('fav')}>⭐ Favourites ({subs.filter((subject: any) => !!subject.fav).length.toLocaleString('en-IN')})</button>
      </div>
      <Crud
        key={subjectTab}
        k="wsub" editable parentField="parent" childLabel="sub-subject" collapsibleChildren noSubBox confirmDelete="subject" empty="No subjects yet: add one, or type one on a word." photoInTitle
        reorderable={subjectTab === 'fav'}
        filter={subjectTab === 'fav' ? (subject) => !!subject.fav : undefined}
        onOpen={(r) => setOpenSub(r.name)}
        extra={[{ l: 'Words', ic: '🔤', cell: (r) => <button type="button" className="fclear" onClick={() => setOpenSub(r.name)}>🔤 {(counts.get(String(r.name).toLowerCase()) || 0).toLocaleString('en-IN')}</button> }]}
        onAdded={(r) => syncSkill(r)}
        onEdited={(before, after) => { if (before.name !== after.name) changeWords(before.name, (l) => [...new Set(l.map((s) => (s.toLowerCase() === before.name.toLowerCase() ? after.name : s)))]); syncSkill(after, before); }}
        onDeleted={(r) => changeWords(r.name, (l) => l.filter((s) => s.toLowerCase() !== String(r.name).toLowerCase()))}
      />
      {openSub && !openWord ? (
        <FullView title={<>🎓 {openSub}</>} meta={<span className="mu">{shown.length.toLocaleString('en-IN')} related words</span>} onClose={() => setOpenSub(null)}>
          <Crud
            k="word"
            filter={(word) => !word.arch && inSub(word, openSub)}
            editable
            noAdd
            photoInTitle
            empty="No words in this subject yet."
            onOpen={setOpenWord}
          />
        </FullView>
      ) : null}
      {openWord ? <WordSheet key={openWord.id} w={words.find((x: any) => x.id === openWord.id) || openWord} onClose={() => setOpenWord(null)} onOpen={setOpenWord} /> : null}
    </>
  );
}

/**
 * Song name and artist from a YouTube title and channel:
 * "Ed Sheeran - Shape of You (Official Video)" → Shape of You · Ed Sheeran; a "… - Topic" / VEVO channel is the artist;
 * film-song titles ("Kesariya - Brahmāstra | Ranbir Kapoor | …", "Tum Hi Ho (Full Song) Aashiqui 2") put the song first
 * and the movie after it, so the movie is dropped and no artist is guessed; music labels' channels (T-Series, Saregama…)
 * aren't artists and title songs "Song - Singer".
 */
export function songFromYouTube(title: string, channel: string) {
  const ch = channel.replace(/\s*-\s*Topic$/i, '').replace(/VEVO$/i, '').trim();
  let artist = /-\s*Topic$|VEVO$/i.test(channel) ? ch : '';
  const film = /\s[|｜]\s/.test(title);
  // music-label channels (T-Series, Saregama, Zee Music…) title songs "Song - Singer" or "Song - Movie"
  const label = /\b(music|records|series|saregama|zee|tips|sony|speed|yrf|eros|venus|shemaroo|desi|times|label)\b/i.test(ch) || /-series/i.test(ch);
  let t = title.split(/\s*[|｜]\s*/)[0];
  // '"Tum Hi Ho" Aashiqui 2 Full Song…': the quoted part is the song
  const q = t.match(/^\s*["“']([^"”']+)["”']/);
  if (q) t = q[1];
  // unbracketed tails: "Full Song With Lyrics", "Official Video", "Lyrical"…
  t = t.replace(/\s+(full song|full video|with lyrics|lyrical|lyric video|official (music )?video|official audio|video song|audio song)\b.*$/i, '');
  // "(Official Video)", "[Lyrics]", "(Full Song)"…: dropped, and so is anything after one (usually the movie / album)
  const tag = /\s*[(\[][^)\]]*\b(official|video|audio|lyric|lyrics|full song|full video|hd|4k|visualizer|song|remastered)\b[^)\]]*[)\]]/i;
  const at = t.search(tag);
  if (at > 0) t = t.slice(0, at);
  t = t.replace(new RegExp(tag.source, 'gi'), '').replace(/\s{2,}/g, ' ').trim();
  const m = t.match(/^(.+?)\s+[-–—]\s+(.+)$/);
  if (m) {
    const has = (x: string) => !!ch && x.toLowerCase().includes(ch.toLowerCase());
    if (has(m[1]) && !has(m[2])) { t = m[2]; artist ||= m[1]; } // "Artist - Song" by the artist's own channel
    else if (has(m[2]) && !has(m[1])) { t = m[1]; artist ||= m[2]; } // "Song - Artist"
    else if (film) t = m[1]; // "Song - Movie | cast…"
    else if (label) { t = m[1]; artist ||= m[2]; } // "Song - Singer" from a label's channel
    else { t = m[2]; artist ||= m[1]; } // the usual "Artist - Song"
  }
  return { song: t.replace(/^["'“]|["'”]$/g, '').trim(), artist: artist.trim() };
}

// labels whose uploads are mostly Hindi film / pop songs
const HINDI_LABELS = /t-series|sony music india|saregama|zee music|tips (official|music)|yrf|eros now|venus|shemaroo|times music/i;
const HINDI_WORDS = new Set('tum tu hai hain ho mera meri mere tera teri tere dil pyaar pyar ishq jaana jaane kya nahi nahin main hum yeh woh sajna saiyaan mahi rabba aaj raat zindagi kabhi phir bhi gale lag ja tujhe mujhe tujhse mujhse chal na hua hui'.split(' '));
const LANG_NAMES = ['Hindi', 'Punjabi', 'Tamil', 'Telugu', 'Marathi', 'Bengali', 'Gujarati', 'Kannada', 'Malayalam', 'Bhojpuri', 'Haryanvi', 'Urdu', 'Korean', 'Spanish'];
/**
 * A song's language: the script of its title (Devanagari → Hindi…), a language named in the title ("Punjabi Song"),
 * then Hindi for English-letter titles that use Hindi words or come from Hindi music labels; else English.
 */
export function songLanguage(title: string, channel: string) {
  const byScript = guessLanguage(title);
  if (byScript && byScript !== 'English') return byScript;
  const named = LANG_NAMES.find((l) => new RegExp(`\\b${l}\\b`, 'i').test(title));
  if (named) return named;
  const words = title.toLowerCase().split(/[^a-z]+/);
  if (HINDI_LABELS.test(channel) || words.filter((w) => HINDI_WORDS.has(w)).length >= 2) return 'Hindi';
  return byScript;
}

/** Pasting a YouTube or Spotify link on a song fills the blanks: name, artist (when clear), album, length, language, cover. */
/** What a pasted link can tell about a song, video or course: its name and cover (and, for a song, who and how long). */
export async function linkDetails(k: string, url: string): Promise<{ title?: string; image?: string; artist?: string; album?: string; dur?: string; lang?: string; creator?: string; plat?: string }> {
  const id = ytId(url);
  if (k === 'mus' && isSpotifyTrack(url)) {
    const t = await spotifyTrack(url);
    return t ? { title: t.title, artist: t.artist, album: t.album, image: t.image, lang: songLanguage(t.title, ''), ...(t.secs ? { dur: mmss(t.secs) } : {}) } : {};
  }
  if (id) {
    const i = await ytInfo(url).catch(() => null);
    if (k !== 'mus') {
      const long = k === 'video' ? await ytDuration(id).catch(() => 0) : 0;
      return { image: ytThumb(id), title: i?.title, lang: i ? guessLanguage(i.title) : undefined, ...(k === 'video' ? { creator: i?.author, plat: 'YouTube', ...(long ? { dur: String(Math.max(1, Math.ceil(long / 60))) } : {}) } : {}) };
    }
    const secs = await ytDuration(id).catch(() => 0);
    const song = i ? songFromYouTube(i.title, i.author) : null;
    return { image: ytThumb(id), title: song?.song, artist: song?.artist, lang: i ? songLanguage(i.title, i.author) : undefined, ...(secs ? { dur: mmss(secs) } : {}) };
  }
  const p = await linkPreview(url).catch(() => null);
  // a video elsewhere (Instagram, Vimeo…) still gets its platform, even when the site shares nothing else
  const plat = k === 'video' ? { plat: PLAT_OF.find(([re]) => re.test(url))?.[1] || 'Other' } : {};
  return p ? { title: p.title, image: p.image, lang: p.lang, ...plat } : plat;
}

const fillSong = (form: HTMLFormElement, name: string) => {
  if (name !== 'url') return;
  const el = form.elements as any;
  const field = (n: string) => el.namedItem(n) as HTMLInputElement | null;
  const url = field('url')?.value.trim() || '', id = ytId(url), spotify = isSpotifyTrack(url);
  if ((!id && !spotify) || form.dataset.link === url) return;
  form.dataset.link = url; // once per link, not on every keystroke
  const blank = (n: string) => { const x = field(n); return !!x && !x.value.trim(); };
  const set = (n: string, v: string) => { if (v && blank(n) && form.dataset.link === url) setFieldValue(field(n)!, v); };
  const setCover = (v: string) => { if (!field('photo')?.files?.length) set('photo__url', v); };
  if (spotify) {
    spotifyTrack(url).then((t) => {
      if (!t) return;
      set('title', t.title); set('artist', t.artist); set('album', t.album);
      if (t.secs) set('dur', mmss(t.secs));
      setCover(t.image);
      set('lang', songLanguage(t.title, ''));
    });
    return;
  }
  setCover(ytThumb(id!));
  ytInfo(url).then((i) => {
    if (!i) return;
    const { song, artist } = songFromYouTube(i.title, i.author);
    set('title', song); set('artist', artist);
    set('lang', songLanguage(i.title, i.author));
  });
  ytDuration(id!).then((secs) => { if (secs) set('dur', mmss(secs)); });
};

export function Music() {
  const { patch, list } = useStore();
  const notMet = useNotMet();
  // singers and lyricists are added to Not Met people too
  const toSinger = notMet('Musician / Artist', 'artist'), toLyricist = notMet('Lyricist', 'lyr');
  const toNotMet = (x: any) => { toSinger(x); toLyricist(x); };
  // only a link was given: the song is named from it
  const nameSong = async (r: any) => {
    if (String(r.title || '').trim()) return;
    const url = String(r.url || '').trim();
    patch('mus', r.id, { title: url ? linkName(url) : 'Untitled song' });
    const info = url && ytId(url) ? await ytInfo(url).catch(() => null) : null;
    if (info?.title) patch('mus', r.id, { title: info.title, ...(!r.artist && info.author ? { artist: info.author } : {}) });
  };
  const r = list('mus');
  const top = (n: string) => {
    const by: Record<string, number> = {};
    r.forEach((x: any) => { const v = String(x[n] || '').trim(); if (v) by[v] = (by[v] || 0) + 1; });
    return Object.entries(by).sort((a, b) => b[1] - a[1])[0]?.[0] || '—';
  };
  const [tab, setTab] = useState<'songs' | 'sing' | 'pl' | 'an'>('songs');
  // a playlist opened from the Playlists tab: its songs, with new songs added straight into it
  const [pl, setPl] = useState('');
  return (
    <>
      <div className="sub">
        <button className={tab === 'songs' ? 'on' : ''} onClick={() => { setTab('songs'); setPl(''); }}>🎵 Favourite Music</button>
        <button className={tab === 'sing' ? 'on' : ''} onClick={() => { setTab('sing'); setPl(''); }}>🎤 Fav singers ({list('sing').length})</button>
        <button className={tab === 'pl' ? 'on' : ''} onClick={() => { setTab('pl'); setPl(''); }}>📃 Playlists</button>
        <button className={tab === 'an' ? 'on' : ''} onClick={() => setTab('an')}>📊 Analytics</button>
        <InfoTip text="Paste a YouTube or Spotify link in “Listen link” and the song name, duration, language and cover art are filled in — plus the singer when the title or channel names one (Spotify also gives the album). The language is a guess from the title — change it if it’s off." />
      </div>
      {tab === 'sing' ? <FavSingers /> : tab === 'an' ? (
        <Stats>
          <Stat l="🎵 Songs" v={r.length} />
          <Stat l="❤️ Loved" v={r.filter((x: any) => x.love).length} />
          <Stat l="📃 Playlists" v={playlistNames(list).length} />
          <Stat l="🎤 Singers" v={new Set(r.map((x: any) => String(x.artist || '').trim()).filter(Boolean)).size} />
          <Stat l="✍️ Lyricists" v={new Set(r.map((x: any) => String(x.lyr || '').trim()).filter(Boolean)).size} />
          <Stat l="🏆 Top singer" v={top('artist')} />
          <Stat l="✍️ Top lyricist" v={top('lyr')} />
          <Stat l="🎸 Top genre" v={top('genre')} />
        </Stats>
      ) : tab === 'pl' && !pl ? (
        <Playlists onOpen={setPl} />
      ) : (
        <>
          {pl ? <h3 className="pl-hd"><button className="fclear" onClick={() => setPl('')}>‹ All playlists</button> {pl === OTHERS ? '🎵 Others' : `📃 ${pl}`}</h3> : null}
          <Crud
            key={pl}
            k="mus"
            empty={pl === OTHERS ? 'Every song is in a playlist.' : pl ? `No songs in “${pl}” yet.` : 'No favourite songs yet.'}
            editable
            confirmDelete="song"
            filter={pl === OTHERS ? notInPlaylist : pl ? (x) => [].concat(x.pls || []).includes(pl as never) : undefined}
            defaults={pl && pl !== OTHERS ? { pls: pl } : undefined}
            onChange={fillSong}
            // ❤️ / 🤍 by each song's name: click to love it (or not)
            titlePrefix={(x) => <button type="button" className={'love-btn' + (x.love ? ' on' : '')} aria-pressed={!!x.love} title={x.love ? 'Loved: click to unlove' : 'Love this song'} aria-label={`${x.love ? 'Unlove' : 'Love'} ${x.title || 'song'}`} onClick={(e) => { e.stopPropagation(); patch('mus', x.id, { love: !x.love }); }}>{x.love ? '❤️' : '🤍'}</button>}
            onAdded={(r) => { toNotMet(r); nameSong(r); }}
            onEdited={(_, r) => { toNotMet(r); nameSong(r); }}
          />
        </>
      )}
    </>
  );
}

/** Every playlist: the ones made on the Playlists tab and any typed on a song. */
const playlistNames = (list: (k: string) => any[]) =>
  [...new Set([...list('mpl').map((p: any) => p.name), ...list('mus').flatMap((s: any) => [].concat(s.pls || []))])].filter(Boolean).sort() as string[];

/** Playlist cards: cover (a chosen song's cover art, else the first with one), song count; new, open, rename, cover, delete. */
// songs in no playlist, shown as one (it isn't a playlist of its own: a real one can be called Others too)
const OTHERS = '\u0000others';
export const notInPlaylist = (s: any) => ![].concat(s.pls || []).filter(Boolean).length;

function Playlists({ onOpen }: { onOpen: (name: string) => void }) {
  const { list, add, patch, del } = useStore();
  const [newName, setNewName] = useState<string | null>(null);
  const [renaming, setRenaming] = useState('');
  const [name, setName] = useState('');
  const [picking, setPicking] = useState('');
  const [askDel, setAskDel] = useState('');
  const [err, setErr] = useState('');
  const names = playlistNames(list);
  const others = list('mus').filter(notInPlaylist), otherCover = others.find((s: any) => s.photo);
  const songs = (n: string) => list('mus').filter((s: any) => [].concat(s.pls || []).includes(n as never));
  const rec = (n: string) => list('mpl').find((p: any) => p.name === n);
  const coverOf = (n: string) => { const ss = songs(n); return ss.find((s: any) => s.id === rec(n)?.cover && s.photo) || ss.find((s: any) => s.photo); };
  const taken = (n: string, except = '') => names.some((x) => x !== except && x.toLowerCase() === n.toLowerCase());

  const create = () => {
    const n = (newName || '').trim();
    if (!n) return setErr('Type a name for the new playlist.');
    if (taken(n)) return setErr(`There's already a playlist called “${n}”.`);
    add('mpl', { id: Date.now(), name: n, created: new Date().toISOString() });
    setNewName(null);
    setErr('');
  };
  const rename = (from: string) => {
    const to = name.trim();
    if (!to || to === from) { setRenaming(''); return; }
    if (taken(to, from)) return setErr(`There's already a playlist called “${to}”.`);
    songs(from).forEach((s: any) => patch('mus', s.id, { pls: [].concat(s.pls || []).map((x: string) => (x === from ? to : x)) }));
    const r = rec(from);
    if (r) patch('mpl', r.id, { name: to, edited: new Date().toISOString() });
    else add('mpl', { id: Date.now(), name: to, created: new Date().toISOString() });
    setRenaming('');
    setErr('');
  };
  const setCover = (n: string, id: number) => {
    const r = rec(n);
    if (r) patch('mpl', r.id, { cover: id }); else add('mpl', { id: Date.now(), name: n, cover: id, created: new Date().toISOString() });
    setPicking('');
  };
  // deleting a playlist keeps its songs in Favourite Music, just takes them out of it
  const remove = (n: string) => {
    songs(n).forEach((s: any) => patch('mus', s.id, { pls: [].concat(s.pls || []).filter((x: string) => x !== n) }));
    const r = rec(n);
    if (r) del('mpl', r.id);
    setAskDel('');
  };
  const withArt = picking ? songs(picking).filter((s: any) => s.photo) : [];

  return (
    <>
      <div className="albc-new">
        {newName === null ? (
          <button className="btn" onClick={() => { setNewName(''); setErr(''); }}>＋ New playlist</button>
        ) : (
          <form className="albc-ren" onSubmit={(e) => { e.preventDefault(); create(); }}>
            <input autoFocus value={newName} placeholder="Playlist name, e.g. Road trip" onChange={(e) => setNewName(e.target.value)} aria-label="New playlist name" onKeyDown={(e) => e.key === 'Escape' && setNewName(null)} />
            <button className="btn">Create</button>
            <button type="button" className="fclear" onClick={() => { setNewName(null); setErr(''); }}>Cancel</button>
          </form>
        )}
      </div>
      {err ? <p style={{ color: 'var(--rd)' }}>{err}</p> : null}
      {!names.length && !others.length ? <Empty>No playlists yet — create one above, or type a playlist name on a song.</Empty> : null}
      <div className="albg">
        {names.map((n) => {
          const ss = songs(n), c = coverOf(n);
          return (
            <div key={n} className="card albc albc-go" onClick={(e) => { if (!(e.target as HTMLElement).closest('button, input, form')) onOpen(n); }}>
              <button className="albc-cov" title={`Open “${n}”`} onClick={() => onOpen(n)}>
                {c ? <AttImg att={c.photo} alt="" /> : <span className="albc-empty">🎵</span>}
              </button>
              {renaming === n ? (
                <form className="albc-ren" onSubmit={(e) => { e.preventDefault(); rename(n); }}>
                  <input autoFocus value={name} onChange={(e) => setName(e.target.value)} aria-label="Playlist name" onKeyDown={(e) => e.key === 'Escape' && setRenaming('')} />
                  <button className="btn">Save</button>
                  <button type="button" className="fclear" onClick={() => setRenaming('')}>Cancel</button>
                </form>
              ) : (
                <h4>📃 {n}</h4>
              )}
              <small className="mu">{ss.length} song{ss.length === 1 ? '' : 's'}{ss.length ? ` · ${[...new Set(ss.map((s: any) => s.artist).filter(Boolean))].slice(0, 3).join(', ')}` : ''}</small>
              <div className="albc-act">
                <button className="fclear" onClick={() => { setRenaming(n); setName(n); setErr(''); }}>✏️ Rename</button>
                <button className="fclear" disabled={!ss.some((s: any) => s.photo)} title={ss.some((s: any) => s.photo) ? 'Choose the cover' : 'Add cover art to a song first'} onClick={() => setPicking(n)}>🖼️ Cover</button>
                <button className="fclear" onClick={() => setAskDel(n)}>✕ Delete</button>
              </div>
            </div>
          );
        })}
        {others.length ? (
          <div className="card albc albc-go" onClick={(e) => { if (!(e.target as HTMLElement).closest('button')) onOpen(OTHERS); }}>
            <button className="albc-cov" title="Open songs in no playlist" onClick={() => onOpen(OTHERS)}>
              {otherCover ? <AttImg att={otherCover.photo} alt="" /> : <span className="albc-empty">🎵</span>}
            </button>
            <h4>🎵 Others</h4>
            <small className="mu">{others.length} song{others.length === 1 ? '' : 's'} in no playlist</small>
          </div>
        ) : null}
      </div>
      {picking ? (
        <div className="modal-bg" onClick={() => setPicking('')}>
          <div className="modal wide" role="dialog" aria-modal="true" aria-labelledby="plc-title" onClick={(e) => e.stopPropagation()}>
            <h3 id="plc-title">Choose a cover for “{picking}”</h3>
            <p className="mu">Click a song’s cover art to use it for the playlist.</p>
            <div className="pg">
              {withArt.map((s: any) => (
                <button key={s.id} className={'th' + (coverOf(picking)?.id === s.id ? ' on' : '')} onClick={() => setCover(picking, s.id)}>
                  <AttImg att={s.photo} alt={s.title} />
                  <span>{coverOf(picking)?.id === s.id ? '✓ Cover' : s.title}</span>
                </button>
              ))}
            </div>
            <div className="modal-act" style={{ marginTop: 14 }}><button className="btn" onClick={() => setPicking('')}>Done</button></div>
          </div>
        </div>
      ) : null}
      {askDel ? (
        <div className="modal-bg" onClick={() => setAskDel('')}>
          <div className="modal" role="alertdialog" aria-modal="true" aria-labelledby="pld-title" onClick={(e) => e.stopPropagation()}>
            <h3 id="pld-title">Delete playlist?</h3>
            <p>Are you sure you want to delete “{askDel}”? Its {songs(askDel).length} song{songs(askDel).length === 1 ? ' stays' : 's stay'} in Favourite Music.</p>
            <div className="modal-act">
              <button className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} autoFocus onClick={() => setAskDel('')}>Cancel</button>
              <button className="btn" style={{ background: 'var(--rd)', color: '#fff' }} onClick={() => remove(askDel)}>Delete</button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
/**
 * Pasting a course link fills in the blanks: cover, title, platform and language (any course page, read via a link
 * preview service) and length when the page states it, plus the instructor for YouTube links.
 */
const courseTimers = new WeakMap<HTMLFormElement, ReturnType<typeof setTimeout>>();
// wait until typing stops, so a link typed letter by letter is looked up once
const fillCourse = (form: HTMLFormElement, name: string) => {
  if (name !== 'url') return;
  clearTimeout(courseTimers.get(form));
  courseTimers.set(form, setTimeout(() => fillCourseNow(form), 700));
};
const fillCourseNow = (form: HTMLFormElement) => {
  const el = form.elements as any;
  const field = (n: string) => el.namedItem(n) as HTMLInputElement | null;
  const url = field('url')?.value.trim() || '';
  if (!/^https?:\/\/\S+\.\S+/i.test(url) || form.dataset.link === url) return;
  form.dataset.link = url;
  const blank = (n: string) => { const x = field(n); return !!x && !x.value.trim(); };
  const set = (n: string, v: string) => { if (v && blank(n) && form.dataset.link === url) setFieldValue(field(n)!, v); };
  const setPhoto = (v: string) => { if (!field('photo')?.files?.length) set('photo__url', v); };
  const id = ytId(url);
  if (id) {
    set('plat', 'YouTube');
    setPhoto(ytThumb(id));
    ytInfo(url).then((i) => { if (!i) return; set('title', i.title); set('inst', i.author); set('lang', guessLanguage(i.title)); });
    ytDuration(id).then((secs) => { if (secs) set('dur', String(Math.round((secs / 3600) * 10) / 10 || 0.1)); });
    return;
  }
  // a lecture / video link is looked up through its course's public page
  linkPreview(coursePage(url), true).then((p) => {
    if (!p) return;
    set('title', p.title); setPhoto(p.image); set('plat', p.site); set('lang', p.lang);
    if (p.hours) set('dur', String(p.hours));
  });
};

export const Courses = () => <CoursesPage />;
function CoursesPage() {
  const { S, list, add, setKey, patch } = useStore();
  // 🎓 a course opened as its own page
  const [openCrs, setOpenCrs] = useState<any>(null);
  // 🛠️ a course a skill was already 📚 Learned from shows that skill on its own Skills too (only ever adds)
  const sks = list('sk'), crsRows = list('crs');
  useEffect(() => {
    crsRows.forEach((c: any) => {
      const want = sks.filter((s: any) => ([] as string[]).concat(s.from || []).includes(`crs:${c.id}`)).map((s: any) => `sk:${s.id}`);
      const have: string[] = ([] as string[]).concat(c.skills || []);
      const missing = want.filter((x) => !have.includes(x));
      if (missing.length) patch('crs', c.id, { skills: [...have, ...missing] });
    });
  }, [sks, crsRows]); // eslint-disable-line react-hooks/exhaustive-deps
  // ▶ starts the Time Tracker on a course, like a habit's; the column adds up the time invested in it
  const play = (r: any) => (String(S[RUN_KEY]?.todoId || '') === crsLink(r)
    ? <span className="mu">⏺ Running</span>
    : <button type="button" className="ttplay" title={`Start timer for “${r.title}”`} aria-label={`Start timer for ${r.title}`} onClick={() => startTimerForCourse(r, S[RUN_KEY], add, setKey)}>▶</button>);
  const timeCol: Extra = { l: 'Time invested', ic: '⏱️', cell: (r) => (
    <span className="ttime">
      {fmtDur(totalMins(list('tt').filter((t: any) => String(t.todoId) === crsLink(r))))}
      {play(r)}
    </span>
  ) };
  // ▶️ the videos in a course: its own and its modules'
  const vidCol: Extra = { l: 'Videos', ic: '▶️', cell: (r) => {
    const ids = new Set([String(r.id), ...list('crs').filter((m: any) => String(m.parent || '') === String(r.id)).map((m: any) => String(m.id))]);
    const vids = list('video').filter((v: any) => ids.has(String(v.crs || '')));
    if (!vids.length) return <span className="mu">—</span>;
    const watched = vids.filter((v: any) => v.status === 'Watched').length;
    return <span title={vids.map((v: any) => `${v.status === 'Watched' ? '✅' : '▶️'} ${v.title}`).join('\n')}>{watched}/{vids.length} watched</span>;
  } };
  // ▶️ under each course / module, the videos linked to it (a module's own videos go under the module)
  const vidRows = (r: any) => {
    const vids = list('video').filter((v: any) => String(v.crs || '') === String(r.id));
    if (!vids.length) return null;
    return (
      <ul className="subvids" aria-label={`Videos in ${r.title}`}>
        {vids.map((v: any) => (
          <li key={v.id} className={v.status === 'Watched' ? 'done' : undefined}>
            <span aria-hidden="true">{v.status === 'Watched' ? '✅' : v.status === 'In progress' ? '⏯️' : '▶️'} </span>
            {v.url ? <a href={v.url} target="_blank" rel="noreferrer">{v.title || 'Untitled'}</a> : v.title || 'Untitled'}
            {+v.dur ? <span className="mu"> · {fmtDur(+v.dur)}</span> : null}
          </li>
        ))}
      </ul>
    );
  };
  // 💸 what it cost: expenses named after it (Finance › Expenses links them)
  const spentCol: Extra = { l: 'Spent', ic: '💸', cell: (r) => { const n = sumOf(list('exp').filter((e: any) => String(e.crs ?? '') === String(r.id)), 'amt'); return n ? money(n) : null; } };
  return (
  <>
  <Hint>Paste a course link (Udemy, Coursera, YouTube…) and the title, cover, platform, language and length are filled in — plus the instructor for YouTube.</Hint>
  <StatusList k="crs" afterSave={(r, b) => syncBackLinks(list, patch, 'crs', 'skills', 'from', b ?? null, r)} label="Courses" statuses={['Want to take', 'In progress', 'Completed']} empty="No courses yet." tabs={[['In progress', '📖 In progress'], ['Want to take', '🎯 Want to take'], ['Completed', '✅ Completed']]} extra={[timeCol, vidCol, skillsCol('crs'), spentCol]} person={['Instructor', 'inst']} onChange={fillCourse} parentField="parent" childLabel="module" rowAct={play} subRows={vidRows} onOpen={(r) => setOpenCrs(r.id)} openInTable="Open its page: videos and notes" />
  {openCrs != null ? <CourseView id={openCrs} onClose={() => setOpenCrs(null)} /> : null}
  </>
);
}

/**
 * 🔗 A link's preview card (thumbnail, title, site), for a course's videos and modules. Fetched once and kept on the
 * row (`pv`), since the preview service has a daily limit; YouTube links use YouTube's own thumbnail and title.
 */
export function LinkPreviewCard({ url, k, row }: { url: string; k: string; row: any }) {
  const { patch } = useStore();
  const pv = row?.pv && row.pv.url === url ? row.pv : null;
  const asked = useRef('');
  useEffect(() => {
    if (pv || !/^https?:\/\//i.test(url) || asked.current === url) return;
    asked.current = url;
    let on = true;
    const id = ytId(url);
    (id ? ytInfo(url).then((i) => ({ url, title: i?.title || '', image: ytThumb(id), site: i?.author ? `YouTube · ${i.author}` : 'YouTube' }))
      : linkPreview(url).then((p) => (p ? { url, title: p.title, image: p.image, site: p.site } : { url, title: '', image: '', site: '' })))
      .then((x) => { if (on && (x.title || x.image)) patch(k, row.id, { pv: x }); })
      .catch(() => {});
    return () => { on = false; };
  }, [url, pv]); // eslint-disable-line react-hooks/exhaustive-deps
  let host = '';
  try { host = new URL(url).hostname.replace(/^www\./, ''); } catch {}
  return (
    <a className="lpv" href={url} target="_blank" rel="noreferrer" title={url}>
      {pv?.image ? <img src={pv.image} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <span className="lpv-ph" aria-hidden="true">🔗</span>}
      <span className="lpv-t"><b>{pv?.title || row?.title || host || url}</b><small className="mu">{pv?.site || host}</small></span>
    </a>
  );
}

/**
 * 🎓 A course as its own page: its details and progress, and its ▶️ videos (the modules) in order, each ticked when
 * watched and with its own 📝 notes; ＋ add a video right there (title and link). The course's own notes too.
 */
function CourseView({ id, onClose }: { id: any; onClose: () => void }) {
  const { list, add, patch } = useStore();
  const c = list('crs').find((x: any) => String(x.id) === String(id));
  const [title, setTitle] = useState(''), [url, setUrl] = useState(''), [mod, setMod] = useState('');
  if (!c) return null;
  const modules = list('crs').filter((m: any) => String(m.parent || '') === String(c.id));
  const groups: [any, any[]][] = [c, ...modules].map((m: any) => [m, list('video').filter((v: any) => String(v.crs || '') === String(m.id)).sort((a: any, b: any) => (a.ord ?? a.id) - (b.ord ?? b.id))]);
  const vids = groups.flatMap(([, vs]) => vs);
  const watched = vids.filter((v: any) => v.status === 'Watched').length;
  const mins = vids.reduce((a: number, v: any) => a + (+v.dur || 0), 0);
  const spentMins = totalMins(list('tt').filter((t: any) => String(t.todoId) === crsLink(c)));
  const addVideo = () => {
    const t = title.trim(), u = url.trim();
    if (!t && !u) return;
    add('video', { id: Date.now(), title: t || linkName(u), url: u, crs: mod || String(c.id), status: 'To watch', created: new Date().toISOString() });
    setTitle(''); setUrl('');
  };
  const facts: [string, any][] = ([['🎓 Platform', c.plat], ['👤 Instructor', c.inst], ['🗣️ Language', c.lang], ['🚦 Status', c.status], ['▶️ Started', c.start ? fmtDate(c.start) : ''], ['⏳ Finish by', c.due ? fmtDate(c.due) : ''], ['✅ Finished', c.done ? fmtDate(c.done) : '']] as [string, any][]).filter(([, v]) => v);
  return (
    <FullView title={<span className="withpic">{c.photo ? <AttImg att={c.photo} alt="" className="logo" /> : '🎓'} {c.title || 'Course'}</span>} onClose={onClose}
      meta={<span className="mu">{vids.length ? `${watched} of ${vids.length} videos watched` : 'No videos yet'}{mins ? ` · ${fmtDur(mins)} long` : ''}{spentMins ? ` · ${fmtDur(spentMins)} invested` : ''}</span>}>
      <div className="crs-page">
        {vids.length ? <div className="crs-bar" role="progressbar" aria-valuenow={Math.round((watched / vids.length) * 100)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${(watched / vids.length) * 100}%` }} /></div> : null}
        {facts.length ? <dl className="kv">{facts.map(([l, v]) => <div key={l}><dt>{l}</dt><dd>{String(v)}</dd></div>)}{c.url ? <div><dt>🔗 Link</dt><dd><LinkText text={String(c.url)} /></dd></div> : null}</dl> : null}
        {c.url ? <LinkPreviewCard url={String(c.url)} k="crs" row={c} /> : null}
        {groups.map(([m, vs]) => (m === c && !vs.length && modules.length ? null : (
          <section key={m.id}>
            <h3>{m === c ? (modules.length ? '▶️ Course videos' : '▶️ Videos (modules)') : `📦 ${m.title || 'Module'}`} <span className="mu">({vs.filter((v: any) => v.status === 'Watched').length}/{vs.length})</span></h3>
            {m !== c && m.url ? <LinkPreviewCard url={String(m.url)} k="crs" row={m} /> : null}
            {vs.length ? (
              <ol className="crs-vids">
                {vs.map((v: any) => (
                  <li key={v.id} className={v.status === 'Watched' ? 'done' : undefined}>
                    <div className="crs-vid-h">
                      <input type="checkbox" checked={v.status === 'Watched'} aria-label={`Watched: ${v.title}`} onChange={(e) => patch('video', v.id, { status: e.target.checked ? 'Watched' : 'To watch', edited: new Date().toISOString() })} />
                      {v.url ? <a href={v.url} target="_blank" rel="noreferrer">{v.title || 'Untitled'}</a> : <b>{v.title || 'Untitled'}</b>}
                      {+v.dur ? <span className="mu">{fmtDur(+v.dur)}</span> : null}
                    </div>
                    {v.url ? <LinkPreviewCard url={String(v.url)} k="video" row={v} /> : null}
                    {/* 📝 its notes, saved when you leave the box */}
                    <textarea className="crs-vid-notes" rows={2} defaultValue={v.notes || ''} placeholder="📝 Notes from this video…" aria-label={`Notes for ${v.title}`}
                      onBlur={(e) => { if (e.target.value !== (v.notes || '')) patch('video', v.id, { notes: e.target.value, edited: new Date().toISOString() }); }} />
                  </li>
                ))}
              </ol>
            ) : <p className="mu">No videos here yet.</p>}
          </section>
        )))}
        <section className="crs-add">
          <h3>＋ Add a video</h3>
          <div className="crs-add-row">
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title, e.g. 3. Variables" aria-label="Video title" onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addVideo(); } }} />
            <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Link (optional)" aria-label="Video link" onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addVideo(); } }} />
            {modules.length ? <select value={mod} onChange={(e) => setMod(e.target.value)} aria-label="In module"><option value="">In the course</option>{modules.map((m: any) => <option key={m.id} value={String(m.id)}>📦 {m.title}</option>)}</select> : null}
            <button type="button" className="btn" disabled={!title.trim() && !url.trim()} onClick={addVideo}>Add</button>
          </div>
        </section>
        <section>
          <h3>📝 Course notes</h3>
          <textarea key={`notes-${c.id}`} rows={4} defaultValue={c.notes || ''} placeholder="What you’re learning, takeaways…" style={{ width: '100%' }} aria-label="Course notes"
            onBlur={(e) => { if (e.target.value !== (c.notes || '')) patch('crs', c.id, { notes: e.target.value, edited: new Date().toISOString() }); }} />
        </section>
        <section aria-label="Full-page course notes">
          <h3>📄 Full-page notes</h3>
          <CourseNotes key={c.id} courseId={String(c.id)} />
        </section>
      </div>
    </FullView>
  );
}
/**
 * Pasting a YouTube link fills in the blanks: thumbnail, title, channel, length, platform and (guessed from the title) language.
 * Anything already typed is left as it is.
 */
const fillFromYouTube = (form: HTMLFormElement, name: string) => {
  if (name !== 'url') return;
  const el = form.elements as any;
  const field = (n: string) => el.namedItem(n) as HTMLInputElement | null;
  const url = field('url')?.value.trim() || '', id = ytId(url);
  // another site (Instagram, Vimeo, Facebook, TikTok…): its platform, and its title and cover where the site shares them
  if (!id) { if (/^https?:\/\//i.test(url)) fillFromLink(form, url); return; }
  if (form.dataset.yt === id) return;
  form.dataset.yt = id; // once per video, not on every keystroke
  const blank = (n: string) => { const x = field(n); return !!x && !x.value.trim(); };
  const plat = field('plat') as unknown as HTMLSelectElement | null;
  if (plat && !plat.value) plat.value = 'YouTube';
  const photoFile = field('photo');
  if (blank('photo__url') && !photoFile?.files?.length) setFieldValue(field('photo__url')!, ytThumb(id));
  Promise.all([
    ytInfo(url).then((i) => {
      if (!i || form.dataset.yt !== id) return;
      if (blank('title')) setFieldValue(field('title')!, i.title);
      if (blank('creator') && i.author) setFieldValue(field('creator')!, i.author);
      const lang = guessLanguage(i.title);
      if (lang && blank('lang')) setFieldValue(field('lang')!, lang);
    }),
    ytDuration(id).then((secs) => {
      if (secs && form.dataset.yt === id && blank('dur')) setFieldValue(field('dur')!, String(Math.max(1, Math.ceil(secs / 60))));
    }),
  ]);
};

const PLAT_OF: [RegExp, string][] = [[/instagram\.com/i, 'Instagram'], [/vimeo\.com/i, 'Vimeo'], [/facebook\.com|fb\.watch/i, 'Facebook'], [/(^|\/\/|\.)(x|twitter)\.com/i, 'X'], [/ted\.com/i, 'TED']];
/** A video link that isn't YouTube: the platform, then the title and cover from the page's preview, when the site gives one. */
function fillFromLink(form: HTMLFormElement, url: string) {
  if (form.dataset.link === url) return;
  form.dataset.link = url;
  const el = form.elements as any;
  const field = (n: string) => el.namedItem(n) as HTMLInputElement | null;
  const blank = (n: string) => { const x = field(n); return !!x && !x.value.trim(); };
  const plat = field('plat') as unknown as HTMLSelectElement | null;
  const site = PLAT_OF.find(([re]) => re.test(url))?.[1] || 'Other';
  if (plat && !plat.value) { plat.value = site; plat.dispatchEvent(new Event('change', { bubbles: true })); }
  // a note under the cover photo box, about what couldn't be filled in
  const note = (text: string) => {
    const box = field('photo__url')?.closest('label');
    if (!box) return;
    let n = box.querySelector<HTMLElement>('.link-note');
    if (!text) { n?.remove(); return; }
    if (!n) { n = document.createElement('small'); n.className = 'mu link-note'; box.append(n); }
    n.textContent = text;
  };
  note('');
  linkPreview(url).then((p) => {
    if (form.dataset.link !== url) return;
    if (p?.title && blank('title')) setFieldValue(field('title')!, p.title);
    if (p?.image && blank('photo__url') && !field('photo')?.files?.length) { setFieldValue(field('photo__url')!, p.image); return; }
    if (blank('photo__url')) note(site === 'Instagram'
      ? 'Instagram doesn’t share covers with other apps. Take a screenshot of the reel and paste it here (Ctrl / ⌘ + V), or choose the file.'
      : 'This site didn’t share a cover. Paste a screenshot here (Ctrl / ⌘ + V), or choose a file.');
  }).catch(() => {});
}

/** 📱 A short (reel): a Shorts / Reels / TikTok link, or a video of a minute or less (lengths are rounded up to the minute). */
export const isShort = (r: any) => /youtube\.com\/shorts\/|instagram\.com\/reels?\/|tiktok\.com\/|facebook\.com\/reel/i.test(String(r?.url || '')) || (+r?.dur > 0 && +r.dur <= 1);
/** Videos: 🗂️ All · ▶️ Videos (longer ones) · 📱 Shorts (Reels) · 📊 Analytics; each list keeps its To watch / In progress / Watched tabs. */
export function Videos() {
  const { S, list, patch, add, setKey } = useStore();
  // ▶ the Time Tracker on a video (filed under Study, like a course), and the time invested in it
  const vidLink = (r: any) => `video:${r.id}`;
  const play = (r: any) => (String(S[RUN_KEY]?.todoId || '') === vidLink(r)
    ? <span className="mu">⏺ Running</span>
    : <button type="button" className="ttplay" title={`Start timer for “${r.title}”`} aria-label={`Start timer for ${r.title}`} onClick={() => startTimerFor(r.title || 'Video', 'Study', vidLink(r), S[RUN_KEY], add, setKey)}>▶</button>);
  const timeCol: Extra = { l: 'Time invested', ic: '⏱️', cell: (r) => <span className="ttime">{fmtDur(totalMins(list('tt').filter((t: any) => String(t.todoId) === vidLink(r))))}{play(r)}</span> };
  const all = list('video');
  // 🖼️ a video without a cover takes its course's (a module without one, its course's): a copy, so it stays if the course's changes
  const copying = useRef(new Set<string>());
  useEffect(() => {
    all.forEach((v: any) => {
      if (v.photo || !v.crs || copying.current.has(String(v.id))) return;
      const c = list('crs').find((x: any) => String(x.id) === String(v.crs));
      const top = c?.parent ? list('crs').find((x: any) => String(x.id) === String(c.parent)) : null;
      const cover = c?.photo || top?.photo;
      if (!cover) return;
      copying.current.add(String(v.id));
      copyAtt(cover, `video-${v.id}-photo`).then((photo) => { if (photo) patch('video', v.id, { photo, coverFromCrs: true }); });
    });
  });
  // 🎓 picking a course / module fills a blank language and creator from it (a module without them, from its course)
  const fromCourse = (form: HTMLFormElement, name: string) => {
    fillFromYouTube(form, name);
    if (name !== 'crs') return;
    const el = form.elements as any;
    const field = (n: string) => el.namedItem(n) as HTMLInputElement | null;
    const id = field('crs')?.value || '';
    const c = list('crs').find((x: any) => String(x.id) === id);
    if (!c) return;
    const top = c.parent ? list('crs').find((x: any) => String(x.id) === String(c.parent)) : null;
    const take = (from: string, to: string) => {
      const v = String(c[from] || top?.[from] || '').trim(), box = field(to);
      if (v && box && !box.value.trim()) setFieldValue(box, v);
    };
    take('lang', 'lang'); take('inst', 'creator');
  };
  const videoFormChange = (form: HTMLFormElement, name: string) => {
    fromCourse(form, name);
    if (name !== 'completedOn') return;
    const box = (form.elements as any).namedItem('completedOn') as HTMLInputElement | null;
    if (box?.value) {
      const status = (form.elements as any).namedItem('status') as HTMLSelectElement | null;
      if (status && status.value !== 'Watched') { status.value = 'Watched'; status.dispatchEvent(new Event('change', { bubbles: true })); }
    }
  };
  const vlist = (key: string, only?: (r: any) => boolean, empty = 'No videos saved yet.') => (
    <StatusList key={key} k="video" label="Videos" noAnalytics only={only} statuses={['To watch', 'In progress', 'Watched']} empty={empty} tabs={[['To watch', '🍿 To watch'], ['In progress', '▶️ In progress'], ['Watched', '✅ Watched']]} person={['Creator / YouTuber', 'creator']} onChange={videoFormChange} extra={[timeCol, skillsCol('video')]} rowAct={play} sortFields={['prio']} />
  );
  const longs = all.filter((r: any) => !isShort(r)), shorts = all.filter(isShort);
  const mins = (rs: any[]) => rs.reduce((a: number, r: any) => a + (+r.dur || 0), 0);
  const watched = (rs: any[]) => rs.filter((r: any) => r.status === 'Watched');
  const top = (rs: any[], f: string) => { const m = new Map<string, number>(); rs.forEach((r: any) => { const v = String(r[f] || '').trim(); if (v) m.set(v, (m.get(v) || 0) + 1); }); return [...m].sort((a, b) => b[1] - a[1]).slice(0, 5); };
  const analytics = (
    <>
      <Stats>
        <Stat l="▶️ Videos" v={String(longs.length)} s={`${watched(longs).length} watched · ${fmtMins(mins(watched(longs)))}`} />
        <Stat l="📱 Shorts (Reels)" v={String(shorts.length)} s={`${watched(shorts).length} watched`} />
        <Stat l="🍿 To watch" v={String(all.filter((r: any) => r.status === 'To watch').length)} s={fmtMins(mins(all.filter((r: any) => r.status === 'To watch'))) || undefined} />
        <Stat l="⏱️ Time watched" v={fmtMins(mins(watched(all))) || '0 min'} />
      </Stats>
      {(['creator', 'plat'] as const).map((f) => { const t = top(all, f); return t.length ? (
        <Card key={f} title={f === 'creator' ? '📺 Top creators / channels' : '📱 By platform'}>
          <ul className="mus-ex">{t.map(([n, c]) => <li key={n}><b>{n}</b> <span className="mu">· {c} video{c === 1 ? '' : 's'}</span></li>)}</ul>
        </Card>
      ) : null; })}
    </>
  );
  return (
    <>
      <Hint>Paste a YouTube link and the title, thumbnail, channel, length and language are filled in for you (the language is a guess from the title — change it if it’s off). A Shorts / Reels / TikTok link, or one a minute or less, is a short.</Hint>
      {/* fixed tab names (a count in one would change it, and the open tab with it) */}
      <Tabbed label="🗂️ All" main={vlist('all')} more={[['▶️ Videos', vlist('long', (r) => !isShort(r), 'No longer videos yet.')], ['📱 Shorts (Reels)', vlist('short', isShort, 'No shorts or reels yet.')]]} analytics={analytics} />
    </>
  );
}
export const Documentaries = () => <StatusList k="dcm" label="Documentaries" statuses={WATCH} empty="No documentaries yet." tabs={WATCH_TABS} person={['Director', 'dir']} />;
export const WebSeries = () => <StatusList k="wser" label="Web series" statuses={WATCH} empty="No web series yet." tabs={WATCH_TABS} person={['Creator / showrunner', 'creator']} />;
export const Podcasts = () => <StatusList k="pod" label="Podcasts" statuses={['To listen', 'Listening', 'Listened']} empty="No podcasts yet." tabs={[['To listen', '🎧 To listen'], ['Listening', '▶️ Listening'], ['Listened', '✅ Listened']]} person={['Host', 'host']} />;
// 📰 a pasted blog link fills in its title and cover (where the site shares them)
const fillBlog = (form: HTMLFormElement, name: string) => { if (name !== 'url') return; const u = ((form.elements as any).namedItem('url') as HTMLInputElement | null)?.value.trim() || ''; if (/^https?:\/\//i.test(u)) fillFromLink(form, u); };
export const Blogs = () => <StatusList k="blog" label="Blogs" statuses={['To read', 'Reading', 'Read']} empty="No blogs or articles yet." tabs={[['To read', '📚 To read'], ['Reading', '📖 Reading'], ['Read', '✅ Read']]} person={['Author', 'author']} onChange={fillBlog} />;
/** 🔖 Where each tag is used: list name → how many rows, across every list with a Tags field. */
export function tagUses(list: (k: string) => any[]) {
  const uses = new Map<string, { tag: string; where: Map<string, number> }>();
  Object.entries(C).forEach(([k, c]) => c.f.filter((f) => f.t === 'tags').forEach((f) => list(k).forEach((r: any) => ([] as any[]).concat(r[f.n] || []).forEach((t: any) => {
    const tag = String(t || '').trim().replace(/^#+/, ''), key = tag.toLowerCase();
    if (!tag) return;
    const u = uses.get(key) || { tag, where: new Map<string, number>() };
    const name = ADD_NAMES[k] || NAV.flatMap((n) => n.subs).find((s) => s.k === k)?.t || k;
    u.where.set(name, (u.where.get(name) || 0) + 1);
    uses.set(key, u);
  }))));
  return uses;
}
const ADD_NAMES: Record<string, string> = { exp: 'Expenses', inc: 'Money in', bud: 'Budget', todo: 'Todo', goal: 'Goals', word: 'Words', wser: 'Web series', road: 'Roads', ven: 'Organization', bank: 'Banks', con: 'Contacts', note: 'Notes' };
export function ProductCategories() {
  const { list, patch, transaction } = useStore();
  const rename = (before: any, after: any) => {
    if (before.name === after.name) return;
    const oldName = nameKey(before.name);
    const update = () => {
      for (const key of ['bud', 'exp', 'ven']) {
        for (const row of list(key)) {
          const categories = ([] as string[]).concat(row.pcatg || []);
          if (!categories.some((category) => nameKey(category) === oldName)) continue;
          const names = categories.map((category) => nameKey(category) === oldName ? after.name : category);
          patch(key, row.id, { pcatg: [...new Map(names.map((name) => [nameKey(name), name])).values()] });
        }
      }
    };
    if (transaction) transaction(update); else update();
  };
  return <Crud k={PRODCAT_KEY} editable confirmDelete="product category" addLabel="Add product category"
    empty="No product categories yet. Add one to use it in Expenses and Budget."
    onEdited={rename} />;
}

export function CustomTags() {
  const { list, add } = useStore();
  const uses = tagUses(list);
  const mine = new Set(list('ctag').map((r: any) => String(r.name || '').trim().replace(/^#+/, '').toLowerCase()));
  const loose = [...uses.values()].filter((u) => !mine.has(u.tag.toLowerCase())).sort((a, b) => a.tag.localeCompare(b.tag));
  const addLoose = () => { const now = Date.now(), at = new Date().toISOString(); loose.forEach((u, i) => add('ctag', { id: now + i, name: u.tag, icon: '', notes: '', created: at })); };
  return (
    <>
      <Hint>Your own tags. Every Tags box in the app (expenses, budget, tasks, roads…) suggests them first; each one shows where it’s used.</Hint>
      {loose.length ? <div className="lbar" style={{ marginBottom: 8, gap: 8, flexWrap: 'wrap' }}><span className="mu">{loose.length} tag{loose.length === 1 ? '' : 's'} already used but not here: {loose.slice(0, 8).map((u) => `#${u.tag}`).join(', ')}{loose.length > 8 ? '…' : ''}</span><button type="button" className="fclear" onClick={addLoose}>＋ Add {loose.length === 1 ? 'it' : `all ${loose.length}`}</button></div> : null}
      <Crud k="ctag" editable confirmDelete="custom tag" addLabel="Add custom tag" empty="No custom tags yet: add one, e.g. urgent or family."
        titlePrefix={(r) => (r.icon ? `${r.icon} ` : '🔖 ')}
        extra={[{ l: 'Used in', ic: '📍', cell: (r) => { const u = uses.get(String(r.name || '').trim().replace(/^#+/, '').toLowerCase()); return u ? <span>{[...u.where.entries()].map(([w, n]) => <span key={w} className="tag">{w} · {n}</span>)}</span> : <span className="mu">Not used yet</span>; } }]} />
    </>
  );
}

/** 📋 Many sectors / localities at once: one per line, "Name (City)" puts the city in its own field. */
export function parseSectorLines(text: string) {
  return text.split(/\r?\n/).map((l) => l.replace(/^\s*[-•*\d.)]+\s+/, '').trim()).filter(Boolean).map((l) => {
    const m = l.match(/^(.*?)\s*\(([^()]+)\)\s*$/);
    return m && m[1].trim() ? { name: m[1].trim(), city: m[2].trim() } : { name: l, city: '' };
  });
}
function AddManySectors() {
  const { list, add } = useStore();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [note, setNote] = useState('');
  const key = (x: { name: string; city?: string }) => `${x.name.toLowerCase()}|${String(x.city || '').toLowerCase()}`;
  const have = new Set(list('sect').map((x: any) => key({ name: String(x.name || '').trim(), city: String(x.city || '').trim() })));
  const rows = parseSectorLines(text), seen = new Set<string>();
  const fresh = rows.filter((x) => { const k = key(x); if (have.has(k) || seen.has(k)) return false; seen.add(k); return true; });
  const save = () => {
    const now = Date.now(), at = new Date().toISOString();
    fresh.forEach((x, i) => add('sect', { id: now + i, name: x.name, city: x.city, photo: null, loc: '', pin: '', notes: '', created: at }));
    setNote(`Added ${fresh.length} ✓${rows.length > fresh.length ? ` (${rows.length - fresh.length} already there)` : ''}`); setText('');
  };
  return (
    <>
      <button type="button" className="fclear" onClick={() => { setOpen(true); setNote(''); }}>📋 Add many</button>
      {open ? (
        <Popup title="📋 Add many sectors / localities" onClose={() => setOpen(false)}>
          <label style={{ display: 'block' }}>One per line. A city in brackets goes into the City field, e.g. “Sector 62 (Gurugram)”.
            <textarea rows={10} value={text} onChange={(e) => { setText(e.target.value); setNote(''); }} placeholder={'Sector 62 (Gurugram)\nDLF Phase 3 (Gurugram)\nKoramangala (Bengaluru)'} />
          </label>
          {note ? <p role="status">{note}</p> : rows.length ? <p className="mu">{fresh.length} new{rows.length > fresh.length ? ` · ${rows.length - fresh.length} already in the list or repeated (skipped)` : ''}</p> : null}
          <div className="modal-act">
            <button type="button" className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} onClick={() => setOpen(false)}>Close</button>
            <button type="button" className="btn" disabled={!fresh.length} onClick={save}>Add {fresh.length || ''}</button>
          </div>
        </Popup>
      ) : null}
    </>
  );
}

import { BulkSet } from '../BulkSet';
import { DreamAnalytics } from '../DreamAnalytics';
import { useCoverTab } from '../PageCover';
export { BulkSet };

/**
 * 🌍 City, state, country and PIN code from Google, once a place's address (or location) is saved: a new or changed address sets
 * them all; otherwise only the empty ones are filled. A sector / road with neither uses its name and city.
 */
export function useFillRegion() {
  const { patch } = useStore();
  return async (k: string, r: any, before?: any) => {
    const where = (x: any) => String(x?.addr || x?.loc || '').trim();
    const text = where(r) || ((k === 'sect' || k === 'road') && r.name ? [r.name, r.city].filter(Boolean).join(', ') : '');
    if (!text) return;
    const moved = !!where(r) && (!before || where(before) !== where(r));
    const empty = ['city', 'state', 'country', 'pin'].filter((n) => !String(r[n] || '').trim());
    if (!moved && !empty.length) return;
    const g: any = await regionOfPlace(text);
    if (!g) return;
    const ch = Object.fromEntries(['city', 'state', 'country', 'pin'].filter((n) => g[n] && (moved || empty.includes(n))).map((n) => [n, g[n]]));
    if (Object.keys(ch).length) patch(k, r.id, ch);
  };
}

/**
 * 🏘️ A saved row with an Address but no sector / locality picked: Google says which area (and city) the address is in, and
 * it's linked to that sector in your list (matched by name), or a new one is added with its city. A picked sector is left as it is.
 */
export function useAutoSect() {
  const { list, add, patch } = useStore();
  return async (k: string, r: any) => {
    const has = ([] as any[]).concat(r?.sect ?? []).filter(Boolean).length;
    if (!r?.addr || has) return;
    const parts = await addressParts(String(r.addr));
    if (!parts) return;
    const norm = (x: any) => String(x || '').trim().toLowerCase();
    const same = list('sect').find((x: any) => norm(x.name) === norm(parts.area) && (!parts.city || !x.city || norm(x.city) === norm(parts.city)));
    let id = same ? String(same.id) : '';
    if (!id) { const nid = Date.now() + 7; add('sect', { id: nid, name: parts.area, city: parts.city, photo: null, loc: '', pin: '', notes: '', created: new Date().toISOString() }); id = String(nid); }
    const many = !!C[k]?.f.find((f) => f.n === 'sect')?.many;
    patch(k, r.id, { sect: many ? [id] : id });
  };
}

/**
 * 🧭 By direction: a compass with you in the middle and North at the top; each place is a dot at its direction, its distance
 * from the centre (rings show how far). Hover for its name, distance and direction; click to open it.
 */
const KIND_COLORS = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s5)', 'var(--s6)', 'var(--s7)', 'var(--s8)'];
export function DirectionMap({ rows, dist, nameOf, kindOf, iconOf, onOpen }: { rows: any[]; dist: ReturnType<typeof usePlaceDistances>; nameOf: (r: any) => string; kindOf?: (r: any) => string; iconOf?: (r: any) => string; onOpen: (r: any) => void }) {
  // 🔍 zoom = how far the compass reaches (its edge); 0 = fit all
  const [reach, setReach] = useState(0);
  // a bubble of places that sit together, opened to pick one
  const [group, setGroup] = useState<any[] | null>(null);
  if (!dist.on) return <Empty><button type="button" className="fclear" onClick={dist.enable}>📍 Show distances from where I am</button> to see your places around you.</Empty>;
  if (!dist.here) return <Empty>{dist.err || 'Finding where you are…'}</Empty>;
  const pts = rows.map((r) => { const d = dist.get(r); return d?.to ? { r, d, deg: bearing(dist.here!, d.to), m: d.m } : null; }).filter(Boolean) as { r: any; d: Dist; deg: number; m: number }[];
  const missing = rows.filter((r) => dist.has(r) && dist.get(r) === undefined).length;
  const noLoc = rows.filter((r) => !dist.has(r)).length;
  if (!pts.length) return <Empty>{missing ? 'Working out where your places are…' : 'No places with a location here yet: add an address to see them around you.'}</Empty>;
  const far = Math.max(...pts.map((p) => p.m), 500);
  const STEPS = [100, 200, 300, 500, 750, 1000, 1500, 2000, 3000, 5000, 7500, 10000, 15000, 20000, 30000, 50000, 100000, 200000, 500000, 1000000, 2000000, 5000000];
  const fitTop = STEPS.find((x) => x >= far) || far;
  const top = reach || fitTop;
  // rings: up to four round distances inside the edge
  const RINGS = [100, 250, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000, 200000, 500000, 1000000, 2000000, 5000000];
  const rings = [...RINGS.filter((x) => x < top).slice(-3), top];
  const R = 240, C = 300;
  // fit all: square-root (near places spread out); zoomed in: even, so places in one direction spread along it
  const rad = (m: number) => (reach ? Math.min(m, top) / top : Math.sqrt(Math.min(m, top)) / Math.sqrt(top)) * R;
  const at = (deg: number, m: number): [number, number] => { const a = ((deg - 90) * Math.PI) / 180, rr = rad(m); return [C + rr * Math.cos(a), C + rr * Math.sin(a)]; };
  const kinds = kindOf ? [...new Set(pts.map((p) => kindOf(p.r)))] : [];
  const color = (r: any) => (kindOf ? KIND_COLORS[kinds.indexOf(kindOf(r)) % 8] : 'var(--ac)');
  const short = (t: string) => (t.length > 18 ? t.slice(0, 17) + '…' : t);
  const tipOf = (p: { r: any; d: Dist }) => `${nameOf(p.r)} · ${fmtDist(p.d)} · ${compass(dist.here!, p.d.to!)}`;
  // 🫧 places closer than a dot's width on screen become one bubble with a count (nearest first in it)
  const placed = pts.map((p) => { const [x, y] = at(p.deg, p.m); return { ...p, x, y, out: p.m > top }; }).sort((a, b) => a.m - b.m);
  const bubbles: { x: number; y: number; items: typeof placed }[] = [];
  placed.forEach((p) => { const b = bubbles.find((q) => Math.hypot(q.x - p.x, q.y - p.y) < 20); if (b) b.items.push(p); else bubbles.push({ x: p.x, y: p.y, items: [p] }); });
  // 🏷️ a name only where it doesn't run into another (hover any dot for its name)
  const boxes: [number, number, number, number][] = [];
  const fits = (x: number, y: number, w: number, right: boolean) => { const b: [number, number, number, number] = [right ? x : x - w, y - 9, right ? x + w : x, y + 5]; if (b[0] < 4 || b[2] > 596 || boxes.some((o) => !(b[2] < o[0] || b[0] > o[2] || b[3] < o[1] || b[1] > o[3]))) return false; boxes.push(b); return true; };
  bubbles.forEach((b) => boxes.push([b.x - 13, b.y - 13, b.x + 13, b.y + 13]));
  const shown = placed.filter((p) => !p.out).length;
  // 🧭 the same places as a list, by direction, nearest first
  const byDir = new Map<string, typeof placed>();
  placed.forEach((p) => { const c = compass(dist.here!, p.d.to!); byDir.set(c, [...(byDir.get(c) || []), p]); });
  return (
    <div className="card dirmap">
      {/* 🔍 how far the compass reaches: nearer places spread out; 30 km+ shows everything */}
      <div className="dm-tools near-dirs" role="group" aria-label="Show up to">
        {([[5000, '5 km'], [10000, '10 km'], [15000, '15 km'], [20000, '20 km'], [25000, '25 km'], [0, '30 km+']] as [number, string][]).map(([m, l]) => (
          <button key={l} type="button" aria-pressed={reach === m} className={reach === m ? 'on' : ''} onClick={() => setReach(m)}>{l}</button>
        ))}
      </div>
      <svg viewBox="0 0 600 600" role="img" aria-label={`Your places around you: ${shown} within ${fmtDist({ m: top })}, by direction and distance`}>
        <defs><radialGradient id="dm-bg"><stop offset="0%" className="dm-bg0" /><stop offset="100%" className="dm-bg1" /></radialGradient></defs>
        <circle cx={C} cy={C} r={R + 8} fill="url(#dm-bg)" className="dm-face" />
        {[...rings].reverse().map((m, i) => <circle key={'b' + m} cx={C} cy={C} r={rad(m)} className={i % 2 ? 'dm-band dm-band2' : 'dm-band'} />)}
        {rings.map((m) => <g key={m}><circle cx={C} cy={C} r={rad(m)} className="dm-ring" /><text x={C + 4} y={C - rad(m) - 3} className="dm-ringl">{fmtDist({ m })}</text></g>)}
        {[0, 45, 90, 135, 180, 225, 270, 315].map((d) => { const [x, y] = at(d, top); return <line key={d} x1={C} y1={C} x2={x} y2={y} className={d % 90 ? 'dm-axis dm-diag' : 'dm-axis'} />; })}
        {([[0, 'N'], [45, 'NE'], [90, 'E'], [135, 'SE'], [180, 'S'], [225, 'SW'], [270, 'W'], [315, 'NW']] as [number, string][]).map(([d, l]) => { const a = ((d - 90) * Math.PI) / 180; return <text key={l} x={C + (R + 34) * Math.cos(a)} y={C + (R + 30) * Math.sin(a) + 5} textAnchor="middle" className={d % 90 ? 'dm-dir dm-dir2' : 'dm-dir'}>{l}</text>; })}
        <circle cx={C} cy={C} r={11} className="dm-me" /><text x={C} y={C + 4.5} textAnchor="middle" className="dm-ic" aria-hidden="true">🧍</text><text x={C} y={C + 27} textAnchor="middle" className="dm-mel">You</text>
        {bubbles.map((b, i) => {
          if (b.items.length > 1) {
            const tip = `${b.items.length} places here: ${b.items.map((p) => nameOf(p.r)).join(', ')}`;
            return (
              <g key={'c' + i} className="dm-pt dm-cl" tabIndex={0} role="button" aria-label={`${tip}. Open to pick one`} onClick={() => setGroup(b.items.map((p) => p.r))} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setGroup(b.items.map((p) => p.r)); } }}>
                <title>{tip}</title>
                <circle cx={b.x} cy={b.y} r={13} />
                <text x={b.x} y={b.y + 4.5} textAnchor="middle" className="dm-cn">{b.items.length}</text>
              </g>
            );
          }
          const p = b.items[0], label = short(nameOf(p.r)), w = label.length * 6.4;
          // the label on the outer side, else the other side, else none (hover shows it)
          const pref = p.x >= C, side = p.out ? null : fits(p.x + (pref ? 16 : -16), p.y + 4, w, pref) ? pref : fits(p.x + (pref ? -16 : 16), p.y + 4, w, !pref) ? !pref : null;
          const lx = p.x + (side ? 16 : -16);
          return (
            <g key={`${p.r.__k || ''}${p.r.id}`} className={'dm-pt' + (p.out ? ' dm-out' : '')} tabIndex={0} role="button" aria-label={tipOf(p)} onClick={() => onOpen(p.r)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(p.r); } }}>
              <title>{tipOf(p)}{p.out ? ' (farther than the edge)' : ''}</title>
              <circle cx={p.x} cy={p.y} r={iconOf ? 12 : 6} style={{ fill: color(p.r) }} />
              {iconOf ? <text x={p.x} y={p.y + 4.5} textAnchor="middle" className="dm-ic" aria-hidden="true">{iconOf(p.r)}</text> : null}
              {side !== null ? <text x={lx} y={p.y + 4} textAnchor={side ? 'start' : 'end'} className="dm-l">{label}</text> : null}
            </g>
          );
        })}
      </svg>
      {group ? (
        <div className="dm-group" role="dialog" aria-label="Places here">
          <div className="lbar" style={{ justifyContent: 'space-between', marginBottom: 4 }}><b>{group.length} places here</b><button type="button" className="x" aria-label="Close" onClick={() => setGroup(null)}>✕</button></div>
          <ul>{group.map((r) => { const d = dist.get(r); return <li key={`${r.__k || ''}${r.id}`}><button type="button" className="lk" onClick={() => { setGroup(null); onOpen(r); }}>{iconOf ? iconOf(r) + ' ' : ''}{nameOf(r)}</button> <span className="mu">{d ? `${fmtDist(d)}${d.to ? ` · ${compass(dist.here!, d.to)}` : ''}` : ''}</span></li>; })}</ul>
        </div>
      ) : null}
      {kinds.length > 1 ? <div className="clegend">{kinds.map((k) => <span key={k}><i style={{ background: KIND_COLORS[kinds.indexOf(k) % 8] }} />{k}</span>)}</div> : null}
      <p className="mu" style={{ margin: '6px 0 0', fontSize: 12 }}>North is up. {shown} within {fmtDist({ m: top })}{placed.length > shown ? ` · ${placed.length - shown} farther (faded on the edge)` : ''}{missing ? ` · ${missing} still being placed` : ''}{noLoc ? ` · ${noLoc} without a location` : ''}. A number is several places together: click it, or pick a smaller distance above.</p>
      <details className="dm-list">
        <summary>🧭 List by direction</summary>
        <div className="dm-cols">
          {['North', 'North East', 'East', 'South East', 'South', 'South West', 'West', 'North West'].filter((c) => byDir.has(c)).map((c) => (
            <div key={c}><b>{COMPASS_IC[c]} {c}</b><ul>{byDir.get(c)!.map((p) => <li key={`${p.r.__k || ''}${p.r.id}`}><button type="button" className="lk" onClick={() => onOpen(p.r)}>{nameOf(p.r)}</button> <span className="mu">{fmtDist(p.d)}</span></li>)}</ul></div>
          ))}
        </div>
      </details>
    </div>
  );
}

/**
 * 🏘️ A sector / locality's own page: its details, then everything in it — residentials, office buildings, co-living / PGs,
 * schools, hotels and malls (each opens in its own tab). Things in its sub-localities count too, marked with where they are.
 */
const IN_SECT: [string, string, string][] = [['soc', '🏡', 'Residentials'], ['bldg', '🏢', 'Office buildings'], ['pg', '🛏️', 'Co-living spaces / PGs'], ['school', '🏫', 'Schools'], ['hotel', '🏨', 'Hotels'], ['banq', '🎉', 'Banquet halls / resorts'], ['mall', '🛍️', 'Malls'], ['metro', '🚇', 'Metro stations'], ['chowk', '🚦', 'Chowks / intersections'], ['cowork', '💻', 'Co-working spaces']];
export function SectorPage({ s, dist, onClose, onEdit, onOpenSect, onOpenItem }: { s: any; dist: ReturnType<typeof usePlaceDistances>; onClose: () => void; onEdit: () => void; onOpenSect: (x: any) => void; onOpenItem: (k: string, r: any) => void }) {
  const { list } = useStore();
  const sects = list('sect');
  const byId = (id: any) => sects.find((x: any) => String(x.id) === String(id));
  // this one and every sub-locality under it
  const family = new Set<string>([String(s.id)]);
  for (let grew = true; grew;) { grew = false; sects.forEach((x: any) => { if (x.parent && family.has(String(x.parent)) && !family.has(String(x.id))) { family.add(String(x.id)); grew = true; } }); }
  const kids = sects.filter((x: any) => String(x.parent ?? '') === String(s.id));
  const parent = byId(s.parent);
  const borders = ([] as any[]).concat(s.borders || []).map(byId).filter(Boolean);
  const inIt = (r: any) => ([] as any[]).concat(r.sect ?? []).map(String).filter((id) => family.has(id));
  const d = dist.on ? dist.get(s) : undefined;
  const facts: [string, ReactNode][] = ([
    ['📍 Address', s.loc ? <LinkText text={String(s.loc)} /> : null],
    ['↳ Sub-locality of', parent ? <button type="button" className="lk" onClick={() => onOpenSect(parent)}>{sectLabel(parent)}</button> : null],
    ['🏙️ City', s.city], ['📮 PIN code', s.pin], ['🗺️ State', s.state], ['🌍 Country', s.country],
    ['📏 From you', d ? `${fmtDist(d)}${d.to && dist.here ? ` · ${COMPASS_IC[compass(dist.here, d.to)]} ${compass(dist.here, d.to)}` : ''}` : null],
    ['🔖 Tags', ([] as any[]).concat(s.tags || []).length ? ([] as any[]).concat(s.tags).map((t: string) => <span key={t} className="tag">#{t}</span>) : null],
  ] as [string, ReactNode][]).filter(([, v]) => v !== null && v !== undefined && v !== '');
  const counts = IN_SECT.map(([k]) => list(k).filter((r: any) => inIt(r).length).length);
  return (
    <FullView title={<>🏘️ {sectLabel(s)}</>} meta={<span className="mu">{counts.reduce((a, n) => a + n, 0)} places in it{kids.length ? ` · ${kids.length} sub-localit${kids.length === 1 ? 'y' : 'ies'}` : ''}</span>} onClose={onClose} onEdit={onEdit}>
      <div className="sect-page">
        {s.photo ? <AttImg att={s.photo} alt="" className="sect-cover" /> : null}
        {facts.length ? <dl className="kv">{facts.map(([l, v]) => <div key={l}><dt>{l}</dt><dd>{v}</dd></div>)}</dl> : null}
        {kids.length ? <section><h3>↳ Sub-localities ({kids.length})</h3><p>{kids.map((x: any) => <button key={x.id} type="button" className="tag sect-chip" onClick={() => onOpenSect(x)}>{sectLabel(x)}</button>)}</p></section> : null}
        {borders.length ? <section><h3>🧭 Borders with ({borders.length})</h3><p>{borders.map((x: any) => <button key={x.id} type="button" className="tag sect-chip" onClick={() => onOpenSect(x)}>{sectLabel(x)}</button>)}</p></section> : null}
        {IN_SECT.map(([k, ic, label], i) => {
          const rows = list(k).filter((r: any) => inIt(r).length).sort((a: any, b: any) => String(a.name || '').localeCompare(String(b.name || '')));
          return (
            <section key={k} className="sect-sec">
              <h3>{ic} {label.toUpperCase()} <span className="mu">({counts[i]})</span></h3>
              {rows.length ? (
                <ul>{rows.map((r: any) => {
                  const where = inIt(r).filter((id) => id !== String(s.id)).map((id) => byId(id)?.name).filter(Boolean);
                  const dd = dist.on ? dist.get(r) : undefined;
                  return (
                    <li key={r.id}>
                      <button type="button" className="lk withpic" onClick={() => onOpenItem(k, r)}>{r.photo ? <AttImg att={r.photo} alt="" className="logo" /> : null}{r.name || 'Untitled'}</button>
                      {where.length ? <small className="mu"> · in {where.join(', ')}</small> : null}
                      {dd ? <small className="mu"> · {fmtDist(dd)}</small> : null}
                    </li>
                  );
                })}</ul>
              ) : <p className="mu">None yet.</p>}
            </section>
          );
        })}
        {s.notes ? <section><h3>🗒️ Notes</h3><RichText text={String(s.notes)} /></section> : null}
        <Comments k="sect" id={s.id} name={String(s.name || 'it')} />
      </div>
    </FullView>
  );
}

/**
 * 📍 A sector / locality without an Address gets one from Google: "name, city" searched, saved as a Google Maps link to it;
 * then its empty city / state / country / PIN are filled from there. Each is tried once on this device (a miss isn't retried).
 */
const LOC_TRIED = 'lifemgr-sect-loc-tried';
export function useAutoSectLoc() {
  const { patch } = useStore();
  const fillRegion = useFillRegion();
  const tried = () => { try { return new Set<string>(JSON.parse(localStorage.getItem(LOC_TRIED) || '[]')); } catch { return new Set<string>(); } };
  const mark = (key: string) => { const t = tried(); t.add(key); try { localStorage.setItem(LOC_TRIED, JSON.stringify([...t].slice(-2000))); } catch {} };
  return async (r: any) => {
    if (!r?.name || String(r.loc || '').trim()) return;
    const q = [String(r.name).trim(), String(r.city || '').trim()].filter(Boolean).join(', ');
    const key = `${r.id}|${q.toLowerCase()}`;
    if (tried().has(key)) return;
    mark(key);
    const link = await googleMapsLinkFor(q);
    if (!link) return;
    patch('sect', r.id, { loc: link });
    // only the empty ones: a typed city stays
    await fillRegion('sect', { ...r, loc: link }, { ...r, loc: link });
  };
}

/** 📍 Any place's own page: its photo, every filled-in detail, how far and which way it is, and its sector (opens that page). */
/** 🎯 an organization's lead status as a chip: 🔥 Hot lead, 🧊 Cold lead, 🛒 Customer… */
export function LeadChip({ v }: { v: any }) {
  const st = String(leadStatus(v) || '').split(' › ').pop() || '';
  if (!st) return null;
  return <span className={'tag lead-chip lead-' + st.toLowerCase().replace(/\s+/g, '-')}>{`${leadIc(st)} ${st}`.trim()}</span>;
}

function LinkExistingBudgetItems({ place, here, onClose }: {
  place: string;
  here: (row: any) => boolean;
  onClose: () => void;
}) {
  const { list, patch, transaction } = useStore();
  const scoped = useScopedList();
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const available = scoped('bud').filter((item) => !item.arch && !here(item));
  const matches = available.filter((item) => keyOf(item.name).includes(keyOf(query)));
  const save = () => {
    const items = available.filter((item) => selected.includes(String(item.id)));
    const places = new Map(list('plc').map((row) => [String(row.id), row]));
    const touched = new Set<string>();
    const apply = () => {
      for (const item of items) {
        const changes = { plc: place, room: '' };
        patch('bud', item.id, { ...changes, edited: new Date().toISOString() });
        for (const [id, next] of fromBudget(item, { ...item, ...changes }, [...places.values()])) {
          const key = String(id);
          places.set(key, { ...places.get(key), items: next });
          touched.add(key);
        }
      }
      for (const key of touched) {
        const row = places.get(key);
        patch('plc', row.id, { items: row.items });
      }
    };
    if (transaction) transaction(apply); else apply();
    onClose();
  };
  return (
    <Popup title="Link existing budget items" onClose={onClose}>
      <label>Search budget items<input type="search" autoFocus value={query} onChange={(e) => setQuery(e.target.value)} /></label>
      {matches.length ? <div className="ms">
        {matches.map((item) => {
          const id = String(item.id);
          const current = placeTitle(list, item.plc || (item.room ? `room:${item.room}` : ''));
          return <label key={id}><input type="checkbox" checked={selected.includes(id)} onChange={(e) => {
            setSelected((values) => e.target.checked ? [...values, id] : values.filter((value) => value !== id));
          }} /> {item.name || 'Untitled item'}{current ? <small className="mu"> · Move from {current}</small> : null}</label>;
        })}
      </div> : <p className="mu">{available.length ? 'No matching budget items.' : 'No other budget items available.'}</p>}
      <div className="modal-act">
        <button type="button" className="fclear" onClick={onClose}>Cancel</button>
        <button type="button" className="btn" onClick={save} disabled={!selected.length}>Link selected items</button>
      </div>
    </Popup>
  );
}

export function PlacePage({ k, r, dist, onClose, onEdit, onOpenSect }: { k: string; r: any; dist: ReturnType<typeof usePlaceDistances>; onClose: () => void; onEdit: () => void; onOpenSect: (s: any) => void }) {
  const { list, readOnly } = useStore();
  const [linking, setLinking] = useState(false);
  const scoped = useScopedList();
  const legacyItems = new Set(([] as string[]).concat(r.items || []).map((key) => String(key).split('@')[0]));
  const here = (item: any) => item.plc ? String(item.plc) === String(r.id) : !item.room && legacyItems.has(`bud:${item.id}`);
  const budgetItems = k === 'plc' ? scoped('bud').filter(here) : [];
  const shown = (f: Field): ReactNode => {
    const v = r[f.n];
    if (v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length) || f.t === 'file') return null;
    if (f.t === 'checkbox') return v ? 'Yes' : null;
    if (f.t === 'ref') {
      const ids = ([] as any[]).concat(v).map(String);
      const rows = ids.map((id) => list(f.ref!).find((x: any) => String(x.id) === id)).filter(Boolean);
      if (f.ref === 'sect') return rows.map((x: any) => <button key={x.id} type="button" className="tag sect-chip" onClick={() => onOpenSect(x)}>{sectLabel(x)}</button>);
      return rows.map((x: any) => (f.rl ? f.rl(x) : x.name || x.title)).join(', ') || null;
    }
    if (f.t === 'tags') return ([] as any[]).concat(v).map((t: string) => <span key={t} className="tag">#{t}</span>);
    if (f.t === 'number' && f.m) return money(+v);
    if (Array.isArray(v)) return v.join(', ');
    if (f.maps || /^https?:\/\//.test(String(v))) return <LinkText text={String(v)} />;
    return String(v);
  };
  const d = dist.on ? dist.get(r) : undefined;
  const fields = C[k].f.filter((f) => f.n !== 'notes' && f.n !== 'items' && f !== C[k].f[0]);
  // 📏 how far and 🧭 which way it is from you, right under its name
  const dir = d?.to && dist.here ? compass(dist.here, d.to) : '';
  const far: [string, string, ReactNode][] = [
    ['__dist', '📏 Distance', !dist.has(r) ? <span className="mu">Add its address to see how far it is</span>
      : !dist.on ? <button type="button" className="lk" onClick={dist.enable}>📍 Show distance from me</button>
      : d === undefined ? <span className="mu">Working it out…</span>
      : d === null ? <span className="mu">Couldn’t work it out (check the Google Maps key in Settings)</span>
      : <b title={d.approx ? 'Straight line (Google couldn’t give the road distance)' : 'By road, from where you are now'}>{fmtDist(d)}{d.approx ? <span className="mu" style={{ fontWeight: 400 }}> (straight line)</span> : null}</b>],
    ['__dir', '🧭 Direction', dir ? <span>{COMPASS_IC[dir]} {dir} of you</span> : dist.on && dist.has(r) && d === undefined ? <span className="mu">Working it out…</span> : null],
  ];
  const facts = [...far.filter(([, , v]) => v !== null).map(([n, l, v]) => [{ n, ic: '', l } as unknown as Field, v] as const), ...fields.map((f) => [f, shown(f)] as const).filter(([, v]) => v !== null)];
  const name = String(r.title || r.name || 'Untitled');
  return (
    <FullView title={name} onClose={onClose} onEdit={onEdit}>
      <div className="sect-page">
        {r.photo ? <AttImg att={r.photo} alt="" className="sect-cover" /> : null}
        {facts.length ? <dl className="kv">{facts.map(([f, v]) => <div key={f.n}><dt>{f.ic} {f.l}</dt><dd>{v}</dd></div>)}</dl> : <p className="mu">No details yet: ✏️ Edit to add some.</p>}
        <PicStrip pics={r.pics} alt={name} />
        {r.notes ? <section><h3>🗒️ Notes</h3><RichText text={String(r.notes)} /></section> : null}
        {k === 'plc' ? <section>
          <h3>💰 Budget items</h3>
          {budgetItems.length ? <ul>{budgetItems.map((item) => <li key={item.id}>{item.name}</li>)}</ul> : null}
          {readOnly ? null : <button type="button" className="fclear" onClick={() => setLinking(true)}>🔗 Link existing budget items</button>}
          {linking ? <LinkExistingBudgetItems place={String(r.id)} here={here} onClose={() => setLinking(false)} /> : null}
        </section> : null}
        <Comments k={k} id={r.id} name={name} />
      </div>
    </FullView>
  );
}

/**
 * 📥 Import into a Places tab: an Excel / CSV file, cells pasted from Google Sheets or Excel, or a Google Sheets link
 * (shared as "anyone with the link"). Columns are matched to fields by their headings (change any), with a preview.
 */
/**
 * 🖼️ An image link from a sheet as a row's photo / logo: a copy kept in the app when the site lets it be fetched (so a link
 * that expires, like a Notion file's, still shows), else the link itself.
 */
async function imageFromLink(url: string, id: string): Promise<any> {
  try {
    const res = await fetch(url);
    const blob = await res.blob();
    if (!res.ok || !blob.type.startsWith('image/')) throw new Error();
    const file = new File([blob], linkName(url) || 'logo', { type: blob.type });
    const { data } = await shrinkImage(file);
    const meta = { id, name: file.name, type: blob.type === 'image/png' ? 'image/png' : 'image/jpeg' };
    await attDB.put({ ...meta, data });
    return meta;
  } catch { return { id, name: linkName(url), type: 'link', url }; }
}

/**
 * 📥 Rows from Excel, CSV, a Google Sheet or pasted cells into list `k`. `defaults` go on every new row; with `bizPick`
 * you tick which businesses / jobs they're for (a name already there is added to those too, and gets a missing logo).
 */
export function PlacesImport({ k, label, defaults, bizPick, askAll }: { k: string; label: string; defaults?: Record<string, any>; bizPick?: string[]; askAll?: string[] }) {
  const { list, add, patch } = useStore();
  // 🏢 the businesses / jobs picked for the new rows (bizPick: those ticked to start with)
  const owners: [string, string][] = bizPick ? [...list('biz').map((b: any) => [String(b.id), `🏢 ${b.name || 'Business'}`] as [string, string]), ...list('wk').map((j: any) => [`wk:${j.id}`, `💼 ${jobLabel(j)}`] as [string, string])] : [];
  const [forBiz, setForBiz] = useState<string[]>(bizPick || []);
  // ✏️ one value for every row (e.g. a vendor's business nature), unless the sheet has a column for it
  const [all, setAll] = useState<Record<string, string>>({});
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<any[][] | null>(null);
  const [map, setMap] = useState<string[]>([]);
  const [paste, setPaste] = useState('');
  const [link, setLink] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const takeRows = (all: any[][]) => {
    const [head = [], ...body] = all.filter((r) => r.some((c) => String(c ?? '').trim()));
    if (!body.length) { setMsg('No rows found under the headings.'); return; }
    setRows([head, ...body]); setMap(head.map((h: any) => matchField(k, String(h ?? '')))); setMsg('');
  };
  const sheetRows = async (data: ArrayBuffer | string) => {
    const X = await loadXlsx();
    const wb = typeof data === 'string' ? X.read(data, { type: 'string', cellDates: true }) : X.read(data, { cellDates: true });
    return X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: true, defval: '' }) as any[][];
  };
  const fromFile = async (f: File) => { setBusy(true); try { takeRows(await sheetRows(await f.arrayBuffer())); } catch { setMsg('Couldn’t read that file. Use an Excel (.xlsx) or CSV file.'); } setBusy(false); };
  const fromLink = async () => {
    const url = sheetCsvUrl(link);
    if (!url) { setMsg('That isn’t a Google Sheets link.'); return; }
    setBusy(true);
    try { const r = await fetch(url); if (!r.ok) throw new Error(); takeRows(await sheetRows(await r.text())); }
    catch { setMsg('Couldn’t open that sheet. Share it as “Anyone with the link can view”, or copy its cells and paste them below.'); }
    setBusy(false);
  };
  // a linked pick (sector, road, organization, place…) by its name; a new name is added to that list
  const made = new Map<string, string>();
  const bare = (t: string) => t.replace(/\s*\([^)]*\)\s*$/, '').trim();
  const pick = (ref: string, text: string) => {
    const nf = C[ref].f[0].n, t = keyOf(bare(text));
    const hit = list(ref).find((x: any) => keyOf(x[nf]) === t || (ref === 'sect' && keyOf(sectLabel(x)) === keyOf(text)));
    if (hit) return String(hit.id);
    if (made.has(`${ref}|${t}`)) return made.get(`${ref}|${t}`)!;
    const id = Date.now() + Math.floor(Math.random() * 1e6);
    add(ref, { id, [nf]: bare(text), created: new Date().toISOString() });
    made.set(`${ref}|${t}`, String(id));
    return String(id);
  };
  const nameN = nameFieldOf(k);
  const preview = rows ? buildRows(k, rows.slice(1), map, list(k), () => 'x') : null;
  const doImport = async () => {
    if (!rows) return;
    setBusy(true);
    const { rows: out, skipped, again } = buildRows(k, rows.slice(1), map, list(k), pick);
    const now = Date.now(), at = new Date().toISOString();
    const files = C[k].f.filter((f) => f.t === 'file');
    const allSet = Object.fromEntries(Object.entries(all).filter(([, v]) => v.trim()).map(([n, v]) => [n, v.trim()]));
    const extra = { ...(defaults || {}), ...(bizPick && forBiz.length ? { share: 'Work', biz: forBiz } : {}), ...allSet };
    // a photo / logo link becomes a copy kept in the app (or the link)
    const withFiles = async (r: any, id: number) => { for (const f of files) if (r[f.n]?.__link) r[f.n] = await imageFromLink(r[f.n].__link, `${k}-${id}-${f.n}`); return r; };
    for (let i = 0; i < out.length; i++) add(k, { id: now + i, ...extra, ...(await withFiles(out[i], now + i)), created: at });
    // already there: added to the picked businesses / jobs, and a missing logo filled in
    let updated = 0;
    const nameN0 = nameFieldOf(k);
    for (const r of again) {
      const ex = list(k).find((x: any) => keyOf(x[nameN0]) === keyOf(r[nameN0]));
      if (!ex) continue;
      const ch: any = {};
      if (bizPick && forBiz.length) { const ids = [...new Set([...bizIds(ex), ...forBiz])]; if (ids.length !== bizIds(ex).length) { ch.biz = ids; if (ex.share !== 'Both') ch.share = 'Work'; } }
      for (const f of files) if (!ex[f.n] && r[f.n]?.__link) ch[f.n] = await imageFromLink(r[f.n].__link, `${k}-${ex.id}-${f.n}`);
      // the value picked for all, where it has none yet
      Object.entries(allSet).forEach(([n, v]) => { if (!String(ex[n] ?? '').trim()) ch[n] = v; });
      if (Object.keys(ch).length) { patch(k, ex.id, { ...ch, edited: at }); updated++; }
    }
    setBusy(false);
    setMsg(`Added ${out.length} ✓${updated ? ` · ${updated} already there, updated` : ''}${skipped - updated > 0 ? ` · ${skipped - updated} skipped (no name, or already there)` : ''}`); setRows(null); setPaste(''); setLink('');
  };
  // a photo / logo column can be matched too (image links)
  const fields = C[k].f.filter((f) => (f.t !== 'file' || f.img) && !f.derive);
  return (
    <>
      <button type="button" className="fclear imp-btn" onClick={() => { setOpen(true); setMsg(''); }}>📥 Import from Excel / Google Sheets</button>
      {open ? (
        <Popup title={`📥 Import ${label}`} onClose={() => { setOpen(false); setRows(null); }}>
          {!rows ? (
            <div className="imp">
              <p className="mu" style={{ marginTop: 0 }}>The first row should be the headings (e.g. Name, City, Address, In sector / locality). Each column is matched to a field; you can change any before adding.</p>
              <label>📗 Excel or CSV file<input type="file" accept=".xlsx,.xls,.csv,text/csv" onChange={(e) => { const f = e.target.files?.[0]; if (f) void fromFile(f); }} /></label>
              <label>🔗 Google Sheets link<span className="imp-row"><input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://docs.google.com/spreadsheets/d/…" /><button type="button" className="fclear" disabled={!link.trim() || busy} onClick={fromLink}>Open</button></span></label>
              <label>📋 Or paste cells (copied from Google Sheets or Excel)<textarea rows={6} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder={'Name\tCity\tAddress'} /></label>
              <button type="button" className="btn" disabled={!paste.trim() || busy} onClick={() => takeRows(rowsFromPaste(paste))}>Next →</button>
            </div>
          ) : (
            <div className="imp">
              <p className="mu" style={{ marginTop: 0 }}>{rows.length - 1} row{rows.length === 2 ? '' : 's'} found. Match each column:</p>
              <div className="imp-map">
                {rows[0].map((h: any, i: number) => (
                  <label key={i}><span>{String(h || `Column ${i + 1}`)} <small className="mu">e.g. {String(rows[1]?.[i] ?? '').slice(0, 30)}</small></span>
                    <select aria-label={`Field for ${String(h || `column ${i + 1}`)}`} value={map[i] || ''} onChange={(e) => setMap((m) => m.map((x, j) => (j === i ? e.target.value : x)))}>
                      <option value="">— Leave out</option>
                      {fields.map((f) => <option key={f.n} value={f.n}>{f.t === 'file' ? `🖼️ ${f.l} (photo: image links)` : `${f.ic} ${f.l}`}</option>)}
                    </select>
                  </label>
                ))}
              </div>
              {!map.includes(nameN) ? <p style={{ color: 'var(--rd)' }}>Pick which column is the {(C[k].f.find((f) => f.n === nameN)?.l || 'name').toLowerCase()}.</p> : <p className="mu">{preview!.rows.length} to add{preview!.skipped ? ` · ${preview!.skipped} skipped (no name, or already there)` : ''}. New sectors, roads or organizations named in it are added to their lists.</p>}
              {(askAll || []).map((n) => {
                const f = C[k].f.find((x) => x.n === n);
                if (!f || map.includes(n)) return null;
                const opts = [...new Set([...((f.o || []) as string[]), ...list(k).map((r: any) => String(r[n] || '').trim()).filter(Boolean)])];
                return (
                  <label key={n} className="imp-all">{f.ic} {f.l} for all of them
                    <input list={`imp-all-${n}`} value={all[n] || ''} onChange={(e) => setAll((x) => ({ ...x, [n]: e.target.value }))} placeholder="Pick or type one (blank: leave it)" />
                    <datalist id={`imp-all-${n}`}>{opts.map((o) => <option key={o} value={o} />)}</datalist>
                  </label>
                );
              })}
              {bizPick && owners.length ? (
                <fieldset className="imp-biz">
                  <legend>🏢 For which businesses / jobs</legend>
                  {owners.map(([id, label]) => {
                    const logo = workOptionLogo(list, id);
                    return <label key={id}><input type="checkbox" checked={forBiz.includes(id)} onChange={(e) => setForBiz((x) => (e.target.checked ? [...x, id] : x.filter((y) => y !== id)))} />
                      {logo ? <AttImg att={logo} alt="" className="logo" /> : null} {label}
                    </label>;
                  })}
                  {preview!.again.length ? <small className="mu">{preview!.again.length} already in your list: they’re added to these too, and get the logo if they have none.</small> : null}
                </fieldset>
              ) : null}
              <div className="modal-act">
                <button type="button" className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} onClick={() => setRows(null)}>← Back</button>
                <button type="button" className="btn" disabled={busy || !map.includes(nameN) || !(preview!.rows.length || (bizPick && preview!.again.length))} onClick={() => void doImport()}>{busy ? 'Adding…' : `Add ${preview!.rows.length}${bizPick && preview!.again.length ? ` · update ${preview!.again.length}` : ''}`}</button>
              </div>
            </div>
          )}
          {msg ? <p role="status">{msg}</p> : null}
        </Popup>
      ) : null}
    </>
  );
}

/**
 * 🗺️ Map: your places on a Google map, with you (the blue dot); a pin opens a little card, and its name the place's page.
 * One map is loaded for the whole visit and reused (lib/gmap); places use the positions already found for distances.
 */
export function PlacesMap({ rows, dist, nameOf, iconOf, onOpen }: { rows: any[]; dist: ReturnType<typeof usePlaceDistances>; nameOf: (r: any) => string; iconOf?: (r: any) => string; onOpen: (r: any) => void }) {
  const { S } = useStore();
  const box = useRef<HTMLDivElement>(null);
  const [err, setErr] = useState('');
  const key = String(S.prof?.gmapsKey || process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY || '').trim();
  const pts = dist.on && dist.here ? rows.map((r) => { const d = dist.get(r); return d?.to ? { r, d } : null; }).filter(Boolean) as { r: any; d: Dist }[] : [];
  const sig = pts.map((p) => `${p.r.__k || ''}${p.r.id}:${p.d.to!.lat},${p.d.to!.lon}`).join('|') + (dist.here ? `@${dist.here.lat},${dist.here.lon}` : '');
  const open = useRef(onOpen); open.current = onOpen;
  useEffect(() => {
    if (!dist.here || !box.current) return;
    let live = true;
    (async () => {
      try {
        const { g, el, map, marks, info } = await sharedMap(key, { lat: dist.here!.lat, lng: dist.here!.lon });
        if (!live || !box.current) return;
        box.current.appendChild(el);
        marks.forEach((m) => m.setMap(null)); marks.length = 0;
        const bounds = new g.LatLngBounds();
        const me = new g.Marker({ map, position: { lat: dist.here!.lat, lng: dist.here!.lon }, title: 'You', zIndex: 999, icon: { path: g.SymbolPath.CIRCLE, scale: 8, fillColor: '#1a73e8', fillOpacity: 1, strokeColor: '#fff', strokeWeight: 3 } });
        marks.push(me); bounds.extend(me.getPosition());
        pts.forEach((p) => {
          const m = new g.Marker({ map, position: { lat: p.d.to!.lat, lng: p.d.to!.lon }, title: nameOf(p.r), label: iconOf ? { text: iconOf(p.r), fontSize: '16px' } : undefined });
          m.addListener('click', () => {
            const card = document.createElement('div');
            card.className = 'gmap-card';
            const b = document.createElement('button');
            b.type = 'button'; b.className = 'lk'; b.textContent = nameOf(p.r);
            b.onclick = () => { info.close(); open.current(p.r); };
            const sm = document.createElement('div'); sm.className = 'mu'; sm.textContent = `${fmtDist(p.d)}${dist.here ? ` · ${compass(dist.here, p.d.to!)}` : ''}`;
            card.append(b, sm);
            info.setContent(card); info.open({ map, anchor: m });
          });
          marks.push(m); bounds.extend(m.getPosition());
        });
        if (pts.length) map.fitBounds(bounds, 48); else { map.setCenter({ lat: dist.here!.lat, lng: dist.here!.lon }); map.setZoom(13); }
        setErr('');
      } catch (e: any) { if (live) setErr(String(e?.message || e)); }
    })();
    const holder = box.current;
    return () => { live = false; const el = holder?.querySelector('.gmap-el'); if (el) el.remove(); };
  }, [sig, key]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!dist.on) return <Empty><button type="button" className="fclear" onClick={dist.enable}>📍 Show distances from where I am</button> to see your places on the map.</Empty>;
  if (!dist.here) return <Empty>{dist.err || 'Finding where you are…'}</Empty>;
  const noLoc = rows.filter((r) => !dist.has(r)).length, placing = rows.filter((r) => dist.has(r) && dist.get(r) === undefined).length;
  return (
    <div className="card gmap">
      {err ? <p style={{ color: 'var(--rd)', margin: '0 0 8px' }}>🗺️ {err === 'No Google Maps key' ? 'Add a Google Maps API key in Settings › 🗺️ Google Maps to see the map.' : `${err}: check that the Maps JavaScript API is on for your Google Maps key.`}</p> : null}
      <div ref={box} className="gmap-box" />
      <p className="mu" style={{ margin: '6px 0 0', fontSize: 12 }}>{pts.length} on the map{placing ? ` · ${placing} still being placed` : ''}{noLoc ? ` · ${noLoc} without a location` : ''}. Click a pin for its name and distance; its name opens its page.</p>
    </div>
  );
}

/** 🔎 Places within a distance, and / or in some directions, from you. */
const WITHIN: [number, string][] = [[0, 'Any distance'], [500, 'Within 500 m'], [1000, 'Within 1 km'], [2000, 'Within 2 km'], [5000, 'Within 5 km'], [10000, 'Within 10 km'], [20000, 'Within 20 km'], [50000, 'Within 50 km']];
const DIRS: [string, string][] = [['North', 'N'], ['North East', 'NE'], ['East', 'E'], ['South East', 'SE'], ['South', 'S'], ['South West', 'SW'], ['West', 'W'], ['North West', 'NW']];
function NearFilters({ within, dirs, onChange }: { within: number; dirs: string[]; onChange: (within: number, dirs: string[]) => void }) {
  return (
    <div className="near-filters" role="group" aria-label="Distance and direction filters">
      <select aria-label="Distance" value={within} onChange={(e) => onChange(+e.target.value, dirs)} className={within ? 'set' : undefined}>
        {WITHIN.map(([m, l]) => <option key={m} value={m}>📏 {l}</option>)}
      </select>
      <span className="near-dirs" role="group" aria-label="Direction">
        {DIRS.map(([d, s]) => <button key={d} type="button" aria-pressed={dirs.includes(d)} className={dirs.includes(d) ? 'on' : ''} title={d} onClick={() => onChange(within, dirs.includes(d) ? dirs.filter((x) => x !== d) : [...dirs, d])}>{COMPASS_IC[d]} {s}</button>)}
      </span>
      {within || dirs.length ? <button type="button" className="fclear" onClick={() => onChange(0, [])}>✕ Clear</button> : null}
    </div>
  );
}

/** 📏 Above Places: distances on / off, where "here" is (your device, or a place you set), and a box to set it. */
function DistBar({ dist }: { dist: ReturnType<typeof usePlaceDistances> }) {
  const [setting, setSetting] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const text = String(new FormData(e.currentTarget).get('here') || '').trim();
    if (!text) return;
    setBusy(true); const m = await dist.setMine(text); setBusy(false); setErr(m); if (!m) setSetting(false);
  };
  const box = setting || (dist.on && !!dist.err && !dist.here) ? (
    // 🔎 Google suggestions while typing, like any address box
    <form className="dist-set" onSubmit={save}>
      <span className="dist-set-box"><AddressInput f={{ n: 'here', l: 'Your location', ic: '📍', t: 'text', maps: true, ph: 'Where are you? e.g. Cyber City, Gurugram' } as any} initial="" /></span>
      <button className="fclear" disabled={busy}>{busy ? 'Finding…' : '📍 Use this'}</button>
      {setting ? <button type="button" className="x" aria-label="Cancel" onClick={() => { setSetting(false); setErr(''); }}>✕</button> : null}
      {err ? <span style={{ color: 'var(--rd)' }}>{err}</span> : null}
    </form>
  ) : null;
  return (
    <div className="dist-bar">
      {!dist.on ? <><button type="button" className="fclear" onClick={dist.enable}>📍 Show distances from where I am</button><button type="button" className="fclear" onClick={() => setSetting(true)}>…or set my location</button></>
        : dist.err && !dist.here ? <span className="mu">📍 {dist.err} <button type="button" className="fclear" onClick={dist.refresh}>↻ Try again</button></span>
        : <span className="mu">📏 Distances from {dist.source ? <b>{dist.source}</b> : 'where you are'}{dist.busy ? ' (finding you…)' : ''}{dist.roadErr ? <> · <span title={dist.roadErr}>straight line (~): for road distances turn on the <b>Routes API</b> for your Google Maps key (Settings › 🗺️ Google Maps)</span></> : null}
          {' '}<button type="button" className="fclear" onClick={dist.refresh} title="Use where this device is now">↻ {dist.source ? 'Use my device' : 'Update'}</button>
          {setting ? null : <button type="button" className="fclear" onClick={() => setSetting(true)}>📍 Set my location</button>}</span>}
      {box}
    </div>
  );
}

/** 🗂️ Every place of every kind in one table: kind, name, sector / locality, road and distance; filter by kind, search, nearest first. */
/** 🗂️ places of every kind as a spreadsheet: kind, name, sector, road, city, address, location, distance, direction, notes */
export function placesSheet(rows: any[], list: (k: string) => any[], dist?: { on: boolean; here?: any; get: (r: any) => any }): Sheet {
  const sect = (r: any) => ([] as any[]).concat(r.sect ?? []).map((id) => { const x = list('sect').find((y: any) => String(y.id) === String(id)); return x ? sectLabel(x) : ''; }).filter(Boolean).join(', ');
  const road = (r: any) => (r.road ? list('road').find((x: any) => String(x.id) === String(r.road))?.name || '' : '');
  return {
    name: 'Everything',
    head: ['Kind', 'Name', 'Sector / locality', 'Road', 'City', 'State', 'Country', 'Address', 'Location', 'Distance', 'Direction', 'Notes'],
    rows: rows.map((r) => {
      const d = dist?.on ? dist.get(r) : undefined;
      return [r.__kind || '', r.__name || String(r.title || r.name || ''), sect(r), road(r), r.city || '', r.state || '', r.country || '', r.addr || '', r.loc || '', d ? fmtDist(d) : '', dist?.here && d?.to ? compass(dist.here, d.to) : '', String(r.notes || '').replace(/<[^>]+>/g, ' ').trim()];
    }),
  };
}
function AllPlaces({ rows, kinds, dist, onOpen, onPage, onEdited }: { rows: any[]; kinds: [string, string, string][]; dist: ReturnType<typeof usePlaceDistances>; onOpen: (r: any) => void; onPage?: (r: any) => void; onEdited: (kind: string, before: any, after: any) => void }) {
  const { list, patch, readOnly } = useStore();
  const cell = (row: any, label: string, fieldName: string, children: ReactNode, className?: string) => {
    const kind = row.__k;
    const config = C[kind];
    const field = config.f.find((item) => item.n === fieldName && !item.hide && !item.derive);
    if (!field || readOnly) return <td className={className}>{children}</td>;
    const editor = field.t === 'ref' ? field.many
      ? <RefMany f={field} initial={([] as any[]).concat(row[fieldName] || []).map(String)} />
      : <select name={fieldName} aria-label={label} defaultValue={String(row[fieldName] ?? '')} autoFocus>
          <option value="">—</option>
          {list(field.ref!).map((entry: any) => <option key={entry.id} value={entry.id}>{field.rl?.(entry) || entry.name}</option>)}
        </select>
      : <input name={fieldName} aria-label={label} defaultValue={String(row[fieldName] ?? '')} required={!field.opt} autoFocus />;
    return <InlineTableCell label={label} className={className} editor={editor} save={(form) => {
      const before = list(kind).find((item: any) => item.id === row.id);
      if (!before) return 'This place was deleted.';
      const data = new FormData(form);
      const value = field.many ? data.getAll(fieldName).map(String) : String(data.get(fieldName) || '').trim();
      if (!field.opt && !value.length) return `Enter ${label.toLowerCase()}.`;
      if (config.unique === fieldName && nameKey(value) && list(kind).some((item: any) =>
        item.id !== before.id && nameKey(item[fieldName]) === nameKey(value)
        && (!config.uniqueIn || String(item[config.uniqueIn] ?? '') === String(before[config.uniqueIn] ?? '')))) {
        return 'That name already exists.';
      }
      if (JSON.stringify(value) === JSON.stringify(before[fieldName])) return;
      const changes = { [fieldName]: value, edited: new Date().toISOString() };
      patch(kind, before.id, changes);
      onEdited(kind, before, { ...before, ...changes });
    }}>{children}</InlineTableCell>;
  };
  const [only, setOnly] = useState<string>('');
  const [q, setQ] = useState('');
  const [order, setOrder] = useState<'name' | 'asc' | 'desc'>('name');
  const [view, setView] = useState<'table' | 'dir' | 'map'>('table');
  const sectName = (r: any) => ([] as any[]).concat(r.sect ?? []).map((id) => { const x = list('sect').find((y: any) => String(y.id) === String(id)); return x ? sectLabel(x) : ''; }).filter(Boolean).join(', ');
  const roadName = (r: any) => (r.road ? list('road').find((x: any) => String(x.id) === String(r.road))?.name || '' : '');
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = rows.filter((r) => (!only || r.__k === only) && words.every((w) => `${r.__name} ${r.__kind} ${sectName(r)} ${roadName(r)} ${r.city || ''} ${r.addr || ''}`.toLowerCase().includes(w)));
  const m = (r: any) => { const d = dist.get(r); return d ? d.m : Infinity; };
  // 📌 pinned ones (pinned in their own tab) first
  shown.sort((a, b) => { const x = m(a), y = m(b); return (isPinned(b) ? 1 : 0) - (isPinned(a) ? 1 : 0) || (order === 'asc' ? x - y : order === 'desc' ? (x === Infinity || y === Infinity ? x - y : y - x) : 0) || a.__name.localeCompare(b.__name); });
  // ⬇️ Export (this tab's and the page's): the places shown, with what the table has and more
  const sheetRef = useRef<() => Sheet>(() => ({ name: '', head: [], rows: [] }));
  sheetRef.current = () => placesSheet(shown, list, dist);
  useEffect(() => registerSheet(() => sheetRef.current()), []);
  return (
    <>
      <div className="lbar" style={{ gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="🔎 Search every place" aria-label="Search every place" style={{ flex: 1, minWidth: 180 }} />
        <div className="vtog" role="group" aria-label="View">{([['table', '📋 Table'], ['dir', '🧭 By direction'], ['map', '🗺️ Map']] as const).map(([v, l]) => <button key={v} type="button" className={view === v ? 'on' : ''} aria-pressed={view === v} onClick={() => setView(v)}>{l}</button>)}</div>
        <select aria-label="Sort" value={order} onChange={(e) => setOrder(e.target.value as any)} style={{ width: 'auto' }}>
          <option value="name">Name (A → Z)</option><option value="asc">Distance (nearest first)</option><option value="desc">Distance (farthest first)</option>
        </select>
      </div>
      <div className="sub" role="radiogroup" aria-label="Kind" style={{ marginTop: 0 }}>
        <button type="button" role="radio" aria-checked={!only} className={!only ? 'on' : ''} onClick={() => setOnly('')}>All ({rows.length})</button>
        {kinds.map(([k, ic, l]) => { const n = rows.filter((r) => r.__k === k).length; return n ? <button key={k} type="button" role="radio" aria-checked={only === k} className={only === k ? 'on' : ''} onClick={() => setOnly(only === k ? '' : k)}>{ic} {l} ({n})</button> : null; })}
      </div>
      {view === 'map' && shown.length ? <PlacesMap rows={shown} dist={dist} nameOf={(r) => r.__name} iconOf={(r) => r.__ic} onOpen={onPage || onOpen} />
        : view === 'dir' && shown.length ? <DirectionMap rows={shown} dist={dist} nameOf={(r) => r.__name} kindOf={(r) => r.__kind} iconOf={(r) => r.__ic} onOpen={onPage || onOpen} /> : !shown.length ? <Empty>{rows.length ? 'Nothing matches.' : 'No places yet: add them in their tabs (Places, Office buildings, Hotels…).'}</Empty> : (
        <div className="card tw"><table className="freeze all-places">
          <thead><tr><th className="selcol" aria-label="Kind icon" /><th className="tname">📍 Name<span className="th-copy"><CopyBtn text={shown.map((r) => r.__name).filter(Boolean).join('\n')} label={`Copy all ${shown.length.toLocaleString('en-IN')} names, top to bottom`} /></span></th><th>🧩 Kind</th><th>🏘️ Sector / locality</th><th>🛣️ Road</th><th>📏 Distance</th><th>🧭 Direction</th></tr></thead>
          <tbody>{shown.map((r, i) => {
            const d = dist.on ? dist.get(r) : undefined;
            // 📌 pinned ones in their own section, as in each tab
            const pinN = shown.filter(isPinned).length;
            const head = !pinN || pinN === shown.length ? '' : i === 0 && isPinned(r) ? `📌 Pinned (${pinN})` : i > 0 && isPinned(shown[i - 1]) && !isPinned(r) ? `Everything else (${shown.length - pinN})` : '';
            return (
              <Fragment key={`${r.__k}:${r.id}`}>{head ? <tr className="hdivrow"><td colSpan={99}><div className="hdiv pin-div" role="separator"><span>{head}</span></div></td></tr> : null}
              <tr style={{ cursor: 'pointer' }} onClick={(e) => {
                if (!(e.target as HTMLElement).closest('[data-cell-editable], button')) onOpen(r);
              }}>
                <td className="selcol" aria-hidden="true">{r.__ic}</td>
                {cell(r, 'Name', nameFieldOf(r.__k), <span className="withpic">{r.photo ? <AttImg att={r.photo} alt="" className="logo" /> : null}<b>{r.__name || '—'}</b>
                  <button type="button" className="x name-open" aria-label={`Open ${r.__name}`} onClick={() => onOpen(r)}>📄</button>
                </span>, 'tname')}
                <td>{r.__kind}</td>{cell(r, 'Sector / locality', 'sect', sectName(r) || '—')}{cell(r, 'Road', 'road', roadName(r) || '—')}
                <td>{!dist.on ? <span className="mu">—</span> : !dist.has(r) ? <span className="mu" title="No location saved">—</span> : d === undefined ? <span className="mu">…</span> : d === null ? <span className="mu">?</span> : <b>{fmtDist(d)}</b>}</td>
                <td>{dist.here && d?.to ? (() => { const c = compass(dist.here!, d.to!); return <span>{COMPASS_IC[c]} {c}</span>; })() : <span className="mu">—</span>}</td>
              </tr></Fragment>
            );
          })}</tbody>
        </table></div>
      )}
    </>
  );
}

export function Places() {
  const { list, patch, add, del } = useStore();
  // 🏷️ co-working brands typed before they were linked: matched to an organization by name (or added as one), once
  useEffect(() => {
    const vens = list('ven'), made = new Map<string, string>();
    list('cowork').forEach((r: any) => {
      const b = String(r.brand ?? '').trim();
      if (!b || vens.some((v: any) => String(v.id) === b)) return;
      const k = b.toLowerCase();
      let id = made.get(k) || vens.find((v: any) => String(v.name || '').trim().toLowerCase() === k)?.id;
      if (!id) { id = Date.now() + made.size; add('ven', { id, name: b, share: 'Work', created: new Date().toISOString() }); made.set(k, String(id)); }
      patch('cowork', r.id, { brand: String(id) });
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // ⚔️ "Is it?" → Competitor keeps a matching competitor row in Lists › Competitors (and removes it when unchecked).
  const syncPlaceCompetitor = async (k: string, r: any, before?: any) => {
    const isComp = ([] as string[]).concat(r.isit || []).includes('Competitor');
    const source = `${k}:${r.id}`;
    const comps = list('comp');
    const existing = comps.find((c: any) => String(c.source || '') === source) || (!before && comps.find((c: any) => !c.source && String(c.name || '').trim().toLowerCase() === String((r.title || r.name || '')).trim().toLowerCase()));
    if (!isComp) {
      if (existing && String(existing.source || '') === source) del('comp', existing.id);
      return;
    }
    const name = r.title || r.name || 'Competitor';
    const base: any = { name, web: r.web || '', side: 'Professional' };
    const photo = r.photo || r.logo;
    if (photo) base.logo = await copyAtt(photo, `comp-${existing?.id || Date.now()}-logo`, existing?.logo);
    else if (!existing) base.logo = null;
    if (existing) patch('comp', existing.id, { ...base, source, edited: new Date().toISOString() });
    else add('comp', { id: Date.now() + 3, created: new Date().toISOString(), ...base, source });
  };

  // city / state / country (for the filters) are worked out from the location after saving
  const locate = async (r: any, before?: any) => {
    // 📦 the budget items picked in What's here take this place (and ones taken out lose it)
    fromPlace(before, r, list('bud')).forEach(([id, plc]) => patch('bud', id, { plc }));
    fillRegion('plc', r, before);
    void syncPlaceCompetitor('plc', r, before);
  };
  // expenses linked to a place (Finance › Expenses › Place)
  const spent = (p: any) => list('exp').filter((e: any) => String(e.plc) === String(p.id));
  const [open, setOpen] = useState<any>(null);
  const extra: Extra[] = [{
    l: 'Spent here', ic: '💸',
    cell: (p) => { const e = spent(p); return e.length ? <b>{money(sumOf(e, 'amt'))} <span className="mu" style={{ fontWeight: 400 }}>· {e.length} expense{e.length === 1 ? '' : 's'}</span></b> : null; },
  }, {
    // Time Tracker entries with this place picked
    l: 'Time here', ic: '⏱️',
    cell: (p) => { const t = timeAtPlace(list, p.id); return t.length ? <button type="button" className="fclear" onClick={() => setOpen(p)}>⏱️ {fmtDur(totalMins(t))}</button> : null; },
  }];
  // 📍 Places, 🏘️ Sector / Locality, 🏢 Office buildings (each in a sector)
  const [tab, setTab] = useState<'ov' | 'plc' | 'city' | 'town' | 'sect' | 'bldg' | 'road' | 'soc' | 'hotel' | 'banq' | 'pg' | 'school' | 'mall' | 'metro' | 'chowk' | 'cowork' | 'room' | 'sport' | 'costudy' | 'houses'>('plc');
  const [pendingDatabasePlace, setPendingDatabasePlace] = useState<ReturnType<typeof takeFindInList>>(null);
  const categoryTabs: Partial<Record<typeof tab, { type: string; label: string; empty: string }>> = {
    sport: { type: SPORTS_AREA, label: 'Sports areas', empty: 'No sports areas yet: add one, e.g. a cricket ground, turf or swimming pool.' },
    costudy: { type: CO_STUDY_PLACE, label: 'Co-study (Library)', empty: 'No co-study places yet. Add a library or study space.' },
    houses: { type: 'House', label: 'Residential Houses', empty: 'No residential houses yet.' },
    town: { type: 'Town', label: 'Towns', empty: 'No towns yet. Add a town.' },
  };
  const categoryTab = categoryTabs[tab];
  const placeType = categoryTab?.type;
  const tk = placeType || tab === 'city' ? 'plc' : tab;
  const [openRoom, setOpenRoom] = useState<any>(null);
  const socsIn = (s: any) => list('soc').filter((x: any) => String(x.sect) === String(s.id));
  const roadsIn = (s: any) => list('road').filter((r: any) => ([] as any[]).concat(r.sects || []).map(String).includes(String(s.id)));
  // ↳ a sub-locality takes its parent's city: filled in when the parent is picked (if no city is typed), and on saving if still empty
  const parentOf = (id: any) => (id ? list('sect').find((x: any) => String(x.id) === String(id)) : undefined);
  const parentCity = (form: HTMLFormElement, name: string) => {
    if (name !== 'parent') return;
    const el = form.elements as any, box = el.namedItem('city') as HTMLInputElement | null, p = parentOf(el.namedItem('parent')?.value);
    if (box && p?.city && !box.value.trim()) setFieldValue(box, p.city);
  };
  const cityFromParent = (r: any) => { const p = parentOf(r.parent); if (p?.city && !String(r.city || '').trim()) patch('sect', r.id, { city: p.city }); };
  // a building's sectors: one or several (older ones saved a single id)
  const sectsOf = (b: any) => ([] as any[]).concat(b.sect ?? []).map(String).filter(Boolean);
  const inSect = (s: any) => list('bldg').filter((b: any) => sectsOf(b).includes(String(s.id)));
  // 🏛️ an office building's companies: picked on it, or (Organization) ones that name it as their office building
  // (one picked here but since moved to another building in its own form isn't counted here any more)
  const orgsIn = (b: any) => {
    const vens = list('ven'), here = (v: any) => !v.bldg || String(v.bldg) === String(b.id);
    const picked = ([] as any[]).concat(b.orgs || []).map(String).filter((id) => { const v = vens.find((x: any) => String(x.id) === id); return v && here(v); });
    return { ...b, orgs: [...new Set([...picked, ...vens.filter((v: any) => String(v.bldg) === String(b.id)).map((v: any) => String(v.id))])] };
  };
  const syncOrgs = (b: any, before?: any) => {
    const now = ([] as any[]).concat(b.orgs || []).map(String), was = ([] as any[]).concat(before?.orgs || []).map(String);
    list('ven').forEach((v: any) => {
      const id = String(v.id);
      if (now.includes(id) && String(v.bldg) !== String(b.id)) patch('ven', v.id, { bldg: String(b.id) });
      else if (!now.includes(id) && was.includes(id) && String(v.bldg) === String(b.id)) patch('ven', v.id, { bldg: '' });
    });
  };
  // 📏 how far each place is from where you are (by road with the Google Maps key, else a straight line)
  const { S } = useStore();
  const autoSect = useAutoSect();
  const fillRegion = useFillRegion();
  const autoSectLoc = useAutoSectLoc();
  // 🗂️ everything that's a place, for the 📍 Places tab: places, office buildings, residentials, hotels, co-living / PG, schools, malls
  const KINDS = DATABASE_PLACE_KINDS;
  const allRows = KINDS.flatMap(([k, ic, l]) => list(k).filter((r: any) => !r.arch).map((r: any) => ({ ...r, __k: k, __ic: ic, __kind: l, __name: String(r.title || r.name || '') })));
  const [plcView, setPlcViewState] = useState<'all' | 'plc'>('all');
  // 🏘️ a sector / locality opened as its own page
  const [sectPage, setSectPage] = useState<any>(null);
  // ↳ the Sub-localities tab: the Sector / Locality list showing only those inside another (any depth)
  const [sectSub, setSectSub] = useState(false);
  // 🖼️ each tab has its own cover (📍 Places keeps the page's)
  useCoverTab('places:x', tab === 'sect' && sectSub ? 'subsect' : tab, 'plc');
  const sectApi = useRef<{ edit: (r: any) => void } | null>(null);
  // 📍 any other place opened as its own page (from By direction)
  const [placePage, setPlacePage] = useState<{ k: string; r: any } | null>(null);
  // 🔎 filters on distance (within) and direction from you, for every Places list; remembered on this device
  const [within, setWithinState] = useState(0);
  const [dirs, setDirsState] = useState<string[]>([]);
  useEffect(() => { try { const f = JSON.parse(localStorage.getItem('lifemgr-places-near') || '{}'); if (+f.within > 0) setWithinState(+f.within); if (Array.isArray(f.dirs)) setDirsState(f.dirs); } catch {} }, []);
  const saveNear = (w: number, d: string[]) => { setWithinState(w); setDirsState(d); try { localStorage.setItem('lifemgr-places-near', JSON.stringify({ within: w, dirs: d })); } catch {} };
  useEffect(() => { try { if (localStorage.getItem('lifemgr-places-view') === 'plc') setPlcViewState('plc'); } catch {} }, []);
  const setPlcView = (v: 'all' | 'plc') => { setPlcViewState(v); try { localStorage.setItem('lifemgr-places-view', v); } catch {} };
  useEffect(() => {
    const receive = () => {
      for (const [kind] of DATABASE_PLACE_KINDS) {
        const target = takeFindInList(kind);
        if (!target) continue;
        setPendingDatabasePlace(target);
        setSectSub(false);
        setTab(kind as typeof tab);
        if (kind === 'plc') setPlcView('plc');
        break;
      }
    };
    receive();
    window.addEventListener('lm-find', receive);
    return () => window.removeEventListener('lm-find', receive);
  }, []);
  useEffect(() => {
    if (!pendingDatabasePlace || pendingDatabasePlace.k !== tab
      || (pendingDatabasePlace.k === 'plc' && plcView !== 'plc')) return;
    const timer = window.setTimeout(() => {
      findInList(pendingDatabasePlace.k, pendingDatabasePlace.text, pendingDatabasePlace.id, pendingDatabasePlace.intent);
      setPendingDatabasePlace(null);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [pendingDatabasePlace, tab, plcView]);
  // 📄 a place opened from a sector's page (another tab's) is worked out too, so its page can say how far it is
  const dist = usePlaceDistances([...((tab === 'plc' && plcView === 'all') || tab === 'city' ? allRows : list(tk)), ...(placePage ? [placePage.r] : [])], String(S.prof?.gmapsKey || process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY || '').trim(), S.weatherLoc, S.prof?.defLoc);
  const distCol: Extra = { l: 'Distance', ic: '📏', after: tk === 'plc' ? 'title' : tab === 'bldg' ? 'addr' : 'name', cell: (r) => {
    if (!dist.on) return null;
    if (!dist.has(r)) return <span className="mu" title="Add its Google Maps location (or address) to see how far it is">—</span>;
    const d = dist.get(r);
    if (d === null) return <span className="mu" title="Couldn’t work it out: turn on the Routes API for your Google Maps key (Settings), or save its location as a Google Maps link">?</span>;
    if (d === undefined) return <span className="mu">…</span>;
    return <b title={d.approx ? 'Straight line (Google couldn’t give the road distance)' : 'By road, from where you are now'}>{fmtDist(d)}</b>;
  } };
  // 🧭 which way it is from you (from its coordinates)
  const dirOf = (r: any) => { const d = dist.get(r); return dist.here && d?.to ? compass(dist.here, d.to) : ''; };
  const dirCol: Extra = { l: 'Direction', ic: '🧭', after: tk === 'plc' ? 'title' : tab === 'bldg' ? 'addr' : 'name', cell: (r) => {
    if (!dist.on || !dist.has(r)) return null;
    const d = dirOf(r);
    return d ? <span title={`${d} of where you are`}>{COMPASS_IC[d]} {d}</span> : dist.get(r) === undefined ? <span className="mu">…</span> : null;
  } };
  // 💬 its comments: how many, and a tap opens its page at them
  const toComments = () => setTimeout(() => document.querySelector('.con-comments')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 150);
  const commentCol: Extra = { l: 'Comments', ic: '💬', cell: (r) => { const n = ([] as any[]).concat(r.comments || []).length; return <button type="button" className="fclear" title="Comments about it" onClick={(e) => { e.stopPropagation(); if (tab === 'sect') setSectPage(r); else setPlacePage({ k: tk, r }); toComments(); }}>💬 {n || 'Add'}</button>; } };
  // 🧭 the compass view, for any Places list
  const TAB_IC: Record<string, string> = { sport: '🏟️', costudy: '📚', plc: '📍', city: '🏙️', town: '🏘️', sect: '🏘️', bldg: '🏢', road: '🛣️', soc: '🏡', hotel: '🏨', banq: '🎉', pg: '🛏️', school: '🏫', mall: '🛍️', metro: '🚇', chowk: '🚦', cowork: '💻', room: '🛏️' };
  // a dot opens the place's page (a sector's own page), not the edit form
  const byDir = (nameOf: (r: any) => string) => ({ label: 'By direction', ic: '🧭', render: (rows: any[]) => <DirectionMap rows={rows} dist={dist} nameOf={nameOf} iconOf={() => TAB_IC[tab] || '📍'} onOpen={(r) => (tab === 'sect' ? setSectPage(r) : setPlacePage({ k: tk, r }))} /> });
  // 🗺️ the map view, for any Places list
  const byMap = (nameOf: (r: any) => string) => ({ label: 'Map', ic: '🗺️', render: (rows: any[]) => <PlacesMap rows={rows} dist={dist} nameOf={nameOf} iconOf={() => TAB_IC[tab] || '📍'} onOpen={(r) => (tab === 'sect' ? setSectPage(r) : setPlacePage({ k: tk, r }))} /> });
  // ↕ sort by distance: nearest or farthest first (ones without a distance last)
  const dm = (r: any) => { const d = dist.get(r); return d ? d.m : Infinity; };
  const distSorts: [string, string, (a: any, b: any) => number][] = [
    ['dist-asc', 'Distance (nearest first)', (a, b) => dm(a) - dm(b)],
    ['dist-desc', 'Distance (farthest first)', (a, b) => { const x = dm(a), y = dm(b); return x === Infinity || y === Infinity ? x - y : y - x; }],
  ];
  const nearOk = (r: any) => {
    if (!dist.on || (!within && !dirs.length)) return true;
    const d = dist.get(r);
    if (within && !(d && d.m <= within)) return false;
    if (dirs.length && !(d?.to && dist.here && dirs.includes(compass(dist.here, d.to)))) return false;
    return true;
  };
  // 🔎 distance / direction filters: in each list's ⚙️ Filters, and under the bar for Everything (no Filters panel there)
  const nearFilters = dist.on && dist.here ? <NearFilters within={within} dirs={dirs} onChange={saveNear} /> : <p className="mu" style={{ margin: '0 0 6px', fontSize: 13 }}>📏 To filter by distance or direction, turn on distances above.</p>;
  const distBar = <><DistBar dist={dist} />{tab === 'plc' && plcView === 'all' && dist.on && dist.here ? nearFilters : null}</>;
  // ✏️ the open tab's list, to edit a place from its page
  const curApi = useRef<{ k: string; edit: (r: any) => void } | null>(null);
  const pages = (<>
    {sectPage ? (() => { const cur = list('sect').find((x: any) => x.id === sectPage.id) || sectPage; return <SectorPage s={cur} dist={dist} onClose={() => setSectPage(null)} onEdit={() => { setSectPage(null); sectApi.current?.edit(cur); }} onOpenSect={(x) => setSectPage(x)} onOpenItem={(k, r) => { setSectPage(null); findInList(k, r.name || ''); setTab(k as any); }} />; })() : null}
    {placePage ? (() => { const cur = list(placePage.k).find((x: any) => x.id === placePage.r.id) || placePage.r; return <PlacePage k={placePage.k} r={cur} dist={dist} onClose={() => setPlacePage(null)} onOpenSect={(x) => { setPlacePage(null); setSectPage(x); }} onEdit={() => { setPlacePage(null); if (curApi.current?.k === placePage.k && placePage.k === tab) curApi.current.edit(cur); else { findInList(placePage.k, String(cur.title || cur.name || '')); if (placePage.k === 'plc') setPlcView('plc'); setTab(placePage.k as any); } }} />; })() : null}
  </>);
  // 📥 Import into the open tab (not Everything, which is every tab at once)
  const TAB_NAMES: Record<string, string> = { plc: 'places', city: 'places', town: 'towns', sport: 'sports areas', costudy: 'co-study places', houses: 'residential houses', sect: 'sectors / localities', bldg: 'office buildings', road: 'roads', soc: 'residential societies', hotel: 'hotels', banq: 'banquet halls / resorts', pg: 'co-living spaces / PGs', school: 'schools', mall: 'malls', metro: 'metro stations', chowk: 'chowks', cowork: 'co-working spaces', room: 'rooms' };
  // 📊 each tab's analytics, of the rows its filters show
  const anView = { label: 'Analytics', ic: '📊', render: (rows: any[]) => <PlacesAnalytics k={tk} rows={rows} dist={tab === 'room' ? undefined : dist} noun={TAB_NAMES[tab] || 'places'} /> };
  // ⬇️ Export each tab (Excel, PDF, CSV, Google Sheets): Overview gives every place of every kind
  const TAB_TITLES: Record<string, string> = { ov: 'Overview', sport: 'Sports', costudy: 'Co-study (Library)', houses: 'Residential Houses', plc: plcView === 'all' ? 'Everything' : 'Places', city: 'City', town: 'Town', sect: sectSub ? 'Sub-localities' : 'Sector - Locality', bldg: 'Office buildings', road: 'Roads', soc: 'Residential Society', hotel: 'Hotels', banq: 'Banquet halls - Resorts', pg: 'Co-living - PG', school: 'Schools', mall: 'Malls', metro: 'Metro stations', chowk: 'Chowks', cowork: 'Co-working', room: 'Rooms' };
  const exportBtn = <ListExport key={`x-${tab}-${plcView}-${sectSub}`} title={`Places - ${TAB_TITLES[tab] || 'Places'}`} sheet={tab === 'ov' ? () => placesSheet(allRows, list, dist) : undefined} />;
  const importBar = <div className="lbar" style={{ justifyContent: 'flex-end', gap: 6, margin: '0 0 6px' }}>{tab === 'ov' || tab === 'city' || placeType || (tab === 'plc' && plcView === 'all') ? null : <PlacesImport key={tab} k={tab} label={TAB_NAMES[tab] || 'places'} />}{exportBtn}</div>;
  const tabOn = (k: string) => (k === 'subsect' ? tab === 'sect' && sectSub : k === 'sect' ? tab === 'sect' && !sectSub : tab === k);
  const tabs = (<>{pages}{distBar}
    <div className="sub" role="tablist" aria-label="Place categories">
      {([['ov', '🗺️ Overview'], ['plc', `📍 Places (${list('plc').length})`], ['city', `🏙️ City (${new Set(allRows.map((r: any) => String(r.city || '').trim()).filter(Boolean)).size})`], ['town', `🏘️ Town (${list('plc').filter((r: any) => !r.arch && r.ptype === 'Town').length})`], ['costudy', `📚 Co-study (Library) (${list('plc').filter(isCoStudyPlace).length})`], ['sport', `🏟️ Sports (${list('plc').filter(isSportsArea).length})`], ['sect', `🏘️ Sector / Locality (${list('sect').length})`], ['subsect', `↳ Sub-localities (${list('sect').filter((x: any) => x.parent).length})`], ['bldg', `🏢 Office buildings (${list('bldg').length})`], ['road', `🛣️ Roads (${list('road').length})`], ['soc', `🏡 Residential Society (${list('soc').length})`], ['houses', `🏠 Residential Houses (${list('plc').filter((r: any) => !r.arch && r.ptype === 'House').length})`], ['hotel', `🏨 Hotels (${list('hotel').length})`], ['banq', `🎉 Banquet halls / resorts (${list('banq').length})`], ['pg', `🛏️ Co-living / PG (${list('pg').length})`], ['school', `🏫 Schools (${list('school').length})`], ['mall', `🛍️ Malls (${list('mall').length})`], ['metro', `🚇 Metro stations (${list('metro').length})`], ['chowk', `🚦 Chowks (${list('chowk').length})`], ['cowork', `💻 Co-working (${list('cowork').length})`], ['room', `🛏️ Rooms (${list('room').length})`]] as const).map(([k, l]) => (
        <button key={k} role="tab" aria-selected={tabOn(k)} className={tabOn(k) ? 'on' : ''} onClick={() => { setSectSub(k === 'subsect'); setTab(k === 'subsect' ? 'sect' : k); }}>{l}</button>
      ))}
    </div>
    {importBar}
  </>);
  // 📍 existing sectors without an Address: found with Google, one after another, while the Sector / locality tab is open
  useEffect(() => {
    if (tab !== 'sect') return;
    let live = true;
    (async () => { for (const r of list('sect')) { if (!live) return; if (!String(r.loc || '').trim()) await autoSectLoc(r); } })();
    return () => { live = false; };
  }, [tab]); // eslint-disable-line react-hooks/exhaustive-deps
  // 🧭 each sector's nearest neighbours from your list, placed with Google Maps (its location, else "name, city")
  const sectAt = useCoords(tab === 'sect' ? list('sect') : [], (x) => String(x.loc || '').trim() || [x.name, x.city].filter(Boolean).join(', '));
  const sectName = (id: any) => { const x = list('sect').find((y: any) => String(y.id) === String(id)); return x ? sectLabel(x) : ''; };
  const bordersCol: Extra = { l: 'Borders', ic: '🧭', cell: (s) => {
    const kept = ([] as any[]).concat(s.borders || []).map(String).filter((id) => sectName(id));
    const far = (id: string) => { const a = sectAt[String(s.id)], b = sectAt[id]; return a && b ? ` (${fmtDist({ m: lineMetres(a, b), approx: true })})` : ''; };
    // one per line: "Sector 4 (Gurugram) (~880 m)"
    if (kept.length) return <ul className="borders-list">{kept.map((id) => <li key={id}>🧭 {sectName(id)}<span className="mu">{far(id)}</span></li>)}</ul>;
    const near = nearestOf(String(s.id), sectAt);
    if (!near.length) return sectAt[String(s.id)] === undefined ? <span className="mu">…</span> : <span className="mu">—</span>;
    return <div className="borders-near"><span className="mu">Nearest:</span><ul className="borders-list mu">{near.map((x) => <li key={x.id}>{sectName(x.id)} ({fmtDist({ m: x.m, approx: true })})</li>)}</ul><button type="button" className="fclear" title="Keep these as its borders" onClick={(e) => { e.stopPropagation(); patch('sect', s.id, { borders: near.map((x) => x.id) }); }}>✓ Keep</button></div>;
  } };
  // ↳ how deep a locality sits: 1 a sub-locality, 2 a sub-sub-locality… (a loop stops counting)
  const sectDepth = (x: any) => { let d = 0, cur = x; const seen = new Set<string>(); while (cur?.parent && !seen.has(String(cur.id)) && d < 10) { seen.add(String(cur.id)); cur = list('sect').find((y: any) => String(y.id) === String(cur.parent)); d++; } return d; };
  const sectPath = (x: any) => { const out: string[] = []; let cur = list('sect').find((y: any) => String(y.id) === String(x.parent)); const seen = new Set<string>(); while (cur && !seen.has(String(cur.id)) && out.length < 10) { seen.add(String(cur.id)); out.unshift(cur.name || 'Untitled'); cur = cur.parent ? list('sect').find((y: any) => String(y.id) === String(cur.parent)) : null; } return out.join(' › '); };
  const LEVELS = ['', '↳ Sub-locality', '↳↳ Sub-sub-locality'];
  // ↳ Inner sub-localities: the form shows the ones in it now; saving makes the picked ones part of it (taking its city when
  // they have none) and the unpicked ones not. It can't hold itself or one it's inside (that would be a loop).
  const withKids = (r: any) => ({ ...r, kids: list('sect').filter((x: any) => String(x.parent ?? '') === String(r.id)).map((x: any) => String(x.id)) });
  const syncKids = (r: any) => {
    if (!('kids' in r)) return;
    const above = new Set<string>([String(r.id)]);
    for (let cur = r, n = 0; cur?.parent && n < 20; n++) { above.add(String(cur.parent)); cur = list('sect').find((y: any) => String(y.id) === String(cur.parent)); }
    const want = new Set(([] as any[]).concat(r.kids || []).map(String).filter((id) => !above.has(id)));
    list('sect').forEach((x: any) => {
      const id = String(x.id), isKid = String(x.parent ?? '') === String(r.id);
      if (want.has(id) && !isKid) patch('sect', x.id, { parent: r.id, ...(!x.city && r.city ? { city: r.city } : {}) });
      else if (!want.has(id) && isKid) patch('sect', x.id, { parent: '' });
    });
    patch('sect', r.id, { kids: undefined });
  };
  if (tab === 'sect' && sectSub) return (<>{tabs}
    <Hint>Localities inside another one: a sub-locality (e.g. DLF Phase 3 in Sector 24) and a sub-sub-locality inside that (e.g. U Block). They’re in 🏘️ Sector / Locality too, indented under the one they’re part of.</Hint>
    <Crud key="subsect" k="sect" freeze pinnable filtersExtra={nearFilters} filter={(r) => !!r.parent && nearOk(r)} editInName noSubBox copyNames openInTable="Open its page" onOpen={(x) => setSectPage(x)} controller={(api) => { sectApi.current = api; }}
      ownView={[byDir((r) => sectLabel(r)), byMap((r) => sectLabel(r)), anView]} hideCols={['borders']} bulk={(rows, clear) => <BulkSet k={'sect'} rows={rows} onDone={clear} />}
      titleSuffix={(x) => (x.city ? <span className="mu" style={{ fontWeight: 400 }}> ({x.city})</span> : null)} customSorts={distSorts} tableHide={['notes', 'photo', 'pin']}
      fieldPatch={{ parent: { opt: false, noCol: false, l: 'Part of', none: '— Pick the locality it’s part of' } }}
      onChange={parentCity} prepEdit={withKids} onAdded={(r) => { cityFromParent(r); syncKids(r); fillRegion('sect', r); void autoSectLoc(r); void syncPlaceCompetitor('sect', r); }} onEdited={(before, r) => { cityFromParent(r); syncKids(r); fillRegion('sect', r, before); void autoSectLoc(r); void syncPlaceCompetitor('sect', r, before); }}
      parentField="parent" childLabel="sub-sub-locality" inheritFromParent={['city']} editable confirmDelete="sub-locality" addLabel="Add sub-locality" empty="No sub-localities yet: add one and pick the sector / locality it’s part of."
      extra={[commentCol, { l: 'Level', ic: '🪜', after: 'name', cell: (x) => { const d = sectDepth(x); return <span className="tag">{LEVELS[d] || `${'↳'.repeat(d)} Level ${d}`}</span>; } }, { l: 'Inside', ic: '🏘️', after: 'name', cell: (x) => <span className="mu">{sectPath(x)}</span> }, distCol, dirCol]} />
  </>);
  if (tab === 'sect') return (<>{tabs}
    <div className="lbar" style={{ justifyContent: 'flex-end', marginBottom: 8 }}><AddManySectors /></div>
    <Crud k="sect" freeze pinnable filtersExtra={nearFilters} filter={nearOk} editInName noSubBox copyNames openInTable="Open its page" onOpen={(x) => setSectPage(x)} controller={(api) => { sectApi.current = api; }} ownView={[byDir((r) => sectLabel(r)), byMap((r) => sectLabel(r)), anView]} hideCols={['borders']} bulk={(rows, clear) => <BulkSet k={'sect'} rows={rows} onDone={clear} />} titleSuffix={(x) => (x.city ? <span className="mu" style={{ fontWeight: 400 }}> ({x.city})</span> : null)} customSorts={distSorts} tableHide={['notes', 'photo', 'pin']} onChange={parentCity} prepEdit={withKids} onAdded={(r) => { cityFromParent(r); syncKids(r); fillRegion('sect', r); void autoSectLoc(r); void syncPlaceCompetitor('sect', r); }} onEdited={(before, r) => { cityFromParent(r); syncKids(r); fillRegion('sect', r, before); void autoSectLoc(r); void syncPlaceCompetitor('sect', r, before); }} parentField="parent" childLabel="sub-locality" inheritFromParent={['city']} editable confirmDelete="sector / locality" addLabel="Add sector / locality" empty="No sectors or localities yet: add one, e.g. Sector 62 or Koramangala."
      extra={[distCol, dirCol, commentCol, bordersCol, { l: 'Residential Societies', ic: '🏡', cell: (s) => { const xs = socsIn(s); return xs.length ? <span title={xs.map((x: any) => x.name).join(', ')}>🏡 {xs.length} · <span className="mu">{xs.slice(0, 3).map((x: any) => x.name).join(', ')}{xs.length > 3 ? '…' : ''}</span></span> : null; } }, { l: 'Roads', ic: '🛣️', cell: (s) => { const rs = roadsIn(s); return rs.length ? <span title={rs.map((x: any) => x.name).join(', ')}>🛣️ {rs.length} · <span className="mu">{rs.slice(0, 3).map((x: any) => x.name).join(', ')}{rs.length > 3 ? '…' : ''}</span></span> : null; } }, { l: 'Office buildings', ic: '🏢', cell: (s) => { const b = inSect(s); return b.length ? <span title={b.map((x: any) => x.name).join(', ')}>🏢 {b.length} · <span className="mu">{b.slice(0, 3).map((x: any) => x.name).join(', ')}{b.length > 3 ? '…' : ''}</span></span> : <span className="mu">—</span>; } }]}
      onDeleted={(s) => { list('sect').filter((x: any) => ([] as any[]).concat(x.borders || []).map(String).includes(String(s.id))).forEach((x: any) => patch('sect', x.id, { borders: ([] as any[]).concat(x.borders || []).map(String).filter((b) => b !== String(s.id)) })); inSect(s).forEach((b: any) => patch('bldg', b.id, { sect: sectsOf(b).filter((x) => x !== String(s.id)) })); socsIn(s).forEach((x: any) => patch('soc', x.id, { sect: '' })); (['hotel', 'pg', 'school', 'mall', 'metro', 'chowk', 'cowork'] as const).forEach((k) => list(k).filter((x: any) => String(x.sect) === String(s.id)).forEach((x: any) => patch(k, x.id, { sect: '' }))); roadsIn(s).forEach((r: any) => patch('road', r.id, { sects: ([] as any[]).concat(r.sects || []).filter((x: any) => String(x) !== String(s.id)) })); }} />
  </>);
  // 🏨 Hotels, 🛏️ Co-living / PG, 🏫 Schools: each with where it is, and a By sector view
  const placeKind: Record<string, [string, string, string, string]> = {
    hotel: ['hotel', 'Add hotel', 'No hotels yet: add one, e.g. one you stayed at or plan to.', '🏨'],
    banq: ['banquet hall / resort', 'Add banquet hall / resort', 'No banquet halls or resorts yet: add one, e.g. a venue for a wedding or party.', '🎉'],
    pg: ['co-living space / PG', 'Add co-living space / PG', 'No co-living spaces or PGs yet: add one.', '🛏️'],
    school: ['school', 'Add school', 'No schools yet: add one.', '🏫'],
    mall: ['mall', 'Add mall', 'No malls yet: add one, e.g. Ambience Mall.', '🛍️'],
    metro: ['metro station', 'Add metro station', 'No metro stations yet: add one, e.g. MG Road.', '🚇'],
    chowk: ['chowk', 'Add chowk', 'No chowks yet: add a traffic intersection, e.g. IFFCO Chowk.', '🚦'],
    cowork: ['co-working space', 'Add co-working space', 'No co-working spaces yet: add one, e.g. a WeWork or Awfis centre.', '💻'],
  };
  // 💻 a co-working space reads "Name (locality, city)"
  const coworkWhere = (r: any) => { const loc = list('sect').find((x: any) => String(x.id) === String(r.sect))?.name; const at = [loc, r.city].filter(Boolean).join(', '); return at ? <span className="mu name-city" style={{ fontWeight: 400 }}> ({at})</span> : null; };
  // 🛏️ Rooms: the rooms of your places (no distance or direction of their own), grouped by the place they're in
  if (tab === 'ov') return (<>{tabs}<PlacesOverview open={(k) => { setSectSub(false); setTab(k as any); }} /></>);
  if (tab === 'room') return (<>{tabs}
    {openRoom != null ? <RoomPage id={openRoom} onClose={() => setOpenRoom(null)} /> : null}
    <Crud k="room" freeze pinnable onOpen={(x) => setOpenRoom(x.id)} editInName copyNames editable confirmDelete="room" addLabel="Add room" empty="No rooms yet: add the rooms of your places, e.g. Home office or Kitchen, and the place each is in." tableHide={['photo', 'notes']} photoInTitle
      bulk={(rows, clear) => <BulkSet k="room" rows={rows} onDone={clear} />}
      onAdded={(r) => { void syncPlaceCompetitor('room', r); }} onEdited={(b, r) => { void syncPlaceCompetitor('room', r, b); }} onDeleted={(r) => { const c = list('comp').find((x: any) => String(x.source || '') === `room:${r.id}`); if (c) del('comp', c.id); }}
      ownView={[{ label: 'By place', ic: '📍', render: (rows, act) => <GroupedCards k="room" rows={rows} none="No place" groupOf={(x) => list('plc').find((p: any) => String(p.id) === String(x.plc))?.title || ''} groupLabel={(g) => <>📍 {g}</>} onOpen={(x) => setOpenRoom(x.id)} img={(x) => (x.photo ? <AttImg att={x.photo} alt="" className="logo" /> : <span className="logo-ic" aria-hidden="true">🛏️</span>)} /> }, anView]} />
  </>);
  if (placeKind[tab]) { const [noun, addLabel, empty, ic] = placeKind[tab]; return (<>{tabs}
    <Crud key={tab} k={tab} freeze pinnable titleSuffix={tab === 'cowork' ? coworkWhere : undefined} filtersExtra={nearFilters} controller={(api) => { curApi.current = { k: tab, edit: api.edit }; }} filter={nearOk} editInName copyNames bulk={(rows, clear) => <BulkSet k={tab} rows={rows} onDone={clear} />} customSorts={distSorts} extra={[distCol, dirCol, commentCol]} onAdded={(r) => { autoSect(tab, r); fillRegion(tab, r); void syncPlaceCompetitor(tab, r); }} onEdited={(before, r) => { autoSect(tab, r); fillRegion(tab, r, before); void syncPlaceCompetitor(tab, r, before); }} onDeleted={(r) => { const c = list('comp').find((x: any) => String(x.source || '') === `${tab}:${r.id}`); if (c) del('comp', c.id); }} editable confirmDelete={noun} addLabel={addLabel} empty={empty} tableHide={['notes', 'photo']}
      ownView={[byDir((r) => r.name || ''), byMap((r) => r.name || ''), { label: 'By sector', ic: '🏘️', render: (rows, act) => <GroupedCards k={tab} rows={rows} none="No sector" groupOf={(x) => { const s = list('sect').find((y: any) => String(y.id) === String(x.sect)); return s ? sectLabel(s) : ''; }} img={(x) => (x.photo ? <AttImg att={x.photo} alt="" className="logo" /> : <span className="logo-ic" aria-hidden="true">{ic}</span>)} onOpen={act.edit} /> }, anView]} />
  </>); }
  if (tab === 'soc') return (<>{tabs}
    <Crud k="soc" freeze pinnable filtersExtra={nearFilters} controller={(api) => { curApi.current = { k: 'soc', edit: api.edit }; }} filter={nearOk} editInName copyNames tableHide={['notes']} bulk={(rows, clear) => <BulkSet k={'soc'} rows={rows} onDone={clear} />} onAdded={(r) => { fillRegion('soc', r); void syncPlaceCompetitor('soc', r); }} onEdited={(before, r) => { fillRegion('soc', r, before); void syncPlaceCompetitor('soc', r, before); }} onDeleted={(r) => { const c = list('comp').find((x: any) => String(x.source || '') === `soc:${r.id}`); if (c) del('comp', c.id); }} customSorts={distSorts} extra={[distCol, dirCol, commentCol]} editable confirmDelete="residential society" addLabel="Add residential society" empty="No residential societies yet. Add one and pick its sector or locality."
      ownView={[byDir((r) => r.name || ''), byMap((r) => r.name || ''), { label: 'By sector', ic: '🏘️', render: (rows, act) => <GroupedCards k="soc" rows={rows} none="No sector" groupOf={(x) => { const s = list('sect').find((y: any) => String(y.id) === String(x.sect)); return s ? sectLabel(s) : ''; }} img={(x) => (x.photo ? <AttImg att={x.photo} alt="" className="logo" /> : <span className="logo-ic" aria-hidden="true">🏡</span>)} onOpen={act.edit} /> }, anView]} />
  </>);
  if (tab === 'road') return (<>{tabs}
    <Crud k="road" freeze pinnable filtersExtra={nearFilters} controller={(api) => { curApi.current = { k: 'road', edit: api.edit }; }} filter={nearOk} editInName copyNames bulk={(rows, clear) => <BulkSet k={'road'} rows={rows} onDone={clear} />} onAdded={(r) => { fillRegion('road', r); void syncPlaceCompetitor('road', r); }} onEdited={(before, r) => { fillRegion('road', r, before); void syncPlaceCompetitor('road', r, before); }} customSorts={distSorts} extra={[distCol, dirCol, commentCol]} editable confirmDelete="road" addLabel="Add road" tableHide={['notes', 'photo']} onDeleted={(r) => { const c = list('comp').find((x: any) => String(x.source || '') === `road:${r.id}`); if (c) del('comp', c.id); (['soc', 'bldg', 'hotel', 'pg', 'school', 'mall', 'metro', 'chowk', 'cowork'] as const).forEach((k) => list(k).filter((x: any) => String(x.road) === String(r.id)).forEach((x: any) => patch(k, x.id, { road: '' }))); list('chowk').filter((x: any) => ([] as any[]).concat(x.roads || []).map(String).includes(String(r.id))).forEach((x: any) => patch('chowk', x.id, { roads: ([] as any[]).concat(x.roads).filter((id: any) => String(id) !== String(r.id)) })); }} empty="No roads yet: add one, e.g. Golf Course Road, and pick the sectors / localities it passes through."
      ownView={[byDir((r) => r.name || ''), byMap((r) => r.name || ''), { label: 'By sector', ic: '🏘️', render: (rows, act) => <GroupedCards k="road" rows={rows} none="No sector" groupOf={(r) => ([] as any[]).concat(r.sects || []).map((sid: any) => { const s = list('sect').find((x: any) => String(x.id) === String(sid)); return s ? sectLabel(s) : ''; }).filter(Boolean)} img={(r) => (r.photo ? <AttImg att={r.photo} alt="" className="logo" /> : <span className="logo-ic" aria-hidden="true">🛣️</span>)} onOpen={act.edit} /> }, anView]} />
  </>);
  if (tab === 'bldg') return (<>{tabs}
    <Crud k="bldg" freeze pinnable titleSuffix={(r) => (r.city ? <span className="mu name-city" style={{ fontWeight: 400 }}> ({r.city})</span> : null)} filtersExtra={nearFilters} controller={(api) => { curApi.current = { k: 'bldg', edit: api.edit }; }} filter={nearOk} editInName copyNames bulk={(rows, clear) => <BulkSet k={'bldg'} rows={rows} onDone={clear} />} customSorts={distSorts} editable confirmDelete="office building" prepEdit={orgsIn} onAdded={(b) => { syncOrgs(b); autoSect('bldg', b); fillRegion('bldg', b); void syncPlaceCompetitor('bldg', b); }} onEdited={(before, b) => { syncOrgs(b, before); autoSect('bldg', b); fillRegion('bldg', b, before); void syncPlaceCompetitor('bldg', b, before); }} onDeleted={(b) => { const c = list('comp').find((x: any) => String(x.source || '') === `bldg:${b.id}`); if (c) del('comp', c.id); list('ven').filter((v: any) => String(v.bldg) === String(b.id)).forEach((v: any) => patch('ven', v.id, { bldg: '' })); }}
      extra={[distCol, dirCol, commentCol, { l: 'Companies / organizations', ic: '🏛️', cell: (b) => { const vs = orgsIn(b).orgs.map((id: string) => list('ven').find((v: any) => String(v.id) === id)).filter(Boolean); return vs.length ? <span>{vs.map((v: any) => <span key={v.id} className="tag">🏛️ {v.name}</span>)}</span> : null; } }]}
      tableHide={['notes', 'orgs']} galleryHide={['orgs']} tableOrder={['name', 'photo', 'addr', 'Distance', 'Direction', '*']} addLabel="Add office building" empty="No office buildings yet: add one and pick the sector / locality it's in."
      ownView={[byDir((r) => r.name || ''), byMap((r) => r.name || ''), { label: 'By sector', ic: '🏘️', render: (rows, act) => <GroupedCards k="bldg" rows={rows} none="No sector" groupOf={(b) => sectsOf(b).map((id) => { const x = list('sect').find((y: any) => String(y.id) === id); return x ? sectLabel(x) : ''; }).filter(Boolean)} groupLabel={(g) => <>🏘️ {g}</>} onOpen={act.edit} img={(b) => (b.photo ? <AttImg att={b.photo} alt="" className="logo" /> : <span className="logo-ic" aria-hidden="true">🏢</span>)} /> }, anView]} />
  </>);
  // 🗂️ Everything: one table of every place of every kind; a click opens it in its own tab
  const openIn = (r: any) => { findInList(r.__k, r.__name); if (r.__k === 'plc') setPlcView('plc'); else { setSectSub(false); setTab(r.__k as any); } };
  const viewPick = (
    <div className="vtog" role="group" aria-label="Show" style={{ marginBottom: 10 }}>
      <button type="button" className={plcView === 'all' ? 'on' : ''} aria-pressed={plcView === 'all'} onClick={() => setPlcView('all')}>🗂️ Everything ({allRows.length})</button>
      <button type="button" className={plcView === 'plc' ? 'on' : ''} aria-pressed={plcView === 'plc'} onClick={() => setPlcView('plc')}>📍 Places list ({list('plc').length})</button>
    </div>
  );
  // Category tabs use the same place records and preselect their place type when adding.
  if (categoryTab) return (<>{tabs}
    <StatusList key={tab} k="plc" sections={tab === 'houses' ? undefined : [['Main', ['title', 'photo']], ['Location', ['loc', 'city', 'state', 'country', 'pin']], ['Other', ['__pics', 'notes']]]} freeze pinnable filtersExtra={nearFilters} only={(r) => !r.arch && r.ptype === categoryTab.type && nearOk(r)} addDefaults={{ ptype: categoryTab.type }} editInName copyNames ownView={[byDir((r) => r.title || ''), byMap((r) => r.title || ''), anView]} tableHide={['notes', 'eclass']} bulkMore={(ticked) => <BulkSet k="plc" rows={ticked} />} customSorts={distSorts} label={categoryTab.label} statuses={['Want to visit', 'Visited']} empty={categoryTab.empty} tabs={[['Visited', '✅ Visited'], ['Want to visit', '🎯 Want to visit']]} flagTab={['freq', '⭐ Frequently visited']} allFirst extra={[distCol, dirCol, commentCol, ...extra]} afterSave={locate} onOpen={setOpen} />
    {open ? (
      <Popup title={<>📍 {open.title} · Time spent here</>} onClose={() => setOpen(null)}>
        <TimeSpent rows={timeAtPlace(list, open.id)} empty={`No time logged at ${open.title} yet. In the Time Tracker, pick it as the Place on an entry.`} />
      </Popup>
    ) : null}
  </>);
  // 🏙️ one City tab: every place of every kind, with Table / Gallery / List, By city, By direction and Map views
  if (tab === 'city') {
    const extraRows = allRows.filter((r: any) => r.__k !== 'plc').map((r: any) => ({ ...r, id: `${r.__k}:${r.id}`, __id: r.id, title: r.__name }));
    const cityNames = [...new Set(allRows.map((r: any) => String(r.city || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
    const openCityRow = (r: any) => {
      const kind = String(r.__k || 'plc');
      const row = r.__id != null ? list(kind).find((x: any) => String(x.id) === String(r.__id)) || r : r;
      setPlacePage({ k: kind, r: row });
    };
    const cityNameOf = (r: any) => String(r.title || r.name || '');
    const cityIcon = (r: any) => String(r.__ic || '📍');
    return (<>{tabs}
      <Hint>Every place of every kind. ＋ Add city creates a city you can then set as the City on your places. Views: ☰ Table, ▦ Gallery, ¶ List, 🏙️ By city, 🧭 By direction, 🗺️ Map.</Hint>
      <Crud key="city" k="plc" prefsKey="city" additionalRows={extraRows} filter={nearOk}
        addLabel="Add city" defaults={{ ptype: 'City' }}
        fieldPatch={{ title: { l: 'City name', ph: 'e.g. Gurugram' } }}
        sections={[['Main', ['title', 'ptype', 'photo', 'loc', 'city', 'state', 'country', 'pin']], ['Other', ['__pics', 'notes']]]}
        onAdded={(r: any) => { if (r.ptype === 'City' && !String(r.city || '').trim()) patch('plc', r.id, { city: r.title }); void locate(r); }}
        onEdited={(before: any, r: any) => { void locate(r, before); }}
        editable copyNames editInName onOpen={openCityRow}
        titleSuffix={(r: any) => r.__k && r.__k !== 'plc' ? <span className="mu" style={{ fontWeight: 400 }}>{r.__ic} {r.__kind}</span> : null}
        extra={[{ l: 'City', ic: '🏙️', after: 'title', cell: (r: any) => { const c = String(r.city || '').trim(); return c ? <span className="mu">{c}</span> : null; } }]}
        tableHide={['notes', 'eclass']}
        ownView={[
          { label: 'By city', ic: '🏙️', first: true, render: (rows: any[]) => <GroupedCards k="plc" rows={rows} none="🚫 No city" extraGroups={cityNames}
            groupOf={(r: any) => String(r.city || '').trim()} groupLabel={(g) => <>🏙️ {g}</>}
            nameOf={cityNameOf} onOpen={openCityRow}
            img={(r: any) => <span className="logo-ic" aria-hidden="true">{cityIcon(r)}</span>} /> },
          { label: 'By direction', ic: '🧭', render: (rows: any[]) => <DirectionMap rows={rows} dist={dist} nameOf={cityNameOf} iconOf={cityIcon} onOpen={openCityRow} /> },
          { label: 'Map', ic: '🗺️', render: (rows: any[]) => <PlacesMap rows={rows} dist={dist} nameOf={cityNameOf} iconOf={cityIcon} onOpen={openCityRow} /> },
          anView,
        ]} />
    </>);
  }
  if (plcView === 'all') return (<>{tabs}{viewPick}<ListOrAnalytics list={<AllPlaces rows={allRows.filter(nearOk)} kinds={KINDS} dist={dist} onOpen={openIn} onPage={(r) => setPlacePage({ k: r.__k, r })}
    onEdited={(kind, before, after) => {
      if (kind === 'sect') { cityFromParent(after); syncKids(after); void autoSectLoc(after); }
      else if (!['plc', 'soc', 'road', 'room'].includes(kind)) void autoSect(kind, after);
      if (kind !== 'room') fillRegion(kind, after, before);
    }} />} analytics={<PlacesAnalytics k="all" rows={allRows.filter(nearOk)} dist={dist} noun="places" kinds={KINDS} />} /></>);
  return (
    <>
      {tabs}
      {viewPick}
      <StatusList k="plc" freeze pinnable filtersExtra={nearFilters} only={nearOk} editInName copyNames ownView={[byDir((r) => r.title || ''), byMap((r) => r.title || ''), anView]} tableHide={['notes']} bulkMore={(ticked) => <BulkSet k="plc" rows={ticked} />} customSorts={distSorts} label="Places" statuses={['Want to visit', 'Visited']} empty="No places yet." tabs={[['Visited', '✅ Visited'], ['Want to visit', '🎯 Want to visit']]} flagTab={['freq', '⭐ Frequently visited']} allFirst extra={[distCol, dirCol, commentCol, ...extra]} afterSave={locate} onOpen={setOpen} />
      {open ? (
        <Popup title={<>📍 {open.title} · Time spent here</>} onClose={() => setOpen(null)}>
          <TimeSpent rows={timeAtPlace(list, open.id)} empty={`No time logged at ${open.title} yet. In the Time Tracker, pick it as the Place on an entry.`} />
        </Popup>
      ) : null}
    </>
  );
}
/** 🏟️ A place that's a sports area (Places › 🏟️ Sports lists them). */
export const SPORTS_AREA = 'Sports area';
export const isSportsArea = (r: any) => !r?.arch && String(r?.ptype || '') === SPORTS_AREA;
const CO_STUDY_PLACE = 'Co-study place';
const isCoStudyPlace = (r: any) => !r?.arch && r?.ptype === CO_STUDY_PLACE;
/** Lists › Areas: your 👤 personal areas and 💼 business areas: the categories tasks, habits, schedules, time, quotes and budgets are filed under. */
// Life Areas opens as a gallery: a view picked back when it was a Settings card (same list) is forgotten once
if (typeof window !== 'undefined') {
  try { if (!localStorage.getItem('lifemgr-pcat-gallery')) { localStorage.removeItem('lifemgr-view-pcat'); localStorage.setItem('lifemgr-pcat-gallery', '1'); } } catch {}
}

export function LifeAreas() {
  const { S, list, setKey, patch } = useStore();
  const key = (v: any) => String(v ?? '').trim().toLowerCase();
  const areaTop = (v: any) => key(String(v || '').split(' › ')[0]);
  // ↗ a life area (or business area) open as its own page: everything filed under it
  const [open, setOpen] = useState<{ c: any; work: boolean } | null>(null);
  const biz = useBizAreas();
  // what's gone into each life area: time tracked under it, and money spent on it — expenses in its twin finance category
  // (Work ↔ Work) or linked to a budget with it as Life area (each expense counted once)
  const month = ym(today());
  const same = (a: any, b: any) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
  const timeIn = (c: any) => list('tt').filter((r: any) => same(r.cat, c.name));
  const spentIn = (c: any) => {
    const twin = list(FIN_CATS_KEY).find((f: any) => same(f.name, c.name) || same(String(f.name).replace(/s$/i, ''), String(c.name).replace(/s$/i, '')));
    const buds = list('bud');
    return list('exp').filter((e: any) => (twin && same(topCat(e.cat), twin.name)) || same(budgetOf(e, buds)?.area, c.name));
  };
  const pair = (all: number, mon: number, f: (n: number) => string) => (all ? <span><b>{f(mon)}</b> <span className="mu">this month · {f(all)} in all</span></span> : <span className="mu">—</span>);
  const totalMins = (rs: any[]) => rs.reduce((a: number, r: any) => a + minsOf(r), 0);
  const totalAmt = (rs: any[]) => rs.reduce((a: number, r: any) => a + (+r.amt || 0), 0);
  // 📊 Analytics: time and money across life areas, this month or in all
  const [per, setPer] = useState<'month' | 'all'>('month');
  const [mode, setMode] = useChartMode('lifeareas');
  const areas = prodCatNames(list(PROD_CATS_KEY)).map((n) => list(PROD_CATS_KEY).find((c: any) => c.name === n)).filter(Boolean);
  const inPer = (rs: any[]) => (per === 'month' ? rs.filter((r: any) => String(r.date || '').startsWith(month)) : rs);
  const timeBy: Record<string, number> = {}, moneyBy: Record<string, number> = {};
  areas.forEach((c: any) => {
    const m = totalMins(inPer(timeIn(c))), a = totalAmt(inPer(spentIn(c)));
    if (m) timeBy[c.name] = Math.round(m / 6) / 10; // hours, 1 decimal
    if (a) moneyBy[c.name] = a;
  });
  const sum = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);
  const top = (o: Record<string, number>) => Object.entries(o).sort((a, b) => b[1] - a[1])[0]?.[0] || '—';
  const analytics = (
    <>
      <div className="an-bar" style={{ justifyContent: 'space-between', marginBottom: 12, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        <div className="vtog" role="group" aria-label="Period">
          <button type="button" className={per === 'month' ? 'on' : ''} aria-pressed={per === 'month'} onClick={() => setPer('month')}>📅 This month</button>
          <button type="button" className={per === 'all' ? 'on' : ''} aria-pressed={per === 'all'} onClick={() => setPer('all')}>🗂️ All time</button>
        </div>
        <ChartModeToggle mode={mode} setMode={setMode} />
      </div>
      <Stats>
        <Stat l="⏱️ Time invested" v={fmtDur(sum(timeBy) * 60)} s={per === 'month' ? 'this month' : 'in all'} />
        <Stat l="💰 Money spent" v={money(sum(moneyBy))} s={per === 'month' ? 'this month' : 'in all'} />
        <Stat l="🏆 Most time" v={top(timeBy)} />
        <Stat l="💸 Most money" v={top(moneyBy)} />
      </Stats>
      <div className="ph">
        <Pie title="⏱️ Time invested (hours)" mode={mode} data={timeBy} fmt={(v) => fmtDur(v * 60)} />
        <Pie title="💰 Money spent" mode={mode} data={moneyBy} fmt={money} />
      </div>
      <p className="mu" style={{ fontSize: 12 }}>Time: Time Tracker entries filed under each area. Money: expenses in its linked finance category, or linked to a budget with it as Area.</p>
    </>
  );
  if (open) return <CategoryPage cat={open.c} kind={open.work ? '🧩 Business area' : '🧭 Life area'} groups={open.work ? workAreaGroups() : lifeAreaGroups()} onBack={() => setOpen(null)} />;
  return (
    <Tabbed
      label="👤 Personal"
      analytics={analytics}
      more={[['💼 Business', (
        <Fragment key="biz">
          <Hint>What a work task, habit, schedule activity or time entry is about, shared by all your businesses. ↳＋ adds a sub-area, e.g. Kitchen › Prep. One with the same name as a finance category for business stays the same in both.</Hint>
          <Crud k={WORK_CATS_KEY} empty="No business areas — add one." editable reorderable galleryHide={['icon', 'color', 'ready']}
            cardTop={(c) => <SortedToggle on={!!c.ready} name={c.name} onSet={(v) => patch(WORK_CATS_KEY, c.id, { ready: v, edited: new Date().toISOString() })} />}
            cardBottom={(c) => (c.parent ? null : <CardLinks groups={[
              ['🎯 Budget items', list('bud').filter((b: any) => !b.arch && areaTop(b.wcat) === key(c.name)).map((b: any) => ({ id: b.id, name: b.name, pic: b.photo }))],
              ['🏪 Vendors', list('ven').filter((v: any) => !v.arch && areaTop(v.wcat) === key(c.name)).map((v: any) => ({ id: v.id, name: v.name, pic: v.logo }))],
            ]} />)} confirmDelete="business area" parentField="parent" childLabel="sub-area" onOpen={(c) => setOpen({ c, work: true })} rowAct={openBtn((c) => setOpen({ c, work: true }))}
            onAdded={biz.onWorkAdded} onEdited={biz.onWorkEdited} onDeleted={biz.onWorkDeleted}
            extra={[{ l: 'Linked', ic: '🔗', cell: (c) => biz.linked(!c.parent && !!biz.finTwin(c.name), 'Finance categories for business') }, { l: 'Industry', ic: '🏭', cell: (c) => biz.industryTwinOf(c.name) && !c.parent ? <span className="tag" title="Also an industry (same name): emoji and cover photo stay shared">🔗 Industry</span> : null }]} />
        </Fragment>
      )]]}
      main={
        <>
      <Hint>
        Used by Todo, Habits, Schedule, Time Tracker, Quotes and budgets’ Area. Add your own; renaming one also updates everything already
        filed under it. One that’s also a finance category (e.g. Work) stays the same in both. Drag ⠿ to reorder — dropdowns everywhere follow it.
      </Hint>
      <Crud
        k={PROD_CATS_KEY}
        onAdded={(r) => biz.onPersonalAdded('prod', r)}
        // the gallery shows each area's photo and name; its icon and chart colour stay in the table and form
        galleryHide={['icon', 'color', 'ready']}
        cardTop={(c) => <SortedToggle on={!!c.ready} name={c.name} onSet={(v) => patch(PROD_CATS_KEY, c.id, { ready: v, edited: new Date().toISOString() })} />}
        cardBottom={(c) => <CardLinks groups={[['🎯 Budget items', list('bud').filter((b: any) => !b.arch && key(b.area) === key(c.name)).map((b: any) => ({ id: b.id, name: b.name, pic: b.photo }))]]} />}
        onOpen={(c) => setOpen({ c, work: false })}
        rowAct={openBtn((c) => setOpen({ c, work: false }))}
        // the Work area is what opens Business areas on a form, so it isn't listed as a personal one
        filter={(c) => c.name !== 'Work'}
        empty="No areas — add one."
        editable
        reorderable
        extra={[
          { l: 'Time invested', ic: '⏱️', cell: (c) => { const rs = timeIn(c); return pair(totalMins(rs), totalMins(rs.filter((r: any) => String(r.date || '').startsWith(month))), fmtDur); } },
          { l: 'Money spent', ic: '💰', cell: (c) => { const rs = spentIn(c); return pair(totalAmt(rs), totalAmt(rs.filter((r: any) => String(r.date || '').startsWith(month))), money); } },
          { l: 'Linked', ic: '🔗', cell: (c) => (hasTwin(list, 'prod', c.name) ? <span className="tag" title="Editing it here also edits it in Finance › Categories">🔗 Linked with Finance › Categories</span> : null) },
          { l: 'Industry', ic: '🏭', cell: (c) => biz.industryTwinOf(c.name) ? <span className="tag" title="Also an industry (same name): emoji and cover photo stay shared">🔗 Industry</span> : null }]}
        confirmDelete="area"
        onEdited={(before, after) => {
          const t = catTxn(list, setKey);
          if (before.name !== after.name) renameProdUses(t.list, t.setKey, before.name, after.name, S.ttRun);
          // the same category in Finance › Categories (e.g. Work) follows
          syncTwin(t.list, t.setKey, 'prod', before, after, S.ttRun);
          biz.onPersonalEdited('prod', before, after);
        }}
      />
        </>
      }
    />
  );
}

/** Lists › Quotes: quotes you like; a new name under "Said by" is added to Not Met people. */
export function Quotes() {
  const { list, readOnly } = useStore();
  const [journalQuote, setJournalQuote] = useState<any>(null);
  const journalAction = (q: any) => readOnly || !String(q.quote || '').trim() ? null : (
    <button type="button" className="x" title="Assign quote of the day" aria-label="Assign quote of the day" onClick={() => setJournalQuote(q)}>📓</button>
  );
  const toPerson = useNotMet()('Author', 'author');
  // ❝ the Quote view: each quote set in large type between curly quotes, signed "~ name"
  const quoteView = {
    label: 'Quote', ic: '❝', first: true,
    render: (rows: any[], act: { edit: (r: any) => void; remove: (r: any) => void }) => (
      <div className="qv-grid">
        {rows.map((q: any) => (
          <figure key={q.id} className="qv">
            <span className="qv-mark" aria-hidden="true">“</span>
            <blockquote>{q.quote || '—'}</blockquote>
            <span className="qv-mark qv-end" aria-hidden="true">”</span>
            <figcaption>
              {q.author ? <span className="qv-by">~ {q.author}</span> : null}
              {q.src ? <cite>{q.src}</cite> : null}
            </figcaption>
            <div className="qv-foot">
              {q.fav ? <span title="Favourite">⭐</span> : null}
              {q.cat ? <span className="tag">{prodLabel(list(PROD_CATS_KEY), q.cat)}</span> : null}
              <span className="ract">
                {journalAction(q)}
                <button type="button" className="x" title="Edit" onClick={() => act.edit(q)}>✏️</button>
                <button type="button" className="x" title="Delete" onClick={() => act.remove(q)}>✕</button>
              </span>
            </div>
          </figure>
        ))}
      </div>
    ),
  };
  // ⭐ Favourites: a tab over every view (Quote, table, cards…); a quote added there starts as a favourite
  const [fav, setFav] = useState(false);
  const qs = list('qt');
  return (
    <>
      <div className="sub" role="tablist" aria-label="Quotes">
        <button role="tab" aria-selected={!fav} className={!fav ? 'on' : ''} onClick={() => setFav(false)}>💬 All ({qs.length})</button>
        <button role="tab" aria-selected={fav} className={fav ? 'on' : ''} onClick={() => setFav(true)}>⭐ Favourites ({qs.filter((q: any) => q.fav).length})</button>
      </div>
      <Crud key={fav ? 'fav' : 'all'} k="qt" empty={fav ? 'No favourite quotes yet — tick ⭐ Favourite? on one.' : 'No quotes yet — add one that stayed with you.'} editable confirmDelete="quote" ownView={quoteView} rowAct={journalAction} filter={fav ? (q) => !!q.fav : undefined} defaults={fav ? { fav: 'on' } : undefined} onAdded={toPerson} onEdited={(_, r) => toPerson(r)} />
      {journalQuote ? <JournalDayAssignment kind="quote" item={journalQuote} onClose={() => setJournalQuote(null)} /> : null}
    </>
  );
}

/** Lists › Bags: storage bags, where each is kept and what's inside (search finds a bag by an item in it). */
export function Bags() {
  const { list, patch } = useStore();
  // 👜 a storage that's a budget item keeps that item's "Is it a storage?", place and contents the same as its own
  const toBudget = (before: any, g: any) => {
    if (before?.bud && String(before.bud) !== String(g?.bud || '') && list('bud').some((x: any) => String(x.id) === String(before.bud))) patch('bud', before.bud, { isBag: false });
    if (g?.bud && list('bud').some((x: any) => String(x.id) === String(g.bud))) patch('bud', g.bud, { isBag: true, inside: [].concat(g.inside || []), bagKept: g.kept || '' });
  };
  const contentsOf = (g: any) => {
    const keys = new Set([].concat(g.inside || []).map(String));
    return list('bud').filter((item: any) => keys.has(`bud:${item.id}`));
  };
  // the quantity of the budget items packed in the bags on screen (a blank Qty counts as 1)
  const qtyIn = (rows: any[]) => rows.reduce((total: number, g: any) => total + contentsOf(g).reduce((n: number, item: any) => n + (+item.qty || 1), 0), 0);
  const insideCol: Extra = { l: "What's inside", ic: '📦', total: (rows) => `${qtyIn(rows)} qty`, cell: (g) => {
    const items = contentsOf(g);
    return items.length ? <span style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>{items.map((b: any) => (
      <button key={b.id} type="button" className="fclear" aria-label={`${b.name || 'Item'}: ${b.stock ? 'in stock' : 'out of stock'}`} aria-pressed={!!b.stock} title={`${b.name || 'Item'}: ${b.stock ? 'in stock' : 'out of stock'} (${stockText(b)}). Click to toggle.`} onClick={(e) => { e.stopPropagation(); patch('bud', b.id, { ...stockAs(b, !b.stock), edited: new Date().toISOString() }); }}>{b.stock ? '🟢' : '🔴'} {b.name || 'Item'}</button>
    ))}</span> : <span className="mu">No linked items inside</span>;
  } };
  return <Crud k="bag" empty="No bags yet — add one and list what's inside." editable confirmDelete="bag" titlePrefix={(g) => (g.icon ? <span className="bag-ic">{g.icon} </span> : null)} fieldTotals={{ name: (rows) => `${rows.length} bag${rows.length === 1 ? '' : 's'} · ${qtyIn(rows)} qty`, inside: (rows) => `${qtyIn(rows)} qty` }}
    fieldPatch={{ inside: { noShow: true } }}
    listDetails={(bag) => (
      <details style={{ flexBasis: '100%' }}>
        <summary>📦 What's inside</summary>
        {insideCol.cell(bag)}
      </details>
    )}
    extra={[insideCol]}
    onAdded={(g) => toBudget(null, g)} onEdited={(b, g) => toBudget(b, g)} onDeleted={(g) => toBudget(g, null)} />;
}
/** 🏫 Your schools, colleges and universities; each one's people are linked both ways with Contacts. */
/** What a place takes from its institute: being your school or college, you've been there. */
export const eduPlace = (e: any) => ({ title: e.name, ptype: 'Educational institute', fromEdu: e.id, ...(e.addr ? { loc: e.addr } : {}) });
// places other things point to (a time entry, a task, a schedule, where you met someone) are kept when their institute goes
const PLACE_USES: [string, string][] = [['tt', 'plc'], ['todo', 'plc'], ['sch', 'plc'], ['schi', 'plc'], ['bud', 'plc'], ['con', 'metAt']];

const yearNum = (v: any): number | null => {
  if (v === undefined || v === null || String(v).trim() === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};
// start ~ end year: by From (year), ties by To (year); blank years stay last in both directions
const cmpEduYears = (dir: 1 | -1, a: any, b: any): number => {
  const af = yearNum(a.from), bf = yearNum(b.from);
  if (af === null || bf === null) {
    if (af !== bf) return af === null ? 1 : -1;
  } else {
    if (af !== bf) return (af - bf) * dir;
    const at = yearNum(a.to), bt = yearNum(b.to);
    if (at === null || bt === null) {
      if (at !== bt) return at === null ? 1 : -1;
    } else if (at !== bt) return (at - bt) * dir;
  }
  return String(a.name || '').localeCompare(String(b.name || ''));
};
export const EDU_YEAR_SORTS: [string, string, (a: any, b: any) => number][] = [
  ['years-asc', 'start ~ end year (ascending)', (a, b) => cmpEduYears(1, a, b)],
  ['years-desc', 'start ~ end year (descending)', (a, b) => cmpEduYears(-1, a, b)],
];

export function Education() {
  const { list, patch, add, del } = useStore();
  const sync = (b: any, r: any) => syncBackLinks(list, patch, 'edu', 'people', 'edu', b, r);
  const same = (a: any, b: any) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
  // 📍 every institute is also a place: its own row in Places, or the one already there by its name
  const toPlace = async (e: any) => {
    const mine = list('plc').find((p: any) => String(p.fromEdu || '') === String(e.id));
    const p = mine || list('plc').find((x: any) => !x.fromEdu && same(x.title, e.name));
    const id = p ? p.id : Date.now() + 6 + (+e.id % 1000);
    const photo = e.photo && (!p || !p.photo || mine) ? { photo: await copyAtt(e.photo, `plc-${id}-photo`, p?.photo) } : {};
    const g = e.addr && e.addr !== p?.loc ? await regionOfPlace(e.addr).catch(() => null) : null;
    if (p) patch('plc', p.id, { ...eduPlace(e), ...photo, ...(g || {}) });
    else add('plc', { id, status: 'Visited', eduMade: true, created: new Date().toISOString(), ...eduPlace(e), ...photo, ...(g || {}) });
  };
  // a place it made goes with it, unless something else uses that place; otherwise it just stops following
  const fromPlace = async (e: any) => {
    const p = list('plc').find((x: any) => String(x.fromEdu || '') === String(e.id));
    if (!p) return;
    const used = PLACE_USES.some(([k, n]) => list(k).some((r: any) => String(r[n] || '') === String(p.id)));
    if (!p.eduMade || used) { patch('plc', p.id, { fromEdu: '' }); return; }
    await copyAtt(null, `plc-${p.id}-photo`, p.photo);
    del('plc', p.id);
  };
  // institutes added before this: their places are filled in on opening
  const filled = useRef(false);
  useEffect(() => {
    if (filled.current) return;
    filled.current = true;
    list('edu').filter((e: any) => !list('plc').some((p: any) => String(p.fromEdu || '') === String(e.id))).forEach(toPlace);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <Crud k="edu" empty="No institutes yet — add your schools, colleges and universities." editable confirmDelete="institute" photoInTitle customSorts={EDU_YEAR_SORTS}
    listLineMeta={(f, r) => {
      // 📅 From (year) ~ To (year) shown together in one chip in the List view
      if (f.n === 'to') return null;
      if (f.n === 'from') {
        const from = String(r.from ?? '').trim(), to = String(r.to ?? '').trim();
        if (!from && !to) return null;
        return `📅 ${from && to ? `${from} ~ 📅 ${to}` : from || to}`;
      }
      return undefined;
    }}
    onAdded={(r) => { sync(null, r); toPlace(r); }} onEdited={(b, r) => { sync(b, r); toPlace(r); }} onDeleted={(r) => { sync(r, null); fromPlace(r); }} fieldTotals={{ name: (rows) => `${rows.length} institute${rows.length === 1 ? '' : 's'}` }} />;
}
const FEAT_IC: Record<string, string> = { Idea: '💡', Planned: '📋', 'In progress': '🛠️', Testing: '🧪', Released: '🚀', 'On hold': '⏸️', Dropped: '🗑️' };
const FEAT_TABS = FEAT_STATUS.map((s) => [s, `${FEAT_IC[s]} ${s}`] as [string, string]);
/** ✨ Lists › Features (work): each product's / business's features, from 💡 idea to 🚀 released, by status */
export function Features() {
  const { patch, list } = useStore();
  // a feature is always work (its 🏢 business, if picked, is which one)
  const featWork = (r: any) => patch('feat', r.id, { side: 'Professional' });
  // 🏢 a tab for each business and 💼 job (then ❔ none picked, when there are some): All first
  const [owner, setOwner] = useState('');
  const feats = list('feat');
  const NONE = '-';
  const owners: [string, string][] = [
    ...list('biz').map((b: any) => [String(b.id), `🏢 ${b.name || 'Business'}`] as [string, string]),
    ...list('wk').map((j: any) => [`wk:${j.id}`, `💼 ${jobLabel(j)}`] as [string, string]),
    ...(feats.some((r: any) => !bizIds(r).length) ? [[NONE, '❔ No business / job']] as [string, string][] : []),
  ];
  const ofOwner = (id: string) => (r: any) => (id === NONE ? !bizIds(r).length : inBiz(r, id));
  return (
  <>
    <Hint>The features of your products and businesses: what each does and why, how important and how big it is, and where it stands, from idea to release. Only in 💼 Work (and All).</Hint>
    {owners.length ? (
      <div className="sub feat-owners" role="tablist" aria-label="Features by business / job">
        <button type="button" role="tab" aria-selected={owner === ''} className={owner === '' ? 'on' : ''} onClick={() => setOwner('')}>🗂️ All ({feats.length.toLocaleString('en-IN')})</button>
        {owners.map(([id, l]) => <button key={id} type="button" role="tab" aria-selected={owner === id} className={owner === id ? 'on' : ''} onClick={() => setOwner(id)}>{l} ({feats.filter(ofOwner(id)).length.toLocaleString('en-IN')})</button>)}
      </div>
    ) : null}
    <StatusList key={owner} only={owner ? ofOwner(owner) : undefined} addDefaults={owner && owner !== NONE ? { biz: [owner] } : undefined} k="feat" label="Features" allFirst reorderable bulkMore={(ticked) => <BulkSet k="feat" rows={ticked} />} statuses={FEAT_STATUS} tabs={FEAT_TABS} sortFields={['prio', 'effort']} empty="No features yet: add one, e.g. the next thing your customers keep asking for."
      afterSave={(r) => { if (r.side !== 'Professional') featWork(r); }} />
  </>
  );
}
export const Ideas = () => <StatusList k="idea" label="Ideas" statuses={['New', 'Exploring', 'In progress', 'Done']} empty="No ideas yet — jot one down." photoInTitle />;

export const Decisions = () => <div className="decisions"><Crud k="decision" empty="No decisions yet." editable photoInTitle /></div>;

const PLAT_PILLS: [string, string][] = [['', 'All'], ['Mobile application', '📱 Mobile'], ['Desktop application', '🖥️ Desktop'], ['Web application', '🌐 Web'], ['Browser extension', '🧩 Extensions']];
/** A browser extension also counts as web software, so it shows under Web too. */
export const onPlatform = (s: any, plat: string) => { const on: string[] = [].concat(s.plat || []); return on.includes(plat) || (plat === 'Web application' && on.includes('Browser extension')); };
const KIND_PILLS: ['' | 'apps' | 'local', string][] = [['', 'All'], ['apps', '📲 Apps'], ['local', '🏠 Local']];
function SoftwareFilters({ render }: { render: (plat?: string, kind?: 'apps' | 'local') => ReactNode }) {
  const [plat, setPlat] = useState('');
  const [kind, setKind] = useState<'' | 'apps' | 'local'>('');
  const noKind = plat === 'Web application' || plat === 'Browser extension';
  const k = noKind ? '' : kind;
  return (
    <>
      <div className="pills" role="group" aria-label="Filter software">
        {PLAT_PILLS.map(([v, l]) => <button key={l} type="button" aria-pressed={plat === v} className={plat === v ? 'on' : ''} onClick={() => setPlat(v)}>{l}</button>)}
        {noKind ? null : <><span className="pills-sep" aria-hidden="true" />{KIND_PILLS.slice(1).map(([v, l]) => <button key={l} type="button" aria-pressed={k === v} className={k === v ? 'on' : ''} onClick={() => setKind(k === v ? '' : v)}>{l}</button>)}</>}
      </div>
      {render(plat || undefined, k || undefined)}
    </>
  );
}

/** The selection bar's 🗄️ Archive / 📤 Unarchive button. */
function useArchBtn() {
  const { patch } = useStore();
  return (k: string, rows: any[], clear: () => void, archived: boolean) => (
    <button type="button" className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }}
      onClick={() => { rows.forEach((r) => patch(k, r.id, { arch: !archived, edited: new Date().toISOString() })); clear(); }}>
      {archived ? `📤 Unarchive ${rows.length}` : `🗄️ Archive ${rows.length}`}
    </button>
  );
}

/** What a vendor takes from the software it's also listed as. A website or logo it already has stays. */
export const vendorFromSoftware = (s: any, ven?: any) => ({
  name: s.name, isSw: true, plat: [].concat(s.plat || []), share: s.share || 'Personal', biz: [].concat(s.biz ?? []),
  ...(!ven?.web && (s.wurl || s.durl) ? { web: s.wurl || s.durl } : {}),
});

/** 🔑 Change (or add) a login of an app, from Lists › Software: username, email and password; behind the password lock. */
function SoftwareLogin({ sw, login, onClose }: { sw: any; login: any | null; onClose: () => void }) {
  const { add, patch } = useStore();
  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const v = { user: String(fd.get('user') || '').trim(), email: String(fd.get('email') || '').trim(), pw: String(fd.get('pw') || '') };
    if (login) patch('pw', login.id, { ...v, edited: new Date().toISOString() });
    else add('pw', { id: Date.now(), share: sw.share || 'Personal', ...(sw.biz ? { biz: sw.biz } : {}), site: sw.name, sw: String(sw.id), url: sw.acurl || sw.wurl || '', ...v, created: new Date().toISOString() });
    onClose();
  };
  return (
    <Popup title={`🔑 ${login ? 'Change login' : 'Add a login'} · ${sw.name || 'App'}`} onClose={onClose}>
      <VaultGate>
        <form onSubmit={save}>
          <label>👤 Username<input name="user" defaultValue={login?.user || ''} autoComplete="off" /></label>
          <label>✉️ Email<input name="email" type="email" defaultValue={login?.email || ''} autoComplete="off" /></label>
          <label>🔒 Password<PasswordInput name="pw" defaultValue={login?.pw || ''} autoComplete="new-password" generate /></label>
          <p className="mu" style={{ fontSize: 12, margin: 0, flexBasis: '100%' }}>Saved in Lists › Passwords, linked to {sw.name || 'this app'}.</p>
          <div className="modal-act"><button type="button" className="btn ghost" onClick={onClose}>Cancel</button><button className="btn">{login ? 'Save' : 'Add login'}</button></div>
        </form>
      </VaultGate>
    </Popup>
  );
}

export function Software() {
  // 🔑 a login of an app, changed or added from here (Lists › Passwords keeps it)
  const [loginEdit, setLoginEdit] = useState<{ sw: any; login: any | null } | null>(null);
  const { list, patch, add, del } = useStore();
  const scopedList = useScopedList();
  const archBtn = useArchBtn();
  const r = scopedList('sw').filter((s: any) => !s.arch);
  // budgets linked to a software item (its subscriptions)
  const subs = (s: any) => list('bud').filter((b: any) => String(b.sw) === String(s.id));
  const logins = (s: any) => list('pw').filter((p: any) => String(p.sw) === String(s.id));
  // the software's stock status is shared with its linked budgets
  // downloaded on any platform counts as downloaded (and in stock on its budgets); web-only software keeps what it had
  const anyDownloaded = (s: any) => {
    const plats: string[] = [].concat(s.plat || []);
    if (!plats.includes('Mobile application') && !plats.includes('Desktop application')) return syncStock(s);
    const stock = !!(s.dlm || s.dld);
    if (!!s.stock !== stock) patch('sw', s.id, { stock });
    syncStock({ ...s, stock });
  };
  const syncStock = (s: any) => subs(s).filter((b: any) => !!b.stock !== !!s.stock).forEach((b: any) => patch('bud', b.id, stockAs(b, !!s.stock)));
  // a brand typed on software that isn't in Vendors yet is added there (with the software's web link)
  // 🏪 a software that's also a vendor is listed in Vendors too (one link, whichever side it was ticked on); unticked, a vendor it made goes
  const sameVendor = (x: any, s: any) => String(x.name || '').trim().toLowerCase() === String(s.name || '').trim().toLowerCase();
  const asVendor = async (s: any) => {
    const linked = list('ven').find((v: any) => String(v.id) === String(s.fromVen || ''));
    if (!s.isVen) {
      if (!linked) return;
      if (linked.swMade) { await copyAtt(null, `ven-${linked.id}-logo`, linked.logo); del('ven', linked.id); } else patch('ven', linked.id, { isSw: false });
      patch('sw', s.id, { fromVen: '', venMade: false });
      return;
    }
    const v = linked || list('ven').find((x: any) => sameVendor(x, s));
    const id = v ? v.id : Date.now() + 7;
    const row = { ...vendorFromSoftware(s, v), ...(s.photo && (!v?.logo || v.swMade) ? { logo: await copyAtt(s.photo, `ven-${id}-logo`, v?.logo) } : {}) };
    if (v) patch('ven', v.id, row);
    else add('ven', { id, vcat: '', phone: '', addr: '', notes: '', logo: null, web: '', swMade: true, created: new Date().toISOString(), ...row });
    patch('sw', s.id, { fromVen: id, ...(s.vendor ? {} : { vendor: s.name }) });
  };
  const addVendor = (s: any) => {
    const v = String(s.vendor || '').trim();
    if (!v || list('ven').some((x: any) => String(x.name || '').trim().toLowerCase() === v.toLowerCase())) return;
    add('ven', { id: Date.now() + 1, name: v, logo: null, vcat: '', web: s.wurl || '', phone: '', addr: '', notes: '', created: new Date().toISOString() });
  };
  // 🗂️ All, then a tab per platform (software on several platforms shows in each of theirs)
  // 🏠 Local: built into the device (clock, calculator…), tagged "local"; 📲 Apps: the rest
  const isLocal = (s: any) => [].concat(s.tags || []).some((t: string) => String(t).toLowerCase() === 'local');
  // biz: '*' all, a business's id, or '' the personal ones (Personal and Both)
  const swIn = (s: any, plat?: string, kind?: 'apps' | 'local', biz = '*') => (biz === '*' || (biz ? inBiz(s, biz) : s.share !== 'Work')) && (!plat || onPlatform(s, plat)) && (!kind || (kind === 'local') === isLocal(s));
  const swList = (plat?: string, kind?: 'apps' | 'local', biz = '*', archived = false): ReactNode => (
    <>
    {loginEdit ? <SoftwareLogin sw={loginEdit.sw} login={loginEdit.login} onClose={() => setLoginEdit(null)} /> : null}
    <Crud
      key={`${biz}-${plat || 'all'}-${kind || ''}-${archived}`}
      k="sw"
      empty={kind === 'local' ? 'No built-in apps yet — tag software "local" to list it here.' : plat ? `No ${plat.toLowerCase()}s added yet.` : 'No software added yet.'}
      filter={(s) => !!s.arch === archived && swIn(s, plat, kind, biz)}
      noAdd={archived}
      bulk={(rows, clear) => archBtn('sw', rows, clear, archived)}
      defaults={{ ...(plat ? { plat: [plat] } : {}), ...(kind === 'local' ? { tags: ['local'] } : {}), ...(biz === '*' ? {} : biz ? { share: 'Work', biz: [biz] } : { share: 'Personal' }) }}
      editable
      fieldTotals={{ name: (rows) => `${rows.length} software` }}
      // software saved with a link but without its platform ticked opens with it ticked, so the link stays
      prepEdit={(r: any) => {
        const plat = [...new Set([...[].concat(r.plat || []), ...(r.iurl || r.aurl || r.murl ? ['Mobile application'] : []), ...(r.wurl ? ['Web application'] : []), ...(r.durl ? ['Desktop application'] : [])])];
        // one listed in Vendors opens with its tick on
        const isVen = !!r.fromVen && list('ven').some((v: any) => String(v.id) === String(r.fromVen));
        return { ...r, plat, isVen };
      }}
      confirmDelete="software"
      // each platform tab shows only its own Downloaded tick
      hideCols={plat === 'Mobile application' ? ['dld'] : plat === 'Desktop application' ? ['dlm'] : plat ? ['dlm', 'dld'] : undefined}
      onAdded={(s) => { anyDownloaded(s); asVendor(s); if (!s.isVen) addVendor(s); }}
      onEdited={(_, s) => { anyDownloaded(s); asVendor(s); if (!s.isVen) addVendor(s); }}
      extra={[{
        l: 'Subscription', ic: '💳',
        cell: (s) => subs(s).length ? subs(s).map((b: any) => <div key={b.id}>{b.name || b.cat} · {money(b.lim)} / {b.rec || 'Monthly'}</div>) : null,
      }, {
        // its logins (Lists › Passwords, linked to this app): 🔑 change one (password, username, email) or ＋ add one, right here
        l: 'Logins', ic: '🔑',
        cell: (s) => <>
          {logins(s).map((p: any) => <div key={p.id}>👤 {p.user || (p.email ? null : '—')}{p.user && p.email ? ' · ' : ''}{p.email ? <>{p.email} <CopyBtn text={p.email} label={`Copy ${p.email}`} /></> : null}
            {/* 🔒 its password: tap the dots to see it, 📋 to copy (locked: unlock first) */}
            {p.pw ? (isSealed(p.pw)
              ? <button type="button" className="fclear" style={{ marginLeft: 6 }} title="Your passwords are locked: unlock to see or copy" onClick={(e) => { e.stopPropagation(); setLoginEdit({ sw: s, login: p }); }}>🔒 Unlock</button>
              : <span className="mask-cp" style={{ marginLeft: 6 }} onClick={(e) => e.stopPropagation()}>🔒 <MaskCell value={String(p.pw)} hidden="••••••••" /><CopyBtn text={String(p.pw)} label={`Copy the ${s.name || ''} password`} /></span>) : null}
            <button type="button" className="fclear" style={{ marginLeft: 6 }} title="Change this login (password, username, email)" onClick={(e) => { e.stopPropagation(); setLoginEdit({ sw: s, login: p }); }}>🔑 Edit</button></div>)}
          <button type="button" className="fclear" title={`Save a login for ${s.name}`} onClick={(e) => { e.stopPropagation(); setLoginEdit({ sw: s, login: null }); }}>＋ Add login</button>
        </>,
      }, {
        // added from Vendors (Is it a software also?)
        l: 'From vendor', ic: '🏪',
        cell: (s) => (s.fromVen && list('ven').some((v: any) => String(v.id) === String(s.fromVen)) ? '🏪 Also a vendor' : null),
      }]}
    />
    {archived ? null : <ArchivedFold n={list('sw').filter((s: any) => s.arch && swIn(s, plat, kind, biz)).length} id="sw">{swList(plat, kind, biz, true)}</ArchivedFold>}
    </>
  );
  // businesses with a tab: open ones you've saved software for
  const swBiz = list('biz').filter((b: any) => !['Closed', 'Sold'].includes(b.status) && r.some((s: any) => s.share !== 'Personal' && inBiz(s, b.id)));
  // one row of filters instead of tabs inside tabs: which platform, and downloaded apps or the device's own (local) ones
  const scoped = (biz: string) => <SoftwareFilters key={biz || 'personal'} render={(plat, kind) => swList(plat, kind, biz)} />;
  const hint = <Hint>Tick every platform the software is available on. To track what it costs, link it from a budget (Finance › Budget › Software) — downloaded on any platform shows as In stock on the budget.</Hint>;
  return (
    <Tabbed
      // 🗂️ All, 👤 Personal and each business, each with its platform tabs (just the platform tabs while no business has software)
      label={swBiz.length ? '👤 Personal' : '🗂️ All'}
      before={swBiz.length ? [['🗂️ All', scoped('*')]] : undefined}
      analytics={
        <Stats>
          <Stat l="Total" v={r.length} />
          {PLATS.map((p) => <Stat key={p} l={p} v={r.filter((x: any) => [].concat(x.plat || []).includes(p as never)).length} />)}
        </Stats>
      }
      main={<>{hint}{scoped(swBiz.length ? '' : '*')}</>}
      more={swBiz.map((x: any) => [`🏢 ${x.name}`, scoped(String(x.id))] as [string, ReactNode])}
    />
  );
}

export function Passwords() {
  const { list } = useStore();
  // picking an app from the Software list as the Website / App links it under Software and fills a blank Link
  const linkSoftware = (form: HTMLFormElement, name: string) => {
    const el = form.elements as any;
    // the vendor follows: the software's own, else one with the site's name (one you picked yourself stays)
    const fillBrand = (sw: any, site: string) => {
      const sel = el.brand as HTMLSelectElement | undefined;
      if (!sel || (sel.value && sel.value !== sel.dataset.auto)) return;
      const named = (n: any) => list('ven').find((v: any) => String(v.name || '').trim().toLowerCase() === String(n || '').trim().toLowerCase());
      const ven = (sw?.fromVen && list('ven').find((v: any) => String(v.id) === String(sw.fromVen))) || (sw?.vendor && named(sw.vendor)) || (site && named(site));
      sel.value = ven ? String(ven.id) : '';
      sel.dataset.auto = sel.value;
    };
    // and the other way: picking software fills a blank Website / App and Link
    if (name === 'sw') {
      const sw = list('sw').find((x: any) => String(x.id) === el.sw.value);
      if (!sw) return;
      fillBrand(sw, sw.name);
      if (!el.site.value.trim()) setFieldValue(el.site, sw.name);
      if (!el.url.value.trim() && (sw.acurl || sw.wurl || sw.iurl || sw.aurl || sw.murl)) setFieldValue(el.url, sw.acurl || sw.wurl || sw.iurl || sw.aurl || sw.murl);
      return;
    }
    if (name !== 'site') return;
    const site = String(el.site?.value || '').trim().toLowerCase();
    const sw = list('sw').find((x: any) => String(x.name || '').trim().toLowerCase() === site);
    const sel = el.sw as HTMLSelectElement | undefined;
    fillBrand(sw, site);
    if (!sw || !sel) return;
    sel.value = String(sw.id);
    const link = sw.acurl || sw.wurl || sw.iurl || sw.aurl || sw.murl || sw.durl;
    if (link && el.url && !el.url.value.trim()) setFieldValue(el.url, link);
  };
  // a tab's logins: Both shows in Personal and in Work; a new one starts as that tab's
  const pwList = (which: '*' | 'Personal' | 'Work', mailOnly = false) => (
        <>
          <Card style={{ color: 'var(--am)' }}>
            ⚠️ Passwords are saved as plain text in this browser, and they are included in Export data. Anyone using this device or
            holding a backup file can read them. For important accounts, a dedicated password manager is safer.
          </Card>
          <Hint>Click the dots in the table to show or hide a password. Link a login to an app from your Software list to see it there too.</Hint>
          <Crud
            key={which}
            k="pw"
            filter={(r) => (which === '*' || r.share === which || r.share === 'Both') && (!mailOnly || isEmailAccount(r))}
            defaults={{ ...(which === '*' ? {} : { share: which }), ...(mailOnly ? { type: 'Email' } : {}) }}
            onChange={linkSoftware}
            empty={mailOnly ? `No ${which === '*' ? '' : which.toLowerCase() + ' '}email accounts saved yet.` : (which === '*' ? 'No passwords saved yet.' : `No ${which.toLowerCase()} logins saved yet.`)}
            editable
            confirmDelete="login"
            bulk={(rows, clear) => <BulkSet k="pw" rows={rows} onDone={clear} />}
          />
        </>
  );
  return (
    <Tabbed
      label="👤 Personal"
      before={[['🗂️ All', pwList('*')]]}
      analytics={<Stats><Stat l="Saved logins" v={list('pw').length} /></Stats>}
      main={pwList('Personal')}
      more={[['💼 Work', pwList('Work')], ['📧 Email accounts', <Tabbed label="👤 Personal" before={[]} analytics={<Stats><Stat l="Email accounts" v={list('pw').filter(isEmailAccount).length} /></Stats>} main={pwList('Personal', true)} more={[['💼 Work', pwList('Work', true)]]} />]]}
    />
  );
}


/** Vendors double as the merchant list for expenses and budgets; spend is matched by name. */
/**
 * Vendors as cards: by main category, or by budget item, a vendor being under an item when it's one of the item's
 * merchants or one of your expenses from it counts towards the item (so one can be under several).
 */
function VendorGroups({ rows, onOpen, by, work }: { rows: any[]; onOpen: (r: any) => void; by: 'cat' | 'item' | 'area'; work?: boolean }) {
  const { list } = useStore();
  const key = (x: any) => String(x || '').trim().toLowerCase();
  const buds = list('bud');
  const items = buds.filter((b: any) => !b.arch);
  const name = (b: any) => String(b.name || b.cat || 'Untitled');
  const itemsOf = (v: any) => {
    const fromMerch = items.filter((b: any) => [...[].concat(b.merch || []), ...[].concat(b.brands || [])].some((m: any) => key(m) === key(v.name)));
    const fromSpend = list('exp').filter((e: any) => key(e.merch) === key(v.name) || key(e.brand) === key(v.name)).map((e: any) => budgetOf(e, buds)).filter((b: any) => b && !b.arch);
    return [...new Set([...fromMerch, ...fromSpend].map(name))];
  };
  const vic = C.ven.f.find((f) => f.n === 'vcat')?.vic;
  // 🏷️ in Work mode / a business's tab only business finance categories count (a personal one, e.g. 🏠 Housing &
  // Utilities, isn't shown there); elsewhere a vendor's own category
  const bizCatNames = new Set(list('bcat').map((c: any) => key(c.name)));
  const catOf = (v: any) => { const t = topCat(v.vcat); return !t ? '' : work && !bizCatNames.has(key(t)) ? '' : t; };
  const catIc = (g: string) => (work ? list('bcat').find((c: any) => key(c.name) === key(g))?.icon : vic?.(list, g)) || '🏷️';
  // 🧩 a vendor's business area (its main area: "Kitchen › Prep" → Kitchen)
  const areaOf = (v: any) => String(v.wcat || '').split(' › ')[0].trim();
  const areaIc = (g: string) => list('wcat').find((c: any) => !c.parent && key(c.name) === key(g))?.icon || '🧩';
  if (by === 'area') return (
    <GroupedCards k="ven" rows={rows} groupOf={areaOf} none="No business area" groupLabel={(g) => <>{areaIc(g)} {g}</>}
      mark={{ field: 'pref', on: '⭐', off: '☆', word: 'Mark preferred', done: 'Preferred' }} onOpen={onOpen}
      img={(v) => (v.logo ? <AttImg att={v.logo} alt="" className="logo" /> : <span className="logo-ic" aria-hidden="true">🏪</span>)} />
  );
  return (
    // ⭐ preferred vendors come first in each card
    <GroupedCards k="ven" rows={rows}
      groupOf={by === 'cat' ? catOf : itemsOf}
      none={by === 'cat' ? (work ? 'No business finance category' : 'No category') : 'Not in any budget item'}
      groupLabel={by === 'cat' ? (g) => <>{catIc(g)} {g}</> : (g) => <>🎯 {g}</>}
      mark={{ field: 'pref', on: '⭐', off: '☆', word: 'Mark preferred', done: 'Preferred' }} onOpen={onOpen}
      img={(v) => (v.logo ? <AttImg att={v.logo} alt="" className="logo" /> : <span className="logo-ic" aria-hidden="true">🏪</span>)} />
  );
}

type OrgRole = 'Lead' | 'Customer';
const ORGANIZATION_TYPES = [
  ['Business / For profit', 'Company (for profit)'],
  ['Gov', 'Government'],
  ['NGO', 'NGO'],
  ['Other', 'Other'],
] as const;
export function VendorDirectory({ role, business, government = false, chooseType = false }: { role?: OrgRole; business?: string; government?: boolean; chooseType?: boolean } = {}) {
  const { list, patch, add, del } = useStore();
  const scopedList = useScopedList();
  const archBtn = useArchBtn();
  const scope = useScope();
  const [openOrganizationForm, setOpenOrganizationForm] = useState<((defaults: Record<string, string>) => void) | null>(null);
  // 💻 a vendor that's also a software is listed in Software too (its own row there, kept in step); unticked, that row goes
  const swVendor = async (v: any) => {
    const software = list('sw');
    const organizations = list('ven');
    const linked = software.find((row: any) => String(row.fromVen || '') === String(v.id));
    const available = software.filter((row: any) => !row.fromVen);
    const sw = linked || (v.isSw ? matchingSoftware(available, organizations, v.name, v.name)
      || matchingSoftware(available, organizations, v.name, '') : undefined);
    // unticked: a row it made goes; one that was already in Software just stops following it
    if (!v.isSw) { if (sw?.venMade) { await copyAtt(null, `sw-${sw.id}-photo`, sw.photo); del('sw', sw.id); } else if (sw) patch('sw', sw.id, { fromVen: '', isVen: false }); return; }
    if (matchingSoftware(software, organizations, v.name, v.name, sw?.id)) return;
    const id = sw ? sw.id : Date.now() + 2;
    const plat = [].concat(v.plat || []);
    const row = { name: v.name, vendor: v.name, plat, share: v.share || 'Personal', biz: bizIds(v), ...(v.web && plat.includes('Web application' as never) && !sw?.wurl ? { wurl: v.web } : {}), ...(v.logo || !sw ? { photo: await copyAtt(v.logo, `sw-${id}-photo`, sw?.photo) } : {}), fromVen: v.id };
    if (sw) patch('sw', sw.id, { ...row, isVen: true });
    else add('sw', { id, created: new Date().toISOString(), venMade: true, isVen: true, ...row });
  };

  // ⚔️ "Is it?" → Competitor keeps a matching competitor row in Lists › Competitors (and removes it when unchecked).
  const syncCompetitor = async (v: any, before?: any) => {
    const isComp = ([] as string[]).concat(v.isit || []).includes('Competitor');
    const source = `ven:${v.id}`;
    const comps = list('comp');
    const existing = comps.find((c: any) => String(c.source || '') === source) || (!before && comps.find((c: any) => !c.source && String(c.name || '').trim().toLowerCase() === String(v.name || '').trim().toLowerCase()));
    if (!isComp) {
      if (existing && String(existing.source || '') === source) del('comp', existing.id);
      return;
    }
    const base: any = { name: v.name || 'Competitor', web: v.web || '', side: 'Professional' };
    if (v.logo) base.logo = await copyAtt(v.logo, `comp-${existing?.id || Date.now()}-logo`, existing?.logo);
    else if (existing?.logo) base.logo = existing.logo;
    if (existing) patch('comp', existing.id, { ...base, source, edited: new Date().toISOString() });
    else add('comp', { id: Date.now() + 3, created: new Date().toISOString(), ...base, source, logo: base.logo || null });
  };
  const [ledger, setLedger] = useState<any>(null);
  const [noteOrg, setNoteOrg] = useState<any>(null);
  const open = (v: any) => setLedger({ id: v.id, name: v.name, photo: v.logo });
  // ⚡ what was spent at each shop / brand, added up once for all vendors (not searched again for each one)
  const exps = list('exp');
  const spendIx = useMemo(() => {
    const m = new Map<string, { total: number; month: number; n: number }>(), mon = cm();
    exps.forEach((r: any) => {
      const amt = +r.amt || 0, inMonth = ym(r.date) === mon;
      // what you bought there, or of its brand (counted once if both)
      [...new Set([String(r.merch || '').trim().toLowerCase(), String(r.brand || '').trim().toLowerCase()].filter(Boolean))].forEach((k) => {
        const x = m.get(k) || { total: 0, month: 0, n: 0 };
        x.total += amt; if (inMonth) x.month += amt; x.n++; m.set(k, x);
      });
    });
    return m;
  }, [exps]);
  const spent = (name?: string) => {
    // a vendor with no name yet has spent nothing (and mustn't match every expense with no shop)
    const n = String(name ?? '').trim().toLowerCase();
    return (n && spendIx.get(n)) || { total: 0, month: 0, n: 0 };
  };
  // a tab's vendors: '*' all, a business's id, or (none) the personal ones
  const venIn = (v: any, biz?: string) => (biz === '*' ? true : biz ? inBiz(v, biz) : v.share !== 'Work');
  const matchesGovernment = (v: any) => {
    return !government || isGovernmentOrg(v);
  };
  const autoSect = useAutoSect();
  // 🏘️ a building picked but no sector: take the sector the building is in
  const sectFromBldg = (v: any) => {
    if (!v?.bldg || v.sect) return;
    const b = list('bldg').find((x: any) => String(x.id) === String(v.bldg));
    const bs = ([] as any[]).concat(b?.sect ?? []).map(String).filter(Boolean);
    if (bs[0]) patch('ven', v.id, { sect: bs[0] });
  };
  // 🤝 a business's / job's vendors by status: ✅ Active, 🛟 Backup, ⛔ Rejected, ❔ not set yet (remembered per tab)
  const [stTab, setStTab] = useState<Record<string, string>>({});
  const STATUSES: [string, string][] = [['*', '🗂️ All'], ['Active', '✅ Active'], ['Backup', '🛟 Backup'], ['Rejected', '⛔ Rejected'], ['', '❔ Unassigned']];
  const stOk = (v: any, st: string) => st === '*' || String(v.vstatus || '') === st;
  const venList = (biz?: string, archived = false): ReactNode => {
    const byStatus = !!biz && biz !== '*' && !role && !archived;
    const st = byStatus ? stTab[biz!] ?? '*' : '*';
    // 💼 a business's or job's vendors, or everything in 💼 Work mode: business areas and business categories
    const workView = (!!biz && biz !== '*') || scope === 'work';
    const base = (v: any) => !!v.arch === archived && venIn(v, biz) && matchesGovernment(v) && (!role || (role === 'Lead' ? isLeadOrg(v) : isCustOrg(v)));
    return (
        <>
          <Hint>{government ? 'Set Organization type to Government to show an organization here.' : 'Vendors show up as suggestions in the Merchant field when adding expenses. New merchants typed on an expense are added here automatically.'}</Hint>
          {byStatus ? (
            <div className="sub" role="tablist" aria-label="Vendor status">
              {STATUSES.map(([k, l]) => <button key={k || 'none'} type="button" role="tab" aria-selected={st === k} className={st === k ? 'on' : ''} onClick={() => setStTab({ ...stTab, [biz!]: k })}>{l} ({list('ven').filter((v: any) => base(v) && stOk(v, k)).length})</button>)}
            </div>
          ) : null}
          {/* 📥 many at once, e.g. brands copied from Notion or a sheet: name and logo (image link) columns, for the businesses ticked */}
          {archived || role || government ? null : <div className="lbar" style={{ justifyContent: 'flex-end', margin: '0 0 6px' }}><PlacesImport k="ven" label="vendors / organizations" bizPick={biz && biz !== '*' ? [biz] : []} askAll={['bnature']} /></div>}
          <Crud
            key={`${biz || 'personal'}-${archived}-${st}`}
            k="ven"
            stampFilters
            filter={(v) => base(v) && stOk(v, st)}
            addLabel={government ? 'Add government organization' : chooseType ? 'Add organization' : undefined}
            addButton={chooseType ? (open) => <button type="button" className="btn addbtn" title="Shortcut: N" onClick={() => setOpenOrganizationForm(() => open)}>＋ Add organization in</button> : undefined}
            noAdd={archived}
            bulk={(rows, clear) => archBtn('ven', rows, clear, archived)}
            defaults={{ ...(biz && biz !== '*' ? { share: 'Work', biz } : { share: (government || chooseType) && scope === 'work' ? 'Work' : 'Personal' }), ...(government ? { orgType: 'Government', bnature: ['Government'] } : {}), ...(role === 'Lead' ? { lstat: 'Not contacted' } : role === 'Customer' ? { lstat: 'Customer' } : {}), ...(st !== '*' && st ? { vstatus: st } : {}) }}
            empty={government ? 'No government organizations yet.' : role ? `No organization ${role.toLowerCase()}s yet.` : 'No vendors yet.'}
            editable
            confirmDelete="vendor"
            // how many vendors are listed (filters included): under the Name heading, and above the list
            fieldTotals={{ name: (rows) => `${rows.length} vendor${rows.length === 1 ? '' : 's'}` }}
            onAdded={(v) => { void swVendor(v); void syncCompetitor(v); if (v.bldg) sectFromBldg(v); else autoSect('ven', v); }}
            onEdited={(b, v) => { void swVendor(v); void syncCompetitor(v, b); if (v.bldg) sectFromBldg(v); else autoSect('ven', v); }}
            onDeleted={(v) => { const c = list('comp').find((x: any) => String(x.source || '') === `ven:${v.id}`); if (c) del('comp', c.id); }}
            onOpen={open}
            // 🎯 Leads: the lead status as a coloured chip at the top of each card (not a line among the details)
            cardTop={role === 'Lead' ? (v) => <LeadChip v={v} /> : undefined}
            galleryHide={role === 'Lead' ? ['lstat'] : undefined}
            // 🏢 in Lead (company) / Customer (company): the company's building after its name, "Acme (Tower B)"
            titleSuffix={role ? (v) => { const b = list('bldg').find((x: any) => String(x.id) === String(v.bldg)); return b?.name ? <span className="mu" style={{ fontWeight: 400 }}> ({b.name})</span> : null; } : undefined}
            // a card per main category, or per budget item they sell; ⭐ preferred vendors come first
            ownView={[
              ...(workView ? [{ label: 'By area', ic: '🧩', render: (rows: any[], act: any) => <VendorGroups rows={rows} onOpen={act.edit} by="area" work /> }] : []),
              { label: 'By finance category', ic: '🏷️', render: (rows, act) => <VendorGroups rows={rows} onOpen={act.edit} by="cat" work={workView} /> },
              { label: 'By item', ic: '🎯', render: (rows, act) => <VendorGroups rows={rows} onOpen={act.edit} by="item" /> },
            ]}
            extra={[
              { l: 'Notes', ic: '📄', cell: (v) => <button type="button" className="fclear" onClick={(e) => { e.stopPropagation(); setNoteOrg(v); }}>📄 {v.notesHtml ? 'Open' : 'Add'}</button> },
              { l: 'Ledger', ic: '📒', cell: (v) => { const n = spent(v.name).n; return <button type="button" className="fclear" onClick={() => open(v)}>📒 {n ? `${n} expense${n === 1 ? '' : 's'}` : 'Ledger'}</button>; } },
              // 💬 its comments: the count, and straight to them on its page
              { l: 'Comments', ic: '💬', cell: (v) => { const n = ([] as any[]).concat(v.comments || []).length; return <button type="button" className="fclear" title="Comments about this organization" onClick={(e) => { e.stopPropagation(); open(v); setTimeout(() => document.querySelector('.con-comments')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120); }}>💬 {n || 'Add'}</button>; } }
            ]}
          />
          {archived ? null : <ArchivedFold n={list('ven').filter((v: any) => v.arch && venIn(v, biz) && matchesGovernment(v) && (!role || (role === 'Lead' ? isLeadOrg(v) : isCustOrg(v)))).length} id="ven">{venList(biz, true)}</ArchivedFold>}
          {chooseType && !archived && openOrganizationForm ? (
            <Popup title="Which type of organization?" onClose={() => setOpenOrganizationForm(null)}>
              <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'flex-start', gap: 8 }}>
                {ORGANIZATION_TYPES.map(([label, orgType]) => (
                  <button key={orgType} type="button" className="fclear" onClick={() => {
                    setOpenOrganizationForm(null);
                    openOrganizationForm({ orgType });
                  }}>{label}</button>
                ))}
              </div>
            </Popup>
          ) : null}
          {ledger && !archived ? <Ledger contact={ledger} vendor onClose={() => setLedger(null)} /> : null}
          {noteOrg && !archived ? <OrganizationNotes org={list('ven').find((x: any) => x.id === noteOrg.id) || noteOrg} onClose={() => setNoteOrg(null)} /> : null}
        </>
    );
  };
  // businesses with a tab here: open ones you've saved vendors for
  const venBiz = [
    ...list('biz').filter((b: any) => !['Closed', 'Sold'].includes(b.status) && list('ven').some((v: any) => !v.arch && v.share !== 'Personal' && inBiz(v, b.id))),
    // 💼 a job with vendors filed under it has its own tab too
    ...list('wk').filter((j: any) => list('ven').some((v: any) => !v.arch && v.share !== 'Personal' && inBiz(v, `wk:${j.id}`))).map((j: any) => ({ id: `wk:${j.id}`, name: j.company || jobLabel(j), job: true })),
  ];
  const rowsFor = (biz?: string) => scopedList('ven').filter((v: any) => !v.arch && venIn(v, biz) && matchesGovernment(v)).map((v: any) => ({ v, ...spent(v.name) })).sort((a: any, b: any) => b.total - a.total);
  const spendAnalytics = (biz?: string) => {
    const rows = rowsFor(biz);
    return rows.length ? (
      <Card title="Spend by vendor">
        {rows.map(({ v, total, month, n }: any) => (
          <div className="row" key={v.id}>
            <span>{v.name} <span className="mu">· {n} expense{n === 1 ? '' : 's'}</span></span>
            <span><b>{money(total)}</b> <span className="mu">({money(month)} this month)</span></span>
          </div>
        ))}
      </Card>
    ) : <Card>No vendors yet.</Card>;
  };
  if (government) return venList('*');
  if (business) return <Tabbed label="List" main={venList(business)} analytics={spendAnalytics(business)} />;
  if (role) {
    const work = [...list('biz').map((b: any) => ({ id: String(b.id), name: b.name || 'Business' })), ...list('wk').map((j: any) => ({ id: `wk:${j.id}`, name: j.company || 'Job' }))];
    if (!work.length) return <Empty>Add a business or job first to file organization leads or customers under it.</Empty>;
    const [first, ...rest] = work;
    return <Tabbed label={`🏢 ${first.name}`} main={<Tabbed label="List" main={venList(first.id)} analytics={spendAnalytics(first.id)} />} more={rest.map((item) => [`🏢 ${item.name}`, <Tabbed key={item.id} label="List" main={venList(item.id)} analytics={spendAnalytics(item.id)} />] as [string, ReactNode])} />;
  }
  return (
    <Tabbed
      label={venBiz.length ? '👤 Personal' : 'Vendors'}
      analytics={spendAnalytics(chooseType && scope === 'work' && !venBiz.length ? '*' : undefined)}
      // always: 🗂️ All, then 👤 Personal, then each business (a vendor for Both shows in Personal and its business)
      before={venBiz.length ? [['🗂️ All', <Tabbed key="all" label="List" main={venList('*')} analytics={spendAnalytics('*')} />]] : undefined}
      more={venBiz.map((b: any) => [`🏢 ${b.job ? '💼 ' : ''}${b.name}`, <Tabbed key={String(b.id)} label="List" main={venList(String(b.id))} analytics={spendAnalytics(String(b.id))} />] as [string, ReactNode])}
      main={venBiz.length ? <Tabbed key="personal" label="List" main={venList(undefined)} analytics={spendAnalytics(undefined)} /> : venList(chooseType && scope === 'work' && !venBiz.length ? '*' : undefined)}
    />
  );
}

function isGovernmentOrg(v: any) {
  if (v.orgType && v.orgType !== 'N/A') return v.orgType === 'Government';
  return naturesOf(v.bnature).some((nature) => nature.toLowerCase() === 'government');
}

function OrganizationOverview({ open }: { open: (label: string) => void }) {
  const list = useScopedList();
  const [noInfo, setNoInfoState] = useState(false);
  useEffect(() => { try { setNoInfoState(localStorage.getItem('lifemgr-noinfo-orgov') === '1'); } catch {} }, []);
  const setNoInfo = (v: boolean) => { setNoInfoState(v); try { localStorage.setItem('lifemgr-noinfo-orgov', v ? '1' : '0'); } catch {} };
  const organizations = list('ven').filter((org) => !org.arch);
  return (
    <>
      <div className="lbar" style={{ justifyContent: 'flex-end', margin: '0 0 8px' }}>
        <button type="button" className={'fclear info-tog' + (noInfo ? '' : ' set')} aria-pressed={!noInfo} onClick={() => setNoInfo(!noInfo)}>{noInfo ? 'ℹ️ Info off' : 'ℹ️ Info on'}</button>
      </div>
      <div className="hg">
        <HomeCard icon="🗂️" title="All organizations" rows={[['Saved', organizations.length]]} bare={noInfo} onOpen={() => open('🗂️ All')} />
        <HomeCard icon="🏪" title="Vendors" rows={[]} bare={noInfo} onOpen={() => open('🏪 Vendors')} />
        <HomeCard icon="🎯" title="Leads" rows={[['Leads', organizations.filter(isLeadOrg).length]]} bare={noInfo} onOpen={() => open('🎯 Leads')} />
        <HomeCard icon="🛒" title="Customers" rows={[['Customers', organizations.filter(isCustOrg).length]]} bare={noInfo} onOpen={() => open('🛒 Customers')} />
        <HomeCard icon="🏛️" title="Government" rows={[['Organizations', organizations.filter(isGovernmentOrg).length]]} bare={noInfo} onOpen={() => open('🏛️ Gov')} />
      </div>
    </>
  );
}

function OrganizationPurposes() {
  const { list } = useStore();
  const [openId, setOpenId] = useState<string | null>(null);
  const organizations = new Map(list('ven').map((organization) => [String(organization.id), organization]));
  const owners = [
    ...list('biz').map((business) => ({
      id: String(business.id), label: business.name || 'Business',
    })),
    ...list('wk').map((job) => ({ id: `wk:${job.id}`, label: jobLabel(job) })),
  ];
  const tabs = owners.map(({ id, label }): [string, ReactNode] => [
    label,
    <Crud key={id} k="orgPurpose" editable addLabel="Add purpose" empty="No purposes yet."
      defaults={{ owner: id }} filter={(purpose) => purpose.owner === id}
      galleryHide={['organizations']}
      cardBottom={(purpose) => {
        const linked = [...new Set([purpose.organizations ?? []].flat().map(String))]
          .map((organizationId) => organizations.get(organizationId)).filter(Boolean);
        return linked.length ? <ul className="actlist" aria-label="Organizations">
          {linked.map((organization) => <li key={organization.id}>
            {organization.logo ? <AttImg att={organization.logo} alt="" className="logo" /> : null}
            <span>{organization.name || 'Unnamed organization'}</span>
          </li>)}
        </ul> : null;
      }}
      onOpen={(purpose) => setOpenId(String(purpose.id))} openInTable="Open purpose page" />,
  ]);
  const [first, ...more] = tabs;
  const purpose = openId == null ? undefined : list('orgPurpose').find((row) => String(row.id) === openId);
  return first ? <>
    <Tabbed label={first[0]} main={first[1]} more={more} />
    {purpose ? <OrganizationPurposePage purpose={purpose} owner={owners.find(({ id }) => id === String(purpose.owner))?.label}
      onClose={() => setOpenId(null)} /> : null}
  </> : <Empty>Add a business or job first.</Empty>;
}

function OrganizationPurposePage({ purpose, owner, onClose }: { purpose: any; owner?: string; onClose: () => void }) {
  const { list } = useStore();
  const linked = new Set([purpose.organizations ?? []].flat().map(String));
  const organizations = list('ven').filter((organization) => linked.has(String(organization.id)));
  return <FullView title={purpose.name || 'Purpose'} meta={owner} onClose={onClose}>
    <Card title={`🏢 Organizations (${organizations.length})`}>
      {organizations.length ? <ul className="actlist">
        {organizations.map((organization) => <li key={organization.id}>
          {organization.logo ? <AttImg att={organization.logo} alt="" className="logo" /> : null}
          <b>{organization.name || 'Unnamed organization'}</b>
          {organization.orgType && organization.orgType !== 'N/A' ? <span className="mu">{organization.orgType}</span> : null}
        </li>)}
      </ul> : <Empty>No organizations linked to this purpose.</Empty>}
    </Card>
  </FullView>;
}

/** Organizations, with leads and customers filed under a business or job. */
const ORG_NOTE_TEMPLATES = 'orgNoteTemplates';
const DEFAULT_ORG_NOTE_TEMPLATE = '<h3>Name</h3><p><br></p><h3>About</h3><p><br></p><h3>Contacts / people</h3><p><br></p><h3>Notes</h3><p><br></p>';

function OrganizationNotes({ org, onClose }: { org: any; onClose: () => void }) {
  const { list, patch, readOnly } = useStore();
  const templates = list(ORG_NOTE_TEMPLATES);
  const defaultTemplate = templates.find((template: any) => template.def) || templates[0];
  const defaultId = String(defaultTemplate?.id ?? '');
  const [selected, setSelected] = useState(() => {
    const cur = String(org.notesTemplate || '');
    return templates.some((template: any) => String(template.id) === cur) ? cur : defaultId;
  });
  const applied = useRef(selected);
  const editor = useRef<HTMLDivElement | null>(null);
  const fromTemplate = (id: string) => {
    const template = templates.find((item: any) => String(item.id) === String(id)) || (id ? undefined : defaultTemplate);
    return cleanHtml(notesFromTemplate({ name: org.name || 'Organization' }, template?.html || DEFAULT_ORG_NOTE_TEMPLATE));
  };
  const start = (id = selected) => fromTemplate(id);
  const opened = useRef(start());
  const [html, setHtml] = useState(opened.current);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const saveTo = useRef((value: string) => {});
  saveTo.current = (value: string) => patch('ven', org.id, { notesHtml: cleanHtml(value), notesTemplate: applied.current, edited: new Date().toISOString() });
  const save = useRef(autoSaver<string>((value) => saveTo.current(value), 800, setSaving)).current;
  useEffect(() => save.flush, [save]);
  useEffect(() => {
    const nextSelected = templates.some((template: any) => String(template.id) === String(org.notesTemplate))
      ? String(org.notesTemplate)
      : defaultId;
    const next = String(org.notesHtml || fromTemplate(nextSelected));
    opened.current = next;
    applied.current = nextSelected;
    setSelected(nextSelected);
    setHtml(next);
    setDirty(false);
    if (editor.current) editor.current.innerHTML = next;
  }, [org.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (applied.current === selected || !editor.current) return;
    // If notes are empty, auto-fill from the newly selected template. Otherwise just remember the selection.
    if (!editor.current.innerText.trim() && !editor.current.querySelector('img')) {
      const next = start(selected);
      editor.current.innerHTML = next;
      setHtml(next);
      setDirty(true);
      save.change(next);
    }
    applied.current = selected;
    if (String(org.notesTemplate || '') !== selected) patch('ven', org.id, { notesTemplate: selected });
  }, [selected]); // eslint-disable-line react-hooks/exhaustive-deps
  const change = () => {
    if (!editor.current) return;
    const next = editor.current.innerHTML;
    setHtml(next);
    setDirty(true);
    save.change(next);
  };
  const applyTemplate = (id: string) => {
    if (!editor.current) return;
    if (editor.current.innerHTML !== start(applied.current) && !window.confirm('Replace these notes with the selected template?')) return;
    const next = start(id);
    editor.current.innerHTML = next;
    setHtml(next);
    applied.current = id;
    setDirty(true);
    save.change(next);
    if (String(org.notesTemplate || '') !== id) patch('ven', org.id, { notesTemplate: id });
  };
  const saved = !dirty && !saving && !!String(org.notesHtml || '').trim();
  return (
    <FullView title={<>{org.logo ? <AttImg att={org.logo} alt="" className="logo" style={{ width: 28, height: 28, objectFit: 'cover', borderRadius: 8, verticalAlign: 'middle', marginRight: 8 }} /> : null}{org.name || 'Organization'} notes</>} onClose={onClose}>
      <div className="card" style={{ marginBottom: 12 }}>
        <div className="lbar" style={{ justifyContent: 'flex-start', gap: 8, flexWrap: 'wrap' }}>
          <label style={{ minWidth: 220 }}>Template
            <select value={selected} onChange={(e) => setSelected(e.target.value)}>
              <option value="">Default</option>
              {templates.map((t: any) => <option key={t.id} value={String(t.id)}>{t.def ? '⭐ ' : ''}{t.name || 'Template'}</option>)}
            </select>
          </label>
          <button type="button" className="fclear" onClick={() => applyTemplate(selected)}>↺ Start from template</button>
          {saving ? <span className="mu" role="status">Saving…</span> : saved ? <span className="mu" role="status">✓ Saved</span> : null}
          {!readOnly ? <button type="button" className="btn" onClick={() => { save.flush(); saveTo.current(editor.current?.innerHTML || html); setDirty(false); }}>Save notes</button> : null}
        </div>
      </div>
      <div className="card">
        <div className="tb" style={{ marginBottom: 8 }}>
          {TOOLBAR.map(([cmd, label, title, arg]) => (
            <button key={title} type="button" className="tbb" data-tip={title} aria-label={title} onMouseDown={(e) => { e.preventDefault(); runTool(cmd, arg); }}>{label}</button>
          ))}
        </div>
        <div ref={editor} className="ed rt" contentEditable={!readOnly} suppressContentEditableWarning data-ph="Write notes about this organization…" onInput={change}
          onBlur={() => save.flush()} onKeyDown={(e) => { if (editor.current) stampOnAt(e, editor.current); }} />
      </div>
    </FullView>
  );
}

export function Organization() {
  const { list: allList, add, patch } = useStore();
  // ⚔️ a competitor added from Lists › Competitors is an organization too: show it here even if that page wasn't reopened
  useEffect(() => backfillCompOrgs(allList, add, patch), [allList, add, patch]);
  const [tab, setTabState] = useState<'ov' | 'all' | 'vendors' | 'for' | 'leads' | 'customers' | 'gov' | 'templates'>('ov');
  const setTab = (t: 'ov' | 'all' | 'vendors' | 'for' | 'leads' | 'customers' | 'gov' | 'templates', label?: string) => { setTabState(t); if (label) setTabInUrl('tab', slugify(label)); };
  return (
    <>
      <div className="sub" role="tablist" aria-label="Organization sections" style={{ flexWrap: 'wrap' }}>
        <button type="button" role="tab" aria-selected={tab === 'ov'} className={tab === 'ov' ? 'on' : ''} onClick={() => setTab('ov', '🗺️ Overview')}>🗺️ Overview</button>
        <button type="button" role="tab" aria-selected={tab === 'all'} className={tab === 'all' ? 'on' : ''} onClick={() => setTab('all', '🗂️ All')}>🗂️ All</button>
        <button type="button" role="tab" aria-selected={tab === 'vendors'} className={tab === 'vendors' ? 'on' : ''} onClick={() => setTab('vendors', '🏪 Vendors')}>🏪 Vendors</button>
        <button type="button" role="tab" aria-selected={tab === 'for'} className={tab === 'for' ? 'on' : ''} onClick={() => setTab('for', '🎯 For')}>🎯 For</button>
        <button type="button" role="tab" aria-selected={tab === 'leads'} className={tab === 'leads' ? 'on' : ''} onClick={() => setTab('leads', '🎯 Leads')}>🎯 Leads</button>
        <button type="button" role="tab" aria-selected={tab === 'customers'} className={tab === 'customers' ? 'on' : ''} onClick={() => setTab('customers', '🛒 Customers')}>🛒 Customers</button>
        <button type="button" role="tab" aria-selected={tab === 'gov'} className={tab === 'gov' ? 'on' : ''} onClick={() => setTab('gov', '🏛️ Gov')}>🏛️ Gov</button>
        <button type="button" role="tab" aria-selected={tab === 'templates'} className={tab === 'templates' ? 'on' : ''} onClick={() => setTab('templates', '📄 Notes templates')}>📄 Notes templates</button>
      </div>
      {tab === 'ov' ? <OrganizationOverview open={(k) => {
        const map: Record<string, 'ov' | 'all' | 'vendors' | 'for' | 'leads' | 'customers' | 'gov' | 'templates'> = { all: 'all', vendors: 'vendors', leads: 'leads', customers: 'customers', gov: 'gov', '🗂️ All': 'all', '🏪 Vendors': 'vendors', '🎯 Leads': 'leads', '🛒 Customers': 'customers', '🏛️ Gov': 'gov' };
        const t = map[k] || 'all';
        const label = k.startsWith('🗂️') || k.startsWith('🏪') || k.startsWith('🎯') || k.startsWith('🛒') || k.startsWith('🏛️') ? k : undefined;
        setTab(t, label);
      }} /> : null}
      {tab === 'all' ? <><Hint>Organizations: your vendors, and the companies that are your leads and customers. Use the tabs for vendors, leads and customers (people are in Relationships › Contacts).</Hint><VendorDirectory key="all" chooseType /></> : null}
      {tab === 'vendors' ? <VendorDirectory key="vendors" /> : null}
      {tab === 'for' ? <OrganizationPurposes /> : null}
      {tab === 'leads' ? <OrganizationRoleView key="leads" role="Lead" /> : null}
      {tab === 'customers' ? <OrganizationRoleView key="customers" role="Customer" /> : null}
      {tab === 'gov' ? <VendorDirectory key="gov" government /> : null}
      {tab === 'templates' ? <NotesTemplates collection="ven" templateCollection={ORG_NOTE_TEMPLATES} templateField="notesTemplate" title="📄 Organization notes templates" description="Create templates for organization notes. The Name section can be filled from the organization." builtIn={DEFAULT_ORG_NOTE_TEMPLATE} /> : null}
    </>
  );
}
export const Vendors = Organization;

// (organizations only: no 👥 Contacts section here; people are in Relationships › Contacts)
function OrganizationRoleView({ role }: { role: OrgRole }) {
  return <VendorDirectory role={role} />;
}

/* ---------- Clothing: what colour to wear each day, by week of the month ---------- */

const CLOTH_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const CLOTH_COLS: [string, string][] = [['def', 'Default'], ['w1', '1st week'], ['w2', '2nd week'], ['w3', '3rd week'], ['w4', '4th week']];
// your starting plan; edits are saved over it (Settings › Data exports it with everything else)
const CLOTH_PLAN: Record<string, Record<string, string>> = {
  Monday: { def: 'Blue', w1: 'White (upper)', w2: 'Light blue (upper)', w3: 'Light grey', w4: 'Navy blue' },
  Tuesday: { def: 'Maroon / Red', w1: 'Maroon / Burgundy', w2: 'Orange / Rust', w3: 'Light brown', w4: 'Lavender' },
  Wednesday: { def: 'Green', w1: 'Light green', w2: 'Dark green / Army green', w3: 'Teal', w4: 'Red' },
  Thursday: { def: 'Pink', w1: 'Yellow', w2: 'Beige', w3: 'Royal blue', w4: 'Mustard' },
  Friday: { def: 'Yellow', w1: 'Pink', w2: 'Purple', w3: 'Peach / Coral', w4: 'Off-white (Cream)' },
  Saturday: { def: 'Black', w1: 'Black', w2: 'Dark brown', w3: 'Black', w4: 'Dark grey / Charcoal' },
  Sunday: { def: 'White / Grey', w1: 'Chequed shirt', w2: 'Chequed shirt', w3: 'Chequed shirt', w4: 'Chequed shirt' },
};
// colour words → swatches (longest names first, so "light blue" wins over "blue")
const SWATCH: [string, string][] = ([
  ['navy blue', '#1f2a5a'], ['royal blue', '#2b4fd6'], ['light blue', '#9cc9f0'], ['light grey', '#d3d3d3'], ['light gray', '#d3d3d3'], ['light green', '#9fdc8f'],
  ['dark green', '#1f5130'], ['army green', '#4b5320'], ['light brown', '#b5835a'], ['dark brown', '#5a3a22'], ['dark grey', '#4a4a4a'], ['off-white', '#f6f1e3'],
  ['burgundy', '#800020'], ['maroon', '#7b1e2b'], ['charcoal', '#36454f'], ['lavender', '#b9a7e6'], ['mustard', '#d6a400'], ['coral', '#ff7f6b'], ['peach', '#ffc7a6'],
  ['cream', '#fff4d6'], ['beige', '#e6d5b0'], ['orange', '#f08a24'], ['rust', '#b7410e'], ['purple', '#7d3cb5'], ['teal', '#14858a'], ['yellow', '#f5d000'],
  ['dusty rose', '#c99ba0'], ['mauve', '#b784a7'], ['rose', '#e8a0ad'], ['khaki', '#c3b091'], ['camel', '#c19a6b'], ['tan', '#d2b48c'], ['olive', '#708238'],
  ['sky blue', '#87ceeb'], ['powder blue', '#b0d4e8'], ['baby pink', '#f8c8dc'], ['mint', '#98e0c0'], ['sea green', '#2e8b57'], ['turquoise', '#30c5c0'], ['cobalt', '#0047ab'],
  ['indigo', '#3f3f9a'], ['denim', '#3f5f8a'], ['lilac', '#c8a2c8'], ['magenta', '#d1338a'], ['wine', '#722f37'], ['ivory', '#fffff0'], ['gold', '#d4af37'], ['silver', '#c0c0c0'],
  ['green', '#2f9e44'], ['pink', '#f39bc3'], ['white', '#ffffff'], ['black', '#111111'], ['blue', '#2f6fe0'], ['red', '#d33'], ['grey', '#9a9a9a'], ['gray', '#9a9a9a'], ['brown', '#8b5a2b'],
] as [string, string][]).sort((a, b) => b[0].length - a[0].length);
const swatchesOf = (text: string) => {
  let t = ` ${text.toLowerCase()} `;
  const out: string[] = [];
  for (const [w, c] of SWATCH) {
    const i = t.indexOf(w);
    if (i >= 0) { out.push(c); t = t.slice(0, i) + ' '.repeat(w.length) + t.slice(i + w.length); }
  }
  return /cheque|check|plaid/i.test(text) ? ['check', ...out] : out.slice(0, 3);
};
const Swatches = ({ text }: { text: string }) => (
  <span className="sw-row" aria-hidden="true">{swatchesOf(text).map((c, i) => <i key={i} className={c === 'check' ? 'sw sw-check' : 'sw'} style={c === 'check' ? undefined : { background: c }} />)}</span>
);

/** Today's colour from the plan: the day's column for this week of the month (days 1–7 = 1st week … 22–28 = 4th; 29–31 use Default). */
export function todayOutfit(saved?: Record<string, Record<string, string>>) {
  const plan = saved || CLOTH_PLAN;
  const now = new Date(), day = CLOTH_DAYS[(now.getDay() + 6) % 7];
  const wk = Math.ceil(now.getDate() / 7), col = wk <= 4 ? `w${wk}` : 'def';
  return { plan, day, wk, col, pick: plan[day]?.[col] || plan[day]?.def || '' };
}

const CLOTH_CAT = 'Clothing & Accessories';
const CLOTH_LINKS = 'clothLinks'; // { 'Monday:w1': ['12', '15'], … }: the clothing items (budgets) worn in each cell
/** 🧴 a Budget item filed under Hygiene & Grooming (its category or product category, top or sub). */
const isGrooming = (b: any) => [b.cat, b.catWork, b.pcatg].some((c) => /hygiene\s*(&|and)\s*grooming/i.test(String(c || '')));
/** What you can link to the plan: the Budget list's Clothing & Accessories items, then its Hygiene & Grooming ones (each with its photo and name). */
const clothItems = (list: (k: string) => any[]) => {
  const all = list('bud').filter((b: any) => !b.arch);
  return [...all.filter((b: any) => topCat(b.cat) === CLOTH_CAT), ...all.filter((b: any) => topCat(b.cat) !== CLOTH_CAT && isGrooming(b))];
};
/** The items linked to one cell of the plan. */
// `cell`: the linked items of this cell can be unlinked one by one (×)
const OutfitItems = ({ ids, big, cell }: { ids: string[]; big?: boolean; cell?: string }) => {
  const { S, list, setKey } = useStore();
  const items = ids.map((id) => list('bud').find((b: any) => String(b.id) === id)).filter(Boolean);
  const unlink = (id: string) => { const links = S[CLOTH_LINKS] || {}; setKey(CLOTH_LINKS, { ...links, [cell!]: (links[cell!] || []).filter((x: string) => x !== id) }); };
  return items.length ? (
    <span className={'outfit' + (big ? ' big' : '')}>
      {items.map((b: any) => <span key={b.id} className="outfit-i" title={b.name}>{b.photo ? <AttImg att={b.photo} alt={b.name} className="outfit-pic" /> : <span className="outfit-pic none">{isGrooming(b) ? '🧴' : '👕'}</span>}<small>{b.name}</small>{cell ? <button type="button" className="outfit-x" aria-label={`Unlink ${b.name}`} title="Unlink" onClick={(e) => { e.stopPropagation(); unlink(String(b.id)); }}>×</button> : null}</span>)}
    </span>
  ) : null;
};

/** Pick the clothing items worn in one cell (from the Budget list's clothing). */
function OutfitPicker({ cell, onClose }: { cell: string; onClose: () => void }) {
  const { S, list, setKey } = useStore();
  const nav = useContext(NavCtx);
  const links: Record<string, string[]> = S[CLOTH_LINKS] || {};
  const cur = links[cell] || [];
  const all = clothItems(list);
  // 🔎 find an item by name, category or tags (linked ones stay in view)
  const [q, setQ] = useState('');
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const items = all.filter((b: any) => !words.length || cur.includes(String(b.id)) || words.every((w) => [b.name, b.cat, b.pcatg, b.brand, ...([] as any[]).concat(b.tags || [])].join(' ').toLowerCase().includes(w)));
  const toggle = (id: string) => setKey(CLOTH_LINKS, { ...links, [cell]: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] });
  const low = cell.endsWith('#b'), foot = cell.endsWith('#f'), isAcc = cell === ACC_CELL;
  const [day, col] = (cell.replace(/#[abf]$/, '').split('/').pop() || '').split(':');
  return (
    <Popup title={isAcc ? '🎒 Accessories · every day' : <>{foot ? '👟 Footwear' : low ? '👖 Bottomwear' : '👕 Topwear'} · {day} · {CLOTH_COLS.find(([c]) => c === col)?.[1]}</>} onClose={onClose}>
      {all.length > 0 ? <input type="search" className="outfit-search" autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="🔎 Search your clothes and grooming items…" aria-label="Search items to link" /> : null}
      {all.length && !items.length ? <p className="mu">Nothing matches “{q.trim()}”.</p> : null}
      {items.length ? (
        <div className="outfit-pick">
          {items.map((b: any) => {
            const on = cur.includes(String(b.id));
            return (
              <button key={b.id} type="button" className={on ? 'on' : ''} aria-pressed={on} onClick={() => toggle(String(b.id))}>
                {b.photo ? <AttImg att={b.photo} alt="" className="outfit-pic" /> : <span className="outfit-pic none">{isGrooming(b) ? '🧴' : '👕'}</span>}
                <span>{on ? '✓ ' : ''}{b.name}</span>
              </button>
            );
          })}
        </div>
      ) : <p className="mu">No clothing items yet. Add them in Finance › Budget under {CLOTH_CAT} (with a photo), and pick them here.</p>}
      <div className="modal-act">
        <button type="button" className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} onClick={() => { onClose(); nav('fin', 'budget'); addInList('bud', { cat: CLOTH_CAT }); }}>＋ Add clothing item</button>
        <button type="button" className="btn" onClick={onClose}>Done</button>
      </div>
    </Popup>
  );
}

/** This week as a wardrobe: each day's outfit (its column follows that date's week of the month). */
function WeekWardrobe({ plan, bottom, foot, links, wear }: { plan: Record<string, Record<string, string>>; bottom: Record<string, Record<string, string>>; foot: Record<string, Record<string, string>>; links: Record<string, string[]>; wear: string }) {
  const t = today();
  const days = weekDays().map((d) => {
    const x = new Date(weekStartOf(t) + 'T12:00');
    x.setDate(x.getDate() + weekDays().indexOf(d));
    const date = ld(x), name = CLOTH_DAYS[(x.getDay() + 6) % 7], wk = Math.ceil(x.getDate() / 7), col = wk <= 4 ? `w${wk}` : 'def';
    return { date, name, col, colour: plan[name]?.[col] || plan[name]?.def || '', low: bottom[name]?.[col] || bottom[name]?.def || '', ids: links[clothCell(wear, `${name}:${col}`)] || links[clothCell(wear, `${name}:def`)] || [], lowIds: links[bottomCell(clothCell(wear, `${name}:${col}`))] || links[bottomCell(clothCell(wear, `${name}:def`))] || [], foot: foot[name]?.[col] || foot[name]?.def || '', footIds: links[footCell(clothCell(wear, `${name}:${col}`))] || links[footCell(clothCell(wear, `${name}:def`))] || [] };
  });
  return (
    <Card title="👕 This week's wardrobe">
      <div className="wardrobe">
        {days.map((d) => (
          <div key={d.date} className={'wardrobe-day' + (d.date === t ? ' today' : '')}>
            <b>{d.name.slice(0, 3)} <small className="mu">{+d.date.slice(8)}</small></b>
            <OutfitItems ids={d.ids} big />
            {d.lowIds.length ? <OutfitItems ids={d.lowIds} big /> : null}
            {d.footIds.length ? <OutfitItems ids={d.footIds} big /> : null}
            <span className="cloth-v" title="Top"><Swatches text={d.colour} />{d.colour || <span className="mu">—</span>}</span>
            {d.low ? <span className="cloth-v cloth-low" title="Bottom">👖 <Swatches text={d.low} />{d.low}</span> : null}
            {d.foot ? <span className="cloth-v cloth-low" title="Footwear">👟 <Swatches text={d.foot} />{d.foot}</span> : null}
          </div>
        ))}
      </div>
    </Card>
  );
}

// 👕 Wear: one colour plan, and a mode for what you're dressing for; each mode links its own clothes to the same
// colours (Work / Festive / Workout / Sleep keep what was linked in their old tabs)
/** ⚙️ The kinds of wear turned on (Grooming › Settings); at least one. */
export const wearOn = (S: any) => { const off: string[] = Array.isArray(S.prof?.wearOff) ? S.prof.wearOff : []; const on = WEAR_MODES.filter(([k]) => !off.includes(k || 'casual')); return on.length ? on : WEAR_MODES.slice(0, 1); };
export const WEAR_MODES: [string, string][] = [['', '👕 Casual wear'], ['formal', '👔 Formal workwear'], ['work', '💼 Work wear'], ['festival', '🎉 Festive wear'], ['workout', '🏋️ Workout wear'], ['sleep', '😴 Sleepwear']];
/** A cell's key in the linked clothes: as it was for casual wear, with its section in front for the others. */
export const clothCell = (wear: string, id: string) => (wear ? `${wear}/${id}` : id);
/** 👖 The bottomwear linked to a cell (the topwear keeps the cell's own key, as before). */
export const bottomCell = (key: string) => `${key}#b`;
/** 👟 The footwear linked to a cell. */
export const footCell = (key: string) => `${key}#f`;
/** 🎒 Your accessories (watch, neck chain, belt…): one list, the same every day. */
export const ACC_CELL = 'accessories';

/**
 * 📅 Grooming › Today: today's top and bottom colours, what's linked for each kind of wear today, and your skin care
 * and hair care routines.
 */
const TODAY_WEAR: [string, string][] = [['work', '💼 Work wear'], ['', '👕 Casual wear'], ['formal', '👔 Formal workwear'], ['workout', '🏋️ Workout wear'], ['sleep', '😴 Sleepwear']];
function GroomingToday() {
  const { S } = useStore();
  const top = todayOutfit(S.clothing), low = todayOutfit(S.clothingBottom || {}), foot = todayOutfit(S.clothingFoot || {});
  const links: Record<string, string[]> = S[CLOTH_LINKS] || {};
  const ord = ['', '1st', '2nd', '3rd', '4th'];
  return (
    <>
      <div className="card cloth-today">
        <Swatches text={top.pick} />
        <div>
          <small className="mu">📅 Today · {top.day}, {top.wk <= 4 ? `${ord[top.wk]} week of the month` : 'day 29+ (Default)'}</small>
          <b>{top.pick || '—'}</b>
          {low.pick ? <b className="cloth-low"><Swatches text={low.pick} />{low.pick}</b> : null}
          {foot.pick ? <b className="cloth-low"><Swatches text={foot.pick} />{foot.pick}</b> : null}
        </div>
      </div>
      <div className="groom-today">
        {TODAY_WEAR.filter(([k]) => wearOn(S).some(([w]) => w === k)).map(([k, l]) => {
          const here = clothCell(k, `${top.day}:${top.col}`);
          const key = links[here]?.length || links[bottomCell(here)]?.length || links[footCell(here)]?.length ? here : clothCell(k, `${top.day}:def`);
          const ids = links[key] || [], lowIds = links[bottomCell(key)] || [], footIds = links[footCell(key)] || [];
          return (
            <Card key={k || 'casual'} title={l}>
              {ids.length || lowIds.length || footIds.length ? <div className="groom-parts">
                {ids.length ? <div className="cloth-part"><OutfitItems ids={ids} big /></div> : null}
                {lowIds.length ? <div className="cloth-part"><OutfitItems ids={lowIds} big /></div> : null}
                {footIds.length ? <div className="cloth-part"><OutfitItems ids={footIds} big /></div> : null}
              </div> : <p className="mu" style={{ margin: 0, fontSize: 13 }}>Nothing linked for today: 🔗 link it in 👕 Wear ({l.replace(/^\S+\s/, '')}).</p>}
            </Card>
          );
        })}
        {(links[ACC_CELL] || []).length ? <Card title="🎒 Accessories"><div className="groom-parts"><div className="cloth-part"><OutfitItems ids={links[ACC_CELL]} big /></div></div></Card> : null}
      </div>
      <h3 style={{ margin: '18px 0 6px' }}>🧖 Skin care routine</h3>
      <SkinCareItems kind="face" label="🧖 Face packs" />
      <h3 style={{ margin: '18px 0 6px' }}>💆 Hair care routine</h3>
      <SkinCareItems kind="hair" label="💆 Hair packs" />
    </>
  );
}

/** 👕 🏠 Overview: today's grooming plan from 📋 Lists › Grooming (today's colours and what's linked for them, accessories) */
export function GroomingTodayPanel({ onOpen }: { onOpen: () => void }) {
  const { S } = useStore();
  const top = todayOutfit(S.clothing), low = todayOutfit(S.clothingBottom || {}), foot = todayOutfit(S.clothingFoot || {});
  const links: Record<string, string[]> = S[CLOTH_LINKS] || {};
  const wears = TODAY_WEAR.filter(([k]) => wearOn(S).some(([w]) => w === k)).map(([k, l]) => {
    const here = clothCell(k, `${top.day}:${top.col}`);
    const key = links[here]?.length || links[bottomCell(here)]?.length || links[footCell(here)]?.length ? here : clothCell(k, `${top.day}:def`);
    return { k, l, ids: [...(links[key] || []), ...(links[bottomCell(key)] || []), ...(links[footCell(key)] || [])] };
  }).filter((w) => w.ids.length);
  const acc = links[ACC_CELL] || [];
  const colours: [string, string][] = ([['👕', top.pick], ['👖', low.pick], ['👟', foot.pick]] as [string, string][]).filter(([, v]) => v);
  return (
    <section className="card ov-sec" aria-label="Today’s grooming plan">
      <div className="ov-h"><h3>👕 Today’s grooming<span className="mu"> · {top.day}</span></h3><button type="button" className="fclear" onClick={onOpen}>Open →</button></div>
      {colours.length ? <div className="ov-groom-c">{colours.map(([ic, v]) => <span key={ic} className="cloth-low">{ic} <Swatches text={v} />{v}</span>)}</div> : null}
      {wears.map((w) => <div key={w.k || 'casual'} className="ov-wo"><div className="hdiv ov-div" role="separator"><span>{w.l}</span></div><div className="cloth-part"><OutfitItems ids={w.ids} /></div></div>)}
      {acc.length ? <div className="ov-wo"><div className="hdiv ov-div" role="separator"><span>🎒 Accessories</span></div><div className="cloth-part"><OutfitItems ids={acc} /></div></div> : null}
      {!colours.length && !wears.length && !acc.length ? <p className="mu">No grooming plan for today yet: set colours and link clothes in 📋 Lists › Grooming.</p> : null}
    </section>
  );
}

/** 🧱 🏠 Overview: the 🔴 active problems from 📋 Lists › Problems, worst first */
export function ActiveProblemsPanel({ onOpen }: { onOpen: () => void }) {
  const list = useScopedList();
  const SEV = ['Critical', 'High', 'Medium', 'Low'];
  const sevIc: Record<string, string> = { Critical: '🟥', High: '🔴', Medium: '🟠', Low: '🟢' };
  const rows = list('prob').filter(isActiveProb).sort((a: any, b: any) => (SEV.indexOf(a.sev) + 1 || 9) - (SEV.indexOf(b.sev) + 1 || 9) || String(a.since || '').localeCompare(String(b.since || '')));
  return (
    <section className="card ov-sec" aria-label="Active problems">
      <div className="ov-h"><h3>🧱 Active problems{rows.length ? <span className="mu"> · {rows.length}</span> : null}</h3><button type="button" className="fclear" onClick={onOpen}>Open →</button></div>
      {rows.length ? (
        <ul className="ov-list">{rows.slice(0, 8).map((r: any) => (
          <li key={r.id} className="ov-row ov-sched-row">
            {r.photo ? <AttImg att={r.photo} alt="" className="logo" /> : null}
            <span className="ov-sched-t">{r.title || 'Problem'}</span>
            {r.sev ? <small className="mu">{sevIc[r.sev] || ''} {r.sev}</small> : null}
            {r.since ? <small className="mu">since {fmtDate(r.since)}</small> : null}
          </li>
        ))}</ul>
      ) : <p className="mu">No active problems. 🎉</p>}
      {rows.length > 8 ? <p className="mu" style={{ margin: '6px 0 0', fontSize: 13 }}>…and {rows.length - 8} more</p> : null}
    </section>
  );
}

/** ⚙️ Grooming › Settings: which kinds of wear to use (the others leave Wear, Accessories and Today; what was linked is kept). */
function GroomingSettings() {
  const { S, setKey } = useStore();
  const off: string[] = Array.isArray(S.prof?.wearOff) ? S.prof.wearOff : [];
  const flip = (key: string, on: boolean) => {
    const next = on ? off.filter((x) => x !== key) : [...off, key];
    if (WEAR_MODES.every(([k]) => next.includes(k || 'casual'))) return; // at least one stays on
    setKey('prof', { ...(S.prof || {}), wearOff: next });
  };
  return (
    <Card title="👕 Kinds of wear">
      <p className="mu" style={{ margin: '0 0 8px', fontSize: 13 }}>Turn off the ones you don’t use: they leave 👕 Wear, 🎒 Accessories and 📅 Today (anything linked is kept, and comes back if you turn it on again).</p>
      {WEAR_MODES.map(([k, l]) => {
        const on = !off.includes(k || 'casual');
        return <label key={k || 'casual'} className="mini-tick" style={{ display: 'flex', margin: '6px 0' }}><input type="checkbox" checked={on} onChange={(e) => flip(k || 'casual', e.target.checked)} aria-label={l} /> {l}</label>;
      })}
    </Card>
  );
}

export function Clothing() {
  return <Tabbed label="👕 Wear" before={[['📅 Today', <GroomingToday key="today" />]]} main={<WearPlan />} more={[['🎒 Accessories', <Accessories key="acc" />], ['🎨 Colour plan', <WearPlan key="colours" colours />], ['⚙️ Settings', <GroomingSettings key="settings" />], ['🧴 Skin care', <SkinCareItems key="skin-care" kind="face" label="🧖 Face packs" />], ['💆 Hair care', <SkinCareItems key="hair-care" kind="hair" label="💆 Hair packs" />]]} />;
}

/** 🎒 Accessories: what you wear every day (watch, neck chain, belt, ring…), linked from your Budget items. */
function Accessories() {
  const { S } = useStore();
  const [picking, setPicking] = useState(false);
  const ids: string[] = (S[CLOTH_LINKS] || {})[ACC_CELL] || [];
  return (
    <Card title="🎒 Accessories · every day">
      {ids.length ? <div className="acc-list"><OutfitItems ids={ids} big cell={ACC_CELL} /></div> : <p className="mu" style={{ margin: '0 0 8px', fontSize: 13 }}>Nothing yet: link your watch, neck chain, belt, ring, sunglasses… from your Budget items.</p>}
      <button type="button" className="btn" style={{ marginTop: 10 }} onClick={() => setPicking(true)}>🔗 Link accessories</button>
      {picking ? <OutfitPicker cell={ACC_CELL} onClose={() => setPicking(false)} /> : null}
    </Card>
  );
}

/** 👕 Wear (`colours` off): what each mode links to the colours. 🎨 Colour plan (`colours`): the one top / bottom colour plan, for every mode. */
function WearPlan({ colours = false }: { colours?: boolean }) {
  const { S, setKey } = useStore();
  // the colours: your one plan (👕 top, 👖 bottom), the same in every mode
  const { plan, day, wk, col, pick } = todayOutfit(S.clothing);
  const low = todayOutfit(S.clothingBottom || {});
  const bottom = low.plan;
  const footT = todayOutfit(S.clothingFoot || {}), foot = footT.plan;
  // the mode (remembered in this browser): which clothes are linked to those colours
  const [wear, setWearState] = useState('');
  useEffect(() => { try { const v = localStorage.getItem('lifemgr-wear-mode') || ''; if (WEAR_MODES.some(([k]) => k === v)) setWearState(v); } catch {} }, []);
  const setWear = (v: string) => { setWearState(v); try { localStorage.setItem('lifemgr-wear-mode', v); } catch {} };
  // a kind of wear turned off in ⚙️ Settings: show the first one still on
  const onKeys = wearOn(S).map(([k]) => k).join('|');
  useEffect(() => { if (!colours && !onKeys.split('|').includes(wear)) setWearState(onKeys.split('|')[0]); }, [onKeys, wear, colours]);
  const [editing, setEditing] = useState('');
  const [picking, setPicking] = useState('');
  const save = (d: string, c: string, v: string) => { setKey('clothing', { ...plan, [d]: { ...plan[d], [c]: v.trim() } }); setEditing(''); };
  const saveLow = (d: string, c: string, v: string) => { setKey('clothingBottom', { ...bottom, [d]: { ...bottom[d], [c]: v.trim() } }); setEditing(''); };
  const saveFoot = (d: string, c: string, v: string) => { setKey('clothingFoot', { ...foot, [d]: { ...foot[d], [c]: v.trim() } }); setEditing(''); };
  const ord = ['', '1st', '2nd', '3rd', '4th'];
  return (
    <>
      {colours ? <p className="mu" style={{ fontSize: 13, margin: '0 0 8px' }}>🎨 One colour plan for all your wear (casual, work, festive, workout, sleep…): 👕 top, 👖 bottom and 👟 footwear for each day and week. Link the clothes for each kind in 👕 Wear.</p> : <div className="sub wear-modes" role="tablist" aria-label="What you're dressing for">
        {wearOn(S).map(([k, l]) => <button key={k || 'casual'} type="button" role="tab" aria-selected={wear === k} className={wear === k ? 'on' : ''} onClick={() => setWear(k)}>{l}</button>)}
      </div>}
      <div className="card cloth-today">
        <Swatches text={pick} />
        <div>
          <small className="mu">👕 Today · {day}, {wk <= 4 ? `${ord[wk]} week of the month` : 'day 29+ (Default)'}</small>
          <b>👕 {pick || '—'}</b>
          <b className="cloth-low">👖 <Swatches text={low.pick} />{low.pick || <span className="mu">— no bottom colour set</span>}</b>
          <b className="cloth-low">👟 <Swatches text={footT.pick} />{footT.pick || <span className="mu">— no footwear colour set</span>}</b>
        </div>
      </div>
      {colours ? null : <WeekWardrobe plan={plan} bottom={bottom} foot={foot} links={S[CLOTH_LINKS] || {}} wear={wear} />}
      <div className="card tw">
        <table className="cloth">
          <thead><tr><th>Day</th>{CLOTH_COLS.map(([c, l]) => <th key={c} className={c === col ? 'cur' : ''}>{l}</th>)}</tr></thead>
          <tbody>
            {CLOTH_DAYS.map((d) => (
              <tr key={d} className={d === day ? 'cur' : ''}>
                <th scope="row">{d}</th>
                {CLOTH_COLS.map(([c]) => {
                  // the colour is the cell's own; the linked clothes are this mode's
                  const cell = `${d}:${c}`, id = clothCell(wear, cell), v = plan[d]?.[c] || '';
                  return (
                    <td key={c} className={d === day && c === col ? 'today' : ''} onClick={colours ? () => setEditing(cell) : undefined} title={colours ? 'Click to change the top colour' : undefined}>
                      {editing === cell ? (
                        <input autoFocus defaultValue={v} aria-label={`${d}, ${c}: top colour`} onBlur={(e) => save(d, c, e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') setEditing(''); }} />
                      ) : (
                        <span className="cloth-v" title="Top"><Swatches text={v} />{v || <span className="mu">—</span>}</span>
                      )}
                      {/* 👖 the bottom's colour, its own */}
                      {editing === `${cell}|b` ? (
                        <input autoFocus defaultValue={bottom[d]?.[c] || ''} aria-label={`${d}, ${c}: bottom colour`} onClick={(e) => e.stopPropagation()} onBlur={(e) => saveLow(d, c, e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') setEditing(''); }} />
                      ) : (
                        <span className={'cloth-v cloth-low' + (colours ? '' : ' ro')} title={colours ? 'Bottom: click to change' : 'Bottom'} role={colours ? 'button' : undefined} tabIndex={colours ? 0 : undefined} onClick={colours ? (e) => { e.stopPropagation(); setEditing(`${cell}|b`); } : undefined}>👖 <Swatches text={bottom[d]?.[c] || ''} />{bottom[d]?.[c] || <span className="mu">bottom</span>}</span>
                      )}
                      {/* 👟 the footwear's colour, its own */}
                      {editing === `${cell}|f` ? (
                        <input autoFocus defaultValue={foot[d]?.[c] || ''} aria-label={`${d}, ${c}: footwear colour`} onClick={(e) => e.stopPropagation()} onBlur={(e) => saveFoot(d, c, e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') setEditing(''); }} />
                      ) : (
                        <span className={'cloth-v cloth-low cloth-foot' + (colours ? '' : ' ro')} title={colours ? 'Footwear: click to change' : 'Footwear'} role={colours ? 'button' : undefined} tabIndex={colours ? 0 : undefined} onClick={colours ? (e) => { e.stopPropagation(); setEditing(`${cell}|f`); } : undefined}>👟 <Swatches text={foot[d]?.[c] || ''} />{foot[d]?.[c] || <span className="mu">footwear</span>}</span>
                      )}
                      {/* 👕 topwear, 👖 bottomwear and 👟 footwear: each its own items and its own 🔗 */}
                      {colours ? null : <>
                        <div className="cloth-part"><OutfitItems ids={(S[CLOTH_LINKS] || {})[id] || []} cell={id} /><button type="button" className="fclear cloth-link" title="Link topwear" aria-label={`Link topwear for ${d}, ${c}`} onClick={(e) => { e.stopPropagation(); setPicking(id); }}>🔗 Top</button></div>
                        <div className="cloth-part"><OutfitItems ids={(S[CLOTH_LINKS] || {})[bottomCell(id)] || []} cell={bottomCell(id)} /><button type="button" className="fclear cloth-link cloth-link-b" title="Link bottomwear" aria-label={`Link bottomwear for ${d}, ${c}`} onClick={(e) => { e.stopPropagation(); setPicking(bottomCell(id)); }}>🔗 Bottom</button></div>
                        <div className="cloth-part"><OutfitItems ids={(S[CLOTH_LINKS] || {})[footCell(id)] || []} cell={footCell(id)} /><button type="button" className="fclear cloth-link cloth-link-f" title="Link footwear" aria-label={`Link footwear for ${d}, ${c}`} onClick={(e) => { e.stopPropagation(); setPicking(footCell(id)); }}>🔗 Footwear</button></div>
                      </>}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {picking ? <OutfitPicker cell={picking} onClose={() => setPicking('')} /> : null}
      <p className="mu" style={{ fontSize: 12.5 }}>
        {colours
          ? 'Click a cell to change its 👕 top colour, its 👖 line for the bottom or its 👟 line for the footwear; every kind of wear uses these colours. '
          : 'Pick what you’re dressing for above, then 🔗 a cell to link what you’ll wear and use for it (your Budget list’s Clothing & Accessories and Hygiene & Grooming items, with their photos); change the colours in 🎨 Colour plan. '}
        Week columns follow the date: days 1–7 are the 1st week, 8–14 the 2nd, 15–21 the 3rd, 22–28 the 4th; days 29–31 use Default.
        {colours && S.clothing ? <> <button type="button" className="lk" onClick={() => setKey('clothing', undefined)}>↺ Reset to my original plan</button></> : null}
      </p>
    </>
  );
}

/** ⚔️↔🏢 a competitor is also an organization: keep a matching Organization row so it shows up in Lists › Organization. */
const syncCompOrgRow = async (
  list: (k: string) => any[],
  add: (k: string, r: any) => any,
  patch: (k: string, id: any, ch: any) => void,
  r: any,
) => {
  const name = String(r.name || '').trim();
  if (!name) return;
  const organizations = list('ven');
  const linked = organizations.find((v: any) => String(v.compOf || '') === String(r.id));
  const same = organizations.find((v: any) => String(v.name || '').trim().toLowerCase() === name.toLowerCase());
  const org = linked || same;
  // if there is an existing organization with same name, reuse it (do not create duplicate)
  const changes: any = {
    name, compOf: r.id,
    isit: [...new Set([...([] as string[]).concat(org?.isit || []), 'Competitor'])],
    ...(r.web && !org?.web ? { web: r.web } : {}),
    ...(r.biz ? { biz: r.biz } : {}),
    share: org?.share === 'Personal' ? 'Both' : (org?.share || 'Work'),
  };
  if (r.logo && !org?.logo) changes.logo = await copyAtt(r.logo, `ven-${org?.id || r.id}-logo`);
  let orgId = org?.id;
  if (org) patch('ven', org.id, changes);
  else {
    orgId = Date.now() + 17 + organizations.length;
    add('ven', { id: orgId, orgType: 'Company (for profit)', share: 'Work', compMade: true, created: new Date().toISOString(), ...changes, ...(r.logo ? { logo: await copyAtt(r.logo, `ven-${orgId}-logo`) } : {}) });
  }
  if (orgId != null && String(r.source || '') !== `ven:${orgId}`) patch('comp', r.id, { source: `ven:${orgId}` });
};
/** ⚔️ competitors added before this link existed get their Organization row whenever either list opens. */
const backfillCompOrgs = (list: (k: string) => any[], add: (k: string, r: any) => any, patch: (k: string, id: any, ch: any) => void) => {
  list('comp').forEach((r: any) => {
    const name = String(r.name || '').trim().toLowerCase();
    const has = !!name && list('ven').some((v: any) => String(v.compOf || '') === String(r.id)
      || String(v.name || '').trim().toLowerCase() === name);
    if (!has) void syncCompOrgRow(list, add, patch, r);
  });
};

/**
 * ⚔️ Lists › Competitors (Work mode): each competitor's info, which of your businesses it competes with, its offer and
 * prices; Analytics shows the field (threat, type, price position, channels…) and who to watch.
 */
export function Competitors() {
  const { list: allList, add, patch, del } = useStore();
  const list = useScopedList();
  const rows = list('comp');
  const syncCompOrg = (r: any) => syncCompOrgRow(allList, add, patch, r);
  useEffect(() => backfillCompOrgs(allList, add, patch), [allList, add, patch]);
  const THREAT_IC: Record<string, string> = { High: '🔴', Medium: '🟠', Low: '🟢' };
  // 🔍 not looked at in 90 days (or never): worth a fresh look
  const stale = (r: any) => !r.seen || (Date.now() - new Date(r.seen + 'T12:00').getTime()) / 86400000 > 90;
  // like Budget's business tabs: one tab per business (and job), plus all of them together
  const workTabs: { id: string; label: string }[] = [
    ...tabBiz(allList).map((b: any) => ({ id: String(b.id), label: `🏢 ${b.name || 'Business'}` })),
    ...allList('wk').filter((j: any) => !j.end || j.end >= today()).map((j: any) => ({ id: `wk:${j.id}`, label: jobLabel(j) })),
  ];
  const inCompTab = (r: any, biz?: string) => !biz || biz === ALL_BIZ || inBiz(r, biz);
  const ownerName = (id: any) => {
    const key = String(id);
    if (key === ALL_BIZ) return ALL_BIZ_LABEL;
    if (key.startsWith('wk:')) return jobLabel(allList('wk').find((j: any) => String(j.id) === key.slice(3)) || { company: 'Job' });
    return allList('biz').find((b: any) => String(b.id) === key)?.name || '';
  };
  const compAnalytics = (biz?: string) => {
    const shown = rows.filter((r: any) => inCompTab(r, biz));
    return (
      <>
        <PlacesAnalytics k="comp" rows={shown} noun="competitors" />
        {shown.length ? (
          <Card title="🚨 Who to watch: by threat">
            {(['High', 'Medium', 'Low'] as const).map((t) => {
              const xs = shown.filter((r: any) => r.threat === t);
              return xs.length ? <p key={t} style={{ margin: '4px 0' }}><b>{THREAT_IC[t]} {t}</b> <span className="mu">({xs.length})</span>: {xs.map((r: any) => r.name).join(', ')}</p> : null;
            })}
            {shown.some(stale) ? <p className="mu" style={{ margin: '8px 0 0', fontSize: 13 }}>🔍 Not reviewed in 90 days: {shown.filter(stale).map((r: any) => r.name).join(', ')}</p> : null}
          </Card>
        ) : null}
      </>
    );
  };
  const compList = (biz?: string) => (
    <>
      <Hint>The businesses you compete with, for competitive analysis: what they offer and charge, and how big they are. Each one is also in Lists › Organization (as a competitor). Link each to the business or job of yours it competes with; each business and job has its own tab. Only in 💼 Work (and All).</Hint>
      <Crud k="comp" freeze editable pinnable editInName copyNames photoInTitle confirmDelete="competitor" addLabel="Add competitor"
        filter={(r) => inCompTab(r, biz)}
        defaults={{ side: 'Professional', ...(biz && biz !== ALL_BIZ ? { biz: [biz] } : {}) }}
        empty="No competitors yet: add one, e.g. the business your customers would pick if not yours."
        onAdded={(r) => { void syncCompOrg(r); }}
        onEdited={(before, r) => { void syncCompOrg(r); }}
        onDeleted={(r) => { const v = allList('ven').find((x: any) => String(x.compOf || '') === String(r.id) && x.compMade); if (v) del('ven', v.id); }}
        sortFields={['ctype']}
        tableHide={['social', 'notes', 'pricing', 'cust']}
        titleSuffix={(r) => (r.threat ? <span className="mu" style={{ fontWeight: 400 }} title={`${r.threat} threat`}> {THREAT_IC[r.threat]}</span> : null)}
        ownView={{ label: 'By business / job', ic: '🏢', render: (rs, act) => <GroupedCards k="comp" rows={rs} none="Not linked to a business or job" groupOf={(x) => ([] as any[]).concat(x.biz ?? []).map(ownerName).filter(Boolean)} groupLabel={(g) => <>🏢 {g}</>} onOpen={act.edit} img={(x) => (x.logo ? <AttImg att={x.logo} alt="" className="logo" /> : <span className="logo-i">⚔️</span>)} /> }} />
    </>
  );
  const tab = (biz?: string) => <ListOrAnalytics key={biz || 'all'} list={compList(biz)} analytics={compAnalytics(biz)} />;
  if (!workTabs.length) return tab();
  return (
    <Tabbed
      label="Competitors"
      main={tab()}
      more={workTabs.map(({ id, label }) => [label, tab(id)] as [string, ReactNode])}
    />
  );
}

/**
 * 🎤 Fav Music › Fav singers: the singers you love, each with the songs of theirs in your Favourite Music (matched by
 * name), a photo from Figures when they're there, and ＋ to add every singer you already have songs of.
 */
function FavSingers() {
  const { list, add, patch } = useStore();
  const key = (v: any) => String(v ?? '').trim().toLowerCase();
  const songs = list('mus');
  const songsOf = (r: any) => songs.filter((m: any) => key(m.artist) === key(r.name));
  const have = new Set(list('sing').map((x: any) => key(x.name)));
  const missing = [...new Map(songs.map((m: any) => [key(m.artist), String(m.artist || '').trim()])).entries()].filter(([k, n]) => k && n && !have.has(k)).map(([, n]) => n);
  // the photo they have in Figures (Not met), when this one has none
  const figPhoto = (r: any) => list('nm').find((x: any) => key(x.name) === key(r.name))?.photo;
  const addAll = () => { const now = Date.now(); missing.forEach((n, i) => { const photo = figPhoto({ name: n }); add('sing', { id: now + i, name: n, ...(photo ? { photo } : {}), created: new Date().toISOString() }); }); };
  return (
    <>
      <Hint>The singers you love. Each shows their songs from your Favourite Music (by the singer’s name on the song). 🏆 Rank them to put your most loved first.</Hint>
      {missing.length ? <div className="lbar" style={{ justifyContent: 'flex-start' }}><button type="button" className="fclear" onClick={addAll} title={missing.join(', ')}>＋ Add the {missing.length} singer{missing.length === 1 ? '' : 's'} from your songs</button></div> : null}
      <Crud k="sing" editable pinnable editInName copyNames photoInTitle confirmDelete="singer" addLabel="Add singer" empty="No favourite singers yet: add one, or add the singers of your songs above."
        onAdded={(r) => { if (!r.photo && figPhoto(r)) patch('sing', r.id, { photo: figPhoto(r) }); }}
        extra={[{ l: 'Your songs', ic: '🎵', after: 'name', cell: (r) => { const xs = songsOf(r); return xs.length ? <span title={xs.map((m: any) => m.title).join(', ')}><b>{xs.length}</b> <span className="mu">· {xs.slice(0, 3).map((m: any) => m.title).join(', ')}{xs.length > 3 ? '…' : ''}</span></span> : <span className="mu">—</span>; } }]} />
    </>
  );
}

/**
 * 💎 Lists › Values: what you stand for, and what each of your businesses and jobs does: a tab for 👤 Personal, each 🏢
 * business and 💼 job (🗂️ All shows them together). The Personal / Work switch decides which tabs show.
 */
/** 🧱 Lists › Problems: 🔴 Active ones, and 🕰️ Past ones (✅ Solved). A 🚫 No habit (a habit to stop) is a problem too. */
export const isActiveProb = (r: any) => !r.status || r.status === PROB_STATUS[0];
export function Problems() {
  const { list } = useStore();
  // 🎯 the habit it came from (a habit ticked "Is it a problem also?")
  const habCol = { l: 'Habit', ic: '🎯', cell: (r: any) => list('hab').find((h: any) => String(h.id) === String(r.fromHab))?.name || '—' };
  const all = useScopedList()('prob');
  const act = all.filter(isActiveProb).length;
  // 🧩 its life area as a chip at the top of each gallery card
  const areaF = C.prob.f.find((f) => f.n === 'area');
  const areaChip = (r: any) => (r.area ? <span className="tag prob-area">{`${areaF?.vic?.(list, r.area) || '🧩'} ${r.area}`}</span> : null);
  const tab = (active: boolean | null) => (
    <Crud k="prob" editable photoInTitle confirmDelete="problem" extra={[habCol]} cardTop={areaChip} galleryHide={['area']} filter={(r: any) => active === null ? true : isActiveProb(r) === active}
      defaults={active === false ? { status: PROB_STATUS[1], end: today() } : { status: PROB_STATUS[0], since: today() }}
      addLabel={active === false ? 'Add past problem' : 'Add problem'}
      empty={active === null ? 'No problems yet.' : active ? 'No active problems: ＋ add one (a 🚫 No habit, a habit to stop, counts too).' : 'No past problems yet: when one is solved, set its 🚦 Status and it moves here.'} />
  );
  return (
    <>
      <Hint>{`🔴 ${act} active · 🕰️ ${all.length - act} past. `}What’s going wrong, in life or work. A 🚫 No habit (a habit you want to stop) is a problem too. When one is ✅ solved, change its 🚦 Status and it moves to 🕰️ Past.</Hint>
      <Tabbed label="🔴 Active" main={tab(true)} more={[['🗂️ All', tab(null)], ['🕰️ Past', tab(false)]]} />
    </>
  );
}

/** 🌙 Lists › Sleep dream log: what you dreamt, by the morning you woke; each shows in that day's journal. */
export function Dreams() {
  return (
    <>
      <Hint>Log last night’s dream when you wake: it shows in that morning’s journal, under 💭 What dream did I have last night?</Hint>
      {/* 📋 the log, or 📊 its analytics: how often, streaks, by month and weekday, tags, recurring themes, sleep */}
      <ListOrAnalytics list={<Crud k="dream" editable freeze confirmDelete="dream" defaults={{ date: today() }} empty="No dreams logged yet: ＋ add last night’s." />} analytics={<DreamAnalytics />} />
    </>
  );
}

function ValuesList({ kind }: { kind: 'val' | 'uval' }) {
  const { list, patch } = useStore();
  const scope = useScope();
  const other = kind === 'val' ? 'uval' : 'val';
  const syncOpposite = (after: any, before?: any) => {
    const beforeId = before?.opposite != null && String(before.opposite) !== '' ? String(before.opposite) : '';
    const afterId = after?.opposite != null && String(after.opposite) !== '' ? String(after.opposite) : '';
    if (beforeId === afterId && before) return;
    const me = String(after.id);
    if (beforeId && beforeId !== afterId) {
      const prev = list(other).find((x: any) => String(x.id) === beforeId);
      if (prev && String(prev.opposite ?? '') === me) patch(other, prev.id, { opposite: '' });
    }
    if (afterId) {
      const next = list(other).find((x: any) => String(x.id) === afterId);
      if (next && String(next.opposite ?? '') !== me) {
        const displaced = next.opposite != null && String(next.opposite) !== '' ? String(next.opposite) : '';
        if (displaced && displaced !== me) {
          const old = list(kind).find((x: any) => String(x.id) === displaced);
          if (old && String(old.opposite ?? '') === afterId) patch(kind, old.id, { opposite: '' });
        }
        patch(other, next.id, { opposite: me });
      }
    }
  };
  const clearOpposite = (row: any) => {
    const linked = row?.opposite != null && String(row.opposite) !== '' ? String(row.opposite) : '';
    if (!linked) return;
    const otherRow = list(other).find((x: any) => String(x.id) === linked);
    if (otherRow && String(otherRow.opposite ?? '') === String(row.id)) patch(other, otherRow.id, { opposite: '' });
  };
  const owners: [string, string][] = [
    ...(scope === 'work' ? [] : [['', '👤 Personal'] as [string, string]]),
    ...(scope === 'life' ? [] : [
      ...list('biz').filter((b: any) => !['Closed', 'Sold'].includes(b.status)).map((b: any) => [String(b.id), `🏢 ${b.name || 'Business'}`] as [string, string]),
      ...list('wk').filter((j: any) => !j.end).map((j: any) => [`wk:${j.id}`, `💼 ${jobLabel(j)}`] as [string, string]),
    ]),
  ];
  const tabs: [string, string][] = owners.length > 1 ? [['*', '🗂️ All'], ...owners] : owners;
  const [pick, setPick] = useState<string>('');
  const cur = tabs.find(([k]) => k === pick)?.[0] ?? tabs[0]?.[0] ?? '';
  const ownerOf = (r: any) => String(([] as any[]).concat(r.biz ?? [])[0] ?? '');
  // A row related to Both is yours as well as its business's; older rows are placed by their business link alone.
  const inTab = (r: any, tab: string) => (tab === '*'
    ? owners.some(([o]) => o === ownerOf(r)) || r.share === 'Both'
    : tab === '' ? !bizIds(r).length || r.share === 'Both' : inBiz(r, tab));
  const label = tabs.find(([k]) => k === cur)?.[1] || '';
  const isVal = kind === 'val';
  const noun = isVal ? 'value' : 'un-value';
  const nounCap = isVal ? 'Value' : 'Un-value';
  const emptyEg = isVal ? 'Honesty' : 'Dishonesty';
  const hint = isVal
    ? (cur === '*' ? 'Every set of values together: yours, and each business’s and job’s.'
      : cur === '' ? 'What you stand for: what each value means to you, how it shows in what you do, and what it isn’t. Rank them to put the most important first.'
      : `What ${label.replace(/^\S+ /, '')} stands for: what each value means, how it shows in the work, and what it isn’t.`)
    : (cur === '*' ? 'Every set of un-values together: yours, and each business’s and job’s. Un-values are the opposite of your values — behaviours to avoid.'
      : cur === '' ? 'Your un-values: the opposite of your values. Behaviours, traits, or habits you do NOT want — what they look like, and what to do instead.'
      : `What ${label.replace(/^\S+ /, '')} avoids: the opposite of its values — behaviours and traits to not do, and what to do instead.`);
  return (
    <>
      {tabs.length > 1 ? (
        <div className="sub" role="tablist" aria-label={`Whose ${isVal ? 'values' : 'un-values'}`}>
          {tabs.map(([k, l]) => <button key={k || 'me'} type="button" role="tab" aria-selected={k === cur} className={k === cur ? 'on' : ''} onClick={() => setPick(k)}>{l} ({list(kind).filter((r: any) => inTab(r, k)).length})</button>)}
        </div>
      ) : null}
      <Hint>{hint}</Hint>
      <Crud key={`${kind}-${cur || 'me'}`} k={kind} editable pinnable editInName copyNames photoInTitle reorderable confirmDelete={noun} addLabel={`Add ${noun}`}
        filter={(r) => inTab(r, cur)}
        defaults={cur === '' ? { share: 'Personal' } : cur && cur !== '*' ? { share: 'Work', biz: cur } : undefined}
        onAdded={(row) => syncOpposite(row)}
        onEdited={(before, row) => syncOpposite(row, before)}
        onDeleted={(row) => clearOpposite(row)}
        titleSuffix={(r) => (r.icon ? <span aria-hidden="true"> {r.icon}</span> : null)}
        // no icon prefix before each name (only the emoji you gave it, after)
        titlePrefix={() => ''}
        empty={cur === '*' ? `No ${isVal ? 'values' : 'un-values'} yet.` : `No ${isVal ? 'values' : 'un-values'} yet for ${label.replace(/^\S+ /, '')}: add one, e.g. ${emptyEg}.`} />
    </>
  );
}

function ValuesHub({ initial }: { initial: 'val' | 'uval' }) {
  const [tab, setTab] = useState<'val' | 'uval'>(initial);
  useEffect(() => { setTab(initial); }, [initial]);
  return (
    <>
      <div className="sub" role="tablist" aria-label="Values pages" style={{ marginBottom: 10 }}>
        <button type="button" role="tab" aria-selected={tab === 'val'} className={tab === 'val' ? 'on' : ''} onClick={() => setTab('val')}>💎 Values</button>
        <button type="button" role="tab" aria-selected={tab === 'uval'} className={tab === 'uval' ? 'on' : ''} onClick={() => setTab('uval')}>🚫 Un-values (opposite)</button>
      </div>
      {tab === 'val' ? <ValuesList kind="val" /> : <ValuesList kind="uval" />}
    </>
  );
}

export function Values() { return <ValuesHub initial="val" />; }
export function Unvalues() { return <ValuesHub initial="uval" />; }

/**
 * 🧑‍💼 Lists › Roles (designations): each role in your businesses and jobs, what it does and needs, and 👥 who holds it
 * (the contacts with that designation). Shown in 💼 Work and 🗂️ All.
 */
/** 🧑‍💼 A role's page: what it is (business / job, department, level, reports to, pay, what it does, skills) and its 👥 people,
 * the contacts with that designation (one added here gets it). */
const ROLE_NOTE_TEMPLATES = 'roleNoteTemplates';
const DEFAULT_ROLE_NOTE_TEMPLATE = '<h3>Name</h3><p><br></p><h3>Responsibilities</h3><p><br></p><h3>Procedures</h3><p><br></p><h3>Notes</h3><p><br></p>';

function RoleNotes({ role, onClose }: { role: any; onClose: () => void }) {
  const { list, patch, readOnly } = useStore();
  const templates = list(ROLE_NOTE_TEMPLATES);
  const defaultId = String((templates.find(template => template.def) || templates[0])?.id ?? '');
  const [selected, setSelected] = useState(() => templates.some(template => String(template.id) === role.notesTemplate)
    ? String(role.notesTemplate) : defaultId);
  const applied = useRef(selected);
  const editor = useRef<HTMLDivElement | null>(null);
  const fromTemplate = (id: string) => {
    const template = templates.find(item => String(item.id) === id);
    return cleanHtml(notesFromTemplate({ name: role.name || 'Role' }, template?.html || DEFAULT_ROLE_NOTE_TEMPLATE));
  };
  const saver = useRef(autoSaver<{ notesHtml: string; notesTemplate: string }>(
    (notes) => patch('role', role.id, { ...notes, edited: new Date().toISOString() }),
  )).current;
  useEffect(() => saver.flush, [saver]);
  const changed = () => {
    if (!readOnly && editor.current) saver.change({ notesHtml: cleanHtml(editor.current.innerHTML), notesTemplate: applied.current });
  };
  return <FullView title={<>📄 Notes · {role.name || 'Role'}</>} onClose={onClose}>
    {!readOnly ? <>
      <div className="lbar">
        <label>Template <select aria-label="Role notes template" value={selected} onChange={event => setSelected(event.target.value)} style={{ width: 'auto' }}>
          <option value="">Built-in template</option>
          {templates.map(template => <option key={template.id} value={String(template.id)}>{template.def ? '⭐ ' : ''}{template.name}</option>)}
        </select></label>
        <button type="button" className="fclear" onClick={() => {
          const element = editor.current;
          if (!element) return;
          if (element.innerHTML !== fromTemplate(applied.current) && !window.confirm('Replace these notes with the selected template?')) return;
          element.innerHTML = fromTemplate(selected);
          applied.current = selected;
          changed();
        }}>↺ Start from template</button>
        <button type="button" className="btn" onClick={() => { changed(); saver.flush(); }}>Save notes</button>
      </div>
      <div className="tb">
        {TOOLBAR.map(([command, label, title, arg]) => <button key={title} type="button" className="tbb" aria-label={title} data-tip={title}
          onMouseDown={event => { event.preventDefault(); runTool(command, arg); }}>{label}</button>)}
      </div>
    </> : null}
    <div className="ed rt" role="textbox" aria-label="Role notes" aria-multiline="true" aria-readonly={!!readOnly}
      contentEditable={!readOnly} suppressContentEditableWarning data-ph="Write about this role…"
      ref={element => {
        editor.current = element;
        if (element && !element.dataset.init) {
          element.dataset.init = '1';
          element.innerHTML = role.notesHtml === undefined ? fromTemplate(applied.current) : cleanHtml(role.notesHtml);
        }
      }} onInput={changed} onKeyDown={event => { if (!readOnly && editor.current) stampOnAt(event, editor.current); }} />
  </FullView>;
}

function RolePage({ r, holders, onClose }: { r: any; holders: (r: any) => any[]; onClose: () => void }) {
  const { list, patch } = useStore();
  const [notesOpen, setNotesOpen] = useState(false);
  const nav = useContext(NavCtx);
  const scoped = useScopedList();
  const role = list('role').find((x: any) => String(x.id) === String(r.id)) || r;
  const linkedActivities = roleActivityNames(role.activities);
  const visibleActivities = new Map(activities(actLists(scoped)).map((activity) => [activity.key, activity.name]));
  const key = (v: any) => String(v ?? '').trim().toLowerCase();
  const people = holders(role);
  const bizName = (id: string) => (id === '*' ? 'All businesses & jobs' : id.startsWith('wk:') ? jobLabel(list('wk').find((j: any) => `wk:${j.id}` === id) || {}) : `🏢 ${list('biz').find((b: any) => String(b.id) === id)?.name || 'Business'}`);
  const boss = role.reportsTo ? list('role').find((x: any) => String(x.id) === String(role.reportsTo))?.name : '';
  const monthlySalary = (value: number | string | undefined) => Number(value) > 0 ? `${money(value)} a month` : '';
  const facts: [string, any][] = ([
    ['👥 Related to', role.share || (role.side === 'Professional' ? 'Work' : '')],
    ['🏢 Business / job', bizIds(role).map(bizName).join(', ')],
    ['🗂️ Role group', role.roleGroup],
    ['🧩 Department', role.wcat], ['🪜 Level', role.level], ['⬆️ Reports to', boss],
    ['👥 People needed', +role.need ? `${people.length} of ${role.need}` : ''],
    ['🔻 Minimum salary', monthlySalary(role.salMin)],
    ['💰 Current salary', monthlySalary(role.salCurrent)],
    ['🎯 Ideal salary', monthlySalary(role.salMax)],
    ['🧠 Skills', linkedItems(C.role.f.find((f) => f.n === 'skills')!, role.skills, list).map((skill) => skill.name).join(', ')],
  ] as [string, any][]).filter(([, v]) => v);
  return (
    <>
    <FullView title={<span className="withpic">{role.photo ? <AttImg att={role.photo} alt="" className="logo" /> : '🧑‍💼'} {role.name || 'Role'}</span>} onClose={onClose} toolbarActions={<button type="button" className="fclear" onClick={() => setNotesOpen(true)}>📄 Open notes</button>} meta={<span className="mu">{people.length} {people.length === 1 ? 'person' : 'people'}</span>}>
      {role.photo ? <AttImg att={role.photo} alt="" className="prj-cover" /> : null}
      {facts.length ? <dl className="kv">{facts.map(([l, v]) => <div key={l}><dt>{l}</dt><dd>{String(v)}</dd></div>)}</dl> : null}
      {linkedActivities.length ? <dl className="kv"><div><dt>🧩 Activities</dt><dd>{[...new Set(linkedActivities)].map((name) => {
        const activity = visibleActivities.get(norm(name));
        return activity ? <button key={name} type="button" className="tag" onClick={() => {
          findInList('act', activity);
          onClose();
          nav('lists', 'act');
        }}>{activity}</button> : <span key={name} className="tag">{name}</span>;
      })}</dd></div></dl> : null}
      {role.does ? <><h4 style={{ margin: '12px 0 4px' }}>📋 What they do</h4><p style={{ whiteSpace: 'pre-wrap', marginTop: 0 }}>{role.does}</p></> : null}
      {role.notes ? <section><h4>🗒️ Notes</h4><RichText text={role.notes} /></section> : null}
      <h4 style={{ margin: '14px 0 6px' }}>👥 People <span className="mu">({people.length})</span></h4>
      {/* ＋ someone you already have in Contacts gets this designation (added to any they have) */}
      <div className="lbar role-pick" style={{ margin: '0 0 8px', gap: 8 }}>
        <span className="mu" style={{ fontSize: 13 }}>＋ Pick an existing contact:</span>
        <span style={{ flex: '1 1 240px', maxWidth: 360, position: 'relative' }}>
          <SearchPick opts={list('con').filter((c: any) => !c.arch && !([] as any[]).concat(c.desig ?? []).some((d) => key(d) === key(role.name))).map((c: any) => ({ v: String(c.id), l: String(c.name || 'Unnamed'), img: c.photo, hint: ([] as any[]).concat(c.desig ?? []).join(', ') || undefined }))}
            value="" none="Search your contacts…" label={`Give the ${role.name || 'role'} designation to a contact`}
            onPick={(id) => { const c = list('con').find((x: any) => String(x.id) === id); if (!c) return; patch('con', c.id, { desig: [...new Set([...([] as any[]).concat(c.desig ?? []).filter(Boolean), role.name])], edited: new Date().toISOString() }); }} />
        </span>
      </div>
      <Crud key={`role-${role.id}`} k="con" anySide editable confirmDelete="contact" addLabel="Add person"
        bulk={(rows) => <CopySelectedContacts contacts={rows} />}
        filter={(c) => !c.arch && ([] as any[]).concat(c.desig ?? []).some((d) => key(d) === key(role.name))}
        defaults={{ desig: [role.name], side: role.share === 'Personal' ? 'Personal' : 'Professional', ...(bizIds(role).length ? { biz: bizIds(role) } : {}) }}
        empty={`No one is a ${role.name || 'holder of this role'} yet: ＋ add a person, or set this designation on a contact.`} />
    </FullView>
    {notesOpen ? <RoleNotes key={role.id} role={role} onClose={() => setNotesOpen(false)} /> : null}
    </>
  );
}

/**
 * 🏭 Lists › Industry (Work): the kinds of business (Retailer, Manufacturer, Cloud kitchen…). It starts with the
 * usual ones and any already typed on an organization or business (each added once: one you delete stays deleted), and
 * shows how many organizations and businesses have each.
 */
/** 🏭 An industry's page: the organizations of that industry, as 🏪 vendors, 🎯 leads and 🛒 customers (one added
 * here gets this industry, and from Leads / Customers that lead status). */
function BusinessNaturePage({ r, onClose }: { r: any; onClose: () => void }) {
  const { list } = useStore();
  const nat = list('bnat').find((x: any) => String(x.id) === String(r.id)) || r;
  const key = (v: any) => String(v ?? '').trim().toLowerCase();
  const mine = (v: any) => !v.arch && naturesOf(v.bnature).some((n) => key(n) === key(nat.name));
  const orgs = list('ven').filter(mine);
  const groups: [string, string, (v: any) => boolean, Record<string, any>, string][] = [
    ['ven', '🏪 Vendors', (v) => !isLeadOrg(v) && !isCustOrg(v), {}, 'No vendors of this kind yet.'],
    ['lead', '🎯 Leads', isLeadOrg, { share: 'Work', lstat: 'Not contacted' }, 'No leads of this kind yet.'],
    ['cust', '🛒 Customers', isCustOrg, { share: 'Work', lstat: 'Customer' }, 'No customers of this kind yet.'],
  ];
  const [tab, setTab] = useState('ven');
  const g = groups.find(([k]) => k === tab) || groups[0];
  return (
    <FullView title={<span className="withpic">{nat.photo ? <AttImg att={nat.photo} alt="" className="logo" /> : nat.icon || '🏭'} {nat.name || 'Industry'}</span>} onClose={onClose}
      meta={<span className="mu">{groups.map(([, l, ok]) => `${l} ${orgs.filter(ok).length}`).join(' · ')}</span>}>
      {nat.photo ? <AttImg att={nat.photo} alt="" className="prj-cover" /> : null}
      {nat.notes ? <p className="mu" style={{ whiteSpace: 'pre-wrap' }}>{String(nat.notes)}</p> : null}
      <div className="sub" role="tablist" aria-label="Industry">
        {groups.map(([k, l, ok]) => <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l} ({orgs.filter(ok).length})</button>)}
      </div>
      <Crud key={`bnat-${nat.id}-${tab}`} k="ven" anySide editable confirmDelete="organization" addLabel={`Add ${g[1].split(' ')[1].replace(/s$/, '').toLowerCase()}`}
        filter={(v) => mine(v) && g[2](v)} defaults={{ bnature: [nat.name], ...g[3] }} empty={g[4]} />
    </FullView>
  );
}

export const BNAT_SEEN_KEY = 'bnatSeen';
export function BusinessNatures() {
  const { S, list, add, setKey } = useStore();
  const biz = useBizAreas();
  const key = (v: any) => String(v ?? '').trim().toLowerCase();
  const items = list('bnat'), orgs = list('ven'), bizs = list('biz');
  useEffect(() => {
    const seen = new Set<string>([...(S[BNAT_SEEN_KEY] || []), ...items.map((r: any) => key(r.name))]);
    const fresh = new Map<string, string>();
    [...BIZ_NATURES, ...orgs.flatMap((v: any) => naturesOf(v.bnature)), ...bizs.map((b: any) => b.bnature)].forEach((n0) => { const n = String(n0 ?? '').trim(); if (n && !seen.has(key(n)) && !fresh.has(key(n))) fresh.set(key(n), n); });
    const now = Date.now(), at = new Date().toISOString();
    [...fresh.values()].forEach((n, i) => add('bnat', { id: now + i, name: n, created: at }));
    const all = [...new Set([...seen, ...fresh.keys()])];
    if (all.length !== (S[BNAT_SEEN_KEY] || []).length) setKey(BNAT_SEEN_KEY, all);
  }, [items, orgs, bizs]); // eslint-disable-line react-hooks/exhaustive-deps
  const count = (r: any, rows: any[]) => rows.filter((x: any) => naturesOf(x.bnature).some((n) => key(n) === key(r.name))).length;
  // 🏭 a business nature opens as its page: its organizations as vendors, leads and customers
  const [open, setOpen] = useState<any>(null);
  // preference tabs: All, Love, Okay, Hate
  const [pref, setPref] = useState('');
  const PREFS: [string, string][] = [['', '🗂️ All'], ['Love', '❤️ Love'], ['Okay', '👍 Okay'], ['Hate', '👎 Hate']];
  const prefCount = (p: string) => p ? items.filter((r: any) => r.pref === p).length : items.length;
  return (
    <>
      <Hint>The kinds of business: offered as Industry on organizations (Lists › Organization) and on your business profile. Use ↳＋ on an industry to add a sub-industry under it. An industry with the same name as a business or life area is linked to it (no duplicate); a new one also adds its business area. Open one to see its vendors, leads and customers.</Hint>
      {open ? <BusinessNaturePage r={open} onClose={() => setOpen(null)} /> : null}
      <div className="sub" role="tablist" aria-label="Industry by preference">
        {PREFS.map(([p, l]) => <button key={p || 'all'} type="button" role="tab" aria-selected={pref === p} className={pref === p ? 'on' : ''} onClick={() => setPref(p)}>{l} ({prefCount(p).toLocaleString('en-IN')})</button>)}
      </div>
      <Crud key={pref || 'all'} k="bnat" editable pinnable editInName copyNames confirmDelete="industry" addLabel="Add industry" titlePrefix={(r: any) => `${r.icon || '🏭'} `} parentField="parent" childLabel="sub-industry"
        filter={pref ? (r: any) => r.pref === pref : undefined} defaults={pref ? { pref } : undefined}
        onOpen={(r) => setOpen(r)} openInTable="Open this industry’s page"
        onAdded={biz.onIndustryAdded} onEdited={biz.onIndustryEdited}
        empty={pref ? `No ${pref.toLowerCase()} industries yet.` : 'No industries yet: add one, e.g. Retailer or Cloud kitchen.'}
        extra={[{ l: 'Organizations', ic: '🏢', after: 'name', cell: (r) => count(r, orgs) || null }, { l: 'Your businesses', ic: '💼', after: 'name', cell: (r) => count(r, bizs) || null }, { l: 'Also an area', ic: '🧩', cell: (r) => { const a = biz.areaTwinOf(r.name); return a ? <span className="tag" title={`Same name as a ${a.kind}: emoji and cover photo stay shared`}>🔗 {a.kind === 'business area' ? 'Business area' : 'Life area'}</span> : null; } }]} />
    </>
  );
}

export const ROLE_SEEN_KEY = 'roleSeen';
/** 🪜 Level (stage) options for a role; the form allows more than one. */
export const ROLE_LEVELS = ['Foundation', 'Mid', 'Large'];
/** 🪜 Level (stage) sub-tabs within a business / job's Roles tab. */
function RoleLevelTabs({ stages, count, render }: { stages: [string, string][]; count: (stage: string) => number; render: (stage: string) => ReactNode }) {
  const [stage, setStage] = useState('');
  return <>
    <div className="sub" role="group" aria-label="Roles by level (stage)">
      {stages.map(([value, label]) => (
        <button key={value || 'all'} type="button" className={stage === value ? 'on' : ''} aria-pressed={stage === value} onClick={() => setStage(value)}>{label} ({count(value)})</button>
      ))}
    </div>
    {render(stage)}
  </>;
}
async function combinedRoleCover(rows: any[]) {
  const picks = rows.filter((r) => r?.photo).slice(0, 2);
  if (!picks.length) return null;
  const load = async (att: any) => {
    const src = att?.url || (att?.id ? (await attDB.get(att.id).catch(() => null))?.data : '');
    if (!src) return null;
    const read = (crossOrigin: string | null) => new Promise<HTMLImageElement | null>((ok) => {
      const img = new Image();
      if (crossOrigin) img.crossOrigin = crossOrigin;
      img.decoding = 'async';
      img.onload = () => ok(img.naturalWidth ? img : null);
      img.onerror = () => ok(null);
      img.src = src;
      if (img.decode) img.decode().catch(() => {});
    });
    // data/blob URLs don't need CORS; remote URLs may need it for canvas export
    const needsCors = /^https?:/i.test(src) && !src.startsWith(location.origin);
    return (needsCors ? await read('anonymous') : await read(null)) || (needsCors ? await read(null) : null);
  };
  const imgs = (await Promise.all(picks.map((r) => load(r.photo)))).filter(Boolean) as HTMLImageElement[];
  if (!imgs.length) return null;
  if (imgs.length === 1) return await copyAtt(picks[0].photo, `role-${Date.now()}-${Math.random().toString(36).slice(2, 7)}-photo`).catch(() => picks[0].photo);
  const w = 800, h = 800, half = Math.floor(w / 2);
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return await copyAtt(picks[0].photo, `role-${Date.now()}-${Math.random().toString(36).slice(2, 7)}-photo`).catch(() => picks[0].photo);
  ctx.fillStyle = '#e8edf5';
  ctx.fillRect(0, 0, w, h);
  imgs.forEach((img, i) => {
    const sx = i * half;
    const sw = i === 0 ? half : (w - half);
    const scale = Math.max(sw / img.naturalWidth, h / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    const dx = sx + (sw - dw) / 2;
    const dy = (h - dh) / 2;
    ctx.save();
    ctx.beginPath();
    ctx.rect(sx, 0, sw, h);
    ctx.clip();
    ctx.drawImage(img, dx, dy, dw, dh);
    ctx.restore();
  });
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.fillRect(half - 3, 0, 6, h);
  try {
    const data = canvas.toDataURL('image/jpeg', 0.84);
    const id = `role-${Date.now()}-${Math.random().toString(36).slice(2, 7)}-photo`;
    await attDB.put({ id, name: 'grouped-role-cover.jpg', type: 'image/jpeg', data });
    return { id, name: 'grouped-role-cover.jpg', type: 'image/jpeg' };
  } catch {
    // Canvas tainted by a non-CORS image: fall back to the first photo.
    return await copyAtt(picks[0].photo, `role-${Date.now()}-${Math.random().toString(36).slice(2, 7)}-photo`).catch(() => picks[0].photo);
  }
}

export function Roles() {
  const { S, list, add, setKey, readOnly } = useStore();
  const key = (v: any) => String(v ?? '').trim().toLowerCase();
  // 🧑‍💼 every designation your contacts have is a role here too: added once, then kept like any other. Each one added is
  // remembered (roleSeen), so a role you delete stays deleted even while a contact still has that designation.
  const cons = list('con'), roles = list('role');
  const groupNames = new Map<string, string>();
  for (const role of roles) {
    const group = String(role.roleGroup ?? '').trim();
    if (group && !groupNames.has(key(group))) groupNames.set(key(group), group);
  }
  let ungrouped = 'Ungrouped';
  while (groupNames.has(key(ungrouped))) ungrouped += ' (no group)';
  useEffect(() => {
    const seen = new Set<string>([...(S[ROLE_SEEN_KEY] || []), ...roles.map((r: any) => key(r.name))]);
    const fresh = new Map<string, string>();
    cons.forEach((c: any) => ([] as any[]).concat(c.desig ?? []).forEach((d) => { const n = String(d ?? '').trim(); if (n && !seen.has(key(n)) && !fresh.has(key(n))) fresh.set(key(n), n); }));
    const now = Date.now(), at = new Date().toISOString();
    [...fresh.values()].forEach((n, i) => add('role', { id: now + i, name: n, side: 'Professional', created: at }));
    const all = [...new Set([...seen, ...fresh.keys()])];
    if (all.length !== (S[ROLE_SEEN_KEY] || []).length) setKey(ROLE_SEEN_KEY, all);
  }, [cons, roles]); // eslint-disable-line react-hooks/exhaustive-deps
  const holders = (r: any) => list('con').filter((c: any) => !c.arch && ([] as any[]).concat(c.desig ?? []).some((d) => key(d) === key(r.name)));
  // 🧑‍💼 a role opens as its page: what it is, and its people
  const [openRole, setOpenRole] = useState<any>(null);
  // 🏢 each business / job gets its own tab, like Expenses; the main tab is all roles
  const work: [string, string][] = [
    ...list('biz').filter((b: any) => !['Closed', 'Sold'].includes(b.status) && !b.noTab).map((b: any) => [String(b.id), `🏢 ${b.name || 'Business'}`] as [string, string]),
    ...list('wk').filter((j: any) => !j.end || j.end >= new Date().toISOString().slice(0, 10)).map((j: any) => [`wk:${j.id}`, `💼 ${jobLabel(j)}`] as [string, string]),
  ];
  const [grouping, setGrouping] = useState<{ names: string[]; value: string; err: string; clear: () => void } | null>(null);
  // 🪜 a role can have more than one level; a level tab shows every role with that stage (and 'none' those without)
  const levelsOf = (r: any) => ([] as any[]).concat(r.level ?? []).map(String);
  const inLevel = (r: any, stage: string) => !stage ? true : stage === 'none' ? !levelsOf(r).length : levelsOf(r).includes(stage);
  const levelTabs: [string, string][] = [['', '🗂️ All levels'], ...ROLE_LEVELS.map((l) => [l, l] as [string, string]), ['none', '🚫 No level']];
  const statusList = (id?: string, name?: string, stage = '') => (
    <StatusList key={`${id || 'all'}-${stage || 'all'}`} k="role" label="Roles" pinnable editInName copyNames reorderable onOpen={(r) => setOpenRole(r)} openInTable="Open this role’s page"
      ownView={{ label: 'By group', ic: '🗂️', render: (rows) => (
        <GroupedCards k="role" rows={rows} none={ungrouped}
          groupOf={(r) => groupNames.get(key(r.roleGroup)) || ''}
          onOpen={setOpenRole} img={(r) => r.photo ? <AttImg att={r.photo} alt="" className="logo" /> : <span aria-hidden="true">🧑‍💼</span>} />
      ) }}
      bulkMore={(ticked, clear) => {
        const names = ticked.map((r: any) => String(r.name || '').trim()).filter(Boolean);
        if (names.length < 2) return null;
        return <button type="button" className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} onClick={() => setGrouping({ names, value: names.join(' + '), err: '', clear })}>🧩 Group selected ({names.length})</button>;
      }}
      only={(r: any) => (!id || inBiz(r, id)) && inLevel(r, stage)}
      statuses={['Need asap', 'Maybe', 'Not needed', 'have']}
      tabs={[['Need asap', '🚨 Need asap'], ['Maybe', '🤔 Maybe'], ['have', '✅ Have'], ['Not needed', '✅ Not needed']]}
      allFirst
      addDefaults={{ ...(id ? { biz: id } : {}), ...(stage && stage !== 'none' ? { level: stage } : {}) }}
      empty={stage && stage !== 'none' ? `No roles at ${stage} level for ${name || 'this business or job'} yet.` : stage === 'none' ? `No roles without a level for ${name || 'this business or job'} yet.` : id ? `No roles for ${name || 'this business or job'} yet.` : 'No roles yet: add one, e.g. Head chef or Sales executive.'}
      extra={[{ l: 'People', ic: '👥', after: 'name', cell: (r) => { const ps = holders(r); const n = +r.need || 0; return ps.length || n ? <span title={ps.map((c: any) => c.name).join(', ')}><b>{ps.length}</b>{n ? <span className="mu"> of {n}</span> : null}{ps.length ? <span className="mu"> · {ps.slice(0, 3).map((c: any) => c.name).join(', ')}{ps.length > 3 ? '…' : ''}</span> : null}{n > ps.length ? <span style={{ color: 'var(--rd)' }}> · {n - ps.length} to hire</span> : null}</span> : <span className="mu">—</span>; } }]} />
  );
  const roleList = (id?: string, name?: string) => !id ? statusList() : (
    <RoleLevelTabs key={id} stages={levelTabs}
      count={(stage) => list('role').filter((r: any) => inBiz(r, id) && inLevel(r, stage)).length}
      render={(stage) => statusList(id, name, stage)} />
  );
  return (
    <>
      <Hint>Each role in your businesses and jobs: what it does, the skills and salary, who it reports to and how many people it needs. 👥 People are the contacts with that designation (set on the contact); roles here are suggested there. Select roles with the checkboxes to group them into a new combined role.</Hint>
      {openRole ? <RolePage r={openRole} holders={holders} onClose={() => setOpenRole(null)} /> : null}
      {grouping ? (
        <Popup title="🧩 Group roles into a new role" onClose={() => setGrouping(null)}>
          <p className="mu" style={{ marginTop: 0 }}>Create one new role (designation) from the selected roles.</p>
          <p style={{ marginTop: 0 }}><b>Selected:</b> {grouping.names.join(', ')}</p>
          <label>New role name<input value={grouping.value} onChange={(e) => setGrouping({ ...grouping, value: e.target.value, err: '' })} placeholder="e.g. Graphic designer + UI/UX designer" /></label>
          {grouping.err ? <p role="alert" style={{ color: 'var(--rd)' }}>{grouping.err}</p> : null}
          <div className="modal-act">
            <button type="button" className="fclear" onClick={() => setGrouping(null)}>Cancel</button>
            <button type="button" className="btn" onClick={async () => {
              const name = grouping.value.trim();
              if (!name) return setGrouping((g) => g ? { ...g, err: 'Enter a name for the new role.' } : g);
              if (roles.some((r: any) => key(r.name) === key(name))) return setGrouping((g) => g ? { ...g, err: 'A role with this name already exists.' } : g);
              const picked = grouping.names.map((n) => roles.find((r: any) => key(r.name) === key(n))).filter(Boolean);
              let photo: any = null;
              try { photo = await combinedRoleCover(picked); } catch {}
              const now = Date.now(), at = new Date().toISOString();
              add('role', { id: now, name, side: 'Professional', status: 'Need asap', created: at, notes: `Grouped from: ${grouping.names.join(', ')}`, ...(photo ? { photo } : {}) });
              const seen = [...new Set([...(S[ROLE_SEEN_KEY] || []), ...roles.map((r: any) => key(r.name)), key(name)])];
              setKey(ROLE_SEEN_KEY, seen);
              grouping.clear();
              setGrouping(null);
            }}>Create role</button>
          </div>
        </Popup>
      ) : null}
      <Tabbed label="Roles" main={roleList()} more={[
        ...work.map(([id, name]) => [name, roleList(id, name)] as [string, ReactNode]),
        ...(!readOnly ? [['📄 Notes templates', <NotesTemplates collection="role" templateCollection={ROLE_NOTE_TEMPLATES}
          templateField="notesTemplate" title="📄 Role notes templates" description="Create templates for full-page role notes. The Name section is filled from the role."
          builtIn={DEFAULT_ROLE_NOTE_TEMPLATE} />] as [string, ReactNode]] : []),
      ]} />
    </>
  );
}

/**
 * 😊 Lists › Feelings, mood & urges: “How are you feeling?” — tap a face (with a note, if you like) and it's logged now; open an
 * entry to add feelings, energy, what triggered it, where and with whom. 📊 Analytics: how your mood goes.
 */
const moodScore = (m: any) => { const i = MOODS.indexOf(String(m || '')); return i < 0 ? null : 5 - i; };
export function Moods() {
  const { list, add } = useStore();
  const [note, setNote] = useState('');
  const [done, setDone] = useState('');
  const log = (m: string) => {
    const d = new Date(), at = d.toISOString();
    add('mood', { id: Date.now(), date: today(), time: `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`, mood: m, ...(note.trim() ? { notes: note.trim() } : {}), created: at });
    setNote(''); setDone(`Logged ${m} ✓`); setTimeout(() => setDone(''), 2500);
  };
  const rows = list('mood');
  // 😊 Mood, and 🌊 Urges (logged the same way, never reminded)
  return <Tabbed label="😊 Mood" main={moodPage(rows)} more={[['🌊 Urges', <Urges key="urges" />]]} />;
  function moodPage(rows: any[]) { return (
    <ListOrAnalytics
      list={(
        <>
          <Card>
            <div className="mood-log">
              <h3 style={{ margin: '0 0 10px' }}>How are you feeling?</h3>
              <div className="mood-faces" role="group" aria-label="How are you feeling?">
                {[...MOODS].reverse().map((m) => { const [ic, ...w] = m.split(' '); return (
                  <button key={m} type="button" className="mood-face" onClick={() => log(m)} aria-label={`Log: ${w.join(' ')}`}><span aria-hidden="true">{ic}</span><small>{w.join(' ')}</small></button>
                ); })}
              </div>
              <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a note (optional), then tap how you feel" aria-label="Add a note" />
              {done ? <p className="mu" role="status" style={{ margin: '6px 0 0', fontSize: 13 }}>{done}</p> : null}
            </div>
          </Card>
          {/* ＋ with details: starts today, at the time it is now */}
          <Crud k="mood" editable confirmDelete="mood entry" addLabel="Add with details" empty="Nothing logged yet: tap how you feel above." dayBreak="date"
            defaults={{ time: (() => { const d = new Date(); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; })() }} />
        </>
      )}
      analytics={<MoodAnalytics rows={rows} />}
    />
  ); }
}

/**
 * 🌊 Feelings, mood & urges › Urges: an urge you felt (alcohol, TV, phone…). Pick it, tap what you did (💪 resisted · ⏳ delayed ·
 * 🫠 gave in) and it's logged now; open an entry for how strong, what triggered it, where. Unlike mood, no reminders.
 */
function Urges() {
  const { list, add } = useStore();
  const rows = list('urge');
  const [what, setWhat] = useState('');
  const [strength, setStrength] = useState('');
  const [done, setDone] = useState('');
  // yours first (most logged), then the usual ones
  const counts: Record<string, number> = {};
  rows.forEach((r: any) => { const w = String(r.what || '').trim(); if (w) counts[w] = (counts[w] || 0) + 1; });
  const chips = [...new Set([...Object.keys(counts).sort((a, b) => counts[b] - counts[a]), ...URGES])];
  const log = (outcome: string) => {
    const w = what.trim();
    if (!w) return;
    const d = new Date();
    add('urge', { id: Date.now(), date: today(), time: `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`, what: w, outcome, ...(strength ? { strength } : {}), created: d.toISOString() });
    setDone(`Logged ${w} · ${outcome} ✓`); setWhat(''); setStrength(''); setTimeout(() => setDone(''), 2500);
  };
  return (
    <ListOrAnalytics
      list={(
        <>
          <Card>
            <div className="mood-log">
              <h3 style={{ margin: '0 0 10px' }}>Feeling an urge?</h3>
              <div className="urge-chips" role="group" aria-label="Which urge">
                {chips.map((u) => <button key={u} type="button" className={'tag urge-chip' + (what === u ? ' on' : '')} aria-pressed={what === u} onClick={() => setWhat(what === u ? '' : u)}>{u}</button>)}
              </div>
              <input value={chips.includes(what) ? '' : what} onChange={(e) => setWhat(e.target.value)} placeholder="Or type another urge" aria-label="Another urge" />
              {what ? (
                <>
                  <div className="urge-row" role="group" aria-label="How strong">
                    <span className="mu">🔥 How strong</span>
                    {['1 Mild', '2', '3 Strong', '4', '5 Overwhelming'].map((x) => <button key={x} type="button" className={'fclear' + (strength === x ? ' set' : '')} aria-pressed={strength === x} onClick={() => setStrength(strength === x ? '' : x)}>{x.split(' ')[0]}</button>)}
                  </div>
                  <div className="urge-row">
                    {URGE_OUTCOMES.map((o) => <button key={o} type="button" className={o.includes('Gave') ? 'fclear' : 'btn'} onClick={() => log(o)}>{o}</button>)}
                  </div>
                </>
              ) : null}
              {done ? <p className="mu" role="status" style={{ margin: '6px 0 0', fontSize: 13 }}>{done}</p> : null}
            </div>
          </Card>
          <Crud k="urge" editable confirmDelete="urge" addLabel="Add with details" empty="No urges logged yet: pick one above when you feel it." dayBreak="date"
            defaults={{ time: (() => { const d = new Date(); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; })() }} />
        </>
      )}
      analytics={<UrgeAnalytics rows={rows} />}
    />
  );
}

function UrgeAnalytics({ rows }: { rows: any[] }) {
  if (!rows.length) return <Empty>Log your urges for a while and you’ll see which come most, when, and how often you resist.</Empty>;
  const count = (f: (r: any) => string) => { const o: Record<string, number> = {}; rows.forEach((r) => { const k = f(r); if (k) o[k] = (o[k] || 0) + 1; }); return o; };
  const resisted = rows.filter((r) => String(r.outcome || '').includes('Resisted')).length, gave = rows.filter((r) => String(r.outcome || '').includes('Gave')).length;
  const since = (() => { const d = new Date(today() + 'T12:00'); d.setDate(d.getDate() - 6); return ld(d); })();
  // per urge: how often you resist it
  const resistBy: Record<string, number> = {};
  Object.keys(count((r) => r.what)).forEach((w) => { const of = rows.filter((r) => r.what === w && r.outcome); if (of.length) resistBy[w] = Math.round((of.filter((r) => String(r.outcome).includes('Resisted')).length / of.length) * 100); });
  return (
    <>
      <Stats>
        <Stat l="🌊 Urges logged" v={rows.length} s={`${rows.filter((r) => r.date >= since).length} in the last 7 days`} />
        <Stat l="💪 Resisted" v={`${resisted + gave ? Math.round((resisted / (resisted + gave)) * 100) : 0}%`} s={`${resisted} of ${resisted + gave}`} />
        <Stat l="🫠 Gave in" v={gave} />
      </Stats>
      <div className="pie-grid">
        <Card><Pie title="🌊 Urges you get most" data={count((r) => r.what)} mode="bar" /></Card>
        <Card><Pie title="🎯 What you did" data={count((r) => r.outcome)} mode="bar" /></Card>
        {Object.keys(resistBy).length ? <Card><Pie title="💪 % resisted, by urge" data={resistBy} mode="bar" /></Card> : null}
        <Card><Pie title="🕰️ When they come" data={count((r) => r.tod)} mode="bar" /></Card>
        <Card><Pie title="🔍 What triggers them" data={count((r) => String(r.why || '').trim())} mode="bar" /></Card>
      </div>
    </>
  );
}

function MoodAnalytics({ rows }: { rows: any[] }) {
  const [mode, setMode] = useChartMode('mood');
  if (!rows.length) return <Empty>Log how you feel a few times and your patterns show up here.</Empty>;
  const scored = rows.map((r) => ({ r, s: moodScore(r.mood) })).filter((x) => x.s != null) as { r: any; s: number }[];
  const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
  const label = (v: number) => (v ? MOODS[Math.max(0, Math.min(4, 5 - Math.round(v)))] : '—');
  const count = (f: (r: any) => string[]) => { const o: Record<string, number> = {}; rows.forEach((r) => f(r).forEach((k) => { if (k) o[k] = (o[k] || 0) + 1; })); return o; };
  // last 30 days: each day's average mood
  const days = Array.from({ length: 30 }, (_, i) => { const d = new Date(today() + 'T12:00'); d.setDate(d.getDate() - 29 + i); return ld(d); });
  const byDay = days.map((d) => ({ d, v: avg(scored.filter((x) => x.r.date === d).map((x) => x.s)) }));
  const logged = new Set(rows.map((r) => r.date));
  let streak = 0; for (let i = days.length - 1; i >= 0 && logged.has(days[i]); i--) streak++;
  const WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const byWeekday: Record<string, number> = {};
  WD.forEach((w, i) => { const v = avg(scored.filter((x) => (new Date(x.r.date + 'T12:00').getDay() + 6) % 7 === i).map((x) => x.s)); if (v) byWeekday[w] = Math.round(v * 10) / 10; });
  const byTod: Record<string, number> = {};
  [...new Set(rows.map((r) => r.tod).filter(Boolean))].forEach((t) => { byTod[t] = Math.round(avg(scored.filter((x) => x.r.tod === t).map((x) => x.s)) * 10) / 10; });
  const recent = avg(scored.filter((x) => x.r.date >= days[23]).map((x) => x.s));
  return (
    <>
      <div className="lbar" style={{ justifyContent: 'flex-end', marginBottom: 10 }}><ChartModeToggle mode={mode} setMode={setMode} /></div>
      <Stats>
        <Stat l="😊 Usual mood" v={label(avg(scored.map((x) => x.s)))} s={`${rows.length} entries`} />
        <Stat l="📅 Last 7 days" v={label(recent)} />
        <Stat l="🔥 Logging streak" v={`${streak} day${streak === 1 ? '' : 's'}`} />
        <Stat l="😄 Great or good" v={`${scored.length ? Math.round((scored.filter((x) => x.s >= 4).length / scored.length) * 100) : 0}%`} />
      </Stats>
      <MoodCurve days={byDay} label={label} />
      <YearInPixels rows={scored} label={label} />
      <Card title="📊 Mood, day by day (last 30 days)">
        <div className="mood-days">
          {byDay.map(({ d, v }) => <div key={d} className="mood-day" title={`${fmtDate(d)}: ${v ? label(v) : 'not logged'}`}><i style={{ height: `${v ? (v / 5) * 100 : 3}%`, opacity: v ? 1 : 0.25, background: v >= 4 ? 'var(--ac)' : v >= 3 ? 'var(--s4, #e0b84a)' : v ? 'var(--rd)' : 'var(--bd)' }} /></div>)}
        </div>
      </Card>
      <div className="pie-grid">
        <Card><Pie title="😊 Moods logged" data={count((r) => [r.mood])} mode={mode} /></Card>
        <Card><Pie title="💭 Feelings you have most" data={count((r) => ([] as any[]).concat(r.feel ?? []))} mode="bar" /></Card>
        {Object.keys(byWeekday).length > 1 ? <Card><Pie title="📅 Average mood by weekday (5 = great)" data={byWeekday} mode="bar" /></Card> : null}
        {Object.keys(byTod).length > 1 ? <Card><Pie title="🕰️ Average mood by time of day (5 = great)" data={byTod} mode="bar" /></Card> : null}
        <Card><Pie title="🔍 What triggers it" data={count((r) => [String(r.why || '').trim()])} mode="bar" /></Card>
      </div>
    </>
  );
}

/**
 * 📈 Mood as a smooth curve over the last 30 days: each logged day's average (5 = 😄 Great … 1 = 😢 Terrible), days
 * with nothing logged skipped over, a dot on each.
 */
function MoodCurve({ days, label }: { days: { d: string; v: number }[]; label: (v: number) => string }) {
  const W = 600, H = 180, L = 34, R = 10, T = 12, B = 24;
  const pts = days.map((x, i) => ({ ...x, i })).filter((x) => x.v);
  if (pts.length < 2) return null;
  const X = (i: number) => L + (i / (days.length - 1)) * (W - L - R);
  const Y = (v: number) => T + ((5 - v) / 4) * (H - T - B);
  const P = pts.map((p) => [X(p.i), Y(p.v)] as const);
  // a smooth line through the points (Catmull–Rom as curves)
  let d = `M${P[0][0]},${P[0][1]}`;
  for (let k = 0; k < P.length - 1; k++) {
    const p0 = P[k - 1] || P[k], p1 = P[k], p2 = P[k + 1], p3 = P[k + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0]},${Math.min(H - B, Math.max(T, c1[1]))} ${c2[0]},${Math.min(H - B, Math.max(T, c2[1]))} ${p2[0]},${p2[1]}`;
  }
  const faces: [number, string][] = [[5, '😄'], [4, '🙂'], [3, '😐'], [2, '😔'], [1, '😢']];
  return (
    <Card title="📈 Mood curve (last 30 days)">
      <svg viewBox={`0 0 ${W} ${H}`} className="mood-curve" role="img" aria-label="Mood over the last 30 days">
        {faces.map(([v, f]) => <g key={v}><line x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} stroke="var(--bd)" strokeDasharray={v === 3 ? undefined : '3 4'} /><text x={4} y={Y(v) + 5} fontSize="14">{f}</text></g>)}
        <path d={`${d} L${P[P.length - 1][0]},${H - B} L${P[0][0]},${H - B} Z`} fill="color-mix(in srgb, var(--ac) 12%, transparent)" stroke="none" />
        <path d={d} fill="none" stroke="var(--ac)" strokeWidth={2.5} strokeLinecap="round" />
        {pts.map((p) => <circle key={p.d} cx={X(p.i)} cy={Y(p.v)} r={3.5} fill="var(--sf)" stroke="var(--ac)" strokeWidth={2}><title>{`${fmtDate(p.d)}: ${label(p.v)} (${p.v.toFixed(1)})`}</title></circle>)}
        {[0, 14, 29].map((i) => <text key={i} x={X(i)} y={H - 6} fontSize="11" fill="var(--mu)" textAnchor={i === 0 ? 'start' : i === 29 ? 'end' : 'middle'}>{fmtDate(days[i].d).replace(/ \d{4}$/, '')}</text>)}
      </svg>
    </Card>
  );
}

/** 🟩 Year in Pixels: every day of a year as a square, coloured by that day's average mood (blank: not logged). */
const PIXEL_COLORS: Record<number, string> = { 5: '#2e9e5b', 4: '#8cc96b', 3: '#f2c94c', 2: '#f2994a', 1: '#e05656' };
function YearInPixels({ rows, label }: { rows: { r: any; s: number }[]; label: (v: number) => string }) {
  const years = [...new Set(rows.map((x) => String(x.r.date || '').slice(0, 4)).filter(Boolean))].sort();
  const [year, setYear] = useState(today().slice(0, 4));
  const yr = years.includes(year) ? year : years[years.length - 1] || today().slice(0, 4);
  const byDay = new Map<string, number[]>();
  rows.forEach((x) => { if (String(x.r.date).startsWith(yr)) byDay.set(x.r.date, [...(byDay.get(x.r.date) || []), x.s]); });
  const M = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
  return (
    <Card title={`🟩 ${yr} in pixels`}>
      {years.length > 1 ? <div className="sub" role="tablist" aria-label="Year">{years.map((y) => <button key={y} type="button" role="tab" aria-selected={y === yr} className={y === yr ? 'on' : ''} onClick={() => setYear(y)}>{y}</button>)}</div> : null}
      <div className="pixels" role="img" aria-label={`Mood each day of ${yr}`}>
        <span />
        {M.map((m, i) => <b key={i}>{m}</b>)}
        {Array.from({ length: 31 }, (_, d) => (
          <Fragment key={d}>
            <i>{d + 1}</i>
            {M.map((_, mo) => {
              const date = `${yr}-${String(mo + 1).padStart(2, '0')}-${String(d + 1).padStart(2, '0')}`;
              const real = new Date(date + 'T12:00').getMonth() === mo;
              const xs = byDay.get(date), v = xs ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;
              return <span key={mo} className={'px' + (real ? '' : ' none')} style={v ? { background: PIXEL_COLORS[Math.round(v)] } : undefined} title={real ? `${fmtDate(date)}: ${v ? label(v) : 'not logged'}` : undefined} />;
            })}
          </Fragment>
        ))}
      </div>
      <p className="pixels-key">{[5, 4, 3, 2, 1].map((v) => <span key={v}><i style={{ background: PIXEL_COLORS[v] }} /> {MOODS[5 - v]}</span>)}</p>
    </Card>
  );
}

/**
 * 🛏️ A room's page (Lists › Places › Rooms): what it is and where, then everything linked to it: 💰 items / budget,
 * 💸 expenses (its own and those of its budget items) and 🗓️ activities (schedules, habits, todos, time tracked).
 * Each is the usual list, just this room's; one added here starts in this room.
 */
export function RoomPage({ id, onClose, onEdit }: { id: any; onClose: () => void; onEdit?: () => void }) {
  const { list, readOnly } = useStore();
  const [linking, setLinking] = useState(false);
  const [shut, setShut] = useState<Set<string>>(new Set());
  const r = list('room').find((x: any) => String(x.id) === String(id));
  if (!r) return null;
  // linked by its 🛏️ Room, or a room picked as its 📍 place
  const here = (x: any) => String(x.room || '') === String(r.id) || String(x.plc || '') === `room:${r.id}`;
  const buds = list('bud'), budIds = new Set(buds.filter(here).map((b: any) => String(b.id)));
  const expHere = (e: any) => here(e) || (e.bud != null && e.bud !== '' && budIds.has(String(e.bud)));
  const place = list('plc').find((p: any) => String(p.id) === String(r.plc));
  const spent = list('exp').filter(expHere).reduce((a: number, e: any) => a + (+e.amt || 0), 0);
  const ttMins = totalMins(list('tt').filter(here));
  const SECS: [string, string, string, (x: any) => boolean][] = [
    ['bud', '💰 Items / budget', 'item', here], ['exp', '💸 Expenses', 'expense', expHere],
    ['sch', '🗓️ Activities: current schedule', 'activity', here], ['schi', '✨ Activities: ideal schedule', 'activity', here],
    ['hab', '🎯 Habits', 'habit', here], ['todo', '✅ Todos', 'todo', here], ['tt', '⏱️ Time tracked', 'entry', here],
  ];
  const n = (k: string, ok: (x: any) => boolean) => list(k).filter(ok).length;
  const flip = (k: string) => { const x = new Set(shut); if (x.has(k)) x.delete(k); else x.add(k); setShut(x); };
  const facts: [string, any][] = ([['📍 In place', place?.title], ['🏢 Floor', r.floor], ['📐 Size', r.size], ['🚪 Type', r.rtype]] as [string, any][]).filter(([, v]) => v);
  // the empty lists (other than the main three) fold away so the page stays short
  const shown = SECS.filter(([k, , , ok]) => ['bud', 'exp', 'sch'].includes(k) || n(k, ok));
  return (
    <FullView title={<span className="withpic">{r.photo ? <AttImg att={r.photo} alt="" className="logo" /> : '🛏️'} {r.name || 'Room'}</span>} onClose={onClose} onEdit={onEdit}
      meta={<span className="mu">{place ? `📍 ${place.title} · ` : ''}{n('bud', here)} items · {money(spent)} spent{ttMins ? ` · ${fmtDur(ttMins)} tracked` : ''}</span>}>
      <div className="catpage">
        {facts.length ? <dl className="kv">{facts.map(([l, v]) => <div key={l}><dt>{l}</dt><dd>{String(v)}</dd></div>)}</dl> : null}
        {r.notes ? <p className="mu">{String(r.notes)}</p> : null}
        <div className="lbar" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="fclear" onClick={() => setShut(new Set())}>▾ Expand all</button>
          <button type="button" className="fclear" onClick={() => setShut(new Set(shown.map(([k]) => k)))}>▸ Collapse all</button>
        </div>
        {shown.map(([k, label, noun, ok]) => (
          <section key={k} className="catpage-sec">
            <h3><button type="button" className="catpage-fold" aria-expanded={!shut.has(k)} onClick={() => flip(k)}>{shut.has(k) ? '▸' : '▾'} {label} <span className="mu">({n(k, ok)})</span></button></h3>
            {shut.has(k) || k !== 'bud' || readOnly ? null : <button type="button" className="fclear" onClick={() => setLinking(true)}>🔗 Link existing budget items</button>}
            {shut.has(k) ? null : <Crud k={k} filter={ok} editable freeze defaults={{ plc: `room:${r.id}` }} empty={`No ${noun} in ${r.name || 'this room'} yet: ＋ add one here and it’s linked to this room.`} />}
          </section>
        ))}
      </div>
      {linking ? <LinkExistingBudgetItems place={`room:${r.id}`} here={here} onClose={() => setLinking(false)} /> : null}
    </FullView>
  );
}

/** 🗺️ Lists › Places › Overview: a card for each kind of place (how many, with a photo, pinned, the newest), opening its tab. */
const PLACE_OV: [string, string, string][] = [
  ['plc', '📍', 'Places'], ['sect', '🏘️', 'Sectors / localities'], ['bldg', '🏢', 'Office buildings'], ['road', '🛣️', 'Roads'], ['soc', '🏡', 'Residentials'],
  ['hotel', '🏨', 'Hotels'], ['banq', '🎉', 'Banquet halls / resorts'], ['pg', '🛏️', 'Co-living / PG'], ['school', '🏫', 'Schools'], ['mall', '🛍️', 'Malls'], ['metro', '🚇', 'Metro stations'],
  ['chowk', '🚦', 'Chowks'], ['cowork', '💻', 'Co-working'], ['room', '🛏️', 'Rooms'],
];
function PlacesOverview({ open }: { open: (k: string) => void }) {
  const { list } = useStore();
  const [noInfo, setNoInfoState] = useState(false);
  useEffect(() => { try { setNoInfoState(localStorage.getItem('lifemgr-noinfo-plcov') === '1'); } catch {} }, []);
  const setNoInfo = (v: boolean) => { setNoInfoState(v); try { localStorage.setItem('lifemgr-noinfo-plcov', v ? '1' : '0'); } catch {} };
  const nameOf = (x: any) => String(x.title || x.name || 'Untitled');
  const all = PLACE_OV.flatMap(([k, ic, l]) => list(k).map((x: any) => ({ k, ic, l, x })));
  const recent = all.filter((a) => a.x.created).sort((a, b) => String(b.x.created).localeCompare(String(a.x.created))).slice(0, 8);
  const plc = list('plc');
  return (
    <>
      <Stats>
        <Stat l="🗺️ Places saved" v={all.length} s={`${PLACE_OV.filter(([k]) => list(k).length).length} kinds`} />
        <Stat l="✅ Visited" v={plc.filter((p: any) => p.status === 'Visited').length} s={`of ${plc.length} places`} />
        <Stat l="🎯 Want to visit" v={plc.filter((p: any) => p.status === 'Want to visit').length} />
        <Stat l="📌 Pinned" v={all.filter((a) => isPinned(a.x)).length} />
      </Stats>
      <div className="lbar" style={{ justifyContent: 'flex-end', margin: '0 0 8px' }}>
        <button type="button" className={'fclear info-tog' + (noInfo ? '' : ' set')} aria-pressed={!noInfo} onClick={() => setNoInfo(!noInfo)}>{noInfo ? 'ℹ️ Info off' : 'ℹ️ Info on'}</button>
      </div>
      <div className="hg">
        {PLACE_OV.map(([k, ic, l]) => {
          const rows = list(k), pics = rows.filter((x: any) => x.photo);
          const cover = (pics.find((x: any) => isPinned(x)) || pics[0])?.photo;
          const newest = [...rows].sort((a: any, b: any) => String(b.created || '').localeCompare(String(a.created || '')))[0];
          return (
            <button key={k} type="button" className="hc" onClick={() => open(k)}>
              {cover ? <AttImg att={cover} alt="" className="hc-cover" /> : null}
              <h3>{ic} {l}</h3>
              {noInfo ? null : <>
                <div className="row"><span className="mu">Saved</span><b>{rows.length}</b></div>
                <div className="row"><span className="mu">With a photo</span><b>{pics.length}</b></div>
                {rows.some((x: any) => isPinned(x)) ? <div className="row"><span className="mu">📌 Pinned</span><b>{rows.filter((x: any) => isPinned(x)).length}</b></div> : null}
                {newest ? <div className="row"><span className="mu">Newest</span><b>{nameOf(newest)}</b></div> : null}
              </>}
            </button>
          );
        })}
      </div>
      <Card title="🕒 Recently added">
        {recent.length ? recent.map((a) => (
          <div className="row" key={`${a.k}-${a.x.id}`}><span>{a.ic} {nameOf(a.x)} <span className="mu">· {a.l}</span></span><span className="mu" style={{ fontSize: 12 }}>{fmtStamp(a.x.created)}</span></div>
        )) : <span className="mu">Nothing added yet.</span>}
      </Card>
    </>
  );
}
