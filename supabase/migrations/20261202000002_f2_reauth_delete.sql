-- F2: deleting an account requires a recent sign-in (<= 5 minutes).
-- The sign-in time comes from the JWT "amr" claim ([{"method":"password","timestamp":<unix>}]).
-- Fallback when the claim is absent: the creation time of the session named by the JWT "session_id"
-- claim (auth.sessions.created_at is not touched by token refresh). Documented in SECURITY-FIX-REPORT.md.
create or replace function public.delete_user_account()
returns void
language plpgsql security definer set search_path = public as $$
declare
    v_ts bigint;
begin
    if auth.uid() is null then raise exception 'not_authenticated'; end if;

    begin
        v_ts := (auth.jwt() -> 'amr' -> 0 ->> 'timestamp')::bigint;
    exception when others then
        v_ts := null;
    end;

    if v_ts is null then
        select extract(epoch from s.created_at)::bigint into v_ts
          from auth.sessions s
         where s.id = nullif(auth.jwt() ->> 'session_id', '')::uuid
           and s.user_id = auth.uid();
    end if;

    if v_ts is null or extract(epoch from now()) - v_ts > 300 then
        raise exception 'reauth_required';
    end if;

    perform public.rate_limit_hit('delete_account:' || auth.uid()::text, 3, interval '1 hour');
    delete from auth.users where id = auth.uid();
end;
$$;

revoke execute on function public.delete_user_account() from public, anon, authenticated;
grant execute on function public.delete_user_account() to authenticated;
