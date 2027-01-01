-- Slot booking, plus the link to Pratik's own Google account (Calendar, Gmail drafts, Sheets, Forms).
--   get_booking()  book_call()  get_call()  move_call()  cancel_call()   public; visitors only ever see free start times
--   google_*()     called by google/Code.gs, which runs inside his Google account and proves itself with a long random key
-- Opening hours live in site_settings.booking and are edited from the dashboard (Calls).

-- ------------------------------------------------------------------
-- Settings
-- ------------------------------------------------------------------
insert into public.site_settings (key, value) values ('booking', jsonb_build_object(
  'enabled', true,
  'mode', 'intro',
  'intro', jsonb_build_object('title', 'Free intro call', 'price', '', 'note', 'No payment needed. We talk about your goal and your week, and see if coaching fits.'),
  'paid', jsonb_build_object('title', 'Coaching call', 'price', '', 'note', ''),
  'slot_minutes', 30, 'notice_hours', 4, 'days_ahead', 14,
  'windows', jsonb_build_array(
    jsonb_build_object('days', jsonb_build_array(1,2,3,4,5), 'start', '07:00', 'end', '08:30'),
    jsonb_build_object('days', jsonb_build_array(1,2,3,4,5), 'start', '12:00', 'end', '13:00'),
    jsonb_build_object('days', jsonb_build_array(1,2,3,4,5), 'start', '14:00', 'end', '16:00'),
    jsonb_build_object('days', jsonb_build_array(1,2,3,4,5), 'start', '20:00', 'end', '23:00'))
)) on conflict (key) do nothing;

-- Settings only staff can see (site_settings is public).
create table if not exists public.coach_settings (
  key text primary key check (key ~ '^[a-z_]+$'),
  value jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.coach_settings enable row level security;
create policy coach_settings_staff_read on public.coach_settings for select to authenticated using ((select private.is_staff()));
create policy coach_settings_admin_write on public.coach_settings for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
revoke all on public.coach_settings from anon;

insert into public.coach_settings (key, value) values
('messages', jsonb_build_object(
  'form_url', 'https://forms.gle/MzLFjipn8s8UG4f46',
  'intro_subject', 'Your intro call on {call_time}',
  'intro_body', E'Hi {first_name},\n\nYour free intro call is booked for {call_time}. I''m looking forward to it.\n\nIf you have 5 to 10 minutes before we speak, please fill in this short assessment. It covers your training, food, sleep and schedule, so we can spend the call on your plan instead of going through questions:\n{form_link}\n\nNeed another time? Move or cancel the call here:\n{manage_link}\n\nSee you soon,\nPratik Jain\nTransform with Pratik',
  'welcome_subject', 'Welcome aboard, {first_name}',
  'welcome_body', E'Hi {first_name},\n\nWelcome aboard! I am absolutely thrilled to have you here and cannot wait to kick-start this journey with you. Making the decision to prioritize your health, strength, and confidence is a massive first step, and I am here to guide you through every single part of it.\n\nTo give you a clear picture, here is exactly what your {weeks}-Week Transformation Plan will look like:\n\n🏋️‍♂️ Custom Training Plan: Workouts designed specifically for your goals, experience level, and schedule.\n🥗 Tailored Nutrition Strategy: A flexible, results-driven eating approach that fuels your body without extreme restrictions.\n📈 Weekly Check-ins & Monitoring: Regular progress tracking to ensure we are moving in the right direction and making adjustments when needed.\n🧘‍♂️ Lifestyle & Recovery Optimization: Strategies to improve your sleep, manage stress, and maximize your results.\n\nYour First Action Step 📝\nTo design a roadmap that is 100% personalized to your body and lifestyle, I need to learn a bit more about you. Please take 5-10 minutes to fill out your onboarding assessment. Your honesty and clarity here are the foundation of your entire plan!\n\n👉 Complete your Transformation Assessment: {form_link}\n\nLet''s Stay Connected 📱\nTo make our communication as seamless and quick as possible, I will message you on the WhatsApp number you shared, and we can keep day-to-day check-ins and quick questions there.\n\nOnce you submit the form, I will get straight to work on building Day 1 of your new routine. Let''s work smart, stay consistent, and make these next {weeks} weeks count. I am incredibly excited to see what we build together!\n\nBest regards,\nPratik Jain\nYour Personal Transformation Coach 🌟')),
('google', jsonb_build_object('calendar', true, 'drafts', true, 'emails', true, 'sheet', true))
on conflict (key) do nothing;

insert into private.config (key, value) values ('google_link_key', encode(extensions.gen_random_bytes(24), 'hex')) on conflict (key) do nothing;

-- ------------------------------------------------------------------
-- Tables
-- ------------------------------------------------------------------
create table if not exists public.busy_times (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  start_at timestamptz not null,
  end_at timestamptz not null check (end_at > start_at),
  source text not null default 'manual' check (source in ('manual', 'google')),
  note text check (note is null or char_length(note) <= 120)
);
create index if not exists busy_times_start_idx on public.busy_times (start_at);
alter table public.busy_times enable row level security;
create policy busy_times_staff_all on public.busy_times for all to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
revoke all on public.busy_times from anon;

create table if not exists public.calls (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  lead_id uuid references public.leads(id) on delete cascade,
  client_id uuid references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 100),
  email text not null,
  whatsapp text,
  kind text not null default 'intro' check (kind in ('intro', 'paid')),
  title text not null,
  start_at timestamptz not null,
  end_at timestamptz not null check (end_at > start_at),
  status text not null default 'booked' check (status in ('booked', 'cancelled', 'done', 'no_show')),
  cancelled_by text check (cancelled_by is null or cancelled_by in ('client', 'coach')),
  manage_key uuid not null unique default gen_random_uuid(),
  meet_url text check (meet_url is null or meet_url ~ '^https://'),
  google_event_id text,
  google_state text not null default 'pending' check (google_state in ('pending', 'done')),
  -- Two booked calls can never overlap, even if two people press the button at the same moment.
  constraint calls_no_overlap exclude using gist (tstzrange(start_at, end_at) with &&) where (status = 'booked')
);
create index if not exists calls_start_idx on public.calls (start_at);
alter table public.calls enable row level security;
create policy calls_staff_all on public.calls for all to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
create policy calls_own_read on public.calls for select to authenticated using (client_id = (select auth.uid()));
revoke all on public.calls from anon;

-- Ready-to-send emails. The Google script turns them into real Gmail drafts; the dashboard shows them too.
create table if not exists public.message_drafts (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  lead_id uuid references public.leads(id) on delete cascade,
  call_id uuid references public.calls(id) on delete cascade,
  kind text not null check (kind in ('intro', 'welcome')),
  to_email text not null,
  subject text not null,
  body text not null,
  status text not null default 'queued' check (status in ('queued', 'in_gmail', 'dismissed')),
  dedupe_key text unique
);
alter table public.message_drafts enable row level security;
create policy message_drafts_staff_all on public.message_drafts for all to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
revoke all on public.message_drafts from anon;

-- Answers from the Google Form.
create table if not exists public.assessments (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  response_id text unique,
  name text,
  email text,
  answers jsonb not null check (jsonb_typeof(answers) = 'array'),
  lead_id uuid references public.leads(id) on delete cascade,
  client_id uuid references public.profiles(id) on delete cascade
);
alter table public.assessments enable row level security;
create policy assessments_staff_all on public.assessments for all to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
revoke all on public.assessments from anon;

-- ------------------------------------------------------------------
-- Free slots
-- ------------------------------------------------------------------
create or replace function private.try_timestamptz(t text)
returns timestamptz language plpgsql stable set search_path = '' as $$
begin return nullif(trim(t), '')::timestamptz; exception when others then return null; end;
$$;

create or replace function private.open_slots(p_ignore uuid default null)
returns table (slot_start timestamptz, slot_end timestamptz) language plpgsql stable security definer set search_path = '' as $$
declare s jsonb; v_min int; v_notice int; v_ahead int;
begin
  select value into s from public.site_settings where key = 'booking';
  if s is null or coalesce(s->>'enabled', 'true') <> 'true' then return; end if;
  v_min := greatest(10, least(180, coalesce((s->>'slot_minutes')::int, 30)));
  v_notice := greatest(0, least(336, coalesce((s->>'notice_hours')::int, 4)));
  v_ahead := greatest(1, least(60, coalesce((s->>'days_ahead')::int, 14)));
  return query
  with w as (
    select x->'days' as days, (x->>'start')::time as a, (x->>'end')::time as b from jsonb_array_elements(coalesce(s->'windows', '[]'::jsonb)) x
  ), d as (
    select (now() at time zone 'Asia/Kolkata')::date + g as day from generate_series(0, v_ahead) g
  ), c as (
    select distinct (d.day + w.a + make_interval(mins => v_min * n)) at time zone 'Asia/Kolkata' as t
    from d
    join w on exists (select 1 from jsonb_array_elements_text(w.days) x where x::int = extract(isodow from d.day)::int)
    cross join lateral generate_series(0, floor(extract(epoch from (w.b - w.a)) / 60 / v_min)::int - 1) n
  )
  select c.t, c.t + make_interval(mins => v_min) from c
  where c.t >= now() + make_interval(hours => v_notice)
    and not exists (select 1 from public.calls k where k.status = 'booked' and k.id is distinct from p_ignore
      and k.start_at < c.t + make_interval(mins => v_min) and k.end_at > c.t)
    and not exists (select 1 from public.busy_times b where b.start_at < c.t + make_interval(mins => v_min) and b.end_at > c.t)
  order by 1;
end;
$$;
revoke execute on function private.open_slots(uuid) from public;

create or replace function private.booking_public()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('enabled', coalesce(value->>'enabled', 'true') = 'true', 'mode', coalesce(value->>'mode', 'intro'),
    'minutes', coalesce((value->>'slot_minutes')::int, 30))
    || coalesce(value->coalesce(value->>'mode', 'intro'), '{}'::jsonb)
  from public.site_settings where key = 'booking';
$$;
revoke execute on function private.booking_public() from public;

create or replace function public.get_booking()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(private.booking_public(), '{"enabled":false}'::jsonb)
    || jsonb_build_object('slots', coalesce((select jsonb_agg(slot_start order by slot_start) from private.open_slots()), '[]'::jsonb));
$$;
revoke execute on function public.get_booking() from public;
grant execute on function public.get_booking() to anon, authenticated;

-- ------------------------------------------------------------------
-- Messages
-- ------------------------------------------------------------------
create or replace function private.call_time(p timestamptz)
returns text language sql stable set search_path = '' as $$
  select trim(to_char(p at time zone 'Asia/Kolkata', 'FMDay, FMDD FMMonth')) || ' at ' || lower(to_char(p at time zone 'Asia/Kolkata', 'FMHH12:MI AM')) || ' IST';
$$;

create or replace function private.site_url()
returns text language sql stable security definer set search_path = '' as $$
  select coalesce((select value from private.config where key = 'site_url'), 'https://transformwithpratik.github.io');
$$;

create or replace function private.plan_weeks(p_plan text)
returns int language sql immutable set search_path = '' as $$
  select case when p_plan ~* '(^|\D)6[ -]?month' then 24 when p_plan ~* '(^|\D)1[ -]?month' then 4 else 12 end;
$$;

create or replace function private.queue_draft(p_kind text, p_lead uuid, p_call uuid, p_email text, p_name text, p_plan text)
returns void language plpgsql security definer set search_path = '' as $$
declare m jsonb; c public.calls; v_subject text; v_body text; k text; v text; vars jsonb;
begin
  select value into m from public.coach_settings where key = 'messages';
  if m is null or p_email is null then return; end if;
  if p_call is not null then select * into c from public.calls where id = p_call; end if;
  v_subject := m->>(p_kind || '_subject'); v_body := m->>(p_kind || '_body');
  vars := jsonb_build_object('first_name', split_part(trim(p_name), ' ', 1), 'form_link', coalesce(m->>'form_url', ''),
    'weeks', private.plan_weeks(p_plan)::text, 'call_time', coalesce(private.call_time(c.start_at), 'our call'),
    'manage_link', case when c.id is null then private.site_url() || '/book/' else private.site_url() || '/book/?call=' || c.manage_key end);
  for k, v in select * from jsonb_each_text(vars) loop
    v_subject := replace(v_subject, '{' || k || '}', v); v_body := replace(v_body, '{' || k || '}', v);
  end loop;
  insert into public.message_drafts (kind, lead_id, call_id, to_email, subject, body, dedupe_key)
  values (p_kind, p_lead, p_call, p_email, left(v_subject, 200), v_body, p_kind || ':' || coalesce(p_lead::text, p_email))
  on conflict (dedupe_key) do nothing;
end;
$$;

create or replace function private.call_data(c public.calls)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', c.id, 'lead_id', c.lead_id, 'name', c.name, 'email', c.email, 'whatsapp', c.whatsapp, 'title', c.title,
    'start_at', c.start_at, 'end_at', c.end_at, 'when', private.call_time(c.start_at), 'meet_url', c.meet_url,
    'manage_url', private.site_url() || '/book/?call=' || c.manage_key);
$$;

create or replace function private.on_call_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_data jsonb; v_tag text;
begin
  new.updated_at := now();
  if tg_op = 'UPDATE' and new.status = old.status and new.start_at = old.start_at then return new; end if;
  if tg_op = 'UPDATE' and new.status in ('done', 'no_show') then return new; end if;
  new.google_state := 'pending';
  v_data := private.call_data(new);
  v_tag := new.id || ':' || extract(epoch from clock_timestamp())::bigint;
  if new.status = 'cancelled' then
    perform private.enqueue_email(new.email, 'call_cancelled', 'Your call is cancelled', v_data || jsonb_build_object('by', new.cancelled_by), 'call-off:' || v_tag);
    if new.cancelled_by = 'client' then
      perform private.notify_staff('call', new.name || ' cancelled their call', v_data->>'when', '/admin/#calls');
      perform private.enqueue_email(private.coach_email(), 'coach_call_cancelled', 'Cancelled: ' || new.name || ', ' || (v_data->>'when'), v_data, 'call-off-coach:' || v_tag);
    end if;
  else
    perform private.enqueue_email(new.email, 'call_confirmed', case when tg_op = 'INSERT' then 'Your call is booked: ' else 'New time for your call: ' end || (v_data->>'when'),
      v_data || jsonb_build_object('moved', tg_op = 'UPDATE'), 'call:' || v_tag);
    if tg_op = 'INSERT' or not private.is_staff() then
      perform private.notify_staff('call', new.name || case when tg_op = 'INSERT' then ' booked a call' else ' moved their call' end, v_data->>'when', '/admin/#calls');
      perform private.enqueue_email(private.coach_email(), 'coach_new_call', case when tg_op = 'INSERT' then 'New call: ' else 'Call moved: ' end || new.name || ', ' || (v_data->>'when'),
        v_data || jsonb_build_object('moved', tg_op = 'UPDATE',
          'lead', (select to_jsonb(l) - 'admin_notes' - 'utm' from public.leads l where l.id = new.lead_id)), 'call-coach:' || v_tag);
    end if;
  end if;
  return new;
end;
$$;
create or replace trigger calls_changed before insert or update on public.calls
  for each row execute function private.on_call_change();

-- An enquiry that comes with a booked call sends the call emails instead of the usual "I'll reply within 24 hours".
create or replace function private.after_new_lead(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare l public.leads;
begin
  select * into l from public.leads where id = p_id;
  insert into public.lead_events (lead_id, kind, to_status, actor_id) values (l.id, 'created', l.status, null);
  if current_setting('app.booking_call', true) = '1' then return; end if;
  perform private.notify_staff('lead', 'New enquiry from ' || l.name, coalesce(l.goal, ''), '/admin/#lead/' || l.id);
  perform private.enqueue_email(private.coach_email(), 'coach_new_lead', 'New enquiry: ' || l.name,
    to_jsonb(l) - 'admin_notes' - 'utm', 'lead-coach:' || l.id);
  perform private.enqueue_email(l.email, 'lead_ack', 'Got your details, ' || split_part(l.name, ' ', 1),
    jsonb_build_object('name', l.name, 'goal', l.goal), 'lead-ack:' || l.id);
end;
$$;

-- ------------------------------------------------------------------
-- Public booking endpoints
-- ------------------------------------------------------------------
create or replace function public.book_call(p jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_start timestamptz := private.try_timestamptz(p->>'slot'); v_end timestamptz; r jsonb; b jsonb; c public.calls;
  v_taken constant jsonb := '{"ok":false,"errors":{"slot":"That time has just been taken. Please pick another."}}';
begin
  if coalesce(p->>'website', '') <> '' then return jsonb_build_object('ok', true); end if;
  if v_start is null then return '{"ok":false,"errors":{"slot":"Pick a time for your call."}}'::jsonb; end if;
  select slot_end into v_end from private.open_slots() where slot_start = v_start;
  if v_end is null then return v_taken; end if;
  if exists (select 1 from public.calls where lower(email) = lower(trim(p->>'email')) and status = 'booked' and start_at > now()) then
    return '{"ok":false,"errors":{"slot":"You already have a call booked. Use the link in your confirmation email to move it."}}'::jsonb;
  end if;
  if (select count(*) from public.calls where created_at > now() - interval '1 hour') >= 20 then
    return '{"ok":false,"errors":{"form":"Lots of bookings are coming in right now. Please try again in a little while."}}'::jsonb;
  end if;
  b := private.booking_public();
  perform set_config('app.booking_call', '1', true);
  begin
    r := public.submit_lead(p);
    if not coalesce((r->>'ok')::boolean, false) then return r; end if;
    insert into public.calls (lead_id, name, email, whatsapp, kind, title, start_at, end_at)
    select l.id, l.name, l.email, l.whatsapp, coalesce(b->>'mode', 'intro'), coalesce(nullif(b->>'title', ''), 'Intro call'), v_start, v_end
    from public.leads l where l.id = (r->>'id')::uuid
    returning * into c;
  exception when exclusion_violation then return v_taken;
  end;
  update public.leads set status = 'consult_booked' where id = c.lead_id;
  perform private.queue_draft(case when c.kind = 'paid' then 'welcome' else 'intro' end, c.lead_id, c.id, c.email, c.name, p->>'plan_interest');
  return jsonb_build_object('ok', true, 'call', private.call_data(c), 'key', c.manage_key);
end;
$$;
revoke execute on function public.book_call(jsonb) from public;
grant execute on function public.book_call(jsonb) to anon, authenticated;

create or replace function public.get_call(p_key uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('name', split_part(c.name, ' ', 1), 'title', c.title, 'start_at', c.start_at, 'end_at', c.end_at, 'status', c.status,
    'when', private.call_time(c.start_at), 'meet_url', case when c.status = 'booked' then c.meet_url end,
    'can_change', c.status = 'booked' and c.start_at > now())
  from public.calls c where c.manage_key = p_key;
$$;
revoke execute on function public.get_call(uuid) from public;
grant execute on function public.get_call(uuid) to anon, authenticated;

create or replace function public.move_call(p_key uuid, p_slot text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare c public.calls; v_start timestamptz := private.try_timestamptz(p_slot); v_end timestamptz;
begin
  select * into c from public.calls where manage_key = p_key for update;
  if not found or c.status <> 'booked' or c.start_at <= now() then return '{"ok":false,"error":"This call can no longer be changed."}'::jsonb; end if;
  select slot_end into v_end from private.open_slots(c.id) where slot_start = v_start;
  if v_end is null then return '{"ok":false,"error":"That time has just been taken. Please pick another."}'::jsonb; end if;
  begin
    update public.calls set start_at = v_start, end_at = v_end where id = c.id returning * into c;
  exception when exclusion_violation then return '{"ok":false,"error":"That time has just been taken. Please pick another."}'::jsonb;
  end;
  return jsonb_build_object('ok', true, 'call', public.get_call(p_key));
end;
$$;
revoke execute on function public.move_call(uuid, text) from public;
grant execute on function public.move_call(uuid, text) to anon, authenticated;

create or replace function public.cancel_call(p_key uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare c public.calls;
begin
  select * into c from public.calls where manage_key = p_key for update;
  if not found or c.status <> 'booked' or c.start_at <= now() then return '{"ok":false,"error":"This call can no longer be changed."}'::jsonb; end if;
  update public.calls set status = 'cancelled', cancelled_by = 'client' where id = c.id;
  update public.leads set status = 'contacted' where id = c.lead_id and status = 'consult_booked';
  return jsonb_build_object('ok', true, 'call', public.get_call(p_key));
end;
$$;
revoke execute on function public.cancel_call(uuid) from public;
grant execute on function public.cancel_call(uuid) to anon, authenticated;

-- When an enquiry becomes a client, get the welcome message ready.
create or replace function private.on_lead_converted()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'converted' and old.status is distinct from 'converted' then
    perform private.queue_draft('welcome', new.id, null, new.email, new.name,
      coalesce((select plan_name from public.client_invites where lead_id = new.id order by created_at desc limit 1),
        (select plan_name from public.profiles where id = new.converted_profile_id), new.plan_interest));
  end if;
  return null;
end;
$$;
create or replace trigger leads_converted after update on public.leads
  for each row execute function private.on_lead_converted();

-- ------------------------------------------------------------------
-- Google link
-- ------------------------------------------------------------------
create or replace function private.google_key_ok(p_key text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.config where key = 'google_link_key' and value = p_key and char_length(p_key) >= 32);
$$;

-- Admin only: the key that goes into the script, and when the script last ran.
create or replace function public.google_link_info(p_new_key boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Not allowed' using errcode = '42501'; end if;
  if p_new_key then
    update private.config set value = encode(extensions.gen_random_bytes(24), 'hex') where key = 'google_link_key';
    delete from private.config where key in ('google_last_seen', 'google_account');
  end if;
  return jsonb_build_object('key', (select value from private.config where key = 'google_link_key'),
    'last_seen', (select value from private.config where key = 'google_last_seen'),
    'account', (select value from private.config where key = 'google_account'),
    'sheet_url', (select value from private.config where key = 'google_sheet_url'));
end;
$$;
revoke execute on function public.google_link_info(boolean) from public, anon;
grant execute on function public.google_link_info(boolean) to authenticated;

-- Every few minutes the script hands over busy times and collects work.
create or replace function public.google_pull(p_key text, p jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare s jsonb;
begin
  if not private.google_key_ok(p_key) then raise exception 'Not allowed' using errcode = '42501'; end if;
  insert into private.config (key, value) values ('google_last_seen', now()::text) on conflict (key) do update set value = excluded.value;
  if coalesce(p->>'account', '') <> '' then insert into private.config (key, value) values ('google_account', left(p->>'account', 200)) on conflict (key) do update set value = excluded.value; end if;
  if coalesce(p->>'sheet_url', '') ~ '^https://docs\.google\.com/' then insert into private.config (key, value) values ('google_sheet_url', left(p->>'sheet_url', 300)) on conflict (key) do update set value = excluded.value; end if;
  select value into s from public.coach_settings where key = 'google';
  if jsonb_typeof(p->'busy') = 'array' then
    delete from public.busy_times where source = 'google';
    insert into public.busy_times (start_at, end_at, source)
    select a, b, 'google' from (select private.try_timestamptz(x->>'start') a, private.try_timestamptz(x->>'end') b from jsonb_array_elements(p->'busy') x limit 1000) t
    where a is not null and b > a;
  end if;
  return jsonb_build_object('settings', coalesce(s, '{}'::jsonb),
    'form_url', (select value->>'form_url' from public.coach_settings where key = 'messages'),
    'calls', case when coalesce(s->>'calendar', 'true') = 'true' then coalesce((
      select jsonb_agg(private.call_data(c) || jsonb_build_object('status', c.status, 'event_id', c.google_event_id,
        'details', (select jsonb_strip_nulls(jsonb_build_object('Goal', l.goal, 'Age', l.age, 'Height (cm)', l.height_cm, 'Weight (kg)', l.weight_kg, 'Target (kg)', l.target_weight_kg,
          'Experience', l.experience, 'Trains at', l.workout_location, 'Diet', l.diet_preference, 'Work schedule', l.work_schedule, 'What got in the way', l.biggest_challenge, 'Message', l.message))
          from public.leads l where l.id = c.lead_id)) order by c.start_at)
      from public.calls c where c.google_state = 'pending'), '[]'::jsonb) else '[]'::jsonb end,
    'drafts', case when coalesce(s->>'drafts', 'true') = 'true' then coalesce((
      select jsonb_agg(jsonb_build_object('id', d.id, 'to', d.to_email, 'subject', d.subject, 'body', d.body) order by d.created_at)
      from public.message_drafts d where d.status = 'queued'), '[]'::jsonb) else '[]'::jsonb end);
end;
$$;

create or replace function public.google_report(p_key text, p jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.google_key_ok(p_key) then raise exception 'Not allowed' using errcode = '42501'; end if;
  update public.calls c set google_state = 'done', google_event_id = coalesce(x->>'event_id', c.google_event_id),
    meet_url = coalesce(case when x->>'meet_url' ~ '^https://meet\.google\.com/' then x->>'meet_url' end, c.meet_url)
  from jsonb_array_elements(coalesce(p->'calls', '[]'::jsonb)) x
  where c.id::text = x->>'id' and c.start_at = private.try_timestamptz(x->>'start_at');
  update public.message_drafts d set status = 'in_gmail'
  from jsonb_array_elements_text(coalesce(p->'drafts', '[]'::jsonb)) x where d.id::text = x and d.status = 'queued';
end;
$$;

-- One submitted Google Form. Matched to an enquiry or client by email, then by exact name.
create or replace function public.google_form(p_key text, p jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_email text := lower(trim(coalesce(p->>'email', ''))); v_name text := left(trim(coalesce(p->>'name', '')), 100); v_lead uuid; v_client uuid; v_id uuid;
begin
  if not private.google_key_ok(p_key) then raise exception 'Not allowed' using errcode = '42501'; end if;
  if jsonb_typeof(p->'answers') <> 'array' then raise exception 'No answers'; end if;
  if v_email <> '' then
    select id into v_client from public.profiles where lower(email) = v_email and role = 'client' limit 1;
    select id into v_lead from public.leads where lower(email) = v_email order by created_at desc limit 1;
  end if;
  if v_client is null and v_lead is null and v_name <> '' then
    select id into v_lead from public.leads where lower(name) = lower(v_name) order by created_at desc limit 1;
  end if;
  insert into public.assessments (response_id, name, email, answers, lead_id, client_id)
  values (nullif(p->>'response_id', ''), nullif(v_name, ''), nullif(v_email, ''), p->'answers', v_lead, v_client)
  on conflict (response_id) do nothing returning id into v_id;
  if v_id is not null then
    perform private.notify_staff('assessment', 'Assessment from ' || coalesce(nullif(v_name, ''), v_email, 'someone'), 'A first plan is being drafted.', '/admin/#drafts');
  end if;
  return jsonb_build_object('ok', true, 'id', v_id);
end;
$$;

-- Rows for the Google Sheet. Photos, medical notes and allergies are left out on purpose.
create or replace function public.google_sheet(p_key text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare z constant text := 'Asia/Kolkata';
begin
  if not private.google_key_ok(p_key) then raise exception 'Not allowed' using errcode = '42501'; end if;
  return jsonb_build_array(
    jsonb_build_object('name', 'Leads', 'header', '["Date","Name","Email","WhatsApp","Goal","Plan interest","Age","Height (cm)","Weight (kg)","Status","Source"]'::jsonb,
      'rows', coalesce((select jsonb_agg(jsonb_build_array(to_char(l.created_at at time zone z, 'YYYY-MM-DD HH24:MI'), l.name, l.email, l.whatsapp, l.goal, l.plan_interest, l.age, l.height_cm, l.weight_kg, l.status, l.source) order by l.created_at desc) from public.leads l), '[]'::jsonb)),
    jsonb_build_object('name', 'Calls', 'header', '["Call time (IST)","Name","Email","WhatsApp","Type","Status","Booked on"]'::jsonb,
      'rows', coalesce((select jsonb_agg(jsonb_build_array(to_char(c.start_at at time zone z, 'YYYY-MM-DD HH24:MI'), c.name, c.email, c.whatsapp, c.title, c.status, to_char(c.created_at at time zone z, 'YYYY-MM-DD HH24:MI')) order by c.start_at desc) from public.calls c), '[]'::jsonb)),
    jsonb_build_object('name', 'Clients', 'header', '["Name","Email","Phone","Status","Plan","Plan start","Plan end","Goal","Start weight (kg)","Target weight (kg)","Latest weight (kg)","Joined"]'::jsonb,
      'rows', coalesce((select jsonb_agg(jsonb_build_array(p.full_name, p.email, p.phone, p.status, p.plan_name, p.plan_start, p.plan_end, p.goal, p.start_weight, p.target_weight,
        (select r.weight_kg from public.progress_records r where r.client_id = p.id and r.weight_kg is not null order by r.record_date desc limit 1), p.created_at::date) order by p.created_at desc) from public.profiles p where p.role = 'client'), '[]'::jsonb)),
    jsonb_build_object('name', 'Check-ins', 'header', '["Week of","Client","Status","Submitted"]'::jsonb,
      'rows', coalesce((select jsonb_agg(jsonb_build_array(w.week_of, p.full_name, w.status, to_char(w.submitted_at at time zone z, 'YYYY-MM-DD HH24:MI')) order by w.week_of desc) from public.weekly_checkins w join public.profiles p on p.id = w.client_id), '[]'::jsonb)),
    jsonb_build_object('name', 'Food by day', 'header', '["Date","Client","Calories","Protein (g)","Carbs (g)","Fat (g)","Entries"]'::jsonb,
      'rows', coalesce((select jsonb_agg(jsonb_build_array(f.log_date, f.full_name, f.kcal, f.p, f.c, f.f, f.n) order by f.log_date desc, f.full_name) from (
        select g.log_date, p.full_name, round(sum(g.calories)) kcal, round(sum(g.protein_g)) p, round(sum(g.carbs_g)) c, round(sum(g.fat_g)) f, count(*) n
        from public.food_logs g join public.profiles p on p.id = g.client_id where g.log_date > current_date - 90 group by 1, 2) f), '[]'::jsonb)),
    jsonb_build_object('name', 'Payments', 'header', '["Date","Client","Amount","Currency","Plan"]'::jsonb,
      'rows', coalesce((select jsonb_agg(jsonb_build_array(y.paid_on, p.full_name, y.amount, y.currency, y.plan_name) order by y.paid_on desc) from public.payments y join public.profiles p on p.id = y.client_id), '[]'::jsonb)));
end;
$$;

revoke execute on function public.google_pull(text, jsonb), public.google_report(text, jsonb), public.google_form(text, jsonb), public.google_sheet(text) from public;
grant execute on function public.google_pull(text, jsonb), public.google_report(text, jsonb), public.google_form(text, jsonb), public.google_sheet(text) to anon, authenticated;

-- The send-email function hands queued emails to the script when no email provider is set up.
create or replace function public.google_link_check(p_key text)
returns boolean language sql stable security definer set search_path = '' as $$ select private.google_key_ok(p_key); $$;
create or replace function public.google_link_seen()
returns text language sql stable security definer set search_path = '' as $$ select value from private.config where key = 'google_last_seen'; $$;
revoke execute on function public.google_link_check(text), public.google_link_seen() from public, anon, authenticated;
grant execute on function public.google_link_check(text), public.google_link_seen() to service_role;
