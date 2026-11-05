from pathlib import Path
import json

root = Path(r"C:\Users\jeetg\wellness-companion")
pairs = [
    ("CHAT_INSTRUCTIONS", root / "server/knowledge/instructions-chat.md"),
    ("EXERCISE_INSTRUCTIONS", root / "server/knowledge/instructions-exercise.md"),
    ("MEAL_INSTRUCTIONS", root / "server/knowledge/instructions-meal.md"),
]
parts = ["// Generated from server/knowledge. Keep the two copies in sync.\n"]
texts = []
for name, path in pairs:
    text = path.read_text(encoding="utf-8").replace("�?\"", "—").strip()
    texts.append(text)
    parts.append(f"export const {name} = {json.dumps(text, ensure_ascii=False)};\n\n")
parts.append('''function promptHash(value: string): string {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export const PROMPT_VERSION = promptHash(`${CHAT_INSTRUCTIONS}\\n${EXERCISE_INSTRUCTIONS}\\n${MEAL_INSTRUCTIONS}`);
''')
(root / "mobile/src/knowledge.ts").write_text("".join(parts), encoding="utf-8")
print("knowledge synced", (root / "mobile/src/knowledge.ts").stat().st_size)
