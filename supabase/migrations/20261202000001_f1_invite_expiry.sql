-- F1: invite links expire and have bounded uses; unconfirmed accounts cannot accept invites.
-- Idempotent. The old 3-argument signature is dropped so named-argument RPC calls are not ambiguous.

drop function if exists public.create_calendar_invite(uuid, text, text);

create or replace function public.create_calendar_invite(
    p_calendar uuid,
    p_permission text,
    p_email text default null,
    p_expires_days integer default 7,
    p_max_uses integer default null
)
returns public.calendar_invites
language plpgsql security definer set search_path = public as $$
declare
    v_email text := nullif(lower(trim(coalesce(p_email, ''))), '');
    v_days integer := least(30, greatest(1, coalesce(p_expires_days, 7)));
    v_max integer;
    inv public.calendar_invites;
begin
    if auth.uid() is null then raise exception 'not_authenticated'; end if;
    perform public.rate_limit_hit('create_invite:' || auth.uid()::text, 30, interval '1 minute');
    if p_permission not in ('view', 'edit') then raise exception 'invalid_permission'; end if;
    if not exists (select 1 from public.calendars where id = p_calendar and user_id = auth.uid()) then
        raise exception 'forbidden';
    end if;

    -- Link invites: 25 uses by default, 1..100 when requested. E-mail invites are single use.
    if v_email is null then
        v_max := least(100, greatest(1, coalesce(p_max_uses, 25)));
    else
        v_max := 1;
    end if;

    if v_email is not null then
        if v_email !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then raise exception 'invalid_email'; end if;
        if exists (
            select 1 from public.calendar_members m
              join public.profiles p on p.id = m.user_id
             where m.calendar_id = p_calendar and lower(p.email) = v_email
        ) then
            raise exception 'already_member';
        end if;

        update public.calendar_invites
           set permission = p_permission,
               expires_at = now() + make_interval(days => v_days)
         where calendar_id = p_calendar and lower(email) = v_email and not revoked
        returning * into inv;
        if found then return inv; end if;
    end if;

    insert into public.calendar_invites (calendar_id, email, permission, created_by, expires_at, max_uses)
    values (p_calendar, v_email, p_permission, auth.uid(), now() + make_interval(days => v_days), v_max)
    returning * into inv;
    return inv;
end;
$$;

-- Owners can also insert directly (RLS "for all"): apply the same defaults and clamp.
create or replace function public.calendar_invites_defaults()
returns trigger
language plpgsql set search_path = public as $$
begin
    if new.expires_at is null then
        new.expires_at := now() + interval '7 days';
    end if;
    new.expires_at := least(new.expires_at, now() + interval '30 days');
    if new.email is null and new.max_uses is null then
        new.max_uses := 25;
    end if;
    return new;
end;
$$;

drop trigger if exists calendar_invites_defaults on public.calendar_invites;
create trigger calendar_invites_defaults before insert on public.calendar_invites
    for each row execute function public.calendar_invites_defaults();

-- Accepting requires a confirmed e-mail for every invite, not only restricted ones.
create or replace function public.accept_calendar_invite(p_token text)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
    inv public.calendar_invites;
    cal public.calendars;
    v_email text := public.jwt_confirmed_email();
    v_existing text;
begin
    if auth.uid() is null then raise exception 'not_authenticated'; end if;
    if v_email = '' then raise exception 'email_not_confirmed'; end if;
    perform public.rate_limit_hit('accept_invite:' || auth.uid()::text, 20, interval '1 minute');
    if p_token is null or p_token !~ '^[A-Za-z0-9_-]{16,128}$' then raise exception 'invite_invalid'; end if;

    select * into inv from public.calendar_invites where token = p_token for update;
    if not found or inv.revoked then raise exception 'invite_invalid'; end if;
    if inv.expires_at is not null and inv.expires_at < now() then raise exception 'invite_expired'; end if;
    if inv.max_uses is not null and inv.use_count >= inv.max_uses then raise exception 'invite_exhausted'; end if;

    select * into cal from public.calendars where id = inv.calendar_id;
    if cal.user_id = auth.uid() then return cal.id; end if;

    if inv.email is not null and lower(inv.email) <> v_email then
        raise exception 'invite_email_mismatch';
    end if;

    select permission into v_existing from public.calendar_members
     where calendar_id = cal.id and user_id = auth.uid();

    if v_existing is null then
        insert into public.calendar_members (calendar_id, user_id, permission)
        values (cal.id, auth.uid(), inv.permission);
    elsif v_existing = 'view' and inv.permission = 'edit' then
        update public.calendar_members set permission = 'edit'
         where calendar_id = cal.id and user_id = auth.uid();
    end if;

    if inv.email is not null then
        delete from public.calendar_invites where id = inv.id;
    else
        update public.calendar_invites set use_count = use_count + 1 where id = inv.id;
    end if;

    return cal.id;
end;
$$;

revoke execute on function
    public.create_calendar_invite(uuid, text, text, integer, integer),
    public.calendar_invites_defaults()
from public, anon, authenticated;
grant execute on function public.create_calendar_invite(uuid, text, text, integer, integer) to authenticated;
grant execute on function public.accept_calendar_invite(text) to authenticated;
