// Pure helpers for the YouTube push feed. No Deno or network access, so tests/content.test.mjs can run them in Node.
export type Video = { id: string; title: string; published: string };

const decode = (s: string) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&').trim();
const tag = (xml: string, name: string) => decode((xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`)) || [])[1] || '');

// Reads one notification: new or edited videos of our channel, and deleted ones.
export function parseFeed(xml: string, channelId: string): { videos: Video[]; removed: string[] } {
  const videos: Video[] = [];
  for (const [, entry] of xml.matchAll(/<entry(?:\s[^>]*)?>([\s\S]*?)<\/entry>/g)) {
    const id = tag(entry, 'yt:videoId'); const title = tag(entry, 'title'); const published = tag(entry, 'published');
    if (tag(entry, 'yt:channelId') !== channelId) continue;
    if (!/^[\w-]{11}$/.test(id) || !title || Number.isNaN(Date.parse(published))) continue;
    videos.push({ id, title: title.slice(0, 200), published: new Date(published).toISOString() });
  }
  const removed = [...xml.matchAll(/<at:deleted-entry[^>]*\sref="yt:video:([\w-]{11})"/g)].map((m) => m[1]);
  return { videos, removed };
}

export function mergeVideos(current: Video[], change: { videos: Video[]; removed: string[] }, max = 12): Video[] {
  const byId = new Map((current || []).map((v) => [v.id, v]));
  for (const v of change.videos) byId.set(v.id, v);
  for (const id of change.removed) byId.delete(id);
  return [...byId.values()].sort((a, b) => b.published.localeCompare(a.published)).slice(0, max);
}

// The hub signs each delivery with our secret: X-Hub-Signature: sha1=<hex>.
export async function validSignature(header: string | null, body: string, secret: string): Promise<boolean> {
  const sent = (header || '').match(/^sha1=([0-9a-f]{40})$/i)?.[1]?.toLowerCase();
  if (!sent || !secret) return false;
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(body)));
  const want = [...mac].map((b) => b.toString(16).padStart(2, '0')).join('');
  let diff = 0;
  for (let i = 0; i < want.length; i += 1) diff |= want.charCodeAt(i) ^ sent.charCodeAt(i);
  return diff === 0;
}
