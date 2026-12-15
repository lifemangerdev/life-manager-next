import type { ReactNode } from 'react';
import { validActivityColor } from '@/lib/activityList';
import { placesOf, placeTitle } from '@/lib/config';
import { fmtTime } from '@/lib/util';

export const fmtSpan = (minutes: number) =>
  minutes ? `${minutes} min (${Math.round((minutes / 60) * 100) / 100} hr)` : '';

/** A room is the location within its parent place. Legacy Room selections use the same format. */
export function scheduleSentencePlaces(list: (key: string) => any[], plc: unknown, room?: string) {
  const locations = new Set<string>();
  const places = new Set<string>();
  const ids = [...placesOf(plc), ...(room ? [`room:${room}`] : [])];
  for (const id of ids) {
    if (id.startsWith('room:')) {
      const selected = list('room').find((row) => `room:${row.id}` === id);
      if (selected?.name) locations.add(selected.name);
      const parent = placeTitle(list, selected?.plc);
      if (parent) places.add(parent);
    } else {
      const title = placeTitle(list, id);
      if (title) places.add(title);
    }
  }
  return { location: [...locations].join(', '), place: [...places].join(', ') };
}

export function ScheduleSentence({ name, from, to, location, minutes, place, using, why, assignedTo }: {
  name: ReactNode;
  from?: string;
  to?: string;
  location?: string;
  minutes: number;
  place?: string;
  using?: string[];
  why?: string;
  assignedTo?: string;
}) {
  const duration = fmtSpan(minutes);
  const purpose = why?.trim().replace(/^to(?:\s+|$)/i, '');
  return (
    <>
      Do <b>{name}</b>
      {from ? <> from <b>{fmtTime(from)}</b></> : null}
      {to ? <> to <b>{fmtTime(to)}</b></> : null}
      {location ? <> in <b>{location}</b></> : null}
      {duration ? <> for <b>{duration}</b></> : null}
      {place ? <> at <b>{place}</b></> : null}
      {using?.length ? <> using <b>{using.join(', ')}</b></> : null}
      {purpose ? <> to <b>{purpose}</b></> : null}
      {purpose && /[.!?]$/.test(purpose) ? null : '.'}
      {assignedTo ? <> Assigned to <b>{assignedTo}</b></> : null}
    </>
  );
}

export function ActivityColorDot({ value }: { value?: string }) {
  const color = validActivityColor(value);
  return color ? <span className="activity-color-dot" style={{ backgroundColor: color }} aria-hidden="true" /> : null;
}
