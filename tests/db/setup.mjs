// Throwaway in-memory Postgres with every migration applied, plus helpers. Used by the other files here.
//   npm i --no-save @electric-sql/pglite && node tests/db/access.mjs && node tests/db/coaching.mjs
import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'supabase');
export const db = new PGlite();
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
export const ok = (c, m) => { if (c) pass++; else { bad++; console.log('  NOT OK:', m); } };
export const as = async (role, uid, fn) => { await db.exec(`set test.uid = '${uid || ''}'; set role ${role};`); try { return await fn(); } finally { await db.exec('reset role; reset test.uid;'); } };
export const tryq = async (sql, params) => { try { return { rows: (await db.query(sql, params)).rows }; } catch (e) { return { err: e.message }; } };
export const rpc = (fn, p) => tryq(`select public.${fn}($1::jsonb) as r`, [JSON.stringify(p)]).then((x) => x.rows?.[0]?.r ?? x);

export const admin = '11111111-1111-1111-1111-111111111111'; const client = '22222222-2222-2222-2222-222222222222';
await db.exec(`insert into auth.users (id, email) values ('${admin}', 'a@x.co'), ('${client}', 'c@x.co');`);
await db.exec(`insert into public.profiles (id, email, role, status) values ('${admin}','a@x.co','admin','active'), ('${client}','c@x.co','client','active') on conflict (id) do update set role = excluded.role, status = excluded.status;`);export { client };
export function done() { console.log(`${pass} passed, ${bad} failed`); process.exit(bad ? 1 : 0); }
