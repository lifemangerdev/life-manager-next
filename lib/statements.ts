/* Vision and mission: one personal statement, and one for each business and job. */
export const PERSONAL = 'me';
export type Statement = { vision?: string; mission?: string };
export const statementOf = (S: any, owner: string): Statement => (owner === PERSONAL ? S.mission : S.missions?.[owner]) || {};
/** What to save: the two keys are separate, so old personal statements stay where they are. */
export const savedStatement = (S: any, owner: string, st: Statement): [string, any] => (owner === PERSONAL ? ['mission', st] : ['missions', { ...(S.missions || {}), [owner]: st }]);
export const hasStatement = (st: Statement) => !!(String(st.vision || '').trim() || String(st.mission || '').trim());
