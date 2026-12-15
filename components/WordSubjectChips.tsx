'use client';
import { FormEvent, useState } from 'react';
import { C } from '@/lib/config';
import { useStore } from '@/lib/store';
import { Chips, chipValues } from './Crud';

export function WordSubjectChips({ word, editable = true }: { word: any; editable?: boolean }) {
  const { patch } = useStore();
  const [editing, setEditing] = useState(false);
  const field = C.word.f.find((item) => item.n === 'subj');
  if (!field) throw new Error('Words are missing the Subjects field.');
  const subjects = [...new Set([].concat(word.subj || []).map((subject: string) => subject.trim()).filter(Boolean))];

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    event.stopPropagation();
    const next = [...new Set(chipValues(event.currentTarget, 'subj').map((subject) => subject.trim()).filter(Boolean))];
    if (JSON.stringify(next) !== JSON.stringify(subjects)) {
      patch('word', word.id, { subj: next, edited: new Date().toISOString() });
    }
    setEditing(false);
  };

  if (editing && editable) return (
    <div className="word-subject-chips" role="group" aria-label={`Subjects for ${word.word}`} onClick={(event) => event.stopPropagation()}>
      <form className="word-subject-editor" aria-label={`Edit subjects for ${word.word}`} onSubmit={save}>
        <Chips f={field} k="word" initial={subjects} />
        <button type="submit" className="fclear">Save</button>
        <button type="button" className="fclear" onClick={() => setEditing(false)}>Cancel</button>
      </form>
    </div>
  );

  if (!subjects.length && !editable) return null;
  return (
    <div className="word-subject-chips" role="group" aria-label={`Subjects for ${word.word}`} onClick={(event) => event.stopPropagation()}>
      {subjects.map((subject) => editable
        ? <button key={subject} type="button" className="word-subject-chip tag" title="Edit subjects" aria-label={`Edit subject ${subject} for ${word.word}`} onClick={() => setEditing(true)}>🎓 {subject} ✎</button>
        : <span key={subject} className="tag">🎓 {subject}</span>)}
      {!subjects.length && editable ? <button type="button" className="word-subject-chip tag" aria-label={`Add subject to ${word.word}`} onClick={() => setEditing(true)}>＋ Subject</button> : null}
    </div>
  );
}
