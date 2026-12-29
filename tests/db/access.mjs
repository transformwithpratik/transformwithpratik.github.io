// Runs every migration on a throwaway in-memory Postgres and checks who can read, upload and publish.
//   npm i --no-save @electric-sql/pglite && node tests/db/access.mjs
import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'supabase');
const db = new PGlite();
await db.exec(`
create role anon; create role authenticated; create role service_role;
create schema auth; create schema storage; create schema net; create schema cron; create schema extensions; create function extensions.gen_random_bytes(n int) returns bytea language sql as $$ select decode(repeat('ab', n), 'hex') $$;
create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}', created_at timestamptz default now());
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
create function auth.role() returns text language sql stable as $$ select current_user::text $$;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, owner uuid, unique (bucket_id, name));
alter table storage.objects enable row level security;
create function storage.foldername(n text) returns text[] language sql immutable as $$ select (string_to_array(n, '/'))[1:array_length(string_to_array(n, '/'), 1) - 1] $$;
create function net.http_post(url text, body jsonb default '{}', params jsonb default '{}', headers jsonb default '{}', timeout_milliseconds int default 1000) returns bigint language sql as $$ select 1::bigint $$;
create table cron.job (jobid bigserial, jobname text);
create function cron.schedule(a text, b text, c text) returns bigint language sql as $$ insert into cron.job(jobname) values (a) returning jobid $$;
create function cron.alter_job(job_id bigint, schedule text default null, command text default null, database text default null, username text default null, active boolean default null) returns void language sql as $$ select $$;
grant usage on schema auth, storage, public to anon, authenticated, service_role;
grant all on storage.objects, storage.buckets to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
`);
const strip = (s) => s.replace(/create extension[^;]*;/gi, '');
const run = async (label, sql) => { try { await db.exec(strip(sql)); } catch (e) { console.log('FAILED', label, e.message); throw e; } };
await run('schema', readFileSync(`${root}/schema.sql`, 'utf8'));
for (const f of readdirSync(`${root}/migrations`).sort()) { await run(f, readFileSync(`${root}/migrations/${f}`, 'utf8')); console.log('applied', f); }

let pass = 0; let bad = 0;
const ok = (c, m) => { if (c) pass++; else { bad++; console.log('  NOT OK:', m); } };
const as = async (role, uid, fn) => { await db.exec(`set test.uid = '${uid || ''}'; set role ${role};`); try { return await fn(); } finally { await db.exec('reset role; reset test.uid;'); } };
const tryq = async (sql, params) => { try { return { rows: (await db.query(sql, params)).rows }; } catch (e) { return { err: e.message }; } };
const rpc = (fn, p) => tryq(`select public.${fn}($1::jsonb) as r`, [JSON.stringify(p)]).then((x) => x.rows?.[0]?.r ?? x);

const admin = '11111111-1111-1111-1111-111111111111'; const client = '22222222-2222-2222-2222-222222222222';
await db.exec(`insert into auth.users (id, email) values ('${admin}', 'a@x.co'), ('${client}', 'c@x.co');`);
await db.exec(`insert into public.profiles (id, email, role, status) values ('${admin}','a@x.co','admin','active'), ('${client}','c@x.co','client','active') on conflict (id) do update set role = excluded.role, status = excluded.status;`);

const base = { rating: '5', feedback: 'Lost weight and slept better.', name: 'Neha Kapoor', consent_public: 'true' };
const story = { ...base, has_story: 'true', goal_category: 'fat_loss', duration_weeks: '16', start_weight_kg: '82', end_weight_kg: '74.5', what_changed: 'Walks after lunch.', has_before: 'true', has_after: 'false', consent_photos: 'true', consent_version: 'v1' };

// Visitor
let r = await as('anon', '', () => rpc('submit_story', {}));
ok(r.ok === false && r.errors.rating && r.errors.feedback && r.errors.name, `empty form rejected: ${JSON.stringify(r)}`);
r = await as('anon', '', () => rpc('submit_story', { ...story, consent_photos: 'false' }));
ok(r.ok === false && r.errors.consent_photos, 'photos need permission when public');
r = await as('anon', '', () => rpc('submit_story', { ...base, rating: '4.5' })); ok(r.ok === false && r.errors.rating, 'fractional rating rejected');
r = await as('anon', '', () => rpc('submit_story', { ...base, website: 'spam' })); ok(r.ok === true && !r.upload_key, 'honeypot');
ok((await db.query('select count(*)::int n from public.feedback')).rows[0].n === 0, 'nothing stored yet');
const sub = await as('anon', '', () => rpc('submit_story', story)); ok(sub.ok && sub.upload_key, `story saved: ${JSON.stringify(sub)}`);
const rev = await as('anon', '', () => rpc('submit_story', { ...base, name: 'Arjun', feedback: 'Private note for Pratik.', consent_public: 'false' })); ok(rev.ok && !rev.upload_key, 'plain review saved');

const up = (name, bucket = 'story-uploads') => tryq(`insert into storage.objects (bucket_id, name) values ($1, $2)`, [bucket, name]);
await as('anon', '', async () => {
  ok(!(await up(`${sub.upload_key}/before.jpg`)).err, 'promised photo uploads');
  ok((await up(`${sub.upload_key}/before.jpg`)).err, 'cannot overwrite');
  ok((await up(`${sub.upload_key}/after.jpg`)).err, 'photo not promised is refused');
  ok((await up(`${sub.upload_key}/evil.html`)).err, 'other file names refused');
  ok((await up(`00000000-0000-0000-0000-000000000000/before.jpg`)).err, 'unknown key refused');
  ok((await up('x/before.jpg', 'transformations')).err, 'cannot write to the public bucket');
  ok((await tryq(`select * from storage.objects where bucket_id='story-uploads'`)).rows?.length === 0, 'visitor cannot list private photos');
  ok((await tryq('select * from public.story_submissions')).err, 'visitor cannot read submissions');
  ok(!(await tryq('select * from public.feedback')).rows?.length, 'visitor cannot read reviews table');
  const fid = (await tryq(`select public.publish_story('${admin}'::uuid)`)); ok(/denied|allowed/i.test(fid.err || ''), `visitor cannot publish: ${fid.err}`);
  ok((await tryq('select * from public.get_public_reviews(10)')).rows.length === 0, 'nothing public before approval');
});
const F = (await db.query(`select id, name, status, consent_public, source from public.feedback order by created_at`)).rows;
const neha = F.find((x) => x.name === 'Neha Kapoor'); const arjun = F.find((x) => x.name === 'Arjun');
ok(neha.status === 'pending' && neha.source === 'website', 'pending');

// A signed-in client is not staff
await as('authenticated', client, async () => {
  ok(/Not allowed/.test((await tryq(`select public.publish_story('${neha.id}'::uuid)`)).err || ''), 'client cannot publish');
  ok(!(await tryq('select * from public.story_submissions')).rows?.length, 'client cannot read submissions');
  ok(!(await tryq(`select * from storage.objects where bucket_id='story-uploads'`)).rows?.length, 'client cannot see private photos');
});
// Direct table insert (the old live form) cannot self-approve or fake staff fields
await as('anon', '', () => tryq(`insert into public.feedback (name, rating, feedback, can_share, status, featured, display_name, source, consent_note) values ('Bot', 5, 'I approve myself today', 'Yes', 'approved', true, 'Fake', 'google', 'x')`));
const bot = (await db.query(`select * from public.feedback where name='Bot'`)).rows[0];
ok(bot && bot.status === 'pending' && !bot.featured && bot.source === 'website' && !bot.display_name && !bot.consent_note, `direct insert is neutralised: ${JSON.stringify(bot)}`);

// Staff
await as('authenticated', admin, async () => {
  ok((await tryq(`select * from storage.objects where bucket_id='story-uploads'`)).rows.length === 1, 'staff sees private photo');
  ok(/did not agree/.test((await tryq(`select public.publish_story('${arjun.id}'::uuid)`)).err || ''), 'private feedback cannot be published');
  const p = await tryq(`select public.publish_story($1::uuid, $2::jsonb) as r`, [neha.id, JSON.stringify({ with_transformation: 'true', headline: '7.5 kg down in 16 weeks', before_image_url: 'neha/before.jpg' })]);
  ok(p.rows?.[0].r.ok && /^neha-k-/.test(p.rows[0].r.slug), `published: ${JSON.stringify(p)}`);
  ok(/already published/.test((await tryq(`select public.publish_story($1::uuid, '{"with_transformation":"true"}')`, [neha.id])).err || ''), 'cannot publish twice');
  const m = await tryq(`insert into public.feedback (name, display_name, rating, feedback, consent_public, status, source, consent_note) values ('Ravi', 'Ravi S.', null, 'Great coaching on WhatsApp', true, 'approved', 'whatsapp', 'WhatsApp, 20 Dec') returning status, source`);
  ok(m.rows?.[0].status === 'approved' && m.rows[0].source === 'whatsapp', `coach adds a review by hand: ${JSON.stringify(m)}`);
});
await as('anon', '', async () => {
  const pub = (await tryq('select * from public.get_public_reviews(10)')).rows;
  ok(pub.length === 2 && pub.some((x) => x.display_name === 'Neha K.'), `public reviews: ${JSON.stringify(pub.map((x) => x.display_name))}`);
  ok(!JSON.stringify(pub).includes('Kapoor'), 'full name never public');
  const t = await tryq(`select slug, client_display_name, headline, testimonial from public.transformations where status='published'`);
  ok(t.rows?.length === 1 && t.rows[0].testimonial === story.feedback, `public transformation: ${JSON.stringify(t)}`);
  ok(/permission denied/.test((await tryq('select consent_note from public.transformations')).err || ''), 'internal consent note hidden from visitors');
  ok((await up(`${sub.upload_key}/after.jpg`)).err, 'uploads closed after publishing');
});
const old = await as('anon', '', () => rpc('submit_story', { ...story, name: 'Late Person' }));
await db.exec(`update public.story_submissions set created_at = now() - interval '31 minutes' where upload_key = '${old.upload_key}'`);
await as('anon', '', async () => ok((await up(`${old.upload_key}/before.jpg`)).err, 'upload key expires after 30 minutes'));
const n = (await db.query(`select count(*)::int n from public.notifications where kind='feedback'`)).rows[0].n;
ok(n === 4, `coach notified for each visitor submission, not for his own (${n})`);
ok((await db.query(`select count(*)::int n from public.email_outbox where template='coach_new_review'`)).rows[0].n === 4, 'email queued');
await db.exec(`delete from public.feedback where id='${neha.id}'`);
ok((await db.query(`select count(*)::int n from public.story_submissions where feedback_id='${neha.id}'`)).rows[0].n === 0, 'deleting a review deletes its submission');
ok((await db.query(`select value->>'youtube' y from public.site_settings where key='contact'`)).rows[0].y.includes('UCSYAA21xKuYOWtXsIkpOUsw'), 'YouTube link saved');
for (const role of ['anon', 'authenticated']) await as(role, role === 'anon' ? '' : client, async () => ok(/permission denied/.test((await tryq('select public.youtube_push_config()')).err || ''), `${role} cannot read the push secret`));
await as('service_role', '', async () => ok((await tryq('select public.youtube_push_config() c')).rows?.[0].c.secret.length === 48, 'edge function can read it'));
await as('anon', '', async () => ok((await tryq(`select value from public.site_settings where key='youtube_videos'`)).rows[0].value.items.length === 3, 'video list is public'));
await as('anon', '', () => tryq(`update public.site_settings set value='{}' where key='youtube_videos'`));
ok((await db.query(`select value from public.site_settings where key='youtube_videos'`)).rows[0].value.items?.length === 3, 'visitors cannot change the video list');
console.log(`${pass} passed, ${bad} failed`);
process.exit(bad ? 1 : 0);
