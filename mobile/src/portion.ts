export type Per100 = { kcal: number; protein: number; carbs: number; fat: number; fibre: number };

export type FoodBaseline = {
  gramsPerUnit: number;
  unit: string;
  per100: Per100;
};

const MASS_UNITS = new Set(['g', 'gram', 'grams', 'ml', 'milliliter', 'millilitre']);

export function singularUnit(unit: string): string {
  const value = unit.trim().toLowerCase();
  if (value === 'grams' || value === 'gram') return 'g';
  if (value.endsWith('es') && (value.endsWith('shes') || value.endsWith('ches'))) return value.slice(0, -2);
  if (value.endsWith('s') && !value.endsWith('ss')) return value.slice(0, -1);
  return value;
}

export function parseAmountUnit(text: string): { amount: number; unit: string } | null {
  const match = /^\s*([\d.]+)\s*([a-zA-Z]+)/.exec(text);
  if (!match) return null;
  const amount = Number(match[1]);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return { amount, unit: singularUnit(match[2]) };
}

export function parseGrams(text: string): number | null {
  const match = /([\d.]+)\s*g\b/i.exec(text) ?? /([\d.]+)\s*gram/i.exec(text);
  if (!match) return null;
  const grams = Number(match[1]);
  return Number.isFinite(grams) && grams > 0 ? grams : null;
}

export function gramsForPortion(base: FoodBaseline, text: string): number | null {
  const parsed = parseAmountUnit(text);
  if (!parsed) return null;
  if (MASS_UNITS.has(parsed.unit)) return parsed.unit === 'ml' || parsed.unit === 'milliliter' || parsed.unit === 'millilitre' ? parsed.amount : parsed.amount;
  if (parsed.unit !== base.unit) return null;
  return parsed.amount * base.gramsPerUnit;
}

function formatAmount(amount: number): string {
  return Number.isInteger(amount) ? String(amount) : String(Number(amount.toFixed(2)));
}

export function portionForGrams(base: FoodBaseline, grams: number): string {
  const amount = grams / base.gramsPerUnit;
  const unit = amount === 1 ? base.unit : `${base.unit}s`;
  return `${formatAmount(amount)} ${unit}`;
}

export function scaleNutrients(base: FoodBaseline, grams: number): Per100 {
  const factor = grams / 100;
  return {
    kcal: Math.round(base.per100.kcal * factor),
    protein: Number((base.per100.protein * factor).toFixed(1)),
    carbs: Number((base.per100.carbs * factor).toFixed(1)),
    fat: Number((base.per100.fat * factor).toFixed(1)),
    fibre: Number((base.per100.fibre * factor).toFixed(1)),
  };
}

export function deriveBaseline(portion: string, per100: Per100): FoodBaseline | null {
  const grams = parseGrams(portion);
  const parsed = parseAmountUnit(portion);
  if (!grams || !parsed || parsed.unit === 'g') return null;
  return { gramsPerUnit: grams / parsed.amount, unit: parsed.unit, per100 };
}


export function stripPortionGrams(portion: string): string {
  return portion
    .replace(/\(\s*~?\s*[\d.]+\s*g\s*\)/gi, '')
    .replace(/,?\s*~?\s*[\d.]+\s*g\b/gi, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/[,\s]+$/, '')
    .replace(/\s+,/g, ',')
    .trim();
}
