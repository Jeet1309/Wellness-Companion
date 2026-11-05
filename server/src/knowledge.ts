import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const knowledgeDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'knowledge');

const cache = new Map<string, string>();

function readKnowledge(name: string): string {
  const cached = cache.get(name);
  if (cached !== undefined) return cached;
  let text = '';
  try {
    text = readFileSync(join(knowledgeDir, name), 'utf8').trim();
  } catch {
    console.warn(`[knowledge] missing knowledge/${name}; continuing without it.`);
  }
  cache.set(name, text);
  return text;
}

export function knowledgeSection(files: string[]): string {
  const parts = files.map(readKnowledge).filter(Boolean);
  return parts.length ? parts.join('\n\n') : '';
}
