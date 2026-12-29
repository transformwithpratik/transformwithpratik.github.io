// Checks the published facts, the protein thali maths and the YouTube feed helpers.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { FACTS, TOPICS, EVIDENCE, factIndexForDay } from '../js/content/facts.js';
import { fillThali } from '../js/lib/thali.js';
import { parseFeed, mergeVideos, validSignature } from '../supabase/functions/youtube-push/feed.ts';

test('every fact names its evidence, who was tested and a real-looking source', () => {
  const ids = new Set();
  for (const f of FACTS) {
    assert.ok(!ids.has(f.id), `duplicate id ${f.id}`); ids.add(f.id);
    assert.ok(TOPICS[f.topic] && EVIDENCE[f.evidence], f.id);
    for (const k of ['big', 'unit', 'claim', 'detail', 'who', 'action']) assert.ok(f[k]?.length > 2, `${f.id} is missing ${k}`);
    assert.match(f.source.doi, /^10\.\d{4,}\//); assert.match(f.source.pmid, /^\d+$/);
    if (f.evidence === 'link') assert.match(`${f.claim} ${f.detail} ${f.unit}`, /linked to|had a|may|goes with/, `${f.id} must not claim cause`);
    for (const [, pct] of f.viz?.rows || []) assert.ok(pct > 0 && pct <= 100, f.id);
  }
});

test('the daily fact changes at midnight in India and loops', () => {
  const before = factIndexForDay(new Date('2026-12-29T18:29:00Z')); // 11:59 pm IST
  const after = factIndexForDay(new Date('2026-12-29T18:31:00Z')); // 12:01 am IST
  assert.equal(after, (before + 1) % FACTS.length);
});

test('the thali lands close to 1.6 g per kg at every weight', () => {
  for (const whey of [false, true]) for (let kg = 45; kg <= 110; kg += 1) {
    const { target, total } = fillThali(kg, whey);
    assert.equal(target, Math.round(kg * 1.6));
    assert.ok(Math.abs(total - target) <= 8, `${kg} kg whey=${whey}: ${total} vs ${target}`);
  }
});

const CH = 'UCSYAA21xKuYOWtXsIkpOUsw';
const entry = (id, title, ch = CH) => `<entry><id>yt:video:${id}</id><yt:videoId>${id}</yt:videoId><yt:channelId>${ch}</yt:channelId><title>${title}</title><link rel="alternate" href="https://www.youtube.com/watch?v=${id}"/><author><name>Pratik jain</name></author><published>2027-01-02T03:04:05+00:00</published><updated>2027-01-02T03:05:00+00:00</updated></entry>`;
const feed = (x) => `<?xml version='1.0' encoding='UTF-8'?><feed xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns="http://www.w3.org/2005/Atom"><title>YouTube video feed</title>${x}</feed>`;

test('a push adds the new video first, updates titles and drops deleted ones', () => {
  const now = [{ id: 'AAAAAAAAAAA', title: 'Old title', published: '2026-12-01T00:00:00.000Z' }];
  const a = parseFeed(feed(entry('BBBBBBBBBBB', 'Dal &amp; protein: 5 &lt; 10?')), CH);
  assert.deepEqual(a.videos, [{ id: 'BBBBBBBBBBB', title: 'Dal & protein: 5 < 10?', published: '2027-01-02T03:04:05.000Z' }]);
  const list = mergeVideos(now, a);
  assert.deepEqual(list.map((v) => v.id), ['BBBBBBBBBBB', 'AAAAAAAAAAA']);
  assert.equal(mergeVideos(list, parseFeed(feed(entry('BBBBBBBBBBB', 'New title')), CH))[0].title, 'New title');
  const gone = parseFeed('<feed><at:deleted-entry xmlns:at="http://purl.org/atompub/tombstones/1.0" ref="yt:video:BBBBBBBBBBB" when="2027-01-03T00:00:00+00:00"/></feed>', CH);
  assert.deepEqual(mergeVideos(list, gone).map((v) => v.id), ['AAAAAAAAAAA']);
  assert.equal(parseFeed(feed(entry('CCCCCCCCCCC', 'x', 'UCsomeoneelse000000000000')), CH).videos.length, 0);
  assert.equal(parseFeed(feed(entry('bad id', 'x')), CH).videos.length, 0);
});

test('only deliveries signed with our secret are accepted', async () => {
  const body = feed(entry('BBBBBBBBBBB', 'Ünïcode शीर्षक')); const sig = `sha1=${createHmac('sha1', 's3cret').update(body).digest('hex')}`;
  assert.equal(await validSignature(sig, body, 's3cret'), true);
  assert.equal(await validSignature(sig, `${body} `, 's3cret'), false);
  assert.equal(await validSignature(null, body, 's3cret'), false);
  assert.equal(await validSignature(sig, body, ''), false);
});
