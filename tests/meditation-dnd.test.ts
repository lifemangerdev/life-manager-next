import { expect, it } from 'vitest';
import { readFileSync } from 'fs';
import { dndStep, isMedRun, medDndOn } from '@/lib/medDnd';

it('🔕 a meditation timer counts as meditating', () => {
  expect(isMedRun({ task: '🧘 Breath meditation', med: true })).toBe(true);
  expect(isMedRun({ task: 'Morning Meditation', cat: 'Spiritual' })).toBe(true);
  expect(isMedRun({ task: 'Vipassana sitting' })).toBe(true);
  expect(isMedRun({ task: 'Gym', cat: 'Health' })).toBe(false);
  expect(isMedRun(null)).toBe(false);
});

it('🔕 DND goes on when meditating starts and off when it ends, once each', () => {
  expect(dndStep(false, true)).toBe('on');
  expect(dndStep(true, true)).toBe('');
  expect(dndStep(true, false)).toBe('off');
  expect(dndStep(false, false)).toBe('');
  expect(medDndOn({})).toBe(true);
  expect(medDndOn({ medDnd: 'off' })).toBe(false);
});

it('🔕 the Android app has the Dnd plugin and the permission', () => {
  expect(readFileSync('android/app/src/main/java/com/lifemanager/app/MainActivity.java', 'utf8')).toContain('registerPlugin(Dnd.class)');
  expect(readFileSync('android/app/src/main/AndroidManifest.xml', 'utf8')).toContain('android.permission.ACCESS_NOTIFICATION_POLICY');
  const j = readFileSync('android/app/src/main/java/com/lifemanager/app/Dnd.java', 'utf8');
  expect(j).toContain('INTERRUPTION_FILTER_PRIORITY');
  expect(readFileSync('components/ShellRuntime.tsx', 'utf8')).toContain('<MeditationDnd />');
});
