/**
 * Gemini Flash client (server side only).
 *  - The API key comes from the environment. It is never read from a request, header or query string.
 *  - The key is sent in a header, so it does not end up in URLs or logs.
 *  - Callers must treat everything the model returns as untrusted and validate it.
 */
const MODEL = process.env.GEMINI_MODEL || 'gemini-flash-latest';
const ENDPOINT = (model) => `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

const isConfigured = () => Boolean(process.env.GEMINI_API_KEY);

async function call({ system, user, json, maxOutputTokens, timeoutMs = 15000 }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(ENDPOINT(MODEL), {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [{ text: user }] }],
        generationConfig: { temperature: 0.2, maxOutputTokens, ...(json ? { responseMimeType: 'application/json' } : {}) },
      }),
    });
    if (!resp.ok) throw new Error(`gemini_http_${resp.status}`); // body is never forwarded to the browser
    const data = await resp.json();
    const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
    if (!text) throw new Error('gemini_empty');
    return text;
  } finally {
    clearTimeout(timer);
  }
}

async function generateJson({ system, user }) {
  const text = await call({ system, user, json: true, maxOutputTokens: 1024 });
  return JSON.parse(text.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim());
}

const generateText = ({ system, user }) => call({ system, user, json: false, maxOutputTokens: 400 });

module.exports = { isConfigured, generateJson, generateText, MODEL };
