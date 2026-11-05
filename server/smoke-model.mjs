import { readFileSync } from 'node:fs';
import { extname } from 'node:path';

const lane = process.argv[2] ?? 'text';
const imagePath = process.argv[3];
const apiKey = process.env.OPENCODE_API_KEY;
const apiUrl = process.env.OPENCODE_GO_CHAT_URL || 'https://opencode.ai/inference/go/openai/v1/chat/completions';
const model = lane === 'vision'
  ? process.env.OPENCODE_VISION_MODEL || 'muse-spark-1.3-contributor'
  : process.env.OPENCODE_TEXT_MODEL || 'beam-free';

if (!apiKey) throw new Error('Set OPENCODE_API_KEY in the process environment.');
if (!['text', 'vision'].includes(lane)) throw new Error('Usage: node smoke-model.mjs text | vision <image-path>');

const prompt = lane === 'vision'
  ? 'This is a synthetic illustration used only to verify image input. Briefly describe the visible bowl and say that exact nutrition cannot be inferred from an illustration.'
  : 'Reply with exactly: OpenCode Go text test passed.';
const userContent = lane === 'vision'
  ? (() => {
      if (!imagePath) throw new Error('Provide a local image path for a vision test.');
      const extension = extname(imagePath).toLowerCase();
      const mime = extension === '.png' ? 'image/png' : extension === '.webp' ? 'image/webp' : 'image/jpeg';
      const dataUrl = `data:${mime};base64,${readFileSync(imagePath).toString('base64')}`;
      return [
        { type: 'text', text: prompt },
        { type: 'image_url', image_url: { url: dataUrl } },
      ];
    })()
  : prompt;

const response = await fetch(apiUrl, {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
    'User-Agent': 'wellness-companion/0.1.0',
    'x-opencode-session': `wellness-smoke-${lane}`,
  },
  body: JSON.stringify({ model, messages: [{ role: 'user', content: userContent }], max_tokens: lane === 'vision' ? 1024 : 128, temperature: 0 }),
  signal: AbortSignal.timeout(60000),
});
const result = await response.json();
const content = result.choices?.[0]?.message?.content;
console.log(JSON.stringify({
  status: response.status,
  model: result.model ?? model,
  finishReason: result.choices?.[0]?.finish_reason ?? null,
  hasText: typeof content === 'string' && content.length > 0,
  messageFields: Object.keys(result.choices?.[0]?.message ?? {}),
  billingSource: result.usage?.opencode?.billing_source ?? null,
  cost: result.usage?.cost ?? null,
  allowance: result.usage?.opencode?.allowance ?? null,
  error: result.error?.message ?? null,
}, null, 2));

if (!response.ok || typeof content !== 'string' || content.length === 0) process.exitCode = 1;
