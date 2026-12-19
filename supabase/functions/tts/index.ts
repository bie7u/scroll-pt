// Edge Function "tts": nagrywa zdanie od nauczyciela lektorem ElevenLabs i zapisuje mp3 w kubełku "tts".
// Wywołuje ją panel nauczyciela (nauczyciel.html) po dodaniu zdania: POST { item_id }.
// Sekret do ustawienia w Supabase (Edge Functions → Secrets): ELEVENLABS_API_KEY.
// Opcjonalnie: VOICE_EN_GB, VOICE_EN_US (identyfikatory głosów), TTS_DAILY_LIMIT (domyślnie 300 nagrań/nauczyciel/dzień).
// SUPABASE_URL, SUPABASE_ANON_KEY i SUPABASE_SERVICE_ROLE_KEY Supabase podaje funkcji sam.
import { createClient } from 'npm:@supabase/supabase-js@2';

const VOICES: Record<string, string> = {
  'en-GB': Deno.env.get('VOICE_EN_GB') || 'JBFqnCBsd6RMkjVDRZzb',   // George (brytyjski)
  'en-US': Deno.env.get('VOICE_EN_US') || 'EXAVITQu4vr4xnSDxMaL',   // Sarah (amerykański)
};
const DAILY_LIMIT = Number(Deno.env.get('TTS_DAILY_LIMIT') || 300);
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  const url = Deno.env.get('SUPABASE_URL')!;
  const key = Deno.env.get('ELEVENLABS_API_KEY');
  if (!key) return json({ error: 'ELEVENLABS_API_KEY not set' }, 500);

  // Kto wywołuje: zalogowany użytkownik z tokenu
  const asUser = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: req.headers.get('Authorization') || '' } },
  });
  const { data: { user } } = await asUser.auth.getUser();
  if (!user) return json({ error: 'not logged in' }, 401);

  const { item_id } = await req.json().catch(() => ({}));
  if (!item_id) return json({ error: 'item_id required' }, 400);

  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: item } = await admin.from('group_items')
    .select('id, text, group_id, groups!inner(teacher_id, accent)').eq('id', item_id).maybeSingle();
  // deno-lint-ignore no-explicit-any
  const g = item && (item as any).groups;
  if (!item || !g || g.teacher_id !== user.id) return json({ error: 'not your item' }, 403);

  // Limit dzienny na nauczyciela, żeby nikt nie wyczerpał kredytów
  const since = new Date(); since.setUTCHours(0, 0, 0, 0);
  const { data: groups } = await admin.from('groups').select('id').eq('teacher_id', user.id);
  const { count } = await admin.from('group_items').select('id', { count: 'exact', head: true })
    .in('group_id', (groups || []).map(x => x.id)).not('audio_url', 'is', null).gte('created_at', since.toISOString());
  if ((count || 0) >= DAILY_LIMIT) return json({ error: 'daily limit reached' }, 429);

  const voice = VOICES[g.accent] || VOICES['en-GB'];
  const el = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice}?output_format=mp3_44100_64`, {
    method: 'POST',
    headers: { 'xi-api-key': key, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
    body: JSON.stringify({ text: item.text, model_id: 'eleven_multilingual_v2', language_code: 'en' }),
  });
  if (!el.ok) return json({ error: 'elevenlabs ' + el.status, detail: (await el.text()).slice(0, 300) }, 502);
  const mp3 = new Uint8Array(await el.arrayBuffer());

  const path = `${item.group_id}/${item.id}-${Date.now().toString(36)}.mp3`;
  const up = await admin.storage.from('tts').upload(path, mp3, { contentType: 'audio/mpeg', upsert: true });
  if (up.error) return json({ error: 'storage: ' + up.error.message }, 500);
  const audio_url = admin.storage.from('tts').getPublicUrl(path).data.publicUrl;
  await admin.from('group_items').update({ audio_url }).eq('id', item.id);
  return json({ audio_url });
});
