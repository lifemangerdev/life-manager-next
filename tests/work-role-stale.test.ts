import { expect, it, vi } from 'vitest';
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => ({}) }));

it('🛒 an old Customer? tick doesn’t make a team member (or anyone with relations saying otherwise) a customer', async () => {
  const { hasWorkRole } = await import('@/components/pages/people');
  // a cook on the team, once added from a Customers tab
  const cook = { name: 'Aabhay Kumar', biz: ['7'], isCust: 'on', custOf: '7', teamStatus: 'Active' };
  expect(hasWorkRole(cook, 'Customer')).toBe(false);
  expect(hasWorkRole(cook, 'Team')).toBe(true);
  // relations name the role: they decide
  expect(hasWorkRole({ prel: ['Team'], isCust: 'on' }, 'Customer')).toBe(false);
  // 💼 Professional Relationship decides first, even saved as one "Team, Lead" text
  expect(hasWorkRole({ bizRel: ['Team'], isCust: 'on' }, 'Customer')).toBe(false);
  expect(hasWorkRole({ bizRel: 'Team, Lead' }, 'Lead')).toBe(true);
  // only with nothing else said does the old tick count
  expect(hasWorkRole({ isCust: 'on' }, 'Customer')).toBe(true);
  expect(hasWorkRole({ bizRel: ['Customer'] }, 'Customer')).toBe(true);
});

it('🛒 Relationships › Customers › 👤 Contacts: only contacts whose 💼 Professional Relationship includes Customer', async () => {
  const { isBizRel } = await import('@/components/pages/people');
  expect(isBizRel({ bizRel: ['Team', 'Customer'] }, 'Customer')).toBe(true);
  expect(isBizRel({ isCust: 'on', custOf: '7', prel: ['Customer'] }, 'Customer')).toBe(false);
  expect(isBizRel({ bizRel: ['Team'] }, 'Customer')).toBe(false);
});
