// Pure handler so auth, validation and upstream failures can be tested without Deno.
export function createSpeechHandler({ env, fetchAudio = fetch }) {
  return async (req) => {
    const origin = env('SOLACE_ORIGIN') || 'https://bevetts.github.io';
    const headers = { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-solace-voice-token', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Cache-Control': 'no-store', 'Vary': 'Origin' };
    const error = (status, message) => Response.json({ error: message }, { status, headers });
    if (req.headers.get('origin') && req.headers.get('origin') !== origin) return error(403, 'Origin not allowed');
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (req.method !== 'POST') return error(405, 'POST required');
    const secret = env('SOLACE_VOICE_TOKEN');
    if (!secret || secret.length < 32 || !env('OPENAI_API_KEY')) return error(503, 'Natural voice is not configured');
    // CORS and the public anon JWT are not authentication. Require a private device code.
    const supplied = req.headers.get('x-solace-voice-token') || '';
    const hash = async (value) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)));
    const [a, b] = await Promise.all([hash(secret), hash(supplied)]);
    if (a.reduce((diff, value, i) => diff | (value ^ b[i]), 0)) return error(401, 'Voice access code is incorrect');
    try {
      // Bound the actual body, including chunked requests, before parsing it.
      const reader = req.body?.getReader();
      if (!reader) return error(400, 'Body required');
      const chunks = []; let size = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 12000) { await reader.cancel(); return error(413, 'Request too large'); }
        chunks.push(value);
      }
      const body = JSON.parse(await new Blob(chunks).text());
      if (typeof body.text !== 'string' || !body.text.trim() || body.text.length > 2500 || !['marin', 'cedar'].includes(body.voice)) return error(400, 'Invalid text or voice');
      const response = await fetchAudio('https://api.openai.com/v1/audio/speech', {
        method: 'POST', signal: AbortSignal.timeout(20000),
        headers: { Authorization: `Bearer ${env('OPENAI_API_KEY')}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: 'gpt-4o-mini-tts', voice: body.voice, input: body.text, response_format: 'mp3', instructions: 'Speak warmly and naturally, like a calm morning companion. Relaxed conversational pace. No announcer voice or exaggerated enthusiasm.' }),
      });
      if (!response.ok) { await response.body?.cancel(); return error(502, 'Natural voice is temporarily unavailable'); }
      const audio = await response.arrayBuffer();
      return new Response(audio, { headers: { ...headers, 'Content-Type': 'audio/mpeg' } });
    } catch (err) {
      return error(err instanceof SyntaxError ? 400 : 502, 'Unable to generate speech');
    }
  };
}
