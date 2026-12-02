'use client';
import { useEffect, useId, useRef, useState } from 'react';
import { autoSaver } from '@/lib/autosave';
import { useStore } from '@/lib/store';

export function Scratchpad({ storageKey = 'overviewScratchpad' }: { storageKey?: string } = {}) {
  const { S, setKey } = useStore();
  const titleId = useId();
  const saved = String(S[storageKey] || '');
  const [text, setText] = useState(saved);
  const [saving, setSaving] = useState(false);
  const typing = useRef(false);
  const saveRef = useRef(setKey);
  saveRef.current = setKey;
  const saver = useRef(autoSaver<string>((v) => { typing.current = false; saveRef.current(storageKey, v); }, 700, setSaving)).current;
  useEffect(() => saver.flush, [saver]);
  // a change saved elsewhere (another device or tab) shows here, unless you're in the middle of typing
  useEffect(() => { if (!typing.current) setText(saved); }, [saved]);
  return (
    <section className="card overview-scratchpad" aria-labelledby={titleId}>
      <h3 id={titleId}>📝 Scratchpad</h3>
      <textarea
        aria-label="Scratchpad notes"
        placeholder="Jot down a thought, reminder, or anything on your mind…"
        rows={5}
        value={text}
        onChange={(e) => { typing.current = true; setText(e.target.value); saver.change(e.target.value); }}
        onBlur={saver.flush}
        style={{ width: '100%', minHeight: 130, resize: 'vertical', boxSizing: 'border-box' }}
      />
      <small className="mu">{saving ? 'Saving…' : 'Notes save automatically.'}</small>
    </section>
  );
}
