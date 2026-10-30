import type { Metadata } from 'next';
import { SharedView } from './view';

export const metadata: Metadata = { title: 'Shared view · Life Manager', robots: { index: false, follow: false }, referrer: 'no-referrer' };
export default function Page() { return <SharedView />; }
