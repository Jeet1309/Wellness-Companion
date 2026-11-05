import { parseAmountUnit, parseGrams } from './portion';
import type { CatalogFood } from './foodCatalog';
import type { CatalogExercise } from './exerciseCatalog';

const ALIAS_GROUPS: string[][] = [
    ['roti', 'rotis', 'chapati', 'chapathi', 'phulka', 'paratha', 'naan', 'kulcha'],
    ['rice', 'chawal', 'chaval', 'bhaat'],
    ['dal', 'daal', 'lentil', 'lentils'],
    ['paneer', 'cottage cheese'],
    ['curd', 'dahi', 'yogurt', 'yoghurt'],
    ['milk', 'doodh'],
    ['tea', 'chai'],
    ['egg', 'eggs', 'anda', 'ande'],
    ['chicken', 'murga', 'murgi'],
    ['mutton', 'gosht', 'lamb'],
    ['fish', 'machli', 'machhli'],
    ['potato', 'aloo', 'alu'],
    ['onion', 'pyaz', 'pyaj'],
    ['tomato', 'tamatar'],
    ['banana', 'kela'],
    ['apple', 'seb'],
    ['wheat', 'atta'],
    ['chickpea', 'chana', 'chole'],
    ['kidney bean', 'rajma'],
    ['soy', 'soya', 'soybean'],
    ['semolina', 'sooji', 'rava'],
    ['poha', 'flattened rice'],
    ['biryani', 'biriyani'],
    ['samosa', 'samosas'],
    ['idli', 'idlis'],
    ['dosa', 'dosas'],
    ['vada', 'vadas'],
    ['walk', 'walks', 'walking', 'stroll', 'strolling'],
    ['run', 'runs', 'running', 'jog', 'jogging'],
    ['cycle', 'cycling', 'bike', 'biking', 'bicycle'],
    ['swim', 'swimming', 'laps'],
    ['weights', 'weight', 'strength', 'lifting', 'gym', 'resistance'],
    ['yoga', 'asana'],
    ['badminton'],
    ['cricket'],
    ['football', 'soccer'],
    ['dance', 'dancing'],
    ['hike', 'hiking', 'trek', 'trekking'],
    ['stairs', 'stair', 'staircase'],
    ['elliptical'],
    ['treadmill'],
    ['stretch', 'stretching', 'mobility'],
    ['bodyweight', 'calisthenics', 'circuit'],
    ['chores', 'cleaning', 'housework', 'household'],
];

const ALIAS_INDEX = new Map<string, number>();
ALIAS_GROUPS.forEach((group, index) => group.forEach((word) => ALIAS_INDEX.set(word, index)));

const STOPWORDS = new Set(['and', 'with', 'for', 'the', 'some', 'any', 'plus', 'bowl', 'cup', 'glass', 'plate', 'piece', 'pieces', 'serving', 'small', 'large', 'medium', 'half', 'full', 'one', 'two', 'three', 'four', 'five', 'had', 'ate', 'eat', 'eating', 'drank', 'drink', 'drinking', 'of', 'to', 'at', 'in', 'on', 'my', 'me', 'was', 'were', 'is', 'are', 'it', 'that', 'this', 'today', 'yesterday', 'tomorrow', 'some', 'about', 'around']);

function tokens(value: string): string[] {
    return value
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((word) => word.length >= 3 && !STOPWORDS.has(word))
        .map((word) => (word.length > 4 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word));
}

function canonical(word: string): string {
    const index = ALIAS_INDEX.get(word);
    return index === undefined ? word : `g${index}`;
}

function withinOneEdit(a: string, b: string): boolean {
    if (a === b) return true;
    if (Math.abs(a.length - b.length) > 1) return false;
    let i = 0;
    let j = 0;
    let edits = 0;
    while (i < a.length && j < b.length) {
        if (a[i] === b[j]) {
            i += 1;
            j += 1;
            continue;
        }
        edits += 1;
        if (edits > 1) return false;
        if (a.length > b.length) i += 1;
        else if (b.length > a.length) j += 1;
        else {
            i += 1;
            j += 1;
        }
    }
    return edits + (a.length - i) + (b.length - j) <= 1;
}

function scoreName(name: string, text: string, messageWords: Set<string>, messageGroups: Set<string>, keywords = ''): number {
    const normalized = name.toLowerCase();
    let score = text.includes(normalized) ? 8 : 0;
    for (const keyword of keywords.split(/[,;]+/).map((value) => value.trim()).filter(Boolean)) {
        if (text.includes(keyword.toLowerCase())) score += 8;
        for (const token of tokens(keyword)) {
            if (messageWords.has(token)) score += 2;
        }
    }
    for (const token of tokens(name)) {
        if (messageWords.has(token)) {
            score += 2;
            continue;
        }
        const group = canonical(token);
        if (group.startsWith('g') && messageGroups.has(group)) {
            score += 3;
            continue;
        }
        if (token.length >= 5) {
            for (const word of messageWords) {
                if (word.length >= 5 && (word.startsWith(token.slice(0, 4)) || withinOneEdit(word, token))) {
                    score += 1;
                    break;
                }
            }
        }
    }
    return score;
}

function contextOf(message: string): { text: string; words: Set<string>; groups: Set<string> } {
    const text = message.toLowerCase();
    const words = new Set(tokens(message));
    const groups = new Set<string>();
    for (const word of words) {
        const group = canonical(word);
        if (group.startsWith('g')) groups.add(group);
    }
    return { text, words, groups };
}

export function matchFoodPresets(message: string, presets: CatalogFood[], limit = 8): CatalogFood[] {
    const context = contextOf(message);
    return presets
        .map((preset) => ({ preset, score: scoreName(preset.name, context.text, context.words, context.groups, preset.keywords ?? '') }))
        .filter((entry) => entry.score >= 2)
        .sort((a, b) => b.score - a.score)
        .slice(0, limit)
        .map((entry) => entry.preset);
}

export function matchExercisePresets(message: string, presets: CatalogExercise[], limit = 8): CatalogExercise[] {
    const context = contextOf(message);
    return presets
        .map((preset) => ({ preset, score: scoreName(preset.name, context.text, context.words, context.groups, preset.keywords ?? '') }))
        .filter((entry) => entry.score >= 2)
        .sort((a, b) => b.score - a.score)
        .slice(0, limit)
        .map((entry) => entry.preset);
}

export function compactFood(preset: CatalogFood) {
    return {
        name: preset.name,
        kcal100: preset.kcal100,
        protein100: preset.protein100,
        carbs100: preset.carbs100,
        fat100: preset.fat100,
        fibre100: preset.fibre100,
        portion: preset.portion,
        grams: preset.grams,
        keywords: preset.keywords ?? '',
    };
}


export const MATCH_CONFIDENCE = 0.8;

export type PresetMatch<T> = { preset: T; confidence: number };

function normalize(value: string): string {
    return value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function tokenMatch(a: string, b: string): boolean {
    if (a === b) return true;
    const ca = canonical(a);
    const cb = canonical(b);
    if (ca === cb) return true;
    if (a.length >= 5 && b.length >= 5) {
        if (a.startsWith(b.slice(0, 4)) || b.startsWith(a.slice(0, 4))) return true;
        if (withinOneEdit(a, b)) return true;
    }
    return false;
}

const PHRASE_ALIASES: Array<[string, string]> = [
    ['double roti', 'bread'],
    ['pav', 'bread'],
    ['chawal', 'rice'],
    ['doodh', 'milk'],
    ['dal makhani', 'dal'],
    ['dal fry', 'dal'],
    ['dal tadka', 'dal'],
    ['butter naan', 'roti'],
    ['garlic naan', 'roti'],
    ['naan', 'roti'],
    ['sambar dal', 'sambar'],
    ['toasted bread', 'bread'],
    ['bread slice', 'bread'],
    ['mixed green salad', 'mixed salad'],
];

const QUALIFIERS = new Set([
    'cooked', 'plain', 'fried', 'boiled', 'grilled', 'roasted', 'steamed', 'toasted',
    'general', 'raw', 'fresh', 'homemade', 'commercial', 'medium', 'large', 'small',
    'slice', 'slices', 'piece', 'pieces', 'cube', 'cubes', 'cup', 'bowl', 'katori',
    'tsp', 'tbsp', 'g', 'gram', 'grams', 'ml', 'tikka', 'tandoori', 'bhurji',
    'kebab', 'green', 'plated', 'garnish', 'assorted',
]);

function contentTokens(value: string): string[] {
    return [...new Set(tokens(value).filter((token) => !QUALIFIERS.has(token)))];
}

function confidenceFor(name: string, itemName: string, keywords = ''): number {
    const left = normalize(name);
    const right = normalize(itemName);
    if (!left || !right) return 0;
    if (left === right) return 1;

    for (const keyword of keywords.split(/[,;]+/).map((value) => value.trim()).filter(Boolean)) {
        const match = normalize(keyword);
        if (match && (right === match || right.includes(match))) return 0.95;
    }

    for (const [phrase, target] of PHRASE_ALIASES) {
        if (right.includes(phrase) && left.includes(target)) return 0.95;
    }

    const leftTokens = contentTokens(name);
    const rightTokens = contentTokens(itemName);
    if (!leftTokens.length || !rightTokens.length) return 0;

    let shared = 0;
    const used = new Set<number>();
    for (const token of leftTokens) {
        const index = rightTokens.findIndex((word, position) => !used.has(position) && tokenMatch(token, word));
        if (index >= 0) {
            shared += 1;
            used.add(index);
        }
    }

    const ratio = shared / leftTokens.length;
    if (ratio < 0.6) return 0;

    const extras = rightTokens.length - used.size;
    const base = ratio >= 1 ? 0.85 + (extras === 0 ? 0.05 : 0) : 0.5 + 0.35 * ratio;
    return Math.max(0, Math.min(1, base - 0.08 * extras));
}

export function findFoodMatch(itemName: string, presets: CatalogFood[]): PresetMatch<CatalogFood> | null {
    let best: PresetMatch<CatalogFood> | null = null;
    for (const preset of presets) {
        const confidence = confidenceFor(preset.name, itemName, preset.keywords);
        if (confidence > (best?.confidence ?? 0)) best = { preset, confidence };
    }
    return best && best.confidence >= 0.5 ? best : null;
}

export function findExerciseMatch(itemName: string, presets: CatalogExercise[]): PresetMatch<CatalogExercise> | null {
    let best: PresetMatch<CatalogExercise> | null = null;
    for (const preset of presets) {
        const confidence = confidenceFor(preset.name, itemName, preset.keywords);
        if (confidence > (best?.confidence ?? 0)) best = { preset, confidence };
    }
    return best && best.confidence >= 0.5 ? best : null;
}

export function nutritionForPortion(preset: CatalogFood, portionText: string): { grams: number; kcal: number; protein: number; carbs: number; fat: number; fibre: number } | null {
    const explicitGrams = parseGrams(portionText);
    let grams: number | null = explicitGrams;
    if (!grams) {
        const item = parseAmountUnit(portionText);
        const base = parseAmountUnit(preset.portion);
        if (item && base && item.unit === base.unit) {
            const gramsPerUnit = preset.grams / base.amount;
            grams = item.amount * gramsPerUnit;
        }
    }
    if (!grams || grams <= 0) return null;
    const factor = grams / 100;
    return {
        grams,
        kcal: Math.round(preset.kcal100 * factor),
        protein: Number((preset.protein100 * factor).toFixed(1)),
        carbs: Number((preset.carbs100 * factor).toFixed(1)),
        fat: Number((preset.fat100 * factor).toFixed(1)),
        fibre: Number((preset.fibre100 * factor).toFixed(1)),
    };
}
