// Keeps the "latest videos" list on the site up to date.
// YouTube's push service (https://developers.google.com/youtube/v3/guides/push_notifications)
// calls this function whenever a video is uploaded, renamed or deleted. No API key, no polling.
//   GET                      the hub confirms our subscription and we echo its challenge
//   POST signed by the hub   an upload notification
//   POST with x-task-key     our own cron job, asking to renew the subscription
// Deployed without JWT checks because the hub cannot send one: every POST is authenticated here instead.
import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { mergeVideos, parseFeed, validSignature } from './feed.ts';

const HUB = 'https://pubsubhubbub.appspot.com/subscribe';
const topicFor = (id: string) => `https://www.youtube.com/feeds/videos.xml?channel_id=${id}`;
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const text = (body: string, status = 200) => new Response(body, { status, headers: { 'Content-Type': 'text/plain' } });

async function config(): Promise<{ channel_id: string; secret: string } | null> {
  const { data, error } = await db.rpc('youtube_push_config');
  if (error) console.error('config', error.message);
  return data?.channel_id && data?.secret ? data : null;
}

Deno.serve(async (req) => {
  const cfg = await config();
  if (!cfg) return text('Not configured', 503);
  const url = new URL(req.url);

  if (req.method === 'GET') {
    const ours = url.searchParams.get('hub.topic') === topicFor(cfg.channel_id);
    const challenge = url.searchParams.get('hub.challenge');
    return ours && challenge && url.searchParams.get('hub.mode') === 'subscribe' ? text(challenge) : text('Not found', 404);
  }
  if (req.method !== 'POST') return text('Method not allowed', 405);

  if (req.headers.get('x-task-key') === cfg.secret) {
    const res = await fetch(HUB, {
      method: 'POST',
      body: new URLSearchParams({
        'hub.mode': 'subscribe', 'hub.topic': topicFor(cfg.channel_id), 'hub.verify': 'async', 'hub.lease_seconds': '864000',
        'hub.callback': `${Deno.env.get('SUPABASE_URL')}/functions/v1/youtube-push`, 'hub.secret': cfg.secret,
      }),
    });
    return text(res.ok ? 'Subscription requested' : `Hub answered ${res.status}: ${(await res.text()).slice(0, 200)}`, res.ok ? 200 : 502);
  }

  const body = await req.text();
  // The hub expects a 2xx even when we ignore a delivery.
  if (body.length > 100_000 || !(await validSignature(req.headers.get('x-hub-signature'), body, cfg.secret))) return text('Ignored', 202);
  const change = parseFeed(body, cfg.channel_id);
  if (!change.videos.length && !change.removed.length) return text('Nothing new', 202);
  const { data: row } = await db.from('site_settings').select('value').eq('key', 'youtube_videos').maybeSingle();
  const items = mergeVideos(row?.value?.items || [], change);
  const { error } = await db.from('site_settings').upsert({ key: 'youtube_videos', value: { ...(row?.value || {}), items }, updated_at: new Date().toISOString() });
  if (error) { console.error('save', error.message); return text('Could not save', 500); }
  return text('Saved');
});
