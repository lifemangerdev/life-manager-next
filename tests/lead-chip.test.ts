import { createElement as h } from 'react';
import { renderToString } from 'react-dom/server';
import { readFileSync } from 'fs';
import { expect, it } from 'vitest';
import { LeadChip } from '@/components/pages/lists';

it('🎯 a lead’s status shows as a chip on its gallery card', () => {
  expect(renderToString(h(LeadChip, { v: { lstat: 'Interested lead › Hot lead' } }))).toMatch(/class="tag lead-chip lead-hot-lead"[^>]*>🔥 Hot lead/);
  expect(renderToString(h(LeadChip, { v: { isLead: true } }))).toContain('🙋 Interested lead');
  expect(renderToString(h(LeadChip, { v: {} }))).toBe('');
  const src = readFileSync('components/pages/lists.tsx', 'utf8');
  expect(src).toContain("cardTop={role === 'Lead' ? (v) => <LeadChip v={v} /> : undefined}");
  expect(src).toContain("galleryHide={role === 'Lead' ? ['lstat'] : undefined}");
});
