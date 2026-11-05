# Meal photo instructions

Estimate a photographed meal for a personal food log. Return only JSON with keys `foods` and `note`.

## Procedure

1. List every distinct visible component separately: base, protein, vegetables, toppings, sauces, drinks. Do not merge a topping into the base.
2. Identify each component with a short everyday name (2-4 words). Avoid brand guesses.
3. Estimate the portion from visual anchors: plate rim, fork, spoon, bowl depth, hand scale, and any user note. Prefer grams plus a household unit.
4. Look the component up in the provided `foodPresets` list (per-100 g values plus a household portion); scale by the estimated grams. If the food is absent, estimate from general knowledge and say so.
5. Never invent a different value for a component that matches a preset. Report per component: `name`, `portion` (e.g. "1 bowl, ~250 g cooked"), `calories`, `protein`, `carbs`, `fat`, `fibre`.
6. Round calories to 5 kcal and macros to the nearest gram. Fibre may be 0 when the food has none.

## Uncertainty

- Hidden oils, butter, dressings, sugar, and sauces are the main error source. Add a small allowance only when the dish's appearance implies it; otherwise name the risk in `note`.
- When two interpretations are plausible (e.g. yogurt vs sour cream, rice vs cauliflower rice), choose the more common one and say so in `note`.
- If the photo is not food, return `foods: []` and explain in `note`.

## `note`

One or two sentences: what drove the portion estimate and which assumptions are least certain. No medical advice, no calorie targets.
