-- X4.6 / X4.7: server-side stripping of control, zero-width and bidi characters in name-like fields,
-- one-time cleanup of legacy rows, then VALIDATE the NOT VALID constraints from section 13c.
-- Idempotent. The cleanup and validation run in one transaction (a single DO block); the number of
-- rows changed by each statement is reported with RAISE NOTICE.

-- Removes control characters, zero-width characters (U+200B..U+200F, U+2060..U+2069, U+FEFF, U+180E),
-- bidi embeddings/overrides (U+202A..U+202E) and the soft hyphen (U+00AD).
create or replace function public.strip_invisible(p_value text)
returns text
language sql immutable parallel safe set search_path = public as $$
    select regexp_replace(
        p_value,
        '[[:cntrl:]­᠎​-‏‪-‮⁠-⁩﻿]',
        '',
        'g'
    );
$$;

create or replace function public.sanitize_text_fields()
returns trigger
language plpgsql set search_path = public as $$
begin
    if tg_table_name = 'profiles' then
        new.full_name := public.strip_invisible(new.full_name);
    elsif tg_table_name = 'clients' then
        new.name := public.strip_invisible(new.name);
        new.company := public.strip_invisible(new.company);
    elsif tg_table_name = 'projects' or tg_table_name = 'tasks' then
        new.title := public.strip_invisible(new.title);
    elsif tg_table_name = 'calendars' then
        new.name := public.strip_invisible(new.name);
    end if;
    return new;
end;
$$;

do $$
declare
    t text;
begin
    foreach t in array array['profiles', 'clients', 'projects', 'tasks', 'calendars'] loop
        execute format('drop trigger if exists sanitize_text_fields on public.%I', t);
        execute format(
            'create trigger sanitize_text_fields before insert or update on public.%I
                 for each row execute function public.sanitize_text_fields()',
            t
        );
    end loop;
end $$;

revoke execute on function public.strip_invisible(text), public.sanitize_text_fields()
    from public, anon, authenticated;

-- One-time cleanup + validation (single transaction)
do $$
declare
    n bigint;
begin
    update public.profiles
       set full_name = left(btrim(public.strip_invisible(coalesce(full_name, ''))), 120),
           email = case when char_length(email) > 254 then null else email end,
           avatar_url = case
               when coalesce(avatar_url, '') = '' then avatar_url
               when char_length(avatar_url) <= 2048 and avatar_url ~* '^https://' then avatar_url
               else '' end
     where char_length(coalesce(full_name, '')) > 120
        or full_name is distinct from left(btrim(public.strip_invisible(coalesce(full_name, ''))), 120)
        or char_length(coalesce(email, '')) > 254
        or (coalesce(avatar_url, '') <> '' and not (char_length(avatar_url) <= 2048 and avatar_url ~* '^https://'));
    get diagnostics n = row_count;
    raise notice 'profiles cleaned: % rows', n;

    update public.clients
       set name = coalesce(nullif(left(btrim(public.strip_invisible(name)), 120), ''), 'Unnamed'),
           company = left(btrim(public.strip_invisible(company)), 120),
           email = case
               when email is null or email = '' then email
               when char_length(email) <= 254 and email ~ '^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$' then email
               else null end,
           phone = left(phone, 32),
           notes = left(notes, 5000),
           hourly_rate = greatest(coalesce(hourly_rate, 0), 0),
           currency = case when coalesce(currency, 'EUR') ~ '^[A-Za-z]{3}$' then currency else 'EUR' end
     where not (
           char_length(name) between 1 and 120
       and char_length(coalesce(company, '')) <= 120
       and char_length(coalesce(email, '')) <= 254
       and (coalesce(email, '') = '' or email ~ '^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$')
       and char_length(coalesce(phone, '')) <= 32
       and char_length(coalesce(notes, '')) <= 5000
       and coalesce(hourly_rate, 0) >= 0
       and coalesce(currency, 'EUR') ~ '^[A-Za-z]{3}$'
     ) or name is distinct from public.strip_invisible(name)
       or company is distinct from public.strip_invisible(company);
    get diagnostics n = row_count;
    raise notice 'clients cleaned: % rows', n;

    update public.projects
       set title = coalesce(nullif(left(btrim(public.strip_invisible(title)), 200), ''), 'Untitled'),
           description = left(description, 5000),
           budget = greatest(coalesce(budget, 0), 0),
           quoted_price = greatest(coalesce(quoted_price, 0), 0),
           invoiced_amount = greatest(coalesce(invoiced_amount, 0), 0)
     where not (
           char_length(title) between 1 and 200
       and char_length(coalesce(description, '')) <= 5000
       and coalesce(budget, 0) >= 0 and coalesce(quoted_price, 0) >= 0 and coalesce(invoiced_amount, 0) >= 0
     ) or title is distinct from public.strip_invisible(title);
    get diagnostics n = row_count;
    raise notice 'projects cleaned: % rows', n;

    update public.tasks
       set title = coalesce(nullif(left(btrim(public.strip_invisible(title)), 200), ''), 'Untitled'),
           description = left(description, 5000),
           due_time = case when due_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then due_time else null end,
           duration_minutes = case when duration_minutes between 1 and 1440 then duration_minutes else null end,
           remind_before = case when remind_before between 0 and 10080 then remind_before else null end,
           order_index = least(1000000, greatest(-1000000, order_index))
     where not (
           char_length(title) between 1 and 200
       and char_length(coalesce(description, '')) <= 5000
       and (due_time is null or due_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$')
       and (duration_minutes is null or duration_minutes between 1 and 1440)
       and (remind_before is null or remind_before between 0 and 10080)
       and order_index between -1000000 and 1000000
     ) or title is distinct from public.strip_invisible(title);
    get diagnostics n = row_count;
    raise notice 'tasks cleaned: % rows', n;

    update public.calendars
       set name = coalesce(nullif(left(btrim(public.strip_invisible(name)), 120), ''), 'Untitled'),
           description = left(description, 500),
           color = case when coalesce(color, '#6366f1') ~ '^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$' then color else '#6366f1' end
     where not (
           char_length(name) between 1 and 120
       and char_length(coalesce(description, '')) <= 500
       and coalesce(color, '#6366f1') ~ '^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$'
     ) or name is distinct from public.strip_invisible(name);
    get diagnostics n = row_count;
    raise notice 'calendars cleaned: % rows', n;

    -- An over-long e-mail cannot be nulled (that would turn the invite into an open link): drop the invite.
    delete from public.calendar_invites where char_length(coalesce(email, '')) > 254;
    get diagnostics n = row_count;
    raise notice 'calendar_invites deleted (e-mail too long): % rows', n;

    update public.calendar_invites set max_uses = 1 where max_uses is not null and max_uses <= 0;
    get diagnostics n = row_count;
    raise notice 'calendar_invites max_uses fixed: % rows', n;

    alter table public.profiles validate constraint profiles_len_chk;
    alter table public.clients validate constraint clients_valid_chk;
    alter table public.projects validate constraint projects_valid_chk;
    alter table public.tasks validate constraint tasks_valid_chk;
    alter table public.calendars validate constraint calendars_valid_chk;
    alter table public.calendar_invites validate constraint calendar_invites_valid_chk;
end $$;
