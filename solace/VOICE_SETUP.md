# Natural voice setup

This change adds optional OpenAI speech to the existing briefing and closing ritual.
Existing installations keep device speech until Marin or Cedar is selected.
No tables, migrations, calendar changes, or changes to Command Center are needed.

## Activate after merge

1. In the existing Supabase project's Edge Function secrets, set `OPENAI_API_KEY`
   to a dedicated OpenAI project key with billing enabled. Never put it in GitHub
   Pages, app settings, or the repository.
2. Generate a random private code (at least 32 characters) and set it as the
   server secret `SOLACE_VOICE_TOKEN`. Use this same code on Chayla's devices.
   This is a separate credential, never the OpenAI key. Rotate this secret to
   revoke existing voice access. It is stored in browser localStorage, so use
   it only on trusted devices; scripts on this GitHub Pages origin can access it.
3. Deploy `supabase/functions/solace-speech/index.ts` and its sibling `handler.mjs`
   as `solace-speech` to the existing project. Keep JWT verification ON, as set
   in `supabase/config.toml`. Deployment is separate from GitHub Pages publishing.
4. The default allowed origin is `https://bevetts.github.io`. For a different
   host/local testing, explicitly set `SOLACE_ORIGIN` to that exact origin.
5. In Solace Settings → Briefing, choose Marin or Cedar, enter the voice access
   code, press Preview, then Save changes. The style and code are per-device;
   neither is written to the existing shared settings table.

## Behavior and limits

- Sends the existing stage text to OpenAI's `gpt-4o-mini-tts` speech endpoint;
  no model rewrites of calendar or weather data. Settings disclose AI voice use.
- Server allows only Marin/Cedar and a fixed model and instruction. Requests are
  limited to 12 KB and text to 2,500 characters. No transcript or secret logging.
- The private code is the access control; the public anon JWT and CORS are not.
  No public unrestricted paid speech proxy is introduced. This personal-use
  endpoint has no distributed rate limiter: keep the code private, monitor API
  usage, and revoke it if exposed. Do not reuse this scheme for a public product.
- A failed request falls back to device speech for the rest of that briefing.
  Text remains visible when speech isn't supported. Preview explains failures.
- Closing/restarting aborts pending fetches and stops playback; object URLs are
  revoked. Requests and playback have timeouts. No audio is stored server-side.
- Start/Preview attempts to unlock audio on the user gesture. Automatic starts
  still depend on browser audio rules and the page staying awake.

## Validation

Run `node --test tests/solace-voice.test.mjs` and `node --check solace/app.js`.
Tests use fake audio/fetch: no API bill or production writes. They cover access
control, configuration, input limits, upstream failures, cancellation during
fetch/playback, autoplay rejection and normal audio completion.

Before enabling on the actual device, test both previews, a full morning,
voice-disabled mode, close during loading/playback, an incorrect code, and a
network failure. Real OpenAI audio and iOS/Safari behavior require a deployed
endpoint and device testing; the automated tests do not establish those.

References: https://developers.openai.com/api/docs/guides/text-to-speech
and https://supabase.com/docs/guides/functions/secrets
