const gramsPerUnit: Record<string, number> = {
  g: 1, gram: 1, grams: 1,
  kg: 1000, kilogram: 1000, kilograms: 1000,
  mg: 0.001, milligram: 0.001, milligrams: 0.001,
};
const figure = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });

function numberOrNull(input: unknown) {
  if (typeof input !== 'number' && (typeof input !== 'string' || !input.trim())) return null;
  const value = Number(input);
  return Number.isFinite(value) && value >= 0 ? value : null;
}

export const SERVING_FIELDS = [
  ['servingSize', 'servingSizeG', 'Serving size'],
  ['maxServing', 'maxServingG', 'Max serving'],
] as const;

export function servingAmount(saved: { amount: unknown; unit: string } | undefined, legacyGrams: unknown, baseUnit: string) {
  const to = baseUnit.trim().toLowerCase();
  if (!to) return null;
  const from = saved ? String(saved.unit ?? '').trim().toLowerCase() : 'g';
  const amount = numberOrNull(saved ? saved.amount : legacyGrams);
  if (amount === null || from === to) return amount;
  return Object.hasOwn(gramsPerUnit, from) && Object.hasOwn(gramsPerUnit, to)
    ? Number((amount * gramsPerUnit[from] / gramsPerUnit[to]).toPrecision(12))
    : null;
}

export function IngredientServingMacros({ baseUnit, basis, servingSize, maxServing, nutrients }: {
  baseUnit: string;
  basis: unknown;
  servingSize: unknown;
  maxServing: unknown;
  nutrients: { key: string; label: string; unit: string; value: unknown }[];
}) {
  const serving = numberOrNull(servingSize);
  const max = numberOrNull(maxServing);
  if (serving === null && max === null) return null;

  const reference = numberOrNull(basis);
  if (!baseUnit || !reference) return <p className="mu">Set the nutrition amount and Base unit to calculate serving macros.</p>;

  const column = (label: string, amount: number | null) => amount === null ? label : `${label} (${amount} ${baseUnit})`;
  const display = (value: number | null, amount: number | null, unit: string) =>
    value === null || amount === null ? '—' : `${figure.format(value * amount / reference)} ${unit}`;

  return (
    <div className="tw">
      <table aria-label="Macros by serving size">
        <thead><tr>
          <th scope="col">Nutrient</th>
          <th scope="col">{column('Serving size', serving)}</th>
          <th scope="col">{column('Max serving', max)}</th>
        </tr></thead>
        <tbody>{nutrients.map(({ key, label, unit, value }) => {
          const amount = numberOrNull(value);
          return <tr key={key}>
            <th scope="row">{label}</th>
            <td>{display(amount, serving, unit)}</td>
            <td>{display(amount, max, unit)}</td>
          </tr>;
        })}</tbody>
      </table>
    </div>
  );
}
