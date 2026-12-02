import { bizIds, jobLabel, onSide } from './config';

export const BUSINESS_PLAN = 'Business Plan';

export const businessPlanOwners = (list: (key: string) => any[]) => [
  ...list('biz').map((business) => ({ id: String(business.id), name: business.name || 'Business' })),
  ...list('wk').map((job) => ({ id: `wk:${job.id}`, name: jobLabel(job).replace(/^💼 /, '') })),
];

export function isBusinessPlan(row: any) {
  return row.dtype === BUSINESS_PLAN && onSide(row, 'work');
}

export function withBusinessPlans(rows: any[], owners: ReturnType<typeof businessPlanOwners>, now = new Date()) {
  const covered = new Set(rows.filter(isBusinessPlan).map(businessPlanOwner));
  const missing = owners.filter((owner) => !covered.has(owner.id));
  if (!missing.length) return rows;
  let id = now.getTime();
  const ids = new Set(rows.map((row) => String(row.id)));
  return [...rows, ...missing.map((owner) => {
    while (ids.has(String(id))) id++;
    const planId = id++;
    return {
      id: planId, title: `${BUSINESS_PLAN} · ${owner.name}`, dtype: BUSINESS_PLAN,
      share: 'Work', biz: [owner.id], updated: true, created: now.toISOString(),
    };
  })];
}

export function businessPlanOwner(row: any) {
  const owners = bizIds(row);
  return owners.length === 1 && owners[0] !== '*' ? owners[0] : undefined;
}
