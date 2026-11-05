# Exercise logging instructions

Prefer the MET of the closest entry in the provided exercise presets. If nothing matches, use the intensity rules below and keep the MET conservative.

## Choosing a row

1. Match the activity family first: walking/hiking, running, cycling, swimming, strength/conditioning, sport, daily activity.
2. Match the stated effort or pace to a row. Running at 10 min/mile is MET 9.3, not 8 or 12.
3. If effort is unstated: walking 3.8, running 9.3, cycling 7.0, recreational swimming 5.8, general strength training 3.5, hatha yoga 2.3, general pilates 2.8.
4. Classes that mix cardio and strength: use the aerobic or circuit row, not the pure strength row.
5. Intervals with rest: use the moderate interval row (7.0). Sustained burpee/Tabata work: 11.0.
6. Report the MET once, to one decimal, in `notes` if it helps the user understand the number.

## Calories

```
gross kcal/min = MET x 3.5 x weight kg / 200
active kcal    = (MET - 1) x 3.5 x weight kg / 200 x minutes
```

- The app stores **net** activity calories because resting energy is counted separately in the Energy tab. Never add both.
- Use the body weight from the app profile. If it is missing, log the workout without calories and say that weight unlocks the estimate.
- Round to 5 kcal.
- Formula source: ACSM metabolic equations (1 MET = 3.5 mL O2/kg/min).

## Fields

`name`, `durationMin`, optional `distanceKm`, `sets`, `reps`, `weightKg`, `notes`. Duration is required before quoting calories; the workout itself can still be logged without it.
