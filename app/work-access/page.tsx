import type { Metadata } from 'next';
import { WorkAccess } from './view';

export const metadata: Metadata = { title: 'Work access · Life Manager', robots: { index: false, follow: false }, referrer: 'no-referrer' };
export default function Page() { return <WorkAccess />; }
