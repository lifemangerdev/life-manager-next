import { describe, expect, it } from 'vitest';
import { applyAction, checkAction, goodCertUrl, linkCode, speakable, verifyAlexa, voiceSchema } from '@/lib/alexa';

describe('Alexa: the parts with no network', () => {
  it('the pairing code is 6 digits, the same each time for one Echo account, different for another', () => {
    const a = linkCode('amzn1.ask.account.AAA', 's3cret');
    expect(a).toMatch(/^\d{6}$/);
    expect(linkCode('amzn1.ask.account.AAA', 's3cret')).toBe(a);
    expect(linkCode('amzn1.ask.account.BBB', 's3cret')).not.toBe(a);
    expect(linkCode('amzn1.ask.account.AAA', 'other')).not.toBe(a);
  });
  it('a proposed change: only voice lists and their known fields, never secrets; an update needs a real row', () => {
    const S = { todo: [{ id: 5, text: 'Old' }] };
    expect(checkAction({ op: 'add', section: 'todo', fields: { text: 'Call plumber', due: '2026-11-08', bogus: 1 }, say: 'Add task' }, S)).toMatchObject({ op: 'add', section: 'todo', fields: { text: 'Call plumber', due: '2026-11-08' } });
    expect('error' in (checkAction({ op: 'add', section: 'pw', fields: { site: 'x', pw: 'y' }, say: '' }, S) as any)).toBe(true);
    expect('error' in (checkAction({ op: 'add', section: 'bank', fields: { bank: 'x', acc: '123' }, say: '' }, S) as any)).toBe(true);
    expect('error' in (checkAction({ op: 'update', section: 'todo', id: 99, fields: { text: 'x' }, say: '' }, S) as any)).toBe(true);
    expect(checkAction({ op: 'update', section: 'todo', id: 5, fields: { status: 'Completed' }, say: 'Mark done' }, S)).toMatchObject({ op: 'update', id: 5 });
    expect(voiceSchema()).toMatch(/^todo: text/m);
    expect(voiceSchema()).not.toMatch(/\bpw\b|cvv/);
  });
  it('applying a confirmed change adds a row (with an id and when) or updates one', () => {
    const now = new Date('2026-11-07T10:00:00Z');
    const added = applyAction([{ id: 1, text: 'A' }], { op: 'add', section: 'todo', fields: { text: 'B' }, say: '' }, now);
    expect(added).toHaveLength(2);
    expect(added[1]).toMatchObject({ id: now.getTime(), text: 'B', created: now.toISOString(), via: 'alexa' });
    expect(applyAction([{ id: 1, text: 'A' }], { op: 'update', section: 'todo', id: 1, fields: { text: 'A2' }, say: '' }, now)[0]).toMatchObject({ id: 1, text: 'A2' });
  });
  it('what Alexa says has no markdown or emoji', () => {
    expect(speakable('**Total**: ₹2,450 🎉\n- food\n- rent')).toBe('Total : ₹2,450. food. rent');
  });
  it('only Amazon’s certificate address, and only fresh requests, are accepted', async () => {
    expect(goodCertUrl('https://s3.amazonaws.com/echo.api/echo-api-cert.pem')).toBe(true);
    expect(goodCertUrl('https://s3.amazonaws.com:443/echo.api/../echo.api/cert.pem')).toBe(true);
    for (const bad of ['http://s3.amazonaws.com/echo.api/c.pem', 'https://evil.com/echo.api/c.pem', 'https://s3.amazonaws.com/other/c.pem', 'https://s3.amazonaws.com:8443/echo.api/c.pem', 'https://s3.amazonaws.com/echo.api/../other/c.pem']) expect(goodCertUrl(bad)).toBe(false);
    const h = new Headers({ signaturecertchainurl: 'https://s3.amazonaws.com/echo.api/c.pem', 'signature-256': 'AAAA' });
    const stale = JSON.stringify({ request: { timestamp: '2026-11-07T09:00:00Z' } });
    expect(await verifyAlexa(h, stale, Date.parse('2026-11-07T10:00:00Z'), async () => '')).toBe(false);
    expect(await verifyAlexa(new Headers(), '{}')).toBe(false);
  });
});

