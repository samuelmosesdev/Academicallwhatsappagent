const BASE = process.env.GEMINI_BASE_URL || 'https://generativelanguage.googleapis.com/v1beta/models';

export function geminiConfigured() {
  return Boolean(process.env.GEMINI_API_KEY);
}

// Gemini wants alternating roles, so merge neighbours with the same role.
export function toContents(messages) {
  const out = [];
  for (const m of messages) {
    const role = m.dir === 'in' ? 'user' : 'model';
    const text = (m.text || '').trim();
    if (!text) continue;
    const last = out[out.length - 1];
    if (last && last.role === role) last.parts[0].text += `\n${text}`;
    else out.push({ role, parts: [{ text }] });
  }
  while (out.length && out[0].role !== 'user') out.shift();
  return out;
}

export async function askGemini({ system, contents, json = false, temperature = 0.6, maxTokens = 600, model }) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('GEMINI_API_KEY is not set');
  const m = model || process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const generationConfig = { temperature, maxOutputTokens: maxTokens };
  if (json) generationConfig.responseMimeType = 'application/json';
  // Flash models: skip "thinking" so replies come back fast.
  if (m.includes('2.5') && m.includes('flash')) generationConfig.thinkingConfig = { thinkingBudget: 0 };

  const res = await fetch(`${BASE}/${m}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents, generationConfig }),
    signal: AbortSignal.timeout(20000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error?.message || `Gemini error ${res.status}`);
  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
  return text.trim();
}

export function parseJson(text) {
  try {
    return JSON.parse(text.replace(/^```json\s*|^```\s*|```$/gm, '').trim());
  } catch {
    return null;
  }
}
