import { FOOD_CATALOG } from '../../mobile/src/foodCatalog';
import { findFoodMatch, MATCH_CONFIDENCE, matchFoodPresets, matchExercisePresets } from '../../mobile/src/presetSearch';

const cases: Array<{ item: string; preset: string; used: boolean }> = [
  { item: 'Dal makhani', preset: 'Dal (cooked)', used: true },
  { item: 'Butter naan', preset: 'Chapati / Roti', used: true },
  { item: 'Steamed idli', preset: 'Idli', used: true },
  { item: 'Toasted bread slices', preset: 'Bread (white)', used: true },
  { item: 'Sun-dried tomatoes', preset: 'Tomato', used: false },
  { item: 'Olive tomato topping', preset: 'Tomato', used: false },
];

let failed = 0;
for (const entry of cases) {
  const match = findFoodMatch(entry.item, FOOD_CATALOG);
  const used = Boolean(match && match.confidence >= MATCH_CONFIDENCE);
  const ok = match?.preset.name === entry.preset && used === entry.used;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${entry.item} -> ${match?.preset.name ?? 'none'} @ ${match?.confidence?.toFixed(2) ?? '0.00'}`);
  if (!ok) failed += 1;
}

const keywordPreset = { name: 'Dal (cooked)', kcal100: 116, protein100: 6, carbs100: 15, fat100: 4, fibre100: 3, grams: 150, portion: '1 katori', keywords: 'dal makhani, makhani' };
if (!matchFoodPresets('I had dal makhani', [keywordPreset]).length) {
  console.log('FAIL keyword retrieval');
  failed += 1;
}

const exercise = { name: 'Squash', met: 7.3, keywords: 'racquetball' };
if (!matchExercisePresets('played racquetball', [exercise]).length) {
  console.log('FAIL keyword exercise retrieval');
  failed += 1;
}

if (failed) process.exit(1);
console.log('All preset regression cases passed.');
