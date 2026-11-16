import type { Metadata } from 'next';
import { ProjectJoin } from './view';

export const metadata: Metadata = { title: 'Join a project · Life Manager', robots: { index: false, follow: false }, referrer: 'no-referrer' };
export default function Page() { return <ProjectJoin />; }
