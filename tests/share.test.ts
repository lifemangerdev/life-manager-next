import { createElement as h } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { newShareCode, newShareId, NEVER_SHARED, openShare, sealShare } from '@/lib/share';
import { frameDoc, SharedView } from '@/app/shared/view';

const S = { title: 'Music', html: '<td>Secret song ₹500</td>', at: '2026-10-30T10:00:00Z' };

describe('sharing a view', () => {
  it('stores nothing readable, and opens only with the code', async () => {
    const sealed = await sealShare(S, 'ABCD-EFGH-JKLM', 1000);
    expect(sealed).not.toContain('Secret');
    expect(atob(JSON.parse(sealed).ct)).not.toContain('Secret');
    expect(await openShare(sealed, 'ABCD-EFGH-JKLM')).toEqual(S);
    expect(await openShare(sealed, 'abcd efgh jklm')).toEqual(S);
    expect(await openShare(sealed, 'WRONG-CODE')).toBeNull();
  });
  it('refuses a damaged or tampered file', async () => {
    const box = JSON.parse(await sealShare(S, 'CODE', 1000));
    expect(await openShare('not json', 'CODE')).toBeNull();
    expect(await openShare(JSON.stringify({ ...box, ct: btoa('tampered') }), 'CODE')).toBeNull();
    expect(await openShare(JSON.stringify({ ...box, iter: 1e12 }), 'CODE')).toBeNull();
  });
  it('makes codes and ids that differ and have the right shape', () => {
    expect(newShareCode()).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    expect(newShareCode()).not.toBe(newShareCode());
    expect(newShareId()).toMatch(/^[0-9a-f]{32}$/);
  });
  it('never shares logins or documents', () => expect(NEVER_SHARED).toEqual(['lists:pw', 'docs:x']));
  it('escapes the title in the frame, and the viewer asks for the code first', () => {
    expect(frameDoc({ ...S, title: '<script>x</script>' }, [])).not.toContain('<script>x');
    const html = renderToString(h(SharedView));
    expect(html).toContain('Secret code');
    expect(html).not.toContain('iframe');
  });
});
