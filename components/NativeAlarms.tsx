'use client';
import { isSchRun } from '@/lib/timerCore';
import { useEffect, useRef, useState } from 'react';
import { onDay, skippedOn } from '@/lib/schedDay';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { firstName, spokenFor, withName } from '@/lib/speak';
import { useStore } from '@/lib/store';
import { dndOn } from '@/lib/dnd';
import { fmtTime, ld } from '@/lib/util';
import { activeSched, eventOccursOn, habArchived, habDueOn, occursOn, remOn } from './pages/planner';

/*
 * 📱 Android app: reminders are handed to Android ahead of time (its alarm clock), so they ring at the right minute even
 * when the app is closed, the phone is locked or it has restarted — like an alarm app. The same reminders as the in-app
 * pop-ups (Reminders.tsx): the schedule in use, habits and tasks due, a few minutes before they start (Settings › Reminders),
 * and the running timer's time's up. Rescheduled whenever your data or settings change; the next 2 days are kept ready.
 */

const CHANNEL = 'lifemgr-alarms';
const DAYS_AHEAD = 2, MAX = 60; // Android allows a few hundred; the nearest ones are what matter
const LEAD = 2;

export type Alarm = { key: string; at: number; title: string; body: string; name?: string; start?: number; go?: [string, string]; say?: string }; // name, start (when it starts) and go (the page it's on) are for the next-reminder chip

/** A stable notification id (Android wants a 32-bit number) for a reminder. */
export const alarmId = (key: string) => {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (Math.imul(31, h) + key.charCodeAt(i)) | 0;
  return Math.abs(h) % 2147483000 + 1;
};

/** The reminders due from `now` over the next DAYS_AHEAD days, nearest first. */
export function upcomingAlarms(list: (k: string) => any[], S: any, now = new Date()): Alarm[] {
  const prof = S.prof || {};
  const out = new Map<string, Alarm>();
  const raw = prof.remLead;
  const lead = raw === undefined || raw === '' || Number.isNaN(+raw) ? LEAD : Math.max(0, Math.min(120, Math.round(+raw)));
  const at = (day: string, hhmm: string) => { const [h, m] = String(hhmm).split(':').map(Number); if (Number.isNaN(h)) return NaN; const d = new Date(`${day}T00:00`); d.setHours(h, m || 0, 0, 0); return d.getTime(); };
  const put = (day: string, from: string, to: string | undefined, name: string, go: [string, string]) => {
    const start = at(day, from);
    if (Number.isNaN(start)) return;
    const when = start - lead * 60000;
    if (when <= now.getTime()) return;
    const key = `${day}|${from}|${String(name).trim().toLowerCase()}`;
    if (!out.has(key)) out.set(key, { key, at: when, title: `⏰ ${name}`, body: `Starts at ${fmtTime(from)}${to ? ' ~ ' + fmtTime(to) : ''}`, name, start, go, say: withName(spokenFor({ name, from }, lead, fmtTime), firstName(S.me)) });
  };
  if (prof.reminders !== 'off' && !dndOn(prof, 'mobile')) {
    for (let n = 0; n <= DAYS_AHEAD; n++) {
      const d = new Date(now); d.setDate(d.getDate() + n);
      const day = ld(d);
      (['sch', activeSched(prof)] as ('sch' | 'schi' | 'scho' | 'scha' | 'schs' | 'schos')[]).filter((k) => remOn(prof, k)).forEach((k) => list(k).filter((x: any) => !(k !== 'sch' && skippedOn(x, day))).map((x: any) => (k !== 'sch' ? onDay(x, day) : x)).forEach((x: any) => { if (x.from && x.title && occursOn(x, day)) put(day, x.from, x.to, x.title, ['sched', k === 'schi' ? 'ideal' : 'week']); }));
      if (remOn(prof, 'hab')) list('hab').forEach((x: any) => { if (x.from && x.name && habDueOn(x, day, list('hab')) && !habArchived(x, list('hab'))) put(day, x.from, x.to, x.name, ['habits', 'x']); });
      if (remOn(prof, 'todo')) list('todo').forEach((x: any) => { const t = x.from || x.dueT; if (x.due === day && t && x.text && x.status !== 'Completed') put(day, t, x.from ? x.dueT || x.to : undefined, x.text, ['todo', 'x']); });
      list('ev').forEach((x: any) => { if (eventOccursOn(x, day) && x.time && x.title) put(day, x.time, undefined, x.title, ['cal', 'x']); });
    }
  }
  // the running timer's planned time is over (rings even with reminders off, like an alarm you set yourself)
  const run = S.ttRun;
  if (run && +run.plan > 0 && !isSchRun(run)) { // 🗓️ not for a schedule activity (or sub-activity): no time's up from its duration
    const when = new Date(run.start).getTime() + +run.plan * 60000;
    if (when > now.getTime()) out.set(`up|${run.start}|${run.plan}`, { key: `up|${run.start}|${run.plan}`, at: when, title: `⏱️ Time's up: ${run.task || 'Timer'}`, body: 'The time you planned for it is over.', name: `Time's up: ${run.task || 'Timer'}`, start: when, go: ['timer', 'x'], say: withName(spokenFor({ name: run.task || 'Timer', up: true }, 0, fmtTime), firstName(S.me)) });
  }
  return [...out.values()].sort((a, b) => a.at - b.at).slice(0, MAX);
}

// 🗣️ the app's own part of Android (SpeakAlarms.java): says each reminder when it rings with the app closed
const SpeakAlarms = registerPlugin<{ set(o: { alarms: { id: number; at: number; text: string }[] }): Promise<void> }>('SpeakAlarms');

let ready: Promise<boolean> | null = null;
/** Asks once for permission to notify (and to ring at an exact time), and makes the loud reminders channel. */
async function setUp() {
  const { LocalNotifications } = await import('@capacitor/local-notifications');
  let p = await LocalNotifications.checkPermissions();
  if (p.display !== 'granted') p = await LocalNotifications.requestPermissions();
  if (p.display !== 'granted') return false;
  try {
    const exact = await LocalNotifications.checkExactNotificationSetting();
    if (exact.exact_alarm !== 'granted') await LocalNotifications.changeExactNotificationSetting();
  } catch {}
  // importance 5: pops up over other apps with sound and vibration, and shows on the lock screen
  await LocalNotifications.createChannel({ id: CHANNEL, name: 'Reminders', description: 'Schedule, habits, tasks and the timer', importance: 5, visibility: 1, vibration: true, lights: true });
  return true;
}

export function NativeAlarms() {
  const { S, list } = useStore();
  const latest = useRef({ S, list });
  latest.current = { S, list };
  const sig = useRef('');
  const pendingSync = useRef(Promise.resolve());
  // a new day brings its reminders into the window: checked again every hour, and when the app is opened again
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const bump = () => setTick((n) => n + 1);
    const i = setInterval(bump, 3600e3);
    const vis = () => { if (document.visibilityState === 'visible') bump(); };
    document.addEventListener('visibilitychange', vis);
    return () => { clearInterval(i); document.removeEventListener('visibilitychange', vis); };
  }, []);
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const t = setTimeout(() => {
      // Finish any previous reschedule before applying the latest preferences.
      pendingSync.current = pendingSync.current.then(async () => {
        try {
          ready ??= setUp();
          if (!(await ready)) return;
          const { LocalNotifications } = await import('@capacitor/local-notifications');
          const alarms = upcomingAlarms(latest.current.list, latest.current.S);
          const speakOn = latest.current.S.prof?.remSpeak !== 'off';
          const next = JSON.stringify([speakOn, alarms.map((a) => [a.key, a.at, a.title, a.body, a.say])]);
          if (next === sig.current) return;
          const pending = await LocalNotifications.getPending();
          if (pending.notifications.length) await LocalNotifications.cancel({ notifications: pending.notifications.map((n) => ({ id: n.id })) });
          if (alarms.length) {
            await LocalNotifications.schedule({
              notifications: alarms.map((a) => ({ id: alarmId(a.key), title: a.title, body: a.body, channelId: CHANNEL, schedule: { at: new Date(a.at), allowWhileIdle: true }, autoCancel: true })),
            });
          }
          // and read out as it rings (Settings › Reminders can turn that off); an app without this part just doesn't speak
          await SpeakAlarms.set({ alarms: speakOn ? alarms.filter((a) => a.say).map((a) => ({ id: alarmId(a.key), at: a.at, text: a.say! })) : [] }).catch((e) => console.warn('Spoken reminders unavailable.', e));
          sig.current = next;
        } catch (e) {
          console.error('Could not set the phone reminders.', e);
        }
      });
    }, dndOn(S.prof, 'mobile') ? 0 : 3000);
    return () => clearTimeout(t);
  }, [S, tick]);
  return null;
}

