-- Latest YouTube videos on the site, kept current by YouTube's push service.
-- See supabase/functions/youtube-push (deploy it with JWT verification off; it checks a signature itself).

insert into private.config (key, value) values
  ('youtube_channel_id', 'UCSYAA21xKuYOWtXsIkpOUsw'),
  ('youtube_push_secret', encode(extensions.gen_random_bytes(24), 'hex'))
on conflict (key) do nothing;

-- Starting list: the channel's uploads on 29 December 2026.
insert into public.site_settings (key, value) values ('youtube_videos', jsonb_build_object('items', jsonb_build_array(
  jsonb_build_object('id', '59GH8O6A8bw', 'title', 'Are You Ageing Faster Than You Think? | Biological Age Explained', 'published', '2026-12-28T01:41:48.000Z'),
  jsonb_build_object('id', 'X59ebf_0FcA', 'title', 'Drinking Water Before Meals for Weight Loss? Science Explained! | Water Before or After Food?', 'published', '2026-12-25T06:47:05.000Z'),
  jsonb_build_object('id', '4ywpa8f90rM', 'title', 'Push-Ups vs Bench Press: What the Science Says', 'published', '2026-12-23T12:33:45.000Z')
))) on conflict (key) do nothing;

-- Only the edge function (service role) can read the secret.
create or replace function public.youtube_push_config()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'channel_id', (select value from private.config where key = 'youtube_channel_id'),
    'secret', (select value from private.config where key = 'youtube_push_secret'));
$$;
revoke execute on function public.youtube_push_config() from public, anon, authenticated;
grant execute on function public.youtube_push_config() to service_role;

create or replace function private.youtube_subscribe()
returns void language plpgsql security definer set search_path = '' as $$
declare v_url text; v_key text;
begin
  select value into v_url from private.config where key = 'functions_url';
  select value into v_key from private.config where key = 'youtube_push_secret';
  if v_url is null or v_key is null then return; end if;
  perform net.http_post(url := v_url || '/youtube-push', body := '{}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-task-key', v_key), timeout_milliseconds := 15000);
end;
$$;
revoke execute on function private.youtube_subscribe() from public, anon, authenticated;

-- Subscriptions last up to ten days, so renew every other day.
select cron.schedule('youtube-subscribe', '17 2 */2 * *', 'select private.youtube_subscribe()');
