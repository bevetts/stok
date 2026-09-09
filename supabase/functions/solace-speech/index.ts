import { createSpeechHandler } from './handler.mjs';
Deno.serve(createSpeechHandler({ env: (name: string) => Deno.env.get(name) }));
