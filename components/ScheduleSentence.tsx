import type { ReactNode } from 'react';
import { fmtTime } from '@/lib/util';

export const fmtSpan = (minutes: number) =>
  minutes ? `${minutes} min (${Math.round((minutes / 60) * 100) / 100} hr)` : '';

export function ScheduleSentence({ name, from, to, place, minutes, using, why }: {
  name: ReactNode;
  from?: string;
  to?: string;
  place?: string;
  minutes: number;
  using?: string[];
  why?: string;
}) {
  const duration = fmtSpan(minutes);
  const purpose = why?.trim().replace(/^to(?:\s+|$)/i, '');
  return (
    <>
      Do <b>{name}</b>
      {from ? <> from <b>{fmtTime(from)}</b></> : null}
      {to ? <> to <b>{fmtTime(to)}</b></> : null}
      {place ? <> in <b>{place}</b></> : null}
      {duration ? <> for <b>{duration}</b></> : null}
      {using?.length ? <> using <b>{using.join(', ')}</b></> : null}
      {purpose ? <> to <b>{purpose}</b></> : null}
    </>
  );
}
