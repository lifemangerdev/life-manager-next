import type { ReactNode } from 'react';

// Landing page art, drawn to one style: 2px ink lines, flat fills from the page's palette. All decorative.
const INK = '#17201c', GREEN = '#2f7a5b', DEEP = '#17392b', MINT = '#d9ebe1', SUN = '#e9b44c', PAPER = '#fff';

const Art = ({ w, h, className, children }: { w: number; h: number; className?: string; children: ReactNode }) => (
  <svg viewBox={`0 0 ${w} ${h}`} className={className} fill="none" stroke={INK} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{children}</svg>
);

/* What's inside: one icon per area */
export const ICONS: Record<string, ReactNode> = {
  Money: <><rect x="4" y="11" width="32" height="23" rx="4" fill={MINT} /><path d="M4 17h26a6 6 0 0 1 6 0" /><path d="M9 11l17-6 3 6" /><rect x="26" y="19" width="10" height="8" rx="2" fill={SUN} /></>,
  People: <><circle cx="14" cy="13" r="6" fill={MINT} /><path d="M3 34c0-7 5-11 11-11s11 4 11 11z" fill={MINT} /><circle cx="28" cy="15" r="5" fill={SUN} /><path d="M27 24c6 0 10 4 10 10h-8" /></>,
  Time: <><circle cx="20" cy="20" r="16" fill={MINT} /><path d="M20 10v10l7 5" /><circle cx="20" cy="20" r="2" fill={INK} /><path d="M31 5l5 5" stroke={GREEN} /></>,
  Health: <><path d="M20 35S4 26 4 14a8.5 8.5 0 0 1 16-4 8.5 8.5 0 0 1 16 4c0 12-16 21-16 21z" fill={MINT} /><path d="M9 19h6l3-6 4 11 3-5h6" stroke={GREEN} /></>,
  Work: <><rect x="4" y="13" width="32" height="22" rx="4" fill={MINT} /><path d="M14 13V9a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3v4" /><path d="M4 22c10 5 22 5 32 0" /><rect x="17" y="21" width="6" height="6" rx="1.5" fill={SUN} /></>,
  Records: <><path d="M4 11a3 3 0 0 1 3-3h9l4 5h13a3 3 0 0 1 3 3v16a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z" fill={MINT} /><path d="M12 21h16M12 27h10" stroke={GREEN} /></>,
  // a mountain with a flag at the top
  Goals: <><path d="M3 35L15 14l6 9 4-6 12 18z" fill={MINT} /><path d="M15 14l3 5-3 2-3-2z" fill={PAPER} /><path d="M25 17V5" /><path d="M25 5h9l-3 3 3 3h-9" fill={SUN} /></>,
  // an open book
  Learning: <><path d="M20 10c-4-3-10-4-16-3v24c6-1 12 0 16 3 4-3 10-4 16-3V7c-6-1-12 0-16 3z" fill={MINT} /><path d="M20 10v24" /><path d="M8 14h7M8 19h7M25 14h7" stroke={GREEN} /></>,
  // a bell, ringing
  // a map pin over a road
  Places: <><path d="M4 33 14 23l8 6 14-14" stroke={GREEN} /><path d="M20 4a8 8 0 0 1 8 8c0 6-8 14-8 14s-8-8-8-14a8 8 0 0 1 8-8z" fill={SUN} /><circle cx="20" cy="12" r="3" fill={MINT} /></>,
  Reminders: <><path d="M10 27V18a10 10 0 0 1 20 0v9l3 4H7z" fill={SUN} /><path d="M17 34a3 3 0 0 0 6 0" /><path d="M20 5v3" /><path d="M4 12a12 12 0 0 1 4-7M36 12a12 12 0 0 0-4-7" stroke={GREEN} /></>,
};
export const AreaIcon = ({ name, className }: { name: string; className?: string }) => <Art w={40} h={40} className={className}>{ICONS[name]}</Art>;

/* Hero: everything around one hub, joined up */
export const HeroArt = ({ className }: { className?: string }) => {
  const nodes: [number, number, string][] = [[50, 42, 'Money'], [230, 42, 'People'], [24, 130, 'Time'], [256, 130, 'Health'], [76, 212, 'Work'], [204, 212, 'Records']];
  return (
    <Art w={280} h={250} className={className}>
      {nodes.map(([x, y]) => <path key={`${x}${y}`} d={`M140 125L${x} ${y}`} stroke="#6fae91" strokeDasharray="1 7" />)}
      <circle cx="140" cy="125" r="34" fill={SUN} stroke="none" />
      <path d="M126 125l10 10 18-20" stroke={DEEP} strokeWidth={3.5} />
      {nodes.map(([x, y, n]) => (
        <g key={n} transform={`translate(${x - 22} ${y - 22})`}>
          <rect width="44" height="44" rx="12" fill={PAPER} stroke="none" />
          <g transform="translate(9 9) scale(.65)">{ICONS[n]}</g>
        </g>
      ))}
    </Art>
  );
};

/* The problem: apps that don't talk to each other */
export const ScatterArt = ({ className }: { className?: string }) => (
  <Art w={320} h={230} className={className}>
    <path d="M92 66l52 22M190 66l-30 26M88 170l46-36M216 170l-44-40" stroke="#b9b4a4" strokeDasharray="5 8" />
    <g transform="rotate(-7 60 45)"><rect x="24" y="18" width="84" height="60" rx="8" fill={MINT} /><path d="M24 38h84M52 18v60M80 18v60" /></g>
    <g transform="rotate(6 225 45)"><rect x="186" y="14" width="76" height="62" rx="8" fill="#f7e6bd" /><path d="M200 32h48M200 45h48M200 58h28" /></g>
    <g transform="rotate(5 60 175)"><path d="M26 152a5 5 0 0 1 5-5h20l8 9h36a5 5 0 0 1 5 5v42a5 5 0 0 1-5 5H31a5 5 0 0 1-5-5z" fill="#f4dcd6" /></g>
    <g transform="rotate(-6 245 175)"><rect x="202" y="146" width="84" height="62" rx="8" fill={PAPER} /><path d="M218 166l7 7 11-12M218 190l7 7 11-12M246 169h24M246 193h14" /></g>
    <circle cx="156" cy="112" r="24" fill={PAPER} /><path d="M148 104a9 9 0 1 1 11 10c-2 1-3 2-3 5" /><circle cx="156" cy="126" r="1" fill={INK} />
  </Art>
);

/* Personal and Work: two sides of one day */
export const SwitchArt = ({ className }: { className?: string }) => (
  <Art w={300} h={120} className={className}>
    <circle cx="112" cy="60" r="50" fill="#f7e6bd" />
    <circle cx="188" cy="60" r="50" fill={MINT} fillOpacity=".85" />
    <path d="M98 46a9 9 0 0 1 14 3 9 9 0 0 1 14-3c5 7-2 18-14 24-12-6-19-17-14-24z" fill={SUN} transform="translate(-22 2)" />
    <rect x="182" y="48" width="34" height="25" rx="4" fill={PAPER} /><path d="M192 48v-4a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v4M182 59h34" />
    <path d="M143 48l7 7 8-11" stroke={GREEN} strokeWidth={3} transform="translate(0 10)" />
  </Art>
);

/* Benefits: many things become one */
export const FunnelArt = ({ className }: { className?: string }) => (
  <Art w={300} h={120} className={className}>
    <g stroke="#8fc2aa">
      <path d="M50 22c60 0 60 38 110 38M50 60h110M50 98c60 0 60-38 110-38" />
      <path d="M160 60h48" />
    </g>
    <circle cx="36" cy="22" r="13" fill={SUN} stroke="none" /><rect x="23" y="47" width="26" height="26" rx="7" fill={MINT} stroke="none" /><path d="M36 85l13 24H23z" fill="#f4dcd6" stroke="none" />
    <rect x="208" y="24" width="72" height="72" rx="20" fill={SUN} stroke="none" /><path d="M226 60l11 11 20-23" stroke={DEEP} strokeWidth={4} />
  </Art>
);

/* India: the app speaks your language */
export const LanguageArt = ({ className }: { className?: string }) => {
  const b: [number, number, string, string, number][] = [[10, 16, 'A', MINT, 76], [104, 0, 'अ', '#f7e6bd', 88], [212, 22, 'ગ', '#f4dcd6', 70], [48, 112, 'म', '#f7e6bd', 72], [150, 104, 'ਪ', MINT, 82]];
  return (
    <Art w={300} h={210} className={className}>
      {b.map(([x, y, t, c, r]) => (
        <g key={t}>
          <path d={`M${x + 12} ${y}h${r - 24}a12 12 0 0 1 12 12v${r - 36}a12 12 0 0 1-12 12H${x + 34}l-14 14v-14h-8a12 12 0 0 1-12-12V${y + 12}a12 12 0 0 1 12-12z`} fill={c} />
          <text x={x + r / 2} y={y + r / 2 + 8} textAnchor="middle" fontSize="30" fontWeight="600" fill={INK} stroke="none">{t}</text>
        </g>
      ))}
    </Art>
  );
};

/* Trust: locked and backed up */
export const ShieldArt = ({ className }: { className?: string }) => (
  <Art w={190} h={190} className={className}>
    <circle cx="95" cy="95" r="88" fill={PAPER} stroke="none" />
    <path d="M95 26l54 19v44c0 36-24 60-54 74-30-14-54-38-54-74V45z" fill={GREEN} />
    <rect x="72" y="84" width="46" height="36" rx="7" fill={SUN} />
    <path d="M81 84V71a14 14 0 0 1 28 0v13" stroke={PAPER} strokeWidth={4} />
    <circle cx="95" cy="100" r="4" fill={INK} stroke="none" /><path d="M95 104v7" strokeWidth={3} />
  </Art>
);

/* Close: the last piece goes in */
export const PuzzleArt = ({ className }: { className?: string }) => {
  const piece = 'M0 0h22a10 10 0 1 1 20 0h22v22a10 10 0 1 1 0 20v22H42a10 10 0 1 0-20 0H0V42a10 10 0 1 0 0-20z';
  return (
    <Art w={260} h={110} className={className}>
      <path d={piece} fill={MINT} transform="translate(20 23)" />
      <path d={piece} fill="#f7e6bd" transform="translate(84 23)" />
      <path d={piece} fill={SUN} transform="translate(176 12) rotate(6)" />
      <path d="M160 14c4-5 8-6 13-6" stroke={GREEN} strokeDasharray="2 6" />
    </Art>
  );
};
