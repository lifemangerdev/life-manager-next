/**
 * A word in another language (MyMemory's free translation service: only the word itself is sent), e.g.
 * translate('Funding', 'sa') → "वित्तं", translate('Funding', 'hi') → "अनुदान". '' when it can't be found.
 */
export async function translate(q: string, to: string, from = 'en'): Promise<string> {
  const text = String(q || '').trim();
  if (!text) return '';
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 8000);
  try {
    const r = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${from}|${to}`, { signal: ctl.signal });
    const d = r.ok ? await r.json() : null;
    const out = String(d?.responseData?.translatedText || '').trim();
    // the service echoes the word back (or sends a warning in capitals) when it has nothing
    return out && out.toLowerCase() !== text.toLowerCase() && !/MYMEMORY WARNING|INVALID/i.test(out) ? out : '';
  } catch { return ''; } finally { clearTimeout(t); }
}
