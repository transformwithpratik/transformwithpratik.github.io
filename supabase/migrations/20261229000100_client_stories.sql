-- Client stories: one public form (/review) that collects a review and, if the person wants,
-- their transformation (numbers plus before and after photos).
--   1. submit_story()   anyone can call it. Saves a pending review and returns a one-time upload key.
--   2. story-uploads    private bucket. The key allows two JPEGs, for 30 minutes, for that submission only.
--   3. publish_story()  staff only. Approves the review and creates the public transformation in one step.
-- Nothing is public until step 3, and step 3 refuses without the person's recorded permission.

-- Reviews the coach types in himself (received on WhatsApp, Instagram and so on).
alter table public.feedback
  add column if not exists source text not null default 'website',
  add column if not exists consent_note text;
alter table public.feedback add constraint feedback_source_check
  check (source in ('website', 'whatsapp', 'instagram', 'google', 'email', 'in_person', 'other'));
alter table public.feedback add constraint feedback_consent_note_check
  check (consent_note is null or char_length(consent_note) <= 200);

create table if not exists public.story_submissions (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  feedback_id uuid not null unique references public.feedback(id) on delete cascade,
  goal_category text not null check (goal_category in ('fat_loss', 'muscle_gain', 'recomposition')),
  duration_weeks int check (duration_weeks is null or duration_weeks between 1 and 260),
  start_weight_kg numeric check (start_weight_kg is null or start_weight_kg between 30 and 300),
  end_weight_kg numeric check (end_weight_kg is null or end_weight_kg between 30 and 300),
  goal text check (goal is null or char_length(goal) <= 300),
  what_changed text check (what_changed is null or char_length(what_changed) <= 2000),
  has_before boolean not null default false,
  has_after boolean not null default false,
  upload_key uuid not null unique default gen_random_uuid(),
  consent_photos boolean not null default false,
  consent_social boolean not null default false,
  consent_version text,
  transformation_id uuid references public.transformations(id) on delete set null
);
alter table public.story_submissions enable row level security;
create policy story_submissions_staff_all on public.story_submissions for all to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
revoke all on public.story_submissions from anon;

-- ------------------------------------------------------------------
-- Private photo uploads
-- ------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('story-uploads', 'story-uploads', false, 4194304, array['image/jpeg'])
on conflict (id) do nothing;

-- True only for <upload_key>/before.jpg or <upload_key>/after.jpg of a fresh submission that said it has that photo.
create or replace function private.can_upload_story(p_name text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.story_submissions s
    where s.created_at > now() - interval '30 minutes'
      and s.transformation_id is null
      and ((s.has_before and p_name = s.upload_key::text || '/before.jpg')
        or (s.has_after and p_name = s.upload_key::text || '/after.jpg'))
  );
$$;
revoke execute on function private.can_upload_story(text) from public;
grant execute on function private.can_upload_story(text) to anon, authenticated;

create policy story_uploads_insert on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'story-uploads' and private.can_upload_story(name));
create policy story_uploads_staff_read on storage.objects for select to authenticated
  using (bucket_id = 'story-uploads' and (select private.is_staff()));
create policy story_uploads_staff_delete on storage.objects for delete to authenticated
  using (bucket_id = 'story-uploads' and (select private.is_staff()));

-- ------------------------------------------------------------------
-- Public form endpoint
-- ------------------------------------------------------------------
create or replace function public.submit_story(p jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  e jsonb := '{}'::jsonb;
  v_rating numeric := private.try_numeric(p->>'rating');
  v_body text := trim(coalesce(p->>'feedback', ''));
  v_name text := trim(coalesce(p->>'name', ''));
  v_email text := lower(trim(coalesce(p->>'email', '')));
  v_rel text := nullif(p->>'relationship', '');
  v_anon boolean := coalesce(p->>'is_anonymous', '') = 'true';
  v_public boolean := coalesce(p->>'consent_public', '') = 'true';
  v_story boolean := coalesce(p->>'has_story', '') = 'true';
  v_before boolean := coalesce(p->>'has_before', '') = 'true';
  v_after boolean := coalesce(p->>'has_after', '') = 'true';
  v_photos_ok boolean := coalesce(p->>'consent_photos', '') = 'true';
  v_goal text := nullif(p->>'goal_category', '');
  v_weeks numeric := private.try_numeric(p->>'duration_weeks');
  v_start numeric := private.try_numeric(p->>'start_weight_kg');
  v_end numeric := private.try_numeric(p->>'end_weight_kg');
  v_feedback uuid;
  v_key uuid;
begin
  -- Honeypot: bots fill the hidden "website" field. Pretend success, store nothing.
  if coalesce(p->>'website', '') <> '' then return jsonb_build_object('ok', true); end if;

  if v_rating is null or v_rating not in (1, 2, 3, 4, 5) then e := e || '{"rating":"Tap a star to rate your experience."}'; end if;
  if char_length(v_body) < 10 then e := e || '{"feedback":"Write at least a sentence."}'; end if;
  if char_length(v_body) > 2000 then e := e || '{"feedback":"Keep this under 2000 characters."}'; end if;
  if not v_anon and char_length(v_name) < 2 then e := e || '{"name":"Enter your name, or choose to stay anonymous."}'; end if;
  if char_length(v_name) > 80 then e := e || '{"name":"Keep your name under 80 characters."}'; end if;
  if v_email <> '' and (v_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(v_email) > 200) then e := e || '{"email":"Enter a valid email or leave it blank."}'; end if;
  if v_rel is not null and v_rel not in ('current_client', 'past_client', 'follower', 'friend_family') then e := e || '{"relationship":"Choose how you know Pratik."}'; end if;

  if v_story then
    if v_goal is null or v_goal not in ('fat_loss', 'muscle_gain', 'recomposition') then e := e || '{"goal_category":"Choose what you worked on."}'; end if;
    if nullif(p->>'duration_weeks', '') is not null and (v_weeks is null or v_weeks < 1 or v_weeks > 260) then e := e || '{"duration_weeks":"Enter the number of weeks, from 1 to 260."}'; end if;
    if nullif(p->>'start_weight_kg', '') is not null and (v_start is null or v_start < 30 or v_start > 300) then e := e || '{"start_weight_kg":"Weight must be between 30 and 300 kg."}'; end if;
    if nullif(p->>'end_weight_kg', '') is not null and (v_end is null or v_end < 30 or v_end > 300) then e := e || '{"end_weight_kg":"Weight must be between 30 and 300 kg."}'; end if;
    if char_length(coalesce(p->>'goal', '')) > 300 then e := e || '{"goal":"Keep this under 300 characters."}'; end if;
    if char_length(coalesce(p->>'what_changed', '')) > 2000 then e := e || '{"what_changed":"Keep this under 2000 characters."}'; end if;
    if v_public and not v_photos_ok then e := e || '{"consent_photos":"Tick this so your numbers and photos can go on the website, or choose to keep everything private."}'; end if;
  end if;

  if e <> '{}'::jsonb then return jsonb_build_object('ok', false, 'errors', e); end if;

  if (select count(*) from public.feedback where created_at > now() - interval '1 minute') >= 10 then
    return jsonb_build_object('ok', false, 'errors', '{"form":"Too many submissions right now. Try again in a minute."}'::jsonb);
  end if;

  insert into public.feedback (name, email, rating, relationship, feedback, can_share, is_anonymous, consent_public, client_id)
  values (case when v_anon then null else v_name end, nullif(v_email, ''), v_rating::int, v_rel, v_body,
    case when v_public then 'Yes' else 'No' end, v_anon, v_public, auth.uid())
  returning id into v_feedback;

  if v_story then
    insert into public.story_submissions (feedback_id, goal_category, duration_weeks, start_weight_kg, end_weight_kg,
      goal, what_changed, has_before, has_after, consent_photos, consent_social, consent_version)
    values (v_feedback, v_goal, v_weeks::int, v_start, v_end, nullif(trim(p->>'goal'), ''), nullif(trim(p->>'what_changed'), ''),
      v_before, v_after, v_public and v_photos_ok,
      v_public and v_photos_ok and coalesce(p->>'consent_social', '') = 'true', left(p->>'consent_version', 40))
    returning upload_key into v_key;
  end if;

  return jsonb_build_object('ok', true, 'upload_key', v_key);
end;
$$;
revoke execute on function public.submit_story(jsonb) from public;
grant execute on function public.submit_story(jsonb) to anon, authenticated;

-- ------------------------------------------------------------------
-- Staff: publish a review, with or without its transformation
-- ------------------------------------------------------------------
create or replace function public.publish_story(p_feedback uuid, p jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  f public.feedback;
  s public.story_submissions;
  v_name text;
  v_slug text;
  v_tf uuid;
begin
  if not private.is_staff() then raise exception 'Not allowed' using errcode = '42501'; end if;
  select * into f from public.feedback where id = p_feedback for update;
  if not found then raise exception 'Review not found'; end if;
  if not f.consent_public then raise exception 'This person did not agree to be published.'; end if;

  v_name := coalesce(nullif(left(trim(coalesce(p->>'display_name', '')), 60), ''), case when f.is_anonymous then 'Anonymous' else private.short_name(f.name) end);

  if coalesce(p->>'with_transformation', '') = 'true' then
    select * into s from public.story_submissions where feedback_id = f.id for update;
    if not found then raise exception 'This review has no transformation attached.'; end if;
    if not s.consent_photos then raise exception 'This person did not agree to share their numbers and photos.'; end if;
    if s.transformation_id is not null then raise exception 'This transformation is already published.'; end if;
    v_slug := trim(both '-' from regexp_replace(lower(v_name), '[^a-z0-9]+', '-', 'g'));
    v_slug := case when v_slug = '' then 'client' else v_slug end || '-' || left(f.id::text, 6);
    insert into public.transformations (slug, client_display_name, client_id, goal_category, duration_weeks,
      start_weight_kg, end_weight_kg, headline, goal, summary, testimonial, before_image_url, after_image_url,
      consent_confirmed, consent_note, status)
    values (v_slug, v_name, f.client_id, coalesce(nullif(p->>'goal_category', ''), s.goal_category),
      coalesce(private.try_numeric(p->>'duration_weeks')::int, s.duration_weeks),
      coalesce(private.try_numeric(p->>'start_weight_kg'), s.start_weight_kg),
      coalesce(private.try_numeric(p->>'end_weight_kg'), s.end_weight_kg),
      left(nullif(trim(p->>'headline'), ''), 120), s.goal, left(coalesce(nullif(trim(p->>'summary'), ''), s.what_changed), 3000),
      f.feedback, nullif(p->>'before_image_url', ''), nullif(p->>'after_image_url', ''), true,
      'Agreed on the website form ' || to_char(s.created_at at time zone 'Asia/Kolkata', 'DD Mon YYYY')
        || coalesce(' (' || s.consent_version || ')', '') || case when s.consent_social then ', Instagram too' else '' end,
      'published')
    returning id into v_tf;
    update public.story_submissions set transformation_id = v_tf where id = s.id;
  end if;

  update public.feedback set status = 'approved', display_name = v_name where id = f.id;
  return jsonb_build_object('ok', true, 'slug', v_slug, 'transformation_id', v_tf);
end;
$$;
revoke execute on function public.publish_story(uuid, jsonb) from public, anon;
grant execute on function public.publish_story(uuid, jsonb) to authenticated;

-- ------------------------------------------------------------------
-- Guards and notifications
-- ------------------------------------------------------------------
-- Visitors cannot set the staff-only review fields, whichever way they write to the table.
create or replace function private.feedback_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' and not private.is_staff() then
    new.status := 'pending'; new.featured := false; new.reviewed_at := null; new.reviewed_by := null;
    new.display_name := null; new.source := 'website'; new.consent_note := null;
    new.consent_public := coalesce(new.consent_public, false) or lower(coalesce(new.can_share, '')) in ('yes', 'true');
    new.client_id := auth.uid();
  end if;
  if tg_op = 'UPDATE' and new.status is distinct from old.status then
    new.reviewed_at := now(); new.reviewed_by := auth.uid();
  end if;
  return new;
end;
$$;

-- Tell the coach in the dashboard and by email. Skipped for reviews staff add themselves.
create or replace function private.feedback_notify()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if private.is_staff() then return new; end if;
  perform private.notify_staff('feedback', 'New review (' || coalesce(new.rating::text, '?') || '/5)',
    left(new.feedback, 140), '/admin/#reviews');
  perform private.enqueue_email(private.coach_email(), 'coach_new_review',
    'New review to check' || coalesce(' from ' || new.name, ''),
    jsonb_build_object('name', new.name, 'rating', new.rating, 'feedback', new.feedback, 'consent_public', new.consent_public),
    'review-coach:' || new.id);
  return new;
end;
$$;

-- Visitors can read what a published story shows, not the internal notes kept beside it.
revoke select on public.transformations from anon;
grant select (id, slug, client_display_name, goal_category, duration_weeks, start_weight_kg, end_weight_kg, headline, goal,
  summary, testimonial, before_image_url, after_image_url, status, published_at, sort_order, created_at)
  on public.transformations to anon;

-- Links used across the site.
update public.site_settings
set value = value || jsonb_build_object('youtube', 'https://www.youtube.com/channel/UCSYAA21xKuYOWtXsIkpOUsw'), updated_at = now()
where key = 'contact' and coalesce(value->>'youtube', '') = '';
