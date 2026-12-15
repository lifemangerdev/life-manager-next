'use client';
import { ReactNode } from 'react';
import { DailyTicksReset, JournalDailyScheduler, NowNext, ProductivityAlbumBackfill } from './pages/planner';
import { NativeAlarms } from './NativeAlarms';
import { LocationTracker } from './LocationTracker';
import { HealthSync } from './HealthSync';
import { MeditationDnd } from './MeditationDnd';
import { PullRefresh } from './PullRefresh';
import { LiveTimerNotice } from './LiveTimerNotice';
import { Reminders } from './Reminders';
import { QuickCapture } from './QuickCapture';
import { SharedPhotos } from './SharedPhotos';
import { MacUsageSync } from './MacAppUsage';
import { useStore } from '@/lib/store';
export function ShellRuntime({ go, locked }: { locked?: boolean; go: (tab: string, sub: string) => void }) {
  return <><MacUsageSync /><JournalDailyScheduler /><DailyTicksReset /><ProductivityAlbumBackfill /><Reminders /><NativeAlarms /><LocationTracker /><HealthSync /><MeditationDnd /><PullRefresh /><LiveTimerNotice />{!locked && <><QuickCapture go={go} /><SharedPhotos go={go} /></>}</>;
}
export function ScheduleStrip({ go, right }: { go: (tab: string, sub: string) => void; right: ReactNode }) {
  const { S } = useStore();
  return <NowNext onOpen={() => go('sched', S.prof?.useIdeal ? 'ideal' : 'week')} right={right} />;
}
