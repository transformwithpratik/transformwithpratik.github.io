-- Animated plan pages, automatic first drafts, the nutrition helper and the daily message.
-- The Gemini key is a Supabase secret (GEMINI_API_KEY). It is only ever read by the ai-coach edge function.

insert into public.coach_settings (key, value) values
('ai', jsonb_build_object('enabled', true, 'model', '', 'photos_per_day', 8, 'chats_per_day', 30, 'per_month', 3000)),
('daily', jsonb_build_object('enabled', false, 'hour', 6))
on conflict (key) do nothing;
insert into private.config (key, value) values ('ai_task_key', encode(extensions.gen_random_bytes(24), 'hex')) on conflict (key) do nothing;

alter table public.profiles add column if not exists daily_message boolean not null default true;

-- ------------------------------------------------------------------
-- Plan pages: either built from plan data, or an uploaded HTML page
-- ------------------------------------------------------------------
create table if not exists public.plan_pages (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  client_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  plan jsonb,
  path text,
  is_active boolean not null default true,
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  check (num_nonnulls(plan, path) = 1)
);
create index if not exists plan_pages_client_idx on public.plan_pages (client_id, created_at desc);
alter table public.plan_pages enable row level security;
create policy plan_pages_own_read on public.plan_pages for select to authenticated using (client_id = (select auth.uid()) and is_active);
create policy plan_pages_staff_all on public.plan_pages for all to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
revoke all on public.plan_pages from anon;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('plan-pages', 'plan-pages', false, 5242880, array['text/html'])
on conflict (id) do nothing;
create policy plan_pages_files_staff on storage.objects for all to authenticated
  using (bucket_id = 'plan-pages' and (select private.is_staff())) with check (bucket_id = 'plan-pages' and (select private.is_staff()));
create policy plan_pages_files_own on storage.objects for select to authenticated
  using (bucket_id = 'plan-pages' and exists (
    select 1 from public.plan_pages g where g.path = name and g.client_id = (select auth.uid()) and g.is_active));

create or replace function private.on_plan_page()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.updated_at := now();
  if new.is_active and (tg_op = 'INSERT' or not old.is_active) then
    perform private.notify(new.client_id, 'plan', 'Your animated plan is ready', new.title, '/portal/plan/');
    perform private.email_client(new.client_id, 'client_plan_updated', 'Your animated plan is ready',
      jsonb_build_object('what', 'animated plan'), 'plan:' || new.client_id || ':' || to_char(now(), 'YYYYMMDDHH24'));
  end if;
  return new;
end;
$$;
create or replace trigger plan_pages_changed before insert or update on public.plan_pages
  for each row execute function private.on_plan_page();

-- ------------------------------------------------------------------
-- Drafts written from an assessment. Clients never see these.
-- ------------------------------------------------------------------
create table if not exists public.plan_drafts (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  assessment_id uuid references public.assessments(id) on delete cascade,
  lead_id uuid references public.leads(id) on delete cascade,
  client_id uuid references public.profiles(id) on delete cascade,
  name text,
  status text not null default 'writing' check (status in ('writing', 'ready', 'failed', 'published', 'discarded')),
  plan jsonb,
  targets jsonb,
  flags jsonb not null default '[]'::jsonb,
  error text,
  model text
);
create index if not exists plan_drafts_status_idx on public.plan_drafts (status, created_at desc);
alter table public.plan_drafts enable row level security;
create policy plan_drafts_staff_all on public.plan_drafts for all to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
revoke all on public.plan_drafts from anon;

create or replace function private.on_draft_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.updated_at := now();
  if tg_op = 'UPDATE' and new.status <> old.status and new.status in ('ready', 'failed') then
    perform private.notify_staff('draft', case when new.status = 'ready' then 'Plan draft ready: ' else 'Plan draft needs you: ' end || coalesce(new.name, 'client'),
      new.error, '/admin/#draft/' || new.id);
    perform private.enqueue_email(private.coach_email(), 'coach_plan_draft', case when new.status = 'ready' then 'Plan draft ready: ' else 'Plan draft needs you: ' end || coalesce(new.name, 'client'),
      jsonb_build_object('id', new.id, 'name', new.name, 'status', new.status, 'error', new.error, 'flags', new.flags), 'draft:' || new.id || ':' || new.status);
  end if;
  return new;
end;
$$;
create or replace trigger plan_drafts_changed before insert or update on public.plan_drafts
  for each row execute function private.on_draft_change();

create or replace function private.kick_draft(p_assessment uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_url text; v_anon text; v_key text;
begin
  select value into v_url from private.config where key = 'functions_url';
  select value into v_anon from private.config where key = 'anon_key';
  select value into v_key from private.config where key = 'ai_task_key';
  if v_url is null or v_anon is null or v_key is null then return; end if;
  perform net.http_post(url := v_url || '/ai-coach', body := jsonb_build_object('action', 'draft', 'assessment_id', p_assessment),
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || v_anon, 'x-task-key', v_key), timeout_milliseconds := 20000);
exception when others then raise warning 'kick_draft failed: %', sqlerrm;
end;
$$;
create or replace function private.on_assessment()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.plan_drafts (assessment_id, lead_id, client_id, name) values (new.id, new.lead_id, new.client_id, new.name);
  perform private.kick_draft(new.id);
  return null;
end;
$$;
create or replace trigger assessments_new after insert on public.assessments
  for each row execute function private.on_assessment();

-- ------------------------------------------------------------------
-- Nutrition helper
-- ------------------------------------------------------------------
create table if not exists public.ai_consents (
  client_id uuid primary key default auth.uid() references public.profiles(id) on delete cascade,
  agreed_at timestamptz not null default now(),
  version text not null check (char_length(version) <= 40)
);
alter table public.ai_consents enable row level security;
create policy ai_consents_own on public.ai_consents for all to authenticated using (client_id = (select auth.uid())) with check (client_id = (select auth.uid()));
create policy ai_consents_staff on public.ai_consents for select to authenticated using ((select private.is_staff()));
revoke all on public.ai_consents from anon;

create table if not exists public.ai_messages (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  client_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  body text not null check (char_length(body) <= 4000),
  flag text check (flag is null or flag in ('medical', 'wellbeing'))
);
create index if not exists ai_messages_client_idx on public.ai_messages (client_id, id desc);
alter table public.ai_messages enable row level security;
create policy ai_messages_own_read on public.ai_messages for select to authenticated using (client_id = (select auth.uid()));
create policy ai_messages_own_delete on public.ai_messages for delete to authenticated using (client_id = (select auth.uid()));
create policy ai_messages_staff_read on public.ai_messages for select to authenticated using ((select private.is_staff()));
revoke all on public.ai_messages from anon;
revoke insert, update on public.ai_messages from authenticated;

create table if not exists public.ai_usage (
  client_id uuid not null references public.profiles(id) on delete cascade,
  day date not null default (now() at time zone 'Asia/Kolkata')::date,
  photos int not null default 0,
  chats int not null default 0,
  primary key (client_id, day)
);
alter table public.ai_usage enable row level security;
create policy ai_usage_own_read on public.ai_usage for select to authenticated using (client_id = (select auth.uid()));
create policy ai_usage_staff_read on public.ai_usage for select to authenticated using ((select private.is_staff()));
revoke all on public.ai_usage from anon;
revoke insert, update, delete on public.ai_usage from authenticated;

-- Counts one use if the client is within today's limit and the monthly cap. Edge function only.
create or replace function public.ai_take(p_client uuid, p_kind text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare s jsonb; v_day date := (now() at time zone 'Asia/Kolkata')::date; v_limit int; v_used int;
begin
  select value into s from public.coach_settings where key = 'ai';
  if coalesce(s->>'enabled', 'true') <> 'true' then return '{"ok":false,"reason":"off"}'::jsonb; end if;
  if (select coalesce(sum(photos + chats), 0) from public.ai_usage where day >= date_trunc('month', v_day)::date) >= coalesce((s->>'per_month')::int, 3000) then
    return '{"ok":false,"reason":"month"}'::jsonb;
  end if;
  v_limit := coalesce((s->>(case when p_kind = 'photo' then 'photos_per_day' else 'chats_per_day' end))::int, 10);
  insert into public.ai_usage (client_id, day) values (p_client, v_day) on conflict do nothing;
  if p_kind = 'photo' then
    update public.ai_usage set photos = photos + 1 where client_id = p_client and day = v_day and photos < v_limit returning photos into v_used;
  else
    update public.ai_usage set chats = chats + 1 where client_id = p_client and day = v_day and chats < v_limit returning chats into v_used;
  end if;
  if v_used is null then return jsonb_build_object('ok', false, 'reason', 'day', 'limit', v_limit); end if;
  return jsonb_build_object('ok', true, 'left', v_limit - v_used);
end;
$$;
create or replace function public.ai_task_ok(p_key text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.config where key = 'ai_task_key' and value = p_key and char_length(p_key) >= 32);
$$;
-- Tell the coach when a chat needs a human.
create or replace function public.ai_flag(p_client uuid, p_flag text, p_text text)
returns void language sql security definer set search_path = '' as $$
  select private.notify_staff('ai_flag', coalesce((select full_name from public.profiles where id = p_client), 'A client') ||
    case p_flag when 'wellbeing' then ' may need support' else ' asked a medical question' end, left(p_text, 140), '/admin/#client/' || p_client || '/food');
$$;
revoke execute on function public.ai_take(uuid, text), public.ai_task_ok(text), public.ai_flag(uuid, text, text) from public, anon, authenticated;
grant execute on function public.ai_take(uuid, text), public.ai_task_ok(text), public.ai_flag(uuid, text, text) to service_role;

-- ------------------------------------------------------------------
-- Daily message: today's workout and meals
-- ------------------------------------------------------------------
create or replace function private.day_plan(p_client uuid, p_day date default (now() at time zone 'Asia/Kolkata')::date)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare w public.workout_plans; n public.nutrition_plans; t public.plans; v_key text := lower(to_char(p_day, 'Dy')); v_session jsonb; v_dated boolean;
begin
  select * into w from public.workout_plans where client_id = p_client and is_active limit 1;
  select * into n from public.nutrition_plans where client_id = p_client and is_active limit 1;
  select * into t from public.plans where client_id = p_client and is_active limit 1;
  if w.id is null and n.id is null then return null; end if;
  select exists (select 1 from jsonb_array_elements(coalesce(w.days, '[]'::jsonb)) d where coalesce(d->>'weekday', '') <> '') into v_dated;
  select d into v_session from jsonb_array_elements(coalesce(w.days, '[]'::jsonb)) d where d->>'weekday' = v_key limit 1;
  return jsonb_strip_nulls(jsonb_build_object('day', trim(to_char(p_day, 'FMDay, FMDD FMMonth')),
    'has_workouts', w.id is not null, 'dated', v_dated, 'session', v_session,
    'meals', n.meals, 'restrictions', n.restrictions,
    'calories', t.daily_calories, 'protein_g', t.protein_g, 'steps', coalesce(t.steps_target, 8000)));
end;
$$;

create or replace function private.run_daily_message()
returns int language plpgsql security definer set search_path = '' as $$
declare s jsonb; r record; d jsonb; v_today date := (now() at time zone 'Asia/Kolkata')::date; n int := 0;
begin
  select value into s from public.coach_settings where key = 'daily';
  if coalesce(s->>'enabled', 'false') <> 'true' or extract(hour from now() at time zone 'Asia/Kolkata')::int <> coalesce((s->>'hour')::int, 6) then return 0; end if;
  for r in select id from public.profiles where role = 'client' and status = 'active' and daily_message loop
    d := private.day_plan(r.id, v_today);
    if d is null then continue; end if;
    perform private.email_client(r.id, 'client_daily_plan', 'Today: ' || coalesce(nullif(d->'session'->>'focus', ''), nullif(d->'session'->>'name', ''), case when (d->>'dated')::boolean then 'rest day' else 'your plan' end),
      d, 'daily:' || r.id || ':' || v_today);
    n := n + 1;
  end loop;
  return n;
end;
$$;
select cron.schedule('daily-message', '0,30 * * * *', 'select private.run_daily_message()');

-- Dashboard: today's message for each active client, for one-tap WhatsApp.
create or replace function public.daily_messages()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_staff() then raise exception 'Not allowed' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.full_name, 'phone', p.phone, 'daily_message', p.daily_message, 'plan', private.day_plan(p.id)) order by p.full_name)
    from public.profiles p where p.role = 'client' and p.status = 'active'), '[]'::jsonb);
end;
$$;
revoke execute on function public.daily_messages() from public, anon;
grant execute on function public.daily_messages() to authenticated;

-- Counts for the dashboard menu.
create or replace function public.coach_counts()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_staff() then raise exception 'Not allowed' using errcode = '42501'; end if;
  return jsonb_build_object('calls_upcoming', (select count(*) from public.calls where status = 'booked' and end_at > now()),
    'drafts_ready', (select count(*) from public.plan_drafts where status in ('ready', 'failed')));
end;
$$;
revoke execute on function public.coach_counts() from public, anon;
grant execute on function public.coach_counts() to authenticated;
