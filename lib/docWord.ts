export const DOC_WORD_LABEL = 'Is it a word also?';

const documentNames: Record<string, (row: any) => string> = {
  cdoc: row => String(row.title || row.dtype || ''),
  adh: () => 'Aadhaar Card',
  pan: () => 'PAN Card',
  vid: () => 'Voter ID',
  bcert: () => 'Birth Certificate',
  dlc: row => String(row.kind || 'Driving Licence'),
  psp: () => 'Passport',
  msh: row => String(row.qual ? `${row.qual} Marksheet` : 'Marksheet'),
};

export const isWordDocument = (section: string) => Object.hasOwn(documentNames, section);

const wordNameKey = (value: unknown) => String(value ?? '').trim().toLowerCase();
const hasDocSource = (word: any, source: string) => word.docSource === source || word.docSources?.includes(source);

function mergeDocNotes(current: unknown, before: unknown, after: unknown) {
  const notes = String(current ?? '');
  const oldNote = String(before ?? '').trim();
  const newNote = String(after ?? '').trim();
  const text = `\n\n${notes}\n\n`;
  const oldBlock = `\n\n${oldNote}\n\n`;
  const kept = oldNote && text.includes(oldBlock)
    ? text.replace(oldBlock, '\n\n').trim()
    : notes;
  return !newNote || `\n\n${kept}\n\n`.includes(`\n\n${newNote}\n\n`)
    ? kept
    : [kept, newNote].filter(Boolean).join('\n\n');
}

export function syncDocWord(state: Record<string, any>, section: string, doc: any, previous?: any) {
  if (!doc.inWords || !isWordDocument(section)) return state;
  const titleOf = documentNames[section];
  const title = titleOf(doc).trim();
  if (!title) return state;

  const docSource = `${section}:${doc.id}`;
  const words = state.word || [];
  const linked = words.find((word: any) => hasDocSource(word, docSource));
  const deleted = (state._trash || []).filter((entry: any) => entry.section === 'word').map((entry: any) => entry.row);
  if (!linked && deleted.some((word: any) => hasDocSource(word, docSource))) return state;

  const matching = linked ? undefined : words.find((word: any) => wordNameKey(word.word) === wordNameKey(title));
  const target = linked || matching;
  const starting = !previous?.inWords || !linked;
  const fields: Record<string, unknown> = {};
  const ownsWord = linked?.docSource === docSource && !linked.docSources?.length;

  if (!target || (ownsWord && (starting || title !== titleOf(previous).trim())
    && !words.some((word: any) => word !== linked && wordNameKey(word.word) === wordNameKey(title)))) {
    fields.word = title;
  }
  if (matching) fields.docSources = [...(matching.docSources || []), docSource];
  if (starting || doc.notes !== previous.notes) {
    fields.notes = !target || ownsWord
      ? doc.notes || ''
      : mergeDocNotes(target.notes, linked ? previous?.notes : '', doc.notes);
  }
  if (starting || JSON.stringify(doc.tags) !== JSON.stringify(previous.tags)) {
    fields.tags = !target || ownsWord
      ? doc.tags || []
      : [...new Set([...(target.tags || []), ...(doc.tags || [])])];
  }
  if (!Object.keys(fields).length) return state;

  const stamp = doc.edited || doc.created || new Date().toISOString();
  if (target) {
    return { ...state, word: words.map((word: any) => word === target ? { ...word, ...fields, edited: stamp } : word) };
  }

  let id = Number(doc.id);
  const occupiedIds = new Set([...words, ...deleted].map((word: any) => Number(word.id)));
  while (occupiedIds.has(id)) id++;
  return { ...state, word: [...words, { id, docSource, ...fields, src: 'Docs', status: 'Not started', created: stamp }] };
}
