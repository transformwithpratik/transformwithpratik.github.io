-- Lets an exercise Pratik adds himself sit on the right muscle page (biceps, calves, lower back and so on).
-- muscle_group stays as the broad group that the portal and older links use.
alter table public.exercises add column if not exists target_muscle text
  check (target_muscle is null or target_muscle ~ '^[a-z]{3,20}$');

-- People now pick the time themselves. The old answer is replaced only if nobody has edited it.
update public.site_settings set value = (
  select jsonb_agg(case when x->>'a' = 'I read every enquiry personally and reply on WhatsApp or email to set up a short call. If coaching is a good fit, you get access to the client portal and your plan.'
    then jsonb_build_object('q', 'What happens after I book?', 'a', 'You get an email with the time and a link to move or cancel it. We talk on Google Meet about your goal and your week. If coaching is a good fit, you get the client portal and your plan.')
    else x end order by n)
  from jsonb_array_elements(value) with ordinality as t(x, n))
where key = 'faq' and jsonb_typeof(value) = 'array' and jsonb_array_length(value) > 0;
