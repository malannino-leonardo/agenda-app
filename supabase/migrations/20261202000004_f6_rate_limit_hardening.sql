-- F6: anonymous rate limit must not trust a client-controlled X-Forwarded-For entry.
-- Order: cf-connecting-ip, x-real-ip, LAST x-forwarded-for entry (appended by the trusted proxy).
-- The order must be confirmed against the live project (see SECURITY-FIX-REPORT.md).
create or replace function public.request_client_key()
returns text
language plpgsql stable set search_path = public as $$
declare
    h json;
    ip text;
begin
    begin
        h := nullif(current_setting('request.headers', true), '')::json;
    exception when others then
        h := null;
    end;
    ip := coalesce(
        nullif(trim(coalesce(h ->> 'cf-connecting-ip', '')), ''),
        nullif(trim(coalesce(h ->> 'x-real-ip', '')), ''),
        nullif(trim(regexp_replace(coalesce(h ->> 'x-forwarded-for', ''), '^.*,', '')), ''),
        'unknown'
    );
    if ip !~ '^[0-9a-fA-F:.]{3,45}$' then return 'unknown'; end if;
    return ip;
end;
$$;

-- Hard cap on p_max (defensive); keeps the probabilistic cleanup as a fallback to pg_cron.
create or replace function public.rate_limit_hit(p_key text, p_max integer, p_window interval)
returns void
language plpgsql security definer set search_path = public as $$
declare
    v_count integer;
begin
    if p_max is null or p_max > 1000 then
        raise exception 'invalid_rate_limit';
    end if;

    if random() < 0.02 then
        delete from public.rate_limit_events where created_at < now() - interval '1 day';
    end if;

    select count(*) into v_count
      from public.rate_limit_events
     where key = p_key and created_at > now() - p_window;

    if v_count >= p_max then
        raise exception 'rate_limited';
    end if;

    insert into public.rate_limit_events (key) values (p_key);
end;
$$;

-- Requests with no usable address share one bucket: give it a much higher global limit.
create or replace function public.get_invite_info(p_token text)
returns json
language plpgsql volatile security definer set search_path = public as $$
declare
    inv public.calendar_invites;
    cal public.calendars;
    v_owner text;
    v_key text := public.request_client_key();
begin
    perform public.rate_limit_hit(
        'invite_info:' || v_key,
        case when v_key = 'unknown' then 300 else 30 end,
        interval '1 minute'
    );
    if p_token is null or p_token !~ '^[A-Za-z0-9_-]{16,128}$' then
        return json_build_object('valid', false, 'reason', 'invite_invalid');
    end if;
    select * into inv from public.calendar_invites where token = p_token;
    if not found then return json_build_object('valid', false, 'reason', 'invite_invalid'); end if;
    if inv.revoked then return json_build_object('valid', false, 'reason', 'invite_invalid'); end if;
    if inv.expires_at is not null and inv.expires_at < now() then
        return json_build_object('valid', false, 'reason', 'invite_expired');
    end if;
    if inv.max_uses is not null and inv.use_count >= inv.max_uses then
        return json_build_object('valid', false, 'reason', 'invite_exhausted');
    end if;

    select * into cal from public.calendars where id = inv.calendar_id;
    select coalesce(nullif(p.full_name, ''), split_part(p.email, '@', 1)) into v_owner
      from public.profiles p where p.id = cal.user_id;

    return json_build_object(
        'valid', true,
        'calendar_name', cal.name,
        'color', cal.color,
        'owner_name', coalesce(v_owner, ''),
        'permission', inv.permission,
        'restricted', inv.email is not null
    );
end;
$$;

revoke execute on function public.request_client_key(), public.rate_limit_hit(text, integer, interval)
    from public, anon, authenticated;
grant execute on function public.get_invite_info(text) to anon, authenticated;

-- Deterministic hourly cleanup (pg_cron). Skipped with a notice where the extension is unavailable.
do $$
begin
    create extension if not exists pg_cron;
    perform cron.schedule(
        'rate_limit_events_cleanup',
        '0 * * * *',
        $job$delete from public.rate_limit_events where created_at < now() - interval '1 day'$job$
    );
exception when others then
    raise notice 'pg_cron not available (%), relying on probabilistic cleanup', sqlerrm;
end $$;
